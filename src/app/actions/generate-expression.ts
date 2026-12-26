'use server';

import type { DailyExpression, ExpressionLanguage } from '@/lib/5amem/daily-expressions';

const EXPRESSION_THEMES = [
  'la gastronomie et la table',
  'le monde du travail et la stratégie',
  'les animaux et leurs comportements',
  'la météo, le vent et la nature',
  'le sport, l’effort et la compétition',
  'la musique, le théâtre et les arts',
  'le voyage, la route et la navigation',
  'l’argent, le commerce et les affaires',
  'les relations humaines et l’amitié',
  'la psychologie, les émotions et la surprise',
  'le temps qui passe, la patience et l’urgence',
  'l’humour, l’ironie et la répartie',
  'le corps humain et les sens',
  'la construction, les outils et le bricolage',
  'les couleurs, la lumière et l’ombre',
  'la chance, le hasard et la prise de risque',
  'la communication, les secrets et les rumeurs',
  'la technologie et la vie moderne',
];

function cleanAndParseJson(rawText: string) {
  try {
    return JSON.parse(rawText);
  } catch {
    const cleaned = rawText
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    return JSON.parse(cleaned);
  }
}

export async function generateFreshExpressionAction(
  langFilter: 'all' | 'fr' | 'en' = 'all',
  excludeExpressions: string[] = [],
  clientGroqKey?: string
): Promise<{ success: boolean; expression?: DailyExpression; error?: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim() || clientGroqKey?.trim();
  if (!apiKey) {
    return { success: false, error: 'GROQ_API_KEY non configurée' };
  }

  // Choix aléatoire équilibré entre FR et EN si le filtre est sur "all"
  const targetLang: ExpressionLanguage =
    langFilter === 'all' ? (Math.random() < 0.5 ? 'en' : 'fr') : langFilter;

  const targetLangName =
    targetLang === 'en'
      ? 'anglais (English idiom, slang chic ou expression courante authentique)'
      : 'français (expression idiomatique française vivante, imagée ou soutenue)';

  const randomTheme =
    EXPRESSION_THEMES[Math.floor(Math.random() * EXPRESSION_THEMES.length)];
  const randomSeed = Math.floor(Math.random() * 100000);
  const recentExclusions = excludeExpressions.slice(-60).join(', ');

  const systemPrompt = `Tu es un linguiste créatif, moderne et parfaitement bilingue (Français / Anglais).
Ta mission : faire découvrir à l'utilisateur une expression idiomatique UNIQUE, vivante et vraiment utile dans une vraie conversation.
Langue obligatoire de l'expression : EXCLUSIVEMENT en ${targetLangName}.
Thème imposé pour varier les plaisirs : ${randomTheme} (graine aléatoire #${randomSeed}).

RÈGLES STRICTES :
1. Surprends l'utilisateur avec une vraie belle expression authentique (évite les clichés scolaires vus partout comme "piece of cake", "bite the bullet", "break a leg", "under the weather", "poser un lapin", "tomber dans les pommes").
2. INTERDICTION ABSOLUE de proposer une expression figurant dans cette liste : [${recentExclusions}].
3. Réponds UNIQUEMENT avec un objet JSON valide (aucun texte avant ou après).

Format JSON attendu :
{
  "expression": "L'expression exacte (en ${targetLang === 'en' ? 'anglais' : 'français'})",
  "language": "${targetLang}",
  "pronunciation": "Transcription phonétique simple entre crochets/slashs",
  "meaningFR": "Définition claire et naturelle en français",
  "meaningEN": "Clear, natural definition in English",
  "equivalentFR": "Équivalent idiomatique naturel en français",
  "equivalentEN": "Natural idiomatic equivalent in English",
  "category": "pro | quotidien | humour | argot_chic | sagesse",
  "categoryLabelFR": "Court label en français (2-3 mots max)",
  "categoryLabelEN": "Short label in English (2-3 words max)",
  "howToUse": {
    "contextFR": "Quand et comment la placer naturellement dans une discussion (2 phrases max).",
    "contextEN": "When and how to naturally drop it in a conversation (max 2 sentences).",
    "dialogue": {
      "speakerA": {
        "textFR": "Réplique naturelle de l'interlocuteur A en français",
        "textEN": "Natural line from speaker A in English"
      },
      "speakerB": {
        "textFR": "Réponse de B plaçant l'expression (ou sa traduction naturelle) en français",
        "textEN": "Response from speaker B using the expression naturally in English"
      }
    },
    "tipFR": "Une anecdote courte sur son origine ou une astuce de nuance/registre (en français).",
    "tipEN": "Short origin story or register nuance tip (in English)."
  }
}`;

  const primaryModel = 'qwen/qwen3.8-27b';
  const { isGroqModelAvailable, recordGroqModelStatus } = await import('@/lib/5amem/groq-guard');
  if (!isGroqModelAvailable(primaryModel)) {
    return { success: false, error: 'Quota Groq temporairement en pause' };
  }

  const callGroq = async (withJsonFormat: boolean) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      return await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: primaryModel,
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Propose une expression originale en ${targetLang === 'en' ? 'anglais' : 'français'} sur le thème : "${randomTheme}".`,
            },
          ],
          temperature: 1.0,
          max_tokens: 700,
          reasoning_effort: 'none',
          ...(withJsonFormat ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal: controller.signal,
        cache: 'no-store',
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    // Modèle unique actif free tier (zéro appel 404 sur llama-3.3 retiré)
    let response = await callGroq(true);
    if (!response.ok && response.status === 400) {
      response = await callGroq(false);
    }
    recordGroqModelStatus(primaryModel, response.status, response.headers.get('retry-after'));

    if (!response.ok) {
      const errText = await response.text();
      console.warn('[Groq Expression] Final API error:', response.status, errText);
      return { success: false, error: `Erreur API Groq (${response.status})` };
    }

    const data = await response.json();
    const contentText = data.choices?.[0]?.message?.content;
    if (!contentText) {
      return { success: false, error: 'Réponse vide' };
    }

    const parsed = cleanAndParseJson(contentText);
    if (!parsed?.expression || !parsed?.meaningFR || !parsed?.howToUse) {
      return { success: false, error: 'Format JSON incomplet' };
    }

    const id = `ai_exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const expressionObj: DailyExpression = {
      id,
      expression: String(parsed.expression).trim(),
      language: parsed.language === 'fr' || parsed.language === 'en' ? parsed.language : targetLang,
      pronunciation: parsed.pronunciation || '',
      meaningFR: parsed.meaningFR,
      meaningEN: parsed.meaningEN || '',
      equivalentFR: parsed.equivalentFR || '',
      equivalentEN: parsed.equivalentEN || '',
      category: ['pro', 'quotidien', 'humour', 'argot_chic', 'sagesse'].includes(parsed.category)
        ? parsed.category
        : 'quotidien',
      categoryLabelFR: parsed.categoryLabelFR || 'Expression vivante',
      categoryLabelEN: parsed.categoryLabelEN || 'Everyday idiom',
      howToUse: {
        contextFR: parsed.howToUse.contextFR || '',
        contextEN: parsed.howToUse.contextEN || '',
        dialogue: {
          speakerA: {
            textFR: parsed.howToUse.dialogue?.speakerA?.textFR || '',
            textEN: parsed.howToUse.dialogue?.speakerA?.textEN || '',
          },
          speakerB: {
            textFR: parsed.howToUse.dialogue?.speakerB?.textFR || '',
            textEN: parsed.howToUse.dialogue?.speakerB?.textEN || '',
          },
        },
        tipFR: parsed.howToUse.tipFR || '',
        tipEN: parsed.howToUse.tipEN || '',
      },
    };

    return { success: true, expression: expressionObj };
  } catch (err) {
    console.warn('[Groq Expression] Exception:', err);
    return { success: false, error: 'Erreur réseau ou parsing' };
  }
}
