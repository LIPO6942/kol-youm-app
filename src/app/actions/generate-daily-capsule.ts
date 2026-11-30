'use server';

import type { DailyCapsule } from '@/lib/5amem/capsule-types';
import { getFallbackCapsuleForDate } from '@/lib/5amem/capsule-fallback-db';

const CAPSULE_THEMES = [
  "L'Art de l'Inattendu et des Découvertes",
  "La Pensée Latérale et les Solutions Hors-Cadre",
  "L'Éloquence et le Pouvoir des Mots Justes",
  "Le Courage Stratégique et les Choix Décisifs",
  "La Psychologie Humaine et les Biais Subtils",
  "Les Secrets de l'Histoire et les Ruses Célèbres",
  "La Lucidité Face aux Illusions",
  "L'Audace et la Prise de Risque Calculée",
  "La Résilience et l'Art du Rebond",
  "Les Paradoxes du Temps et de la Mémoire",
  "La Maîtrise des Émotions et la Sagesse Pratique",
  "L'Intuition Scientifique et les Coups de Génie"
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

export async function generateDailyCapsuleAction(
  dateStr: string,
  excludeWords: string[] = [],
  clientGroqKey?: string
): Promise<{ success: boolean; capsule: DailyCapsule; isAiGenerated?: boolean; error?: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim() || clientGroqKey?.trim();

  // Si pas de clé, fallback immédiat fluide et déterministe
  if (!apiKey) {
    return {
      success: true,
      capsule: getFallbackCapsuleForDate(dateStr),
      isAiGenerated: false,
    };
  }

  const chosenTheme = CAPSULE_THEMES[Math.floor(Math.random() * CAPSULE_THEMES.length)];
  const isEnglishExpression = Math.random() < 0.5;
  const recentExclusions = excludeWords.slice(-50).join(', ');

  const systemPrompt = `Tu es le concepteur intellectuel en chef de Kol Youm (application de culture, lifestyle et esprit).
Ta mission : concevoir une "Capsule 5amem" du jour HYPER-COHÉRENTE, élégante et stimulante.
Tous les éléments doivent s'imbriquer autour du thème : "${chosenTheme}".

RÈGLES D'OR DE COHÉRENCE :
1. L'Expression idiomatique (${isEnglishExpression ? 'en anglais' : 'en français'}) introduit le concept ou l'attitude du jour.
2. Le Mot Rare est un mot français élégant, précis et peu commun qui résonne avec cette idée.
3. La Gym Cérébrale est un défi logique ou de déduction directement inspiré de cette même thématique.
4. Le Flash Quiz pose une question d'application concrète pour tester la compréhension de l'expression ou du mot rare.
5. L'Anecdote Climax est une histoire vraie captivante (historique, scientifique ou humaine) qui s'arrête au moment critique où un mot clé doit être trouvé au Scrabble.
6. Le Mot Scrabble doit être un mot en MAJUSCULES (5 à 11 lettres, SANS accents, ex: "APORIE", "SERENDIPITE", "FLAIR", "DESTIN", "LEURRE", "MOISISSURE", "COURAGE") qui débloque la fin de l'histoire.
7. Ne jamais réutiliser ces mots déjà vus : [${recentExclusions}].

Format JSON obligatoire :
{
  "theme": "${chosenTheme}",
  "tagline": "Une phrase d'accroche poétique ou percutante en français",
  "expression": {
    "expression": "L'expression exacte (${isEnglishExpression ? 'en anglais' : 'en français'})",
    "language": "${isEnglishExpression ? 'en' : 'fr'}",
    "pronunciation": "/phonétique/",
    "meaningFR": "Définition claire en français",
    "meaningEN": "Clear definition in English",
    "equivalentFR": "Équivalent en français",
    "equivalentEN": "Equivalent in English",
    "categoryLabel": "Court label (ex: Stratégie & Audace)",
    "howToUse": {
      "context": "Quand et comment la placer naturellement dans une conversation",
      "dialogue": {
        "speakerA": { "name": "Prénom A", "text": "Réplique A" },
        "speakerB": { "name": "Prénom B", "text": "Réponse B utilisant l'expression" }
      },
      "tip": "Anecdote historique ou étymologique sur l'expression"
    }
  },
  "rareWord": {
    "word": "Mot rare en français",
    "phonetic": "/phonétique/",
    "grammaticalType": "nom masculin | nom féminin | adjectif",
    "definition": "Définition claire et percutante en une phrase",
    "etymology": "Origine étymologique courte",
    "usageExample": "Exemple d'usage élégant et moderne",
    "whyItsCool": "Pourquoi ce mot est fort et beau à placer"
  },
  "brainGym": {
    "title": "Titre du mini-casse tête",
    "challengeType": "intrus | deduction | paradoxe",
    "prompt": "Énoncé clair du casse-tête ou de l'énigme",
    "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
    "correctIndex": 0,
    "explanation": "Explication lumineuse et valorisante de la solution"
  },
  "flashQuiz": {
    "question": "Question d'ancrage concrète testant la compréhension de l'expression ou du mot",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Explication de la bonne réponse"
  },
  "climax": {
    "storyTitle": "Titre de l'anecdote historique ou insolite",
    "storyText": "Récit immersif qui s'arrête au moment clé où le mot doit être trouvé...",
    "mysteryClue": "Indice clair (X lettres, sens)",
    "targetWord": "MOTENMAJUSCULES",
    "extraLetters": ["X", "Y", "Z"],
    "storyResolution": "La fin de l'histoire et sa leçon mémorable révélée après victoire"
  }
}`;

  const primaryModel = 'qwen/qwen3.8-27b';
  const fallbackModel = 'llama-3.3-70b-versatile';

  const callGroq = async (model: string) => {
    return fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Génère la Capsule 5amem du jour (${dateStr}) autour du thème : "${chosenTheme}".`,
          },
        ],
        temperature: 0.9,
        response_format: { type: 'json_object' },
      }),
      cache: 'no-store',
    });
  };

  try {
    let res = await callGroq(primaryModel);
    if (!res.ok && res.status !== 401) {
      res = await callGroq(fallbackModel);
    }

    if (res.ok) {
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) {
        const parsed = cleanAndParseJson(content);
        if (parsed?.expression && parsed?.rareWord && parsed?.brainGym && parsed?.climax) {
          const targetWordClean = String(parsed.climax.targetWord || '')
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toUpperCase()
            .replace(/[^A-Z]/g, '');

          const capsule: DailyCapsule = {
            id: `capsule-${dateStr}`,
            date: dateStr,
            theme: parsed.theme || chosenTheme,
            tagline: parsed.tagline || "Affûtez votre esprit en 4 minutes.",
            expression: parsed.expression,
            rareWord: parsed.rareWord,
            brainGym: parsed.brainGym,
            flashQuiz: parsed.flashQuiz,
            climax: {
              ...parsed.climax,
              targetWord: targetWordClean || "ESPRIT",
              extraLetters: Array.isArray(parsed.climax.extraLetters) && parsed.climax.extraLetters.length > 0
                ? parsed.climax.extraLetters.map((l: string) => l.toUpperCase().slice(0, 1))
                : ["X", "Z", "Q"],
            },
          };

          return { success: true, capsule, isAiGenerated: true };
        }
      }
    }
  } catch (err) {
    console.warn('[Capsule Generator] Fallback local déterministe:', err);
  }

  // Fallback propre et instantané
  return {
    success: true,
    capsule: getFallbackCapsuleForDate(dateStr),
    isAiGenerated: false,
  };
}
