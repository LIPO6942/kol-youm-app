import { NextResponse } from 'next/server';
import { buildCloudinaryVariantUrl } from '@/lib/stylek/product-image-transform';
import {
  buildVirtualTryOnPrompt,
  type TryOnPromptSlot,
} from '@/lib/stylek/virtual-try-on';
import { runHuggingFaceVtonFallback } from '@/lib/stylek/hf-vton-fallback';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Éco (défaut) : flux-2-klein-4b ≈ 127 neurones / essayage (~75/jour sur le quota gratuit de 10 000 neurones)
// Dev (optionnel) : flux-2-dev (18 steps) ≈ 4 050 neurones / essayage (~2/jour max sur le quota gratuit)
const CF_TRYON_MODELS_FIDELITY = [
  { id: '@cf/black-forest-labs/flux-2-dev', isDev: true, steps: 18 },
  { id: '@cf/black-forest-labs/flux-2-klein-4b', isDev: false, steps: 4 },
] as const;

const CF_TRYON_MODELS_FAST = [
  { id: '@cf/black-forest-labs/flux-2-klein-4b', isDev: false, steps: 4 },
] as const;

function isCloudflareDailyQuotaError(status: number, bodyText: string): boolean {
  if (status !== 429) return false;
  const lower = String(bodyText || '').toLowerCase();
  return (
    lower.includes('daily free allocation') ||
    lower.includes('10,000 neurons') ||
    lower.includes('used up your daily') ||
    lower.includes('neurons')
  );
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

async function fetchForFluxInput(
  imageUrl: string,
  label: string,
  highTexture = false,
  maxDim = 512
): Promise<{ buffer: Buffer; mimeType: string }> {
  if (imageUrl.startsWith('data:image/')) {
    const match = imageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      throw new Error(`Image Data URI invalide (${label}).`);
    }
    const buf = Buffer.from(match[2], 'base64');
    if (buf.byteLength > 10 * 1024 * 1024) {
      throw new Error(`Image ${label} trop lourde (>10 Mo).`);
    }
    return { buffer: buf, mimeType: match[1] };
  }

  // Respecte le plafond Cloudflare FLUX.2 (<= 512x512 px) ou 1024 px pour le repli HF ZeroGPU
  // Utilise q_auto:best en PNG pour préserver la trame/texture des vêtements et les traits du visage
  const resizedUrl = buildCloudinaryVariantUrl(imageUrl, {
    maxDim,
    format: 'png',
    quality: highTexture ? 'q_auto:best' : 'q_auto:good',
  });

  const tryFetch = async (url: string) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength < 200 || buffer.byteLength > 10 * 1024 * 1024) return null;
    return { buffer, mimeType: res.headers.get('content-type') || 'image/png' };
  };

  const primary = await tryFetch(resizedUrl).catch(() => null);
  if (primary) return primary;

  if (resizedUrl !== imageUrl) {
    const fallback = await tryFetch(imageUrl).catch(() => null);
    if (fallback) return fallback;
  }

  throw new Error(`Impossible de charger l'image (${label}).`);
}

