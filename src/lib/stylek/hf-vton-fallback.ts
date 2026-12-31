/**
 * Client REST Gradio (zéro dépendance npm) vers les Spaces Hugging Face ZeroGPU
 * dédiés à l'essayage virtuel (Virtual Try-On), utilisé UNIQUEMENT en repli opt-in
 * lorsque le quota gratuit Cloudflare Workers AI (10 000 neurones/jour) est épuisé.
 *
 * Ordre de priorité :
 *   1. franciszzj/Leffa  (supporte upper_body + lower_body, préserve le visage de la photo source)
 *   2. yisol/IDM-VTON    (supporte upper_body uniquement, excellente fidélité de texture)
 *
 * Confidentialité : aucune photo utilisateur ni résultat n'est stocké côté Kol-Youm/Cloudinary.
 */

export interface HfVtonImageBlob {
  buffer: Buffer;
  mimeType: string;
}

export interface HfVtonGarment extends HfVtonImageBlob {
  role: 'haut' | 'bas' | 'chaussures';
  description?: string;
}

export interface HfVtonFallbackResult {
  imageDataUri: string;
  modelUsed: string;
  appliedRoles: Array<'haut' | 'bas'>;
  warningNote?: string;
  triedSpaces: string[];
}

interface GradioFileData {
  path: string;
  url: string;
  orig_name: string;
  size: number;
  mime_type: string;
  meta: { _type: 'gradio.FileData' };
}

const LEFFA_BASE = 'https://franciszzj-leffa.hf.space';
const IDM_VTON_BASE = 'https://yisol-idm-vton.hf.space';

function buildAuthHeaders(hfToken?: string): Record<string, string> {
  return hfToken ? { Authorization: `Bearer ${hfToken}` } : {};
}

function isZeroGpuQuotaError(message: string): boolean {
  const lower = String(message || '').toLowerCase();
  return (
    lower.includes('gpu quota') ||
    lower.includes('zerogpu') ||
    lower.includes('exceeded your') ||
    lower.includes('rate limit')
  );
}

function createTimeoutSignal(ms: number): AbortSignal {
  return AbortSignal.timeout(Math.max(1500, Math.floor(ms)));
}

async function resolveGradioApiPrefix(
  baseUrl: string,
  hfToken: string | undefined,
  timeoutMs: number
): Promise<{ prefix: '/gradio_api' | ''; info: any }> {
  const headers = buildAuthHeaders(hfToken);
  for (const prefix of ['/gradio_api', ''] as const) {
    try {
      const res = await fetch(`${baseUrl}${prefix}/info`, {
        method: 'GET',
        headers,
        signal: createTimeoutSignal(Math.min(timeoutMs, 8000)),
      });
      if (res.ok) {
        const info = await res.json().catch(() => null);
        if (info && typeof info === 'object') {
          return { prefix, info };
        }
      }
    } catch {
      // Essaie le préfixe suivant
    }
  }
  return { prefix: '/gradio_api', info: null };
}

function getEndpointParamCount(info: any, endpointName: string): number | null {
  const endpoints = info?.named_endpoints;
  if (!endpoints || typeof endpoints !== 'object') return null;
  const entry = endpoints[`/${endpointName}`] || endpoints[endpointName];
  if (!entry || !Array.isArray(entry.parameters)) return null;
  return entry.parameters.length;
}

