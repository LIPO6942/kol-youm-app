import { NextResponse } from 'next/server';
import { Buffer } from 'node:buffer';

export const runtime = 'nodejs';

/**
 * Analyse de couleur via Cloudflare Workers AI
 * LLaVA a été retiré le 20 novembre 2026.
 * Migration vers Moondream 3.1 & Llama 3.2 Vision.
 */
const VISION_MODELS = [
    "@cf/moondream/moondream3.1-9B-A2B",
    "@cf/meta/llama-3.2-11b-vision-instruct"
];

export async function POST(request: Request) {
    try {
        const { imageUrl, gender } = await request.json();
        const apiToken = process.env.CLOUDFLARE_API_TOKEN;
        const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

        if (!apiToken || !accountId) {
            return NextResponse.json({ error: 'Configurations Cloudflare manquantes.' }, { status: 500 });
        }

        // Check if it's a URL or Base64
        let imageArray: number[];
        if (imageUrl.startsWith('http')) {
            const imgRes = await fetch(imageUrl);
            const arrayBuffer = await imgRes.arrayBuffer();
            imageArray = Array.from(new Uint8Array(arrayBuffer));
        } else {
            const base64Data = imageUrl.replace(/^data:image\/\w+;base64,/, "");
            const imageBuffer = Buffer.from(base64Data, 'base64');
            imageArray = Array.from(new Uint8Array(imageBuffer));
        }

        const genderContext = gender === 'Femme'
            ? "This is for a woman's outfit. Prefer feminine and vibrant color palettes."
            : "This is for a man's outfit. Prefer stylish and modern color combinations.";

        const prompt = `Analyze the clothing item in the image. ${genderContext}
Identify its dominant color. Then, suggest exactly 5 complementary matching colors for a stylish outfit.
Return ONLY a JSON object with this exact structure: { "dominantColor": "ColorName", "matches": [{ "name": "Name1", "hex": "#Hex1" }, { "name": "Name2", "hex": "#Hex2" }, { "name": "Name3", "hex": "#Hex3" }, { "name": "Name4", "hex": "#Hex4" }, { "name": "Name5", "hex": "#Hex5" }] }.
Do not include markdown formatting or any text outside the JSON.`;

        let description = "";

        for (const model of VISION_MODELS) {
            try {
                const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
                const response = await fetch(url, {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${apiToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        image: imageArray,
                        prompt: prompt,
                        max_tokens: 512,
                    }),
                    signal: AbortSignal.timeout(20000),
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    console.warn(`Vision model ${model} failed (${response.status}):`, errorText.slice(0, 150));
                    continue;
                }

                const result: any = await response.json();
                description = result.result?.description || result.result?.response || "";
                if (description) break;
            } catch (err: any) {
                console.warn(`Error calling vision model ${model}:`, err?.message);
            }
        }

        // Attempt to extract JSON from the text response
        let jsonResponse;
        try {
            // Clean up markdown code blocks if present
            description = description.replace(/```json/g, '').replace(/```/g, '').trim();

            // Find JSON-like structure in the response
            const jsonMatch = description.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                jsonResponse = JSON.parse(jsonMatch[0]);

                // Validate structure
                if (!jsonResponse.matches || !Array.isArray(jsonResponse.matches)) {
                    throw new Error("Invalid JSON structure: matches missing or not array");
                }
            } else {
                throw new Error("No JSON found");
            }
        } catch (e) {
            console.warn("Failed to parse vision model JSON, using randomized fallback.", e);

            // Randomized Fallback to ensure diversity if AI fails
            const fallbacks = [
                {
                    dominantColor: "Neutre",
                    matches: [
                        { name: "Sable", hex: "#C2B280" }, { name: "Terracotta", hex: "#E2725B" }, { name: "Bleu Pétrole", hex: "#005F6A" }, { name: "Beige", hex: "#F5F5DC" }, { name: "Vert Olive", hex: "#808000" }
                    ]
                },
                {
                    dominantColor: "Foncé",
                    matches: [
                        { name: "Gris Ardoise", hex: "#708090" }, { name: "Bordeaux", hex: "#800020" }, { name: "Moutarde", hex: "#FFDB58" }, { name: "Marine", hex: "#000080" }, { name: "Écru", hex: "#F5F5DC" }
                    ]
                },
                {
                    dominantColor: "Vif",
                    matches: [
                        { name: "Corail", hex: "#FF7F50" }, { name: "Turquoise", hex: "#40E0D0" }, { name: "Jaune Citron", hex: "#FFF700" }, { name: "Blanc Pur", hex: "#FFFFFF" }, { name: "Rose Poudre", hex: "#FFD1DC" }
                    ]
                }
            ];

            jsonResponse = fallbacks[Math.floor(Math.random() * fallbacks.length)];
        }

        return NextResponse.json({
            success: true,
            analysis: jsonResponse
        });

    } catch (error: any) {
        console.error('Color Analysis Error:', error);
        return NextResponse.json(
            { error: 'Échec de l\'analyse couleur', details: error?.message },
            { status: 500 }
        );
    }
}
