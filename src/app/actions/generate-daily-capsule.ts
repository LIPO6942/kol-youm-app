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
  "L'Intuition Scientifique et les Coups de Génie",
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

/**
 * Récupère une vraie vignette Wikipédia compacte et le lien vers l'article complet pour approfondir l'anecdote du jour.
 * Retourne null en cas d'échec ou hors-ligne pour basculer sur l'illustration locale.
 */
async function fetchWikipediaMeta(
  searchTerm?: string
): Promise<{ imageUrl?: string; caption?: string; articleUrl?: string } | null> {
  if (!searchTerm || !searchTerm.trim()) return null;

  const tryLang = async (lang: 'fr' | 'en', query: string) => {
    try {
      const encoded = encodeURIComponent(query.trim().replace(/\s+/g, '_'));
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encoded}`, {
        headers: { 'User-Agent': 'KolYoumApp/1.0 (contact@kolyoum.app)' },
        signal: controller.signal,
        next: { revalidate: 86400 },
      });
      clearTimeout(timeout);
      if (!res.ok) return null;
      const data = await res.json();
      const thumb = data?.thumbnail?.source || data?.originalimage?.source;
      const articleUrl = data?.content_urls?.desktop?.page || data?.content_urls?.mobile?.page;
      if ((thumb && typeof thumb === 'string' && thumb.startsWith('https://')) || articleUrl) {
        return {
          imageUrl: thumb && typeof thumb === 'string' && thumb.startsWith('https://') ? thumb : undefined,
          caption: data?.title ? `${data.title} • Archive` : undefined,
          articleUrl: typeof articleUrl === 'string' && articleUrl.startsWith('https://') ? articleUrl : undefined,
        };
      }
      return null;
    } catch {
      return null;
    }
  };

  // Essai direct FR puis EN, sinon recherche OpenSearch FR
  const directFr = await tryLang('fr', searchTerm);
  if (directFr) return directFr;

  const directEn = await tryLang('en', searchTerm);
  if (directEn) return directEn;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const searchRes = await fetch(
      `https://fr.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(searchTerm)}&limit=1&namespace=0&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (searchRes.ok) {
      const json = await searchRes.json();
      const topTitle = json?.[1]?.[0];
      if (topTitle) {
        return await tryLang('fr', topTitle);
      }
    }
  } catch {
    // fallback silencieux
  }

  return null;
}

function buildWikipediaSearchUrl(term?: string): string | undefined {
  if (!term || !term.trim()) return undefined;
  return `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(term.trim())}`;
}

