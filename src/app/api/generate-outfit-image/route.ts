import { NextResponse } from 'next/server';
import { buildSilhouettePromptDescriptor } from '@/lib/stylek/body-profile';

export const runtime = 'nodejs';

/**
 * Modèles Cloudflare Workers AI pour la génération d'images.
 * Stable Diffusion XL Lightning a été retiré le 20 novembre 2026 par Cloudflare (code 410 Gone).
 * Migration vers FLUX.1 Schnell (état de l'art, ultra-rapide) avec plusieurs modèles de repli.
 */
interface CloudflareImageModel {
    id: string;
    buildPayload: (prompt: string, negativePrompt?: string) => Record<string, any>;
}

const CLOUDFLARE_MODELS: CloudflareImageModel[] = [
    // 1. FLUX.1 Schnell : Nouveau standard Cloudflare Workers AI (12B, 4 steps, ultra-rapide et net)
    {
        id: '@cf/black-forest-labs/flux-1-schnell',
        buildPayload: (prompt: string) => ({
            prompt,
            steps: 4,
        }),
    },
    // 2. FLUX.2 Klein 4B : Modèle léger et réactif pour la génération temps réel
    {
        id: '@cf/black-forest-labs/flux-2-klein-4b',
        buildPayload: (prompt: string) => ({
            prompt,
        }),
    },
    // 3. Leonardo Lucid Origin : Spécialisé design produit et packshots nets
    {
        id: '@cf/leonardo/lucid-origin',
        buildPayload: (prompt: string) => ({
            prompt,
        }),
    },
    // 4. Stable Diffusion XL Base 1.0 : Repli diffusion traditionnel
    {
        id: '@cf/stabilityai/stable-diffusion-xl-base-1.0',
        buildPayload: (prompt: string, negativePrompt?: string) => ({
            prompt,
            negative_prompt: negativePrompt || undefined,
            num_steps: 20,
        }),
    },
];

/**
 * Extraction universelle du Data URI d'image depuis la réponse Cloudflare.
 * Gère à la fois les réponses JSON (result.image en Base64) et les flux binaires bruts.
 */
async function extractImageDataUri(response: Response): Promise<string> {
    const contentType = response.headers.get('content-type') || '';

    // Format standard Workers AI (FLUX, Leonardo, SDXL) : JSON { result: { image: "<base64>" } }
    if (contentType.includes('application/json')) {
        const data = await response.json();
        const base64 = data?.result?.image || data?.image || data?.result;
        if (typeof base64 === 'string' && base64.length > 100) {
            if (base64.startsWith('data:image/')) {
                return base64;
            }
            return `data:image/jpeg;base64,${base64}`;
        }
        throw new Error('Réponse JSON Cloudflare sans image Base64 valide');
    }

    // Format flux binaire brut
    const imageBuffer = await response.arrayBuffer();
    if (imageBuffer.byteLength > 200) {
        const base64 = Buffer.from(imageBuffer).toString('base64');
        const mime = contentType.startsWith('image/') ? contentType : 'image/png';
        return `data:${mime};base64,${base64}`;
    }

    throw new Error('Flux d\'image binaire vide ou corrompu');
}

