import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import {
  TRANSFORM_CLOUDINARY_FOLDER,
  buildCloudinaryVariantUrl,
  buildGhostMannequinPrompt,
  computeValidationVerdict,
  sanitizeTransformPublicId,
  type GarmentSubType,
  type WardrobeGarmentAnalysis,
  type WardrobeTransformValidation,
} from '@/lib/stylek/product-image-transform';

export const runtime = 'nodejs';
export const maxDuration = 60;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';
const CF_VISION_MODELS = [
  '@cf/meta/llama-3.2-11b-vision-instruct',
  '@cf/moondream/moondream3.1-9B-A2B',
];

const CF_EDIT_MODELS_FIDELITY = [
  { id: '@cf/black-forest-labs/flux-2-dev', isDev: true, steps: 28 },
  { id: '@cf/black-forest-labs/flux-2-klein-4b', isDev: false, steps: 4 },
] as const;

const CF_EDIT_MODELS_FAST = [
  { id: '@cf/black-forest-labs/flux-2-klein-4b', isDev: false, steps: 4 },
  { id: '@cf/black-forest-labs/flux-2-dev', isDev: true, steps: 24 },
] as const;

function parseJsonObjectLoose(raw: string): Record<string, any> | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function isAllowedImageUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  if (raw.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function fetchImageBytes(
  imageUrl: string,
  maxDimForCloudinary?: { maxDim: number; format: 'png' | 'jpg' }
): Promise<{ buffer: Buffer; mimeType: string; effectiveUrl: string }> {
  if (imageUrl.startsWith('data:image/')) {
    const match = imageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      throw new Error('Image Data URI invalide.');
    }
    const buf = Buffer.from(match[2], 'base64');
    if (buf.byteLength > 10 * 1024 * 1024) {
      throw new Error('Image source supérieure à 10 Mo.');
    }
    return { buffer: buf, mimeType: match[1], effectiveUrl: imageUrl };
  }

  const effectiveUrl = maxDimForCloudinary
    ? buildCloudinaryVariantUrl(imageUrl, {
        maxDim: maxDimForCloudinary.maxDim,
        format: maxDimForCloudinary.format,
      })
    : imageUrl;

  const res = await fetch(effectiveUrl, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    // Fallback vers l'URL d'origine si la variante Cloudinary échoue
    if (effectiveUrl !== imageUrl) {
      const origRes = await fetch(imageUrl, { signal: AbortSignal.timeout(15000) });
      if (!origRes.ok) {
        throw new Error(`Impossible de récupérer l'image originale (HTTP ${origRes.status}).`);
      }
      const origBuf = Buffer.from(await origRes.arrayBuffer());
      return {
        buffer: origBuf,
        mimeType: origRes.headers.get('content-type') || 'image/jpeg',
        effectiveUrl: imageUrl,
      };
    }
    throw new Error(`Impossible de récupérer l'image originale (HTTP ${res.status}).`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.byteLength > 10 * 1024 * 1024) {
    throw new Error('Image source supérieure à 10 Mo.');
  }
  return {
    buffer,
    mimeType: res.headers.get('content-type') || 'image/jpeg',
    effectiveUrl,
  };
}

async function callGroqVision(params: {
  prompt: string;
  images: Array<{ url: string }>;
  apiKey?: string;
  maxTokens?: number;
}): Promise<string | null> {
  const apiKey = params.apiKey || process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const content: any[] = [{ type: 'text', text: params.prompt }];
    for (const img of params.images.slice(0, 2)) {
      content.push({
        type: 'image_url',
        image_url: { url: img.url },
      });
    }

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: GROQ_VISION_MODEL,
        messages: [{ role: 'user', content }],
        temperature: 0.12,
        max_completion_tokens: params.maxTokens ?? 900,
        reasoning_effort: 'none',
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(22000),
      cache: 'no-store',
    });

    if (!res.ok) {
      const snippet = await res.text().catch(() => '');
      console.warn(`[WardrobeTransform] Groq vision HTTP ${res.status}:`, snippet.slice(0, 200));
      return null;
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    return typeof text === 'string' && text.trim() ? text : null;
  } catch (err: any) {
    console.warn('[WardrobeTransform] Groq vision exception:', err?.message);
    return null;
  }
}