export async function generateDailyCapsuleAction(
  dateStr: string,
  excludeWords: string[] = [],
  clientGroqKey?: string
): Promise<{ success: boolean; capsule: DailyCapsule; isAiGenerated?: boolean; error?: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim() || clientGroqKey?.trim();

  // Si pas de clé, enrichir quand même la capsule locale avec la vignette Wikipédia si possible
  if (!apiKey) {
    const fallback = getFallbackCapsuleForDate(dateStr);
    const wikiMeta = await fetchWikipediaMeta(fallback.climax.wikiSearchTerm);
    if (wikiMeta) {
      fallback.climax = {
        ...fallback.climax,
        imageUrl: wikiMeta.imageUrl || fallback.climax.imageUrl,
        imageCaption: fallback.climax.imageCaption || wikiMeta.caption,
        storyUrl: wikiMeta.articleUrl || fallback.climax.storyUrl || buildWikipediaSearchUrl(fallback.climax.wikiSearchTerm || fallback.climax.storyTitle),
      };
    } else if (!fallback.climax.storyUrl) {
      fallback.climax.storyUrl = buildWikipediaSearchUrl(fallback.climax.wikiSearchTerm || fallback.climax.storyTitle);
    }
    return {
      success: true,
      capsule: fallback,
      isAiGenerated: false,
    };
  }

  const chosenTheme = CAPSULE_THEMES[Math.floor(Math.random() * CAPSULE_THEMES.length)];
  const isEnglishExpression = Math.random() < 0.5;
  const preferOrderMechanic = Math.random() < 0.4;
  const recentExclusions = excludeWords.slice(-50).join(', ');

  const systemPrompt = `Tu es le concepteur intellectuel et game designer en chef de Kol Youm.
Ta mission : concevoir une "Capsule 5amem" du jour ULTRA-VISUELLE, CONCISE, INTERACTIVE et HYPER-COHÉRENTE autour du thème : "${chosenTheme}".

RÈGLES DE QUALITÉ & GAMEPLAY :
1. Zéro mur de texte ! Chaque phrase doit être courte, vivante et percutante.
2. Expression (${isEnglishExpression ? 'en anglais' : 'en français'}) :
   - "expression" : la forme canonique/dictionnaire de l'expression à retenir (ex: "Tourner autour du pot", "To turn the tables").
   - "dialogueTarget" : la forme EXACTE conjuguée et accordée qui s'insère dans la phrase de speakerB (ex: "tourne autour du pot", "turned the tables").
   - "distractorExpressions" : 2 fausses expressions plausibles DÉJÀ CONJUGUÉES ET ACCORDÉES À LA MÊME PERSONNE, AU MÊME TEMPS ET À LA MÊME CASSE que "dialogueTarget", pour qu'aucune proposition n'ait de faute de grammaire ou d'élision entre "beforeBlank" et "afterBlank" !
     ATTENTION CRITIQUE : si "beforeBlank" est "Je " (sans apostrophe), aucune proposition ne doit commencer par une voyelle/h muet ("ai le cafard" -> INTERDIT après "Je "). Vérifie en lisant mentalement : beforeBlank + chaque option + afterBlank DOIT être 100% grammaticalement correct !
   - Dans "speakerB", écris "text" contenant "dialogueTarget" exactement, ET découpe proprement "beforeBlank" et "afterBlank" autour de "dialogueTarget".
3. Mot Rare :
   - Un mot français élégant lié au thème.
   - Ajoute "nuanceQuestion" (1 mini-question rapide d'intuition à 3 choix très courts).
4. Gym Cérébrale :
   - ${preferOrderMechanic ? 'Utilise le format "order" (mechanic: "order"): 4 étapes courtes à remettre dans le bon ordre logique, avec "correctOrder" (ex: [2, 0, 3, 1]).' : 'Utilise le format "grid" (mechanic: "grid"): un intrus ou paradoxe visuel à 4 options très courtes avec "correctIndex".'}
   - Fournis exactement 4 identifiants d'icônes (PAS d'émojis) parmi ["search", "zap", "compass", "gem", "shield", "clock", "sparkles", "award", "puzzle", "landmark"] dans "optionBadges" (1 par option).
5. Flash Quiz (Swipe Vrai / Piège) :
   - Génère 3 micro-affirmations courtes et piégeuses dans "swipeCards" ({ statement, isTrue, feedback }) testant l'expression et le mot rare.
   - Remplis aussi question/options/correctIndex/explanation pour compatibilité.
6. Anecdote Climax & Scrabble :
   - "wikiSearchTerm" : nom exact d'un personnage historique, lieu ou invention célèbre sur Wikipédia (ex: "Archimède", "Cléopâtre", "Alan Turing", "Tour Eiffel") pour illustrer l'anecdote.
   - "storyText" : 2 à 3 phrases courtes et haletantes qui s'arrêtent juste avant le mot manquant ("...").
   - "targetWord" : mot en MAJUSCULES sans accents (5 à 10 lettres) qui débloque la fin de l'histoire.
   - "extraLetters" : 3 lettres pièges en majuscules.
7. Ne jamais réutiliser ces mots : [${recentExclusions}].

Format JSON obligatoire :
{
  "theme": "${chosenTheme}",
  "tagline": "Accroche courte et poétique (max 10 mots)",
  "expression": {
    "expression": "Forme dictionnaire (${isEnglishExpression ? 'en anglais' : 'en français'})",
    "dialogueTarget": "Forme exacte conjuguée qui complète beforeBlank + ... + afterBlank",
    "language": "${isEnglishExpression ? 'en' : 'fr'}",
    "pronunciation": "/phonétique/",
    "meaningFR": "Définition courte en français (1 phrase)",
    "meaningEN": "Short English definition",
    "equivalentFR": "Équivalent en français",
    "equivalentEN": "Equivalent in English",
    "categoryLabel": "Label court",
    "distractorExpressions": ["Fausse expression déjà conjuguée 1", "Fausse expression déjà conjuguée 2"],
    "howToUse": {
      "context": "Quand la placer (1 phrase courte)",
      "dialogue": {
        "speakerA": { "name": "Prénom A", "text": "Réplique A courte" },
        "speakerB": {
          "name": "Prénom B",
          "text": "Réplique B complète incluant dialogueTarget",
          "beforeBlank": "Début de réplique B avant le trou ",
          "afterBlank": " fin de réplique B"
        }
      },
      "tip": "Anecdote courte sur son origine (1 phrase)"
    }
  },
  "rareWord": {
    "word": "Mot rare en français",
    "phonetic": "/phonétique/",
    "grammaticalType": "nom masculin | nom féminin | adjectif",
    "definition": "Définition percutante en 1 phrase",
    "etymology": "Origine courte (1 phrase)",
    "usageExample": "Exemple moderne et élégant",
    "whyItsCool": "Pourquoi ce mot fait mouche (1 phrase)",
    "nuanceQuestion": {
      "prompt": "Mini-devinette d'intuition sur le mot ?",
      "choices": ["Choix court 1", "Choix court 2", "Choix court 3"],
      "correctIndex": 1
    }
  },
  "brainGym": {
    "title": "Titre court du défi",
    "challengeType": "${preferOrderMechanic ? 'order' : 'intrus'}",
    "mechanic": "${preferOrderMechanic ? 'order' : 'grid'}",
    "optionBadges": ["target", "zap", "compass", "gem"],
    "prompt": "Consigne courte et claire (1-2 phrases)",
    "options": ["Option courte 1", "Option courte 2", "Option courte 3", "Option courte 4"],
    "correctIndex": 0,
    "correctOrder": [0, 1, 2, 3],
    "explanation": "Explication concise (1-2 phrases)"
  },
  "flashQuiz": {
    "swipeCards": [
      { "statement": "Affirmation courte 1", "isTrue": true, "feedback": "Bravo, rapide et juste !" },
      { "statement": "Affirmation piège 2", "isTrue": false, "feedback": "Piège ! Voici pourquoi..." },
      { "statement": "Affirmation courte 3", "isTrue": true, "feedback": "Exact !" }
    ],
    "question": "Question de secours",
    "options": ["A", "B", "C", "D"],
    "correctIndex": 0,
    "explanation": "Explication"
  },
  "climax": {
    "storyTitle": "Titre court de l'anecdote",
    "wikiSearchTerm": "Nom Wikipédia précis du sujet",
    "imageCaption": "Lieu, année",
    "storyText": "Récit court (2-3 phrases max) s'arrêtant pile avant le mot à trouver...",
    "mysteryClue": "Indice clair (X lettres)",
    "targetWord": "MOTCIBLE",
    "extraLetters": ["X", "Y", "Z"],
    "storyResolution": "Chute mémorable en 1 à 2 phrases."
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
        temperature: 0.88,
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
      const rawText = data.choices?.[0]?.message?.content;
      if (rawText) {
        const parsed = cleanAndParseJson(rawText);

        if (
          parsed?.expression?.expression &&
          parsed?.rareWord?.word &&
          parsed?.brainGym?.options?.length >= 3 &&
          parsed?.climax?.targetWord
        ) {
          const cleanTarget = String(parsed.climax.targetWord)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/[^A-Z]/g, '');

          if (cleanTarget.length >= 4 && cleanTarget.length <= 13) {
            const wikiTerm = parsed.climax.wikiSearchTerm || parsed.climax.storyTitle;
            const wikiMeta = await fetchWikipediaMeta(wikiTerm);

            const capsule: DailyCapsule = {
              id: `capsule-${dateStr}`,
              date: dateStr.replace(/-bonus$/, ''),
              theme: parsed.theme || chosenTheme,
              tagline: parsed.tagline || '4 minutes pour affûter votre esprit.',
              expression: parsed.expression,
              rareWord: parsed.rareWord,
              brainGym: parsed.brainGym,
              flashQuiz: parsed.flashQuiz,
              climax: {
                ...parsed.climax,
                targetWord: cleanTarget,
                extraLetters: Array.isArray(parsed.climax.extraLetters)
                  ? parsed.climax.extraLetters.slice(0, 3).map((l: string) => l.toUpperCase().charAt(0))
                  : ['X', 'K', 'Z'],
                imageUrl: wikiMeta?.imageUrl || '/images/5amem/anecdote-fallback.jpg',
                imageCaption: parsed.climax.imageCaption || wikiMeta?.caption,
                storyUrl: wikiMeta?.articleUrl || buildWikipediaSearchUrl(wikiTerm),
              },
            };

            return {
              success: true,
              capsule,
              isAiGenerated: true,
            };
          }
        }
      }
    }
  } catch (err) {
    console.error('[generateDailyCapsuleAction] Erreur Groq, utilisation du fallback local:', err);
  }

  const fallback = getFallbackCapsuleForDate(dateStr);
  const wikiMeta = await fetchWikipediaMeta(fallback.climax.wikiSearchTerm);
  if (wikiMeta) {
    fallback.climax = {
      ...fallback.climax,
      imageUrl: wikiMeta.imageUrl || fallback.climax.imageUrl,
      imageCaption: fallback.climax.imageCaption || wikiMeta.caption,
      storyUrl: wikiMeta.articleUrl || fallback.climax.storyUrl || buildWikipediaSearchUrl(fallback.climax.wikiSearchTerm || fallback.climax.storyTitle),
    };
  } else if (!fallback.climax.storyUrl) {
    fallback.climax.storyUrl = buildWikipediaSearchUrl(fallback.climax.wikiSearchTerm || fallback.climax.storyTitle);
  }
  return {
    success: true,
    capsule: fallback,
    isAiGenerated: false,
  };
}