async function uploadFileToGradio(
  baseUrl: string,
  prefix: '/gradio_api' | '',
  img: HfVtonImageBlob,
  filename: string,
  hfToken: string | undefined,
  timeoutMs: number
): Promise<GradioFileData> {
  const form = new FormData();
  const safeMime = img.mimeType.startsWith('image/') ? img.mimeType : 'image/png';
  form.append(
    'files',
    new Blob([new Uint8Array(img.buffer)], { type: safeMime }),
    filename
  );

  const res = await fetch(`${baseUrl}${prefix}/upload`, {
    method: 'POST',
    headers: buildAuthHeaders(hfToken),
    body: form,
    signal: createTimeoutSignal(timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Upload Gradio HTTP ${res.status}: ${errText.slice(0, 120)}`);
  }

  const uploaded = await res.json();
  const serverPath = Array.isArray(uploaded)
    ? uploaded[0]
    : Array.isArray(uploaded?.paths)
      ? uploaded.paths[0]
      : null;

  if (typeof serverPath !== 'string' || !serverPath) {
    throw new Error('Réponse upload Gradio invalide.');
  }

  return {
    path: serverPath,
    url: `${baseUrl}${prefix}/file=${serverPath}`,
    orig_name: filename,
    size: img.buffer.byteLength,
    mime_type: safeMime,
    meta: { _type: 'gradio.FileData' },
  };
}

function extractSseErrorMessage(payload: string): string {
  const trimmed = payload.trim();
  if (!trimmed || trimmed === 'null') return 'Erreur inconnue du Space Gradio.';
  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed === 'string') return parsed;
    if (typeof parsed?.error === 'string') return parsed.error;
    if (typeof parsed?.message === 'string') return parsed.message;
  } catch {
    // Texte brut
  }
  return trimmed.slice(0, 180);
}

async function callGradioEndpoint(
  baseUrl: string,
  prefix: '/gradio_api' | '',
  apiName: string,
  data: any[],
  hfToken: string | undefined,
  timeoutMs: number
): Promise<any[]> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...buildAuthHeaders(hfToken),
  };

  const enqueueRes = await fetch(`${baseUrl}${prefix}/call/${apiName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ data }),
    signal: createTimeoutSignal(Math.min(timeoutMs, 12000)),
  });

  if (!enqueueRes.ok) {
    const errText = await enqueueRes.text().catch(() => '');
    throw new Error(`Appel Gradio ${apiName} HTTP ${enqueueRes.status}: ${errText.slice(0, 140)}`);
  }

  const enqueueJson: any = await enqueueRes.json();
  const eventId = enqueueJson?.event_id;
  if (typeof eventId !== 'string' || !eventId) {
    throw new Error(`event_id manquant pour ${apiName}.`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(2000, timeoutMs));

  try {
    const sseRes = await fetch(`${baseUrl}${prefix}/call/${apiName}/${eventId}`, {
      method: 'GET',
      headers: {
        Accept: 'text/event-stream',
        ...buildAuthHeaders(hfToken),
      },
      signal: controller.signal,
    });

    if (!sseRes.ok || !sseRes.body) {
      const errText = await sseRes.text().catch(() => '');
      throw new Error(`Flux SSE ${apiName} HTTP ${sseRes.status}: ${errText.slice(0, 140)}`);
    }

    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let currentEvent = '';
    let currentDataLines: string[] = [];

    const flushEvent = (): { done: boolean; output?: any[] } => {
      if (!currentEvent && currentDataLines.length === 0) return { done: false };
      const payload = currentDataLines.join('\n');
      const evt = currentEvent;
      currentEvent = '';
      currentDataLines = [];

      if (evt === 'complete') {
        const parsed = JSON.parse(payload);
        return { done: true, output: Array.isArray(parsed) ? parsed : [parsed] };
      }
      if (evt === 'error') {
        throw new Error(extractSseErrorMessage(payload));
      }
      return { done: false };
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newlineIdx: number;
      while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
        const rawLine = buffer.slice(0, newlineIdx).replace(/\r$/, '');
        buffer = buffer.slice(newlineIdx + 1);

        if (rawLine === '') {
          const flushed = flushEvent();
          if (flushed.done && flushed.output) {
            await reader.cancel().catch(() => {});
            return flushed.output;
          }
          continue;
        }
        if (rawLine.startsWith('event:')) {
          currentEvent = rawLine.slice(6).trim();
        } else if (rawLine.startsWith('data:')) {
          currentDataLines.push(rawLine.slice(5).trimStart());
        }
      }
    }

    const finalFlush = flushEvent();
    if (finalFlush.done && finalFlush.output) {
      return finalFlush.output;
    }
    throw new Error(`Flux SSE ${apiName} terminé sans résultat.`);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGradioOutputImage(
  output: any[],
  baseUrl: string,
  prefix: '/gradio_api' | '',
  hfToken: string | undefined,
  timeoutMs: number
): Promise<HfVtonImageBlob> {
  const first = output?.[0];
  let candidateUrl = '';
  let fallbackUrl = '';

  if (typeof first === 'string') {
    if (first.startsWith('data:image/')) {
      const match = first.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        return { buffer: Buffer.from(match[2], 'base64'), mimeType: match[1] };
      }
    }
    candidateUrl = first.startsWith('https://') ? first : `${baseUrl}${prefix}/file=${first}`;
  } else if (first && typeof first === 'object') {
    if (typeof first.url === 'string' && first.url.startsWith('https://')) {
      candidateUrl = first.url;
    }
    if (typeof first.path === 'string' && first.path) {
      const built = `${baseUrl}${prefix}/file=${first.path}`;
      if (!candidateUrl) {
        candidateUrl = built;
      } else if (built !== candidateUrl) {
        fallbackUrl = built;
      }
    }
  }

  if (!candidateUrl) {
    throw new Error('Aucune image retournée par le Space Gradio.');
  }

  const urls = [candidateUrl, ...(fallbackUrl ? [fallbackUrl] : [])];
  for (const target of urls) {
    try {
      const isHfHost = target.includes('.hf.space') || target.includes('huggingface.co');
      const res = await fetch(target, {
        headers: isHfHost ? buildAuthHeaders(hfToken) : undefined,
        signal: createTimeoutSignal(Math.min(timeoutMs, 10000)),
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength < 500) continue;
      const mimeType = res.headers.get('content-type') || 'image/png';
      return { buffer: buf, mimeType: mimeType.startsWith('image/') ? mimeType : 'image/png' };
    } catch {
      // Essaie l'URL suivante
    }
  }

  throw new Error('Impossible de télécharger l’image générée par le Space HF.');
}

async function runLeffaPass(params: {
  person: HfVtonImageBlob;
  garment: HfVtonGarment;
  hfToken?: string;
  timeoutMs: number;
}): Promise<HfVtonImageBlob> {
  const started = Date.now();
  const remaining = () => Math.max(1500, params.timeoutMs - (Date.now() - started));

  const { prefix, info } = await resolveGradioApiPrefix(LEFFA_BASE, params.hfToken, remaining());
  const personExt = params.person.mimeType.includes('jpeg') ? 'jpg' : 'png';
  const garmentExt = params.garment.mimeType.includes('jpeg') ? 'jpg' : 'png';

  const [personFile, garmentFile] = await Promise.all([
    uploadFileToGradio(LEFFA_BASE, prefix, params.person, `person.${personExt}`, params.hfToken, remaining()),
    uploadFileToGradio(LEFFA_BASE, prefix, params.garment, `garment.${garmentExt}`, params.hfToken, remaining()),
  ]);

  const isLower = params.garment.role === 'bas';
  // VITON-HD supporte upper_body uniquement ; dress_code prend en charge upper_body et lower_body
  const vtModelType = isLower ? 'dress_code' : 'viton_hd';
  const vtGarmentType = isLower ? 'lower_body' : 'upper_body';

  const payload: any[] = [
    personFile,
    garmentFile,
    true, // ref_acceleration (+30% vitesse, réduit le risque de timeout)
    25, // step (bon compromis netteté / temps sur ZeroGPU)
    2.5, // scale
    42, // seed
    vtModelType,
    vtGarmentType,
    false, // vt_repaint
  ];

  const paramCount = getEndpointParamCount(info, 'leffa_predict_vt');
  if (paramCount !== null && paramCount >= 10) {
    payload.push(true); // preprocess_garment
  }

  const output = await callGradioEndpoint(
    LEFFA_BASE,
    prefix,
    'leffa_predict_vt',
    payload,
    params.hfToken,
    remaining()
  );

  return fetchGradioOutputImage(output, LEFFA_BASE, prefix, params.hfToken, remaining());
}

async function runIdmVtonPass(params: {
  person: HfVtonImageBlob;
  garment: HfVtonGarment;
  hfToken?: string;
  timeoutMs: number;
}): Promise<HfVtonImageBlob> {
  const started = Date.now();
  const remaining = () => Math.max(1500, params.timeoutMs - (Date.now() - started));

  const { prefix } = await resolveGradioApiPrefix(IDM_VTON_BASE, params.hfToken, remaining());
  const personExt = params.person.mimeType.includes('jpeg') ? 'jpg' : 'png';
  const garmentExt = params.garment.mimeType.includes('jpeg') ? 'jpg' : 'png';

  const [personFile, garmentFile] = await Promise.all([
    uploadFileToGradio(IDM_VTON_BASE, prefix, params.person, `person.${personExt}`, params.hfToken, remaining()),
    uploadFileToGradio(IDM_VTON_BASE, prefix, params.garment, `garment.${garmentExt}`, params.hfToken, remaining()),
  ]);

  const garmentDes =
    params.garment.description?.trim().slice(0, 140) || 'a well-fitted stylish garment top';

  const payload: any[] = [
    {
      background: personFile,
      layers: [],
      composite: null,
    },
    garmentFile,
    garmentDes,
    true, // is_checked (auto-mask)
    false, // is_checked_crop
    30, // denoise_steps
    42, // seed
  ];

  const output = await callGradioEndpoint(
    IDM_VTON_BASE,
    prefix,
    'tryon',
    payload,
    params.hfToken,
    remaining()
  );

  return fetchGradioOutputImage(output, IDM_VTON_BASE, prefix, params.hfToken, remaining());
}

/**
 * Exécute la chaîne de repli gratuite Hugging Face Spaces ZeroGPU :
 *   franciszzj/Leffa (haut + bas) → yisol/IDM-VTON (haut uniquement).
 */
export async function runHuggingFaceVtonFallback(params: {
  person: HfVtonImageBlob;
  garments: HfVtonGarment[];
  hfToken?: string;
  maxBudgetMs?: number;
  onlyRole?: 'haut' | 'bas';
}): Promise<HfVtonFallbackResult> {
  const startedAt = Date.now();
  const maxBudgetMs = params.maxBudgetMs ?? 52000;
  const remainingMs = () => Math.max(0, maxBudgetMs - (Date.now() - startedAt));

  const haut = params.garments.find((g) => g.role === 'haut');
  const bas = params.garments.find((g) => g.role === 'bas');
  const hasShoes = params.garments.some((g) => g.role === 'chaussures');

  const passes: HfVtonGarment[] = params.onlyRole
    ? (params.garments.filter((g) => g.role === params.onlyRole) as HfVtonGarment[])
    : ([haut, bas].filter(Boolean) as HfVtonGarment[]);
  if (passes.length === 0) {
    throw new Error(
      params.onlyRole === 'bas'
        ? 'Aucun pantalon/bas sélectionné pour le repli Hugging Face.'
        : 'Le repli gratuit Hugging Face (Leffa / IDM-VTON) prend en charge les hauts et les pantalons, mais pas les chaussures seules.'
    );
  }

  const triedSpaces: string[] = [];
  const errors: string[] = [];

  // 1. Tentative principale : franciszzj/Leffa (enchaîne haut puis bas si demandés ensemble)
  try {
    triedSpaces.push('franciszzj/Leffa');
    let currentPerson = params.person;
    const appliedRoles: Array<'haut' | 'bas'> = [];
    const notes: string[] = [];

    for (let i = 0; i < passes.length; i++) {
      const g = passes[i];
      if (i > 0 && remainingMs() < 16000) {
        notes.push(
          `${g.role === 'bas' ? 'Le bas' : 'La 2e pièce'} n’a pas pu être enchaîné (délai serveur court).`
        );
        break;
      }
      const perPassBudget = i === 0 && passes.length > 1 ? Math.min(28000, remainingMs()) : remainingMs();
      try {
        currentPerson = await runLeffaPass({
          person: currentPerson,
          garment: g,
          hfToken: params.hfToken,
          timeoutMs: perPassBudget,
        });
        appliedRoles.push(g.role as 'haut' | 'bas');
      } catch (passErr: any) {
        if (appliedRoles.length > 0) {
          const reasonRaw = String(passErr?.message || 'erreur inconnue').replace(/\s+/g, ' ').trim();
          const shortReason = isZeroGpuQuotaError(reasonRaw)
            ? 'quota ZeroGPU saturé'
            : reasonRaw.length > 90
              ? `${reasonRaw.slice(0, 87)}…`
              : reasonRaw;
          notes.push(
            `${g.role === 'bas' ? 'Bas' : 'Pièce suivante'} ignoré (${shortReason}).`
          );
          break;
        }
        throw passErr;
      }
    }

    if (appliedRoles.length > 0) {
      if (hasShoes && !params.onlyRole) {
        notes.push('Les chaussures ne sont pas couvertes par le repli HF gratuit.');
      }
      return {
        imageDataUri: `data:${currentPerson.mimeType};base64,${currentPerson.buffer.toString('base64')}`,
        modelUsed: 'hf-space/franciszzj/Leffa',
        appliedRoles,
        warningNote: notes.length > 0 ? notes.join(' ') : undefined,
        triedSpaces,
      };
    }
  } catch (err: any) {
    const msg = String(err?.message || 'erreur').replace(/\s+/g, ' ').trim();
    errors.push(`Leffa: ${isZeroGpuQuotaError(msg) ? 'quota ZeroGPU saturé' : msg.slice(0, 110)}`);
    console.warn('[VirtualTryOn HF] Leffa échoué:', msg);
  }

  // 2. Tentative secondaire : yisol/IDM-VTON (haut uniquement)
  if (haut && params.onlyRole !== 'bas' && remainingMs() >= 12000) {
    try {
      triedSpaces.push('yisol/IDM-VTON');
      const result = await runIdmVtonPass({
        person: params.person,
        garment: haut,
        hfToken: params.hfToken,
        timeoutMs: remainingMs(),
      });
      const notes: string[] = [];
      if (bas && !params.onlyRole) notes.push('IDM-VTON ne gère que le haut (bas non appliqué).');
      if (hasShoes && !params.onlyRole) notes.push('Les chaussures ne sont pas couvertes par le repli HF gratuit.');
      return {
        imageDataUri: `data:${result.mimeType};base64,${result.buffer.toString('base64')}`,
        modelUsed: 'hf-space/yisol/IDM-VTON',
        appliedRoles: ['haut'],
        warningNote: notes.length > 0 ? notes.join(' ') : undefined,
        triedSpaces,
      };
    } catch (err: any) {
      const msg = String(err?.message || 'erreur').replace(/\s+/g, ' ').trim();
      errors.push(`IDM-VTON: ${isZeroGpuQuotaError(msg) ? 'quota ZeroGPU saturé' : msg.slice(0, 110)}`);
      console.warn('[VirtualTryOn HF] IDM-VTON échoué:', msg);
    }
  } else if ((!haut || params.onlyRole === 'bas') && errors.length > 0) {
    errors.push('IDM-VTON ignoré (ne supporte que le haut).');
  }

  const quotaHint = errors.some((e) => e.toLowerCase().includes('quota'))
    ? ' Ajoutez un token gratuit HF_TOKEN (ou HUGGINGFACE_API_KEY) sur Vercel pour augmenter votre quota ZeroGPU.'
    : '';

  throw new Error(
    `Le repli gratuit Hugging Face est temporairement indisponible (${errors.join(' | ')}).${quotaHint}`
  );
}