async function callCloudflareVisionSingle(params: {
  prompt: string;
  imageBuffer: Buffer;
}): Promise<{ text: string; model: string } | null> {
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!apiToken || !accountId) return null;

  const imageArray = Array.from(new Uint8Array(params.imageBuffer));
  for (const model of CF_VISION_MODELS) {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            image: imageArray,
            prompt: params.prompt,
            max_tokens: 600,
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
      if (!res.ok) continue;
      const data: any = await res.json().catch(() => null);
      const text = data?.result?.description || data?.result?.response || '';
      if (typeof text === 'string' && text.trim()) {
        return { text, model };
      }
    } catch (err: any) {
      console.warn(`[WardrobeTransform] CF vision ${model} error:`, err?.message);
    }
  }
  return null;
}

async function extractGeneratedImageBuffer(response: Response): Promise<{ buffer: Buffer; mimeType: string }> {
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const data: any = await response.json();
    const raw = data?.result?.image || data?.image || data?.result;
    if (typeof raw === 'string' && raw.length > 100) {
      const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        return { buffer: Buffer.from(match[2], 'base64'), mimeType: match[1] };
      }
      return { buffer: Buffer.from(raw, 'base64'), mimeType: 'image/jpeg' };
    }
    throw new Error('Réponse JSON Cloudflare sans image générée valide.');
  }

  const arr = await response.arrayBuffer();
  if (arr.byteLength < 500) {
    throw new Error('Image binaire générée vide ou invalide.');
  }
  return {
    buffer: Buffer.from(arr),
    mimeType: contentType.startsWith('image/') ? contentType : 'image/png',
  };
}

