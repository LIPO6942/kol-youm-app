import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 30;

const CF_HERO_MODELS = [
  { id: '@cf/black-forest-labs/flux-1-schnell', isSchnell: true },
  { id: '@cf/black-forest-labs/flux-2-klein-4b', isSchnell: false },
] as const;

async function extractImageDataUri(response: Response): Promise<string> {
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

function firstSentence(text: string, maxLen = 190): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const match = clean.match(/^.{20,220}?[.!?](?:\s|$)/);
  const picked = match ? match[0].trim() : clean;
  return picked.length > maxLen ? `${picked.slice(0, maxLen).trim()}...` : picked;
}

export async function POST(request: Request) {
  try {
    const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    if (!apiToken || !accountId) {
      return NextResponse.json(
        { success: false, error: 'Identifiants Cloudflare Workers AI absents.' },
        { status: 502 }
      );
    }

    const body = await request.json();
    const storyTitle = String(body?.storyTitle || '').trim().slice(0, 120);
    const heroSearchTerm = String(body?.heroSearchTerm || '').trim().slice(0, 120);
    const theme = String(body?.theme || '').trim().slice(0, 120);
    const storyContext = firstSentence(String(body?.storyContext || ''), 210);

    if (!storyTitle && !heroSearchTerm && !storyContext) {
      return NextResponse.json(
        { success: false, error: 'Contexte de capsule insuffisant.' },
        { status: 400 }
      );
    }

    const subjectAnchor = [heroSearchTerm, storyTitle].filter(Boolean).join(' — ');
    const prompt = [
      'Cinematic wide-angle editorial illustration and atmospheric photograph inspired directly by this real cultural/historical story:',
      subjectAnchor ? `Main subject: ${subjectAnchor}.` : '',
      theme ? `Mood/theme: ${theme}.` : '',
      storyContext ? `Scene detail: ${storyContext}.` : '',
      'Rich natural lighting, authentic era-appropriate architecture, landscapes, or objects, refined magazine cover composition, shallow depth of field, ultra-clean visual storytelling, high contrast, vivid realistic colors.',
      'STRICTLY NO text, NO letters, NO words, NO title, NO captions, NO numbers, NO logo, NO watermark, NO neon brain, NO UI overlay, NO collage, NO split screen.',
    ]
      .filter(Boolean)
      .join(' ');

    const failures: string[] = [];

    for (const modelCfg of CF_HERO_MODELS) {
      try {
        const payload = modelCfg.isSchnell ? { prompt, steps: 4 } : { prompt };
        const res = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelCfg.id}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(22000),
          }
        );

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          failures.push(`${modelCfg.id}: HTTP ${res.status} ${errText.slice(0, 100)}`);
          continue;
        }

        const imageDataUri = await extractImageDataUri(res);
        return NextResponse.json({
          success: true,
          imageDataUri,
          modelUsed: modelCfg.id,
        });
      } catch (err: any) {
        failures.push(`${modelCfg.id}: ${err?.message || 'error'}`);
      }
    }

    return NextResponse.json(
      { success: false, error: `Échec génération bannière 5amem (${failures.join(' | ')}).` },
      { status: 502 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erreur inattendue bannière 5amem.' },
      { status: 500 }
    );
  }
}
