'use server';

import type { DailyExpression, ExpressionLanguage } from '@/lib/5amem/daily-expressions';

export async function generateFreshExpressionAction(
  langFilter: 'all' | 'fr' | 'en' = 'all',
  excludeExpressions: string[] = []
): Promise<{ success: boolean; expression?: DailyExpression; error?: string }> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return { success: false, error: 'GROQ_API_KEY non configurée' };
  }

  // Choix aléatoire équilibré entre FR et EN si le filtre est sur "all"
  const targetLang: ExpressionLanguage =
    langFilter === 'all' ? (Math.random() < 0.5 ? 'en' : 'fr') : langFilter;

  const targetLangName = targetLang === 'en' ? 'anglais (English idiom / expression courante ou business)' : 'français (expression idiomatique française vivante ou élégante)';

  const categories = ['pro', 'quotidien', 'humour', 'argot_chic', 'sagesse'] as const;
  const randomCategoryHint = categories[Math.floor(Math.random() * categories.length)];

  const recentExclusions = excludeExpressions.slice(-45).join(', ');

  const systemPrompt = `Tu es un linguiste passionné, moderne et bilingue (Français / Anglais).
Ta mission : faire découvrir à l'utilisateur une NOUVELLE expression idiomatique authentique, utile dans la vraie vie, élégante ou amusante.
Langue obligatoire de l'expression demandée : EXCLUSIVEMENT en ${targetLangName}.
Thème / ambiance suggérée : ${randomCategoryHint}.

RÈGLES STRICTES :
1. Choisis une expression authentique, naturelle et vraiment employée par les natifs (évite les proverbes ultra-bateaux sauf s'ils sont percutants).
2. Ne propose JAMAIS une expression déjà dans cette liste : [${recentExclusions}].
3. Réponds UNIQUEMENT avec un objet JSON valide sans aucun markdown autour.

Format JSON attendu :
{
  "expression": "L'expression exacte (en ${targetLang === 'en' ? 'anglais' : 'français'})",
  "language": "${targetLang}",
  "pronunciation": "Transcription phonétique claire (API ou guide simple entre crochets/slashs)",
  "meaningFR": "Définition claire, précise et fluide en français",
  "meaningEN": "Clear, natural definition in English",
  "equivalentFR": "Équivalent idiomatique naturel en français",
  "equivalentEN": "Natural idiomatic equivalent in English",
  "category": "pro | quotidien | humour | argot_chic | sagesse",
  "categoryLabelFR": "Court label en français (2-3 mots max, ex: Vie quotidienne, Travail & Tact, Humour & Répartie)",
  "categoryLabelEN": "Short label in English (2-3 words max)",
  "howToUse": {
    "contextFR": "Quand et comment la placer naturellement dans une conversation (2 phrases max).",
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
    "tipFR": "Une anecdote courte sur son origine, ou une astuce de nuance/registre à retenir (en français).",
    "tipEN": "Short origin story or register nuance tip (in English)."
  }
}`;

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Génère une nouvelle expression originale en ${targetLang === 'en' ? 'anglais' : 'français'} que l'utilisateur n'a jamais vue.`,
          },
        ],
        temperature: 1.0,
        response_format: { type: 'json_object' },
      }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const errText = await response.text();
      console.warn('[Groq Expression] API error:', errText);
      return { success: false, error: 'Erreur API Groq' };
    }

    const data = await response.json();
    const contentText = data.choices?.[0]?.message?.content;
    if (!contentText) {
      return { success: false, error: 'Réponse vide' };
    }

    const parsed = JSON.parse(contentText);
    if (!parsed.expression || !parsed.meaningFR || !parsed.howToUse) {
      return { success: false, error: 'Format JSON incomplet' };
    }

    const id = `ai_exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const expressionObj: DailyExpression = {
      id,
      expression: parsed.expression.trim(),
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