async function runAnalyzeStep(params: {
  imageUrl: string;
  itemType: 'haut' | 'bas' | 'chaussures' | 'accessoires';
  itemStyle: string;
  requestedSubType: GarmentSubType;
  clientGroqKey?: string;
}): Promise<WardrobeGarmentAnalysis> {
  const visionUrl = buildCloudinaryVariantUrl(params.imageUrl, {
    maxDim: 768,
    format: 'jpg',
  });

  const analyzePrompt = `You are a meticulous fashion e-commerce art director inspecting this single garment photo (${params.itemType}, style: ${params.itemStyle}, hint: ${params.requestedSubType}).
Catalog every visual micro-detail so an image-edit model can reproduce it 1:1 with zero drift: exact shade/undertone, exact collar/neckline shape, sleeve length, exact button count/color/material, zippers/hardware finish, pockets (count, flap, placement), stitching color, logos/monograms/embroidery placement, stripes/checks/prints alignment, and fabric weave/sheen.
Reply ONLY with valid JSON:
{
  "detectedCategory": "pantalon" | "chemise" | "t-shirt" | "veste" | "chaussures" | "accessoire" | "autre",
  "garmentLabelFr": "court nom précis en français (ex: Veste en jean bleu délavé)",
  "garmentLabelEn": "short precise English description (e.g. faded indigo denim jacket with contrast tan stitching)",
  "dominantColors": ["exact shade 1", "exact shade 2"],
  "cutAndFit": "exact silhouette, neckline/collar, sleeve length, hem shape",
  "fabricAndTexture": "material, knit/weave pattern, weight, matte or glossy sheen",
  "keyDetails": ["exact button count & color", "pocket style & count", "zipper/hardware finish", "logo/embroidery placement", "stitching color", "stripe/print pattern"],
  "hasPersonOrMannequin": true or false,
  "bodyPartsVisible": ["neck", "arms", "hands", "legs", "feet", "mannequin torso"],
  "hiddenZonesToReconstruct": ["inner collar", "back lining", "covered waist"],
  "originalBackground": "short description of current background",
  "productPromptEn": "ultra-faithful 1:1 preservation instruction keeping every micro-detail identical as ghost mannequin / packshot on pure white #FFFFFF background"
}`;

  let rawText: string | null = await callGroqVision({
    prompt: analyzePrompt,
    images: [{ url: visionUrl }],
    apiKey: params.clientGroqKey,
    maxTokens: 900,
  });
  let analyzerModel = GROQ_VISION_MODEL;
  let usedFallback = false;

  if (!rawText) {
    const imgData = await fetchImageBytes(params.imageUrl, { maxDim: 768, format: 'jpg' });
    const cfRes = await callCloudflareVisionSingle({
      prompt: analyzePrompt,
      imageBuffer: imgData.buffer,
    });
    if (cfRes) {
      rawText = cfRes.text;
      analyzerModel = cfRes.model;
    }
  }

  const parsed = rawText ? parseJsonObjectLoose(rawText) : null;
  const fallbackCategory =
    params.requestedSubType !== 'auto'
      ? params.requestedSubType
      : params.itemType === 'bas'
        ? 'pantalon'
        : params.itemType === 'chaussures'
          ? 'chaussures'
          : params.itemType === 'accessoires'
            ? 'accessoire'
            : 'chemise';

  if (!parsed) {
    usedFallback = true;
    return {
      detectedCategory: fallbackCategory,
      garmentLabelFr: `${params.itemStyle} (${fallbackCategory})`,
      garmentLabelEn: `${params.itemStyle.toLowerCase()} ${fallbackCategory}`,
      dominantColors: [],
      cutAndFit: '',
      fabricAndTexture: '',
      keyDetails: [],
      hasPersonOrMannequin: false,
      bodyPartsVisible: [],
      hiddenZonesToReconstruct: ['inner collar', 'back lining'],
      originalBackground: 'inconnu (analyse vision indisponible)',
      productPromptEn: '',
      analyzerModel: 'fallback-metadata',
      usedFallback,
    };
  }

  return {
    detectedCategory:
      typeof parsed.detectedCategory === 'string' &&
      ['pantalon', 'chemise', 't-shirt', 'veste', 'chaussures', 'accessoire', 'autre'].includes(
        parsed.detectedCategory
      )
        ? parsed.detectedCategory
        : fallbackCategory,
    garmentLabelFr: String(parsed.garmentLabelFr || `${params.itemStyle} (${fallbackCategory})`).slice(0, 120),
    garmentLabelEn: String(parsed.garmentLabelEn || `${params.itemStyle} ${fallbackCategory}`).slice(0, 120),
    dominantColors: Array.isArray(parsed.dominantColors)
      ? parsed.dominantColors.slice(0, 5).map((c: any) => String(c).slice(0, 40))
      : [],
    cutAndFit: String(parsed.cutAndFit || '').slice(0, 160),
    fabricAndTexture: String(parsed.fabricAndTexture || '').slice(0, 160),
    keyDetails: Array.isArray(parsed.keyDetails)
      ? parsed.keyDetails.slice(0, 8).map((d: any) => String(d).slice(0, 50))
      : [],
    hasPersonOrMannequin: Boolean(parsed.hasPersonOrMannequin),
    bodyPartsVisible: Array.isArray(parsed.bodyPartsVisible)
      ? parsed.bodyPartsVisible.slice(0, 6).map((b: any) => String(b).slice(0, 40))
      : [],
    hiddenZonesToReconstruct: Array.isArray(parsed.hiddenZonesToReconstruct)
      ? parsed.hiddenZonesToReconstruct.slice(0, 6).map((z: any) => String(z).slice(0, 60))
      : [],
    originalBackground: String(parsed.originalBackground || '').slice(0, 120),
    productPromptEn: String(parsed.productPromptEn || '').slice(0, 320),
    analyzerModel,
    usedFallback: false,
  };
}