export async function POST(request: Request) {
    try {
        const { prompt, gender, category, occasion, dayPace, weatherLabel, heightCm, weightKg } = await request.json();
        const apiToken = process.env.CLOUDFLARE_API_TOKEN;
        const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

        // Amélioration ciblée du prompt selon la catégorie, l'occasion (travail vs weekend) et la météo
        const cat = category?.toLowerCase() || '';
        const occLower = String(occasion || '').toLowerCase();
        const weatherLower = String(weatherLabel || '').toLowerCase();
        const isWorkdaySmart =
            dayPace === 'Semaine' ||
            occLower.includes('posé chic') ||
            occLower.includes('pose chic') ||
            occLower.includes('professionnel') ||
            occLower.includes('bureau') ||
            occLower.includes('travail') ||
            occLower.includes('chic');
        const isCloudyOrRain =
            weatherLower.includes('nuage') ||
            weatherLower.includes('couvert') ||
            weatherLower.includes('pluie') ||
            weatherLower.includes('averse') ||
            weatherLower.includes('orage');
        let focusInstruction = 'one single clothing item, professional studio shot, isolated on pure white background';
        let negativePrompt = "multiple items, collage, grid, many objects, collection, rack, shelf, store, blurry, watermark, text, human body, face, head, feet, hands, model, split view, triptych, two objects";
        let enhancedPrompt = '';

        if (cat.includes('model') || cat.includes('full')) {
            const silhouetteCue = buildSilhouettePromptDescriptor({
                gender: gender === 'Femme' ? 'Femme' : 'Homme',
                heightCm,
                weightKg,
            });
            const bodyClause = silhouetteCue ? ` with a ${silhouetteCue}` : '';
            const modelSubject = gender === 'Femme'
                ? `Full-length fashion editorial photograph of an elegant stylish woman model${bodyClause}`
                : `Full-length fashion editorial photograph of a well-groomed stylish man model${bodyClause}`;
            const sceneSetting = isWorkdaySmart
                ? isCloudyOrRain
                    ? 'standing outdoors in a refined modern city business street with classic stone architecture under soft diffused natural overcast daylight'
                    : 'standing outdoors on a clean upscale modern city avenue near office architecture in crisp natural morning daylight'
                : isCloudyOrRain
                    ? 'standing outdoors in a stylish urban neighborhood street under soft diffused daylight'
                    : 'standing outdoors on a scenic sunlit Mediterranean promenade in natural daylight';
            const fitDiscipline = isWorkdaySmart
                ? 'wearing tailored, neat, well-fitted office-appropriate smart-casual clothes with crisp collar and clean silhouette'
                : 'wearing crisp, well-fitted clothes';
            focusInstruction = `${modelSubject} ${sceneSetting}, full shot head to toe, authentic realistic photography, refined lookbook editorial style, ${fitDiscipline}`;
            enhancedPrompt = `${focusInstruction}, exact outfit: ${prompt}. Sharp focus, natural realistic colors, 8k resolution, highly detailed realistic fabric textures`;
            negativePrompt = isWorkdaySmart
                ? "beach, seaside, boardwalk, palm trees, resort wear, vacation outfit, oversized undershirt, deep scoop neck, deep v-neck, sloppy loose tunic, tank top, bathrobe, pajamas, slippers, cartoon, 3d render, anime, illustration, deformed body, extra limbs, bad anatomy, distorted face, cropped head, cropped feet, blurry, low resolution, watermark, text, plastic skin"
                : "cartoon, 3d render, anime, illustration, deformed body, extra limbs, bad anatomy, distorted face, cropped head, cropped feet, blurry, low resolution, watermark, text, plastic skin";
        } else if (cat.includes('chaussure')) {
            focusInstruction = 'one single pair of shoes, side view, macro shot, isolated on pure white background, no box, no human feet';
            enhancedPrompt = `${focusInstruction}. ${prompt}, ${gender === 'Femme' ? "women style" : "men style"}, high resolution, professional commercial photography, clean studio lighting`;
        } else if (cat.includes('accessoire')) {
            focusInstruction = 'one single accessory object only, macro shot, isolated on pure white background, centered';
            enhancedPrompt = `${focusInstruction}. ${prompt}, ${gender === 'Femme' ? "women style" : "men style"}, high resolution, professional commercial photography, clean studio lighting`;
        } else if (cat.includes('haut') || cat.includes('bas')) {
            focusInstruction = 'one single garment only, flat lay photography, ghost mannequin, isolated on pure white background, no person, centered';
            enhancedPrompt = `${focusInstruction}. ${prompt}, ${gender === 'Femme' ? "women style" : "men style"}, high resolution, professional commercial photography, clean studio lighting`;
        } else {
            enhancedPrompt = `${focusInstruction}. ${prompt}, ${gender === 'Femme' ? "women style" : "men style"}, high resolution, professional commercial photography, clean studio lighting`;
        }

        console.log(`[Stylek Image API] Génération demandée pour: "${enhancedPrompt.slice(0, 80)}..." (Catégorie: ${cat || 'default'})`);

        // 1. Essai prioritaire via Cloudflare Workers AI avec basculement automatique en cascade
        if (apiToken && accountId) {
            for (const modelConfig of CLOUDFLARE_MODELS) {
                try {
                    console.log(`[Stylek Image API] Appel Cloudflare avec le modèle : ${modelConfig.id}`);
                    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelConfig.id}`;
                    const payload = modelConfig.buildPayload(enhancedPrompt, negativePrompt);

                    const response = await fetch(url, {
                        method: "POST",
                        headers: {
                            "Authorization": `Bearer ${apiToken}`,
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify(payload),
                        signal: AbortSignal.timeout(25000), // 25s timeout
                    });

                    if (!response.ok) {
                        const errorText = await response.text();
                        console.warn(`[Stylek Image API] Modèle Cloudflare ${modelConfig.id} a échoué (HTTP ${response.status}):`, errorText.slice(0, 200));
                        continue; // Passe au modèle suivant
                    }

                    const imageDataUri = await extractImageDataUri(response);
                    console.log(`[Stylek Image API] Succès Cloudflare avec le modèle : ${modelConfig.id}`);

                    return NextResponse.json({
                        success: true,
                        imageDataUri,
                        modelUsed: modelConfig.id,
                    });
                } catch (err: any) {
                    console.warn(`[Stylek Image API] Erreur réseau/modèle (${modelConfig.id}):`, err?.message);
                    continue;
                }
            }
        } else {
            console.warn('[Stylek Image API] Identifiants Cloudflare absents (Token ou Account ID). Recherche de repli.');
        }

        // 2. Repli Hugging Face (si clé API disponible)
        const hfApiKey = process.env.HUGGINGFACE_API_KEY;
        if (hfApiKey) {
            const hfModels = [
                "black-forest-labs/FLUX.1-schnell",
                "stabilityai/stable-diffusion-xl-base-1.0",
                "runwayml/stable-diffusion-v1-5"
            ];
            for (const hfModel of hfModels) {
                try {
                    console.log(`[Stylek Image API] Essai repli Hugging Face : ${hfModel}`);
                    const hfUrl = `https://api-inference.huggingface.co/models/${hfModel}`;
                    const hfResp = await fetch(hfUrl, {
                        method: "POST",
                        headers: {
                            "Authorization": `Bearer ${hfApiKey}`,
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            inputs: enhancedPrompt,
                            parameters: hfModel.includes('FLUX') ? { num_inference_steps: 4 } : undefined,
                        }),
                        signal: AbortSignal.timeout(25000),
                    });

                    if (hfResp.ok) {
                        const blob = await hfResp.blob();
                        if (blob.size > 500) {
                            const buffer = await blob.arrayBuffer();
                            const base64 = Buffer.from(buffer).toString('base64');
                            const mime = blob.type || 'image/jpeg';
                            console.log(`[Stylek Image API] Succès Hugging Face avec : ${hfModel}`);
                            return NextResponse.json({
                                success: true,
                                imageDataUri: `data:${mime};base64,${base64}`,
                                modelUsed: hfModel,
                            });
                        }
                    }
                } catch (hfErr: any) {
                    console.warn(`[Stylek Image API] Erreur Hugging Face (${hfModel}):`, hfErr?.message);
                }
            }
        }

        // Si aucun modèle n'a répondu
        return NextResponse.json({
            error: "Impossible de générer l'image avec les modèles disponibles. Veuillez réessayer dans un instant."
        }, { status: 502 });

    } catch (error: any) {
        console.error('[Stylek Image API] Erreur critique route POST:', error);
        return NextResponse.json(
            { error: 'Échec de la génération sur le serveur', details: error?.message },
            { status: 500 }
        );
    }
}