async function extractGeneratedImageDataUri(response: Response): Promise<string> {
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const data: any = await response.json();
    const raw = data?.result?.image || data?.image || data?.result;
    if (typeof raw === 'string' && raw.length > 100) {
      if (raw.startsWith('data:image/')) return raw;
      return `data:image/jpeg;base64,${raw}`;
    }
    throw new Error('Réponse JSON Cloudflare sans image valide.');
  }

  const arr = await response.arrayBuffer();
  if (arr.byteLength < 500) {
    throw new Error('Image binaire générée vide ou invalide.');
  }
  const mime = contentType.startsWith('image/') ? contentType : 'image/png';
  return `data:${mime};base64,${Buffer.from(arr).toString('base64')}`;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const body = await request.json();
    const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    const hfToken =
      (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim() || undefined;
    const allowHfFallback = Boolean(body?.allowHfFallback);
    const forceHfFallback = Boolean(body?.forceHfFallback);

    if (!forceHfFallback && (!apiToken || !accountId)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Identifiants Cloudflare Workers AI absents (CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID).',
        },
        { status: 502 }
      );
    }

    const fullBodyPhotoUrl = String(body?.fullBodyPhotoUrl || '').trim();
    if (!isAllowedImageUrl(fullBodyPhotoUrl)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Photo plein pied absente ou invalide. Ajoutez-la d’abord dans Paramètres.',
        },
        { status: 400 }
      );
    }

    const rawGarments: Array<{
      role: 'haut' | 'bas' | 'chaussures';
      url: string;
      description?: string;
    }> = [];

    if (body?.haut?.url && isAllowedImageUrl(body.haut.url)) {
      rawGarments.push({
        role: 'haut',
        url: String(body.haut.url),
        description: body.haut.description ? String(body.haut.description).slice(0, 240) : undefined,
      });
    }
    if (body?.bas?.url && isAllowedImageUrl(body.bas.url)) {
      rawGarments.push({
        role: 'bas',
        url: String(body.bas.url),
        description: body.bas.description ? String(body.bas.description).slice(0, 240) : undefined,
      });
    }
    if (body?.chaussures?.url && isAllowedImageUrl(body.chaussures.url)) {
      rawGarments.push({
        role: 'chaussures',
        url: String(body.chaussures.url),
        description: body.chaussures.description
          ? String(body.chaussures.description).slice(0, 240)
          : undefined,
      });
    }

    if (rawGarments.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Sélectionnez au moins un vêtement (haut, bas ou chaussures) de votre dressing.',
        },
        { status: 400 }
      );
    }

    // Plafond Cloudflare : 4 images max
    // - Avec photo de près (recommandé visage) : 0 = corps, 1 = visage gros plan, 2..3 = max 2 vêtements (chaussures en texte si les 3 sont choisis)
    // - Sans photo de près : 0 = corps, 1..3 = jusqu'à 3 vêtements
    const closeupPhotoUrl = String(body?.closeupPhotoUrl || '').trim();
    const useCloseupFace = Boolean(closeupPhotoUrl && isAllowedImageUrl(closeupPhotoUrl));
    const maxGarmentPhotos = useCloseupFace ? 2 : 3;
    const selectedGarments = rawGarments.slice(0, maxGarmentPhotos);
    const overflowShoes =
      useCloseupFace && rawGarments.length > maxGarmentPhotos
        ? rawGarments.find((g, idx) => idx >= maxGarmentPhotos && g.role === 'chaussures')
        : undefined;

    const hfOnlyRole: 'haut' | 'bas' | undefined =
      body?.hfOnlyRole === 'haut' || body?.hfOnlyRole === 'bas'
        ? body.hfOnlyRole
        : undefined;

    const runHfFallbackResponse = async () => {
      try {
        // Pour le repli HF (Leffa/IDM-VTON), pas de plafond 512px : 1024px préserve mieux le visage et les textures
        const hfPersonImg = await fetchForFluxInput(fullBodyPhotoUrl, 'photo utilisateur', true, 1024);
        const hasHaut = rawGarments.some((g) => g.role === 'haut');
        const hasBas = rawGarments.some((g) => g.role === 'bas');
        // Si haut + bas sont tous deux demandés sans hfOnlyRole, on traite d'abord le haut seul
        // afin d'offrir un budget serveur complet (60 s) à chaque passe lorsque le client enchaîne le bas.
        const effectiveOnlyRole: 'haut' | 'bas' | undefined =
          hfOnlyRole ?? (hasHaut && hasBas ? 'haut' : undefined);
        const targetGarments = effectiveOnlyRole
          ? rawGarments.filter((g) => g.role === effectiveOnlyRole)
          : rawGarments;

        const hfGarmentBlobs = await Promise.all(
          targetGarments.map(async (g) => {
            const fetched = await fetchForFluxInput(g.url, g.role, true, 1024);
            return {
              role: g.role,
              description: g.description,
              buffer: fetched.buffer,
              mimeType: fetched.mimeType,
            };
          })
        );
        const remainingMs = Math.max(15000, 56000 - (Date.now() - startedAt));
        const hfRes = await runHuggingFaceVtonFallback({
          person: hfPersonImg,
          garments: hfGarmentBlobs,
          hfToken,
          maxBudgetMs: remainingMs,
          onlyRole: effectiveOnlyRole,
        });
        const pendingHfRole =
          !hfOnlyRole && hasHaut && hasBas && hfRes.appliedRoles.includes('haut') && !hfRes.appliedRoles.includes('bas')
            ? hfRes.modelUsed.includes('Leffa')
              ? 'bas'
              : undefined
            : undefined;
        const combinedWarning = [
          hfRes.warningNote,
          !hfOnlyRole && hasBas && hfRes.modelUsed.includes('IDM-VTON')
            ? 'IDM-VTON ne gère que le haut (bas non appliqué).'
            : '',
          !hfOnlyRole && rawGarments.some((g) => g.role === 'chaussures')
            ? 'Les chaussures ne sont pas couvertes par le repli HF gratuit.'
            : '',
        ]
          .filter(Boolean)
          .join(' ') || undefined;

        return NextResponse.json({
          success: true,
          imageDataUri: hfRes.imageDataUri,
          modelUsed: hfRes.modelUsed,
          usedFallbackProvider: 'hf-zerogpu',
          appliedRoles: hfRes.appliedRoles,
          pendingHfRole,
          hfWarning: combinedWarning,
          usedCloseupFace: false,
          usedImagesCount: 1 + hfRes.appliedRoles.length,
          durationMs: Date.now() - startedAt,
        });
      } catch (hfErr: any) {
        return NextResponse.json(
          {
            success: false,
            code: 'HF_FALLBACK_FAILED',
            error: hfErr?.message || 'Le repli gratuit Hugging Face a échoué.',
            durationMs: Date.now() - startedAt,
          },
          { status: 502 }
        );
      }
    };

    if (forceHfFallback) {
      return await runHfFallbackResponse();
    }

    const personImg = await fetchForFluxInput(fullBodyPhotoUrl, 'photo utilisateur', false);
    const faceImg = useCloseupFace
      ? await fetchForFluxInput(closeupPhotoUrl, 'photo de près visage', true)
      : null;
    const garmentImgs = await Promise.all(
      selectedGarments.map((g) => fetchForFluxInput(g.url, g.role, true))
    );

    const firstGarmentIndex = faceImg ? 2 : 1;
    const slots: TryOnPromptSlot[] = selectedGarments.map((g, idx) => ({
      inputIndex: firstGarmentIndex + idx,
      role: g.role,
      description: g.description,
    }));

    const promptUsed = buildVirtualTryOnPrompt({
      gender: body?.gender === 'Femme' ? 'Femme' : 'Homme',
      dayPace: body?.dayPace === 'Weekend' ? 'Weekend' : 'Semaine',
      occasion: body?.occasion ? String(body.occasion) : undefined,
      weatherLabel: body?.weatherLabel ? String(body.weatherLabel) : undefined,
      heightCm: body?.heightCm !== undefined ? Number(body.heightCm) : undefined,
      weightKg: body?.weightKg !== undefined ? Number(body.weightKg) : undefined,
      slots,
      faceInputIndex: faceImg ? 1 : undefined,
      extraShoeDescription: overflowShoes?.description,
      accessoryNote: body?.accessoryNote ? String(body.accessoryNote).slice(0, 120) : undefined,
    });

    const modelsToTry =
      body?.qualityMode === 'max_fidelity' ? CF_TRYON_MODELS_FIDELITY : CF_TRYON_MODELS_FAST;
    const failures: string[] = [];

    for (const modelCfg of modelsToTry) {
      try {
        const form = new FormData();
        form.append('prompt', promptUsed);
        // Format portrait 3:4 adapté au cadrage plein pied (tête aux pieds)
        form.append('width', '768');
        form.append('height', '1024');
        if (modelCfg.isDev) {
          form.append('steps', String(modelCfg.steps));
        }

        const personExt = personImg.mimeType.includes('jpeg') ? 'jpg' : 'png';
        form.append(
          'input_image_0',
          new Blob([new Uint8Array(personImg.buffer)], {
            type: personImg.mimeType.startsWith('image/') ? personImg.mimeType : 'image/png',
          }),
          `person.${personExt}`
        );

        if (faceImg) {
          const faceExt = faceImg.mimeType.includes('jpeg') ? 'jpg' : 'png';
          form.append(
            'input_image_1',
            new Blob([new Uint8Array(faceImg.buffer)], {
              type: faceImg.mimeType.startsWith('image/') ? faceImg.mimeType : 'image/png',
            }),
            `face.${faceExt}`
          );
        }

        garmentImgs.forEach((gImg, idx) => {
          const ext = gImg.mimeType.includes('jpeg') ? 'jpg' : 'png';
          form.append(
            `input_image_${firstGarmentIndex + idx}`,
            new Blob([new Uint8Array(gImg.buffer)], {
              type: gImg.mimeType.startsWith('image/') ? gImg.mimeType : 'image/png',
            }),
            `garment_${idx + 1}.${ext}`
          );
        });

        const res = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelCfg.id}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiToken}`,
            },
            body: form,
            signal: AbortSignal.timeout(48000),
          }
        );

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          if (isCloudflareDailyQuotaError(res.status, errText)) {
            console.warn(`[VirtualTryOn] Quota quotidien Cloudflare épuisé (${modelCfg.id})`);
            if (allowHfFallback) {
              console.info('[VirtualTryOn] Repli opt-in activé vers Hugging Face ZeroGPU (Leffa / IDM-VTON)');
              return await runHfFallbackResponse();
            }
            return NextResponse.json(
              {
                success: false,
                code: 'CF_DAILY_QUOTA_EXHAUSTED',
                hfFallbackAvailable: true,
                error:
                  'Quota gratuit Cloudflare AI épuisé pour aujourd’hui (10 000 neurones). Réinitialisation à 01h00 (heure de Tunis) — ou utilisez le repli gratuit Hugging Face (Leffa / IDM-VTON).',
                durationMs: Date.now() - startedAt,
              },
              { status: 429 }
            );
          }
          failures.push(`${modelCfg.id}: HTTP ${res.status}`);
          console.warn(`[VirtualTryOn] ${modelCfg.id} HTTP ${res.status}:`, errText.slice(0, 220));
          continue;
        }

        const imageDataUri = await extractGeneratedImageDataUri(res);
        // Aucune sauvegarde serveur/Cloudinary : renvoyé uniquement au client (IndexedDB local)
        return NextResponse.json({
          success: true,
          imageDataUri,
          modelUsed: modelCfg.id,
          usedCloseupFace: Boolean(faceImg),
          usedImagesCount: 1 + (faceImg ? 1 : 0) + garmentImgs.length,
          durationMs: Date.now() - startedAt,
        });
      } catch (err: any) {
        failures.push(`${modelCfg.id}: ${err?.message || 'network_error'}`);
        console.warn(`[VirtualTryOn] ${modelCfg.id} exception:`, err?.message);
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: `Impossible de générer l'essayage virtuel (${failures.join(' | ')}).`,
        durationMs: Date.now() - startedAt,
      },
      { status: 502 }
    );
  } catch (err: any) {
    console.error('[VirtualTryOn] Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Erreur inattendue durant l’essayage virtuel.',
        durationMs: Date.now() - startedAt,
      },
      { status: 500 }
    );
  }
}