async function runGenerativeTransformStep(params: {
  imageUrl: string;
  itemId: string;
  itemType: 'haut' | 'bas' | 'chaussures' | 'accessoires';
  itemStyle: string;
  requestedSubType: GarmentSubType;
  qualityMode?: 'max_fidelity' | 'fast';
  analysis?: WardrobeGarmentAnalysis | null;
}): Promise<{
  transformedImageUrl: string;
  transformedPublicId?: string;
  storageBackend: 'cloudinary' | 'inline-preview';
  engine: string;
  promptUsed: string;
}> {
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!apiToken || !accountId) {
    throw new Error(
      'Identifiants Cloudflare Workers AI absents (CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID). Impossible d’exécuter la transformation générative FLUX.2 (aucun simple détourage trompeur appliqué).'
    );
  }

  // IMPORTANT : Cloudflare FLUX.2 exige des images d'entrée <= 512x512 et en multipart/form-data via input_image_0.
  const inputImg = await fetchImageBytes(params.imageUrl, { maxDim: 512, format: 'png' });
  const promptUsed = buildGhostMannequinPrompt({
    analysis: params.analysis,
    fallbackType: params.itemType,
    style: params.itemStyle,
    requestedSubType: params.requestedSubType,
  });

  const failures: string[] = [];
  let outputBuffer: Buffer | null = null;
  let outputMime = 'image/png';
  let engineUsed = '';
  let quotaExhausted = false;

  const modelsToTry =
    params.qualityMode === 'fast' ? CF_EDIT_MODELS_FAST : CF_EDIT_MODELS_FIDELITY;

  for (const modelCfg of modelsToTry) {
    try {
      const form = new FormData();
      form.append('prompt', promptUsed);
      form.append('width', '1024');
      form.append('height', '1024');
      if (modelCfg.isDev) {
        form.append('steps', String(modelCfg.steps));
      }
      // Blob basé sur Uint8Array copie proprement les octets pour undici/Node FormData
      const blob = new Blob([new Uint8Array(inputImg.buffer)], {
        type: inputImg.mimeType.startsWith('image/') ? inputImg.mimeType : 'image/png',
      });
      const ext = inputImg.mimeType.includes('jpeg') ? 'jpg' : 'png';
      form.append('input_image_0', blob, `source.${ext}`);

      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelCfg.id}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
          },
          body: form,
          signal: AbortSignal.timeout(45000),
        }
      );

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        if (
          res.status === 429 &&
          /daily free allocation|10,000 neurons|used up your daily/i.test(errBody)
        ) {
          quotaExhausted = true;
          break;
        }
        failures.push(`${modelCfg.id}: HTTP ${res.status}`);
        console.warn(`[WardrobeTransform] ${modelCfg.id} HTTP ${res.status}:`, errBody.slice(0, 220));
        continue;
      }

      const extracted = await extractGeneratedImageBuffer(res);
      outputBuffer = extracted.buffer;
      outputMime = extracted.mimeType;
      engineUsed = modelCfg.id;
      break;
    } catch (err: any) {
      failures.push(`${modelCfg.id}: ${err?.message || 'network_error'}`);
      console.warn(`[WardrobeTransform] ${modelCfg.id} exception:`, err?.message);
    }
  }

  if (quotaExhausted) {
    throw new Error(
      'Quota gratuit Cloudflare AI épuisé pour aujourd’hui (10 000 neurones). Réinitialisation automatique à 01h00 (heure de Tunis). Utilisez le mode « Rapide » (klein-4b) pour préserver votre quota.'
    );
  }

  if (!outputBuffer || !engineUsed) {
    throw new Error(
      `La transformation générative FLUX.2 a échoué sur tous les modèles disponibles (${failures.join(' | ')}). Aucun simple détourage n'a été substitué.`
    );
  }

  // Upload non destructif dans un NOUVEAU fichier Cloudinary (dossier isolé kolyoum/wardrobe-studio/)
  const hasCloudinaryCreds = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

  if (hasCloudinaryCreds) {
    try {
      const publicIdSuffix = sanitizeTransformPublicId(params.itemId);
      const dataUri = `data:${outputMime};base64,${outputBuffer.toString('base64')}`;
      const uploadRes = await cloudinary.uploader.upload(dataUri, {
        folder: TRANSFORM_CLOUDINARY_FOLDER,
        public_id: publicIdSuffix,
        overwrite: false,
        resource_type: 'image',
        tags: ['kolyoum', 'experimental', 'wardrobe-transform'],
      });
      return {
        transformedImageUrl: uploadRes.secure_url,
        transformedPublicId: uploadRes.public_id,
        storageBackend: 'cloudinary',
        engine: engineUsed,
        promptUsed,
      };
    } catch (uploadErr: any) {
      console.warn('[WardrobeTransform] Cloudinary upload failed, falling back to inline preview:', uploadErr?.message);
    }
  }

  return {
    transformedImageUrl: `data:${outputMime};base64,${outputBuffer.toString('base64')}`,
    storageBackend: 'inline-preview',
    engine: engineUsed,
    promptUsed,
  };
}

async function runValidateStep(params: {
  originalImageUrl: string;
  transformedImageUrl: string;
  clientGroqKey?: string;
}): Promise<WardrobeTransformValidation> {
  const origForVision = buildCloudinaryVariantUrl(params.originalImageUrl, {
    maxDim: 768,
    format: 'jpg',
  });
  const transForVision = buildCloudinaryVariantUrl(params.transformedImageUrl, {
    maxDim: 768,
    format: 'jpg',
  });

  const validationPrompt = `Compare Image 1 (original garment photo) and Image 2 (AI e-commerce product studio transformation).
Be strictly honest and critical. Evaluate all 7 criteria as booleans:
1. isolatedCleanly: only the clothing/accessory product is shown cleanly.
2. mannequinRemoved: ZERO person, face, skin, hands, feet, legs, or mannequin visible.
3. cleanWhiteBackground: pure clean white or near-pure white seamless studio background.
4. shapePreserved: the garment cut/silhouette matches Image 1.
5. colorsFaithful: colors and tones closely match Image 1.
6. detailsPreserved: key buttons, zippers, logos, pockets, patterns, or fabric texture match Image 1.
7. ecommerceRealistic: realistic 3D volume, lighting, shadows, suitable for a pro catalog.

Reply ONLY valid JSON:
{
  "isolatedCleanly": true/false,
  "mannequinRemoved": true/false,
  "cleanWhiteBackground": true/false,
  "shapePreserved": true/false,
  "colorsFaithful": true/false,
  "detailsPreserved": true/false,
  "ecommerceRealistic": true/false,
  "issues": ["short French description of each visible flaw, empty array if none"],
  "summary": "1 concise honest sentence in French summarizing quality"
}`;

  const rawText = await callGroqVision({
    prompt: validationPrompt,
    images: [{ url: origForVision }, { url: transForVision }],
    apiKey: params.clientGroqKey,
    maxTokens: 550,
  });

  const parsed = rawText ? parseJsonObjectLoose(rawText) : null;
  if (!parsed) {
    return {
      isolatedCleanly: true,
      mannequinRemoved: true,
      cleanWhiteBackground: true,
      shapePreserved: true,
      colorsFaithful: true,
      detailsPreserved: true,
      ecommerceRealistic: true,
      scoreOutOf7: 0,
      verdict: 'needs_review',
      issues: [
        'Contrôle automatique Groq Vision temporairement indisponible : vérifie visuellement le rendu Avant / Après avant de valider.',
      ],
      summary: 'Vérification visuelle manuelle recommandée (contrôle IA indisponible).',
      validatorModel: 'manual-required',
      validatedAt: Date.now(),
    };
  }

  const criteria = {
    isolatedCleanly: Boolean(parsed.isolatedCleanly),
    mannequinRemoved: Boolean(parsed.mannequinRemoved),
    cleanWhiteBackground: Boolean(parsed.cleanWhiteBackground),
    shapePreserved: Boolean(parsed.shapePreserved),
    colorsFaithful: Boolean(parsed.colorsFaithful),
    detailsPreserved: Boolean(parsed.detailsPreserved),
    ecommerceRealistic: Boolean(parsed.ecommerceRealistic),
  };
  const { scoreOutOf7, verdict } = computeValidationVerdict(criteria);

  return {
    ...criteria,
    scoreOutOf7,
    verdict,
    issues: Array.isArray(parsed.issues)
      ? parsed.issues.slice(0, 6).map((x: any) => String(x).slice(0, 140))
      : [],
    summary: String(parsed.summary || 'Évaluation terminée.').slice(0, 220),
    validatorModel: GROQ_VISION_MODEL,
    validatedAt: Date.now(),
  };
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const body = await request.json();
    const mode: 'analyze' | 'generate' | 'validate' | 'full' = body?.mode || 'full';
    const itemId = String(body?.itemId || '').trim();
    const imageUrl = String(body?.imageUrl || '').trim();
    const itemType: 'haut' | 'bas' | 'chaussures' | 'accessoires' =
      ['haut', 'bas', 'chaussures', 'accessoires'].includes(body?.itemType)
        ? body.itemType
        : 'haut';
    const itemStyle = String(body?.itemStyle || 'Décontracté').trim();
    const requestedSubType: GarmentSubType = [
      'auto',
      'pantalon',
      'chemise',
      't-shirt',
      'veste',
      'chaussures',
      'accessoire',
    ].includes(body?.requestedSubType)
      ? body.requestedSubType
      : 'auto';
    const qualityMode: 'max_fidelity' | 'fast' =
      body?.qualityMode === 'fast' ? 'fast' : 'max_fidelity';
    const clientGroqKey =
      typeof body?.clientGroqKey === 'string' ? body.clientGroqKey.trim() || undefined : undefined;

    if (!itemId || !isAllowedImageUrl(imageUrl)) {
      return NextResponse.json(
        { success: false, error: 'itemId et URL d’image originale valides requis.' },
        { status: 400 }
      );
    }

    if (mode === 'analyze') {
      const analysis = await runAnalyzeStep({
        imageUrl,
        itemType,
        itemStyle,
        requestedSubType,
        clientGroqKey,
      });
      return NextResponse.json({
        success: true,
        mode: 'analyze',
        analysis,
        durationMs: Date.now() - startedAt,
      });
    }

    if (mode === 'generate') {
      const generated = await runGenerativeTransformStep({
        imageUrl,
        itemId,
        itemType,
        itemStyle,
        requestedSubType,
        qualityMode,
        analysis: body?.analysis || null,
      });
      return NextResponse.json({
        success: true,
        mode: 'generate',
        ...generated,
        durationMs: Date.now() - startedAt,
      });
    }

    if (mode === 'validate') {
      const transformedImageUrl = String(body?.transformedImageUrl || '').trim();
      if (!isAllowedImageUrl(transformedImageUrl)) {
        return NextResponse.json(
          { success: false, error: 'transformedImageUrl valide requise pour la vérification.' },
          { status: 400 }
        );
      }
      const validation = await runValidateStep({
        originalImageUrl: imageUrl,
        transformedImageUrl,
        clientGroqKey,
      });
      return NextResponse.json({
        success: true,
        mode: 'validate',
        validation,
        durationMs: Date.now() - startedAt,
      });
    }

    // Mode 'full' : enchaîne Analyse → Génération FLUX.2 → Sauvegarde isolée → Contrôle 7 critères
    const analysis = await runAnalyzeStep({
      imageUrl,
      itemType,
      itemStyle,
      requestedSubType,
      clientGroqKey,
    });
    const generated = await runGenerativeTransformStep({
      imageUrl,
      itemId,
      itemType,
      itemStyle,
      requestedSubType,
      qualityMode,
      analysis,
    });
    const validation = await runValidateStep({
      originalImageUrl: imageUrl,
      transformedImageUrl: generated.transformedImageUrl,
      clientGroqKey,
    });

    return NextResponse.json({
      success: true,
      mode: 'full',
      analysis,
      ...generated,
      validation,
      durationMs: Date.now() - startedAt,
    });
  } catch (err: any) {
    console.error('[WardrobeTransform] Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Erreur inattendue lors de la transformation IA.',
        durationMs: Date.now() - startedAt,
      },
      { status: 502 }
    );
  }
}
