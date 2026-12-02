'use server';

import type { DailyCapsule, ExpressionLanguage } from '@/lib/5amem/capsule-types';
import { getFallbackCapsuleForDate } from '@/lib/5amem/capsule-fallback-db';

const CAPSULE_THEMES_FR = [
  "L'Art de l'Inattendu et des Découvertes",
  'La Pensée Latérale et les Solutions Hors-Cadre',
  "L'Éloquence et le Pouvoir des Mots Justes",
  'Le Courage Stratégique et les Choix Décisifs',
  'La Psychologie Humaine et les Biais Subtils',
  "Les Secrets de l'Histoire et les Ruses Célèbres",
  'La Lucidité Face aux Illusions',
  "L'Audace et la Prise de Risque Calculée",
  "La Résilience et l'Art du Rebond",
  'Les Paradoxes du Temps et de la Mémoire',
  'La Maîtrise des Émotions et la Sagesse Pratique',
  "L'Intuition Scientifique et les Coups de Génie",
];

const CAPSULE_THEMES_EN = [
  'The Art of Happy Accidents and Breakthroughs',
  'Lateral Thinking and Unconventional Solutions',
  'Eloquence and the Precision of Language',
  'Strategic Courage and Decisive Pivots',
  'Human Psychology and Subtle Cognitive Biases',
  'Hidden History and Brilliant Ruses',
  'Clear Sight Against Illusions',
  'Calculated Boldness and Asymmetric Bets',
  'Resilience and the Art of Comebacks',
  'Paradoxes of Time and Memory',
  'Emotional Mastery and Practical Wisdom',
  'Scientific Intuition and Eureka Moments',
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
 * Récupère une vignette Wikipédia compacte et le lien article dans la langue choisie.
 */
async function fetchWikipediaMeta(
  searchTerm?: string,
  preferredLang: ExpressionLanguage = 'fr'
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

  const secondaryLang: 'fr' | 'en' = preferredLang === 'en' ? 'fr' : 'en';
  const primaryMatch = await tryLang(preferredLang, searchTerm);
  if (primaryMatch) return primaryMatch;

  const secondaryMatch = await tryLang(secondaryLang, searchTerm);
  if (secondaryMatch) return secondaryMatch;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const searchRes = await fetch(
      `https://${preferredLang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(searchTerm)}&limit=1&namespace=0&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (searchRes.ok) {
      const json = await searchRes.json();
      const topTitle = json?.[1]?.[0];
      if (topTitle) {
        return await tryLang(preferredLang, topTitle);
      }
    }
  } catch {
    // fallback silencieux
  }

  return null;
}

function buildWikipediaSearchUrl(term?: string, lang: ExpressionLanguage = 'fr'): string | undefined {
  if (!term || !term.trim()) return undefined;
  return `https://${lang}.wikipedia.org/w/index.php?search=${encodeURIComponent(term.trim())}`;
}

export async function generateDailyCapsuleAction(
  dateStr: string,
  excludeWords: string[] = [],
  clientGroqKey?: string,
  language: ExpressionLanguage = 'fr'
): Promise<{ success: boolean; capsule: DailyCapsule; isAiGenerated?: boolean; error?: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim() || clientGroqKey?.trim();
  const baseDate = dateStr.replace(/-bonus$/, '');

  const enrichWithWiki = async (capsule: DailyCapsule): Promise<DailyCapsule> => {
    const wikiTerm = capsule.climax.wikiSearchTerm || capsule.climax.storyTitle;
    const wikiMeta = await fetchWikipediaMeta(wikiTerm, language);
    return {
      ...capsule,
      language,
      climax: {
        ...capsule.climax,
        imageUrl: wikiMeta?.imageUrl || capsule.climax.imageUrl || '/images/5amem/anecdote-fallback.jpg',
        imageCaption: capsule.climax.imageCaption || wikiMeta?.caption,
        storyUrl:
          wikiMeta?.articleUrl ||
          capsule.climax.storyUrl ||
          buildWikipediaSearchUrl(wikiTerm, language),
      },
    };
  };

  if (!apiKey) {
    const fallback = await enrichWithWiki(getFallbackCapsuleForDate(dateStr, language));
    return {
      success: true,
      capsule: fallback,
      isAiGenerated: false,
    };
  }

  const themePool = language === 'en' ? CAPSULE_THEMES_EN : CAPSULE_THEMES_FR;
  const chosenTheme = themePool[Math.floor(Math.random() * themePool.length)];
  const preferOrderMechanic = Math.random() < 0.4;
  const recentExclusions = excludeWords.slice(-50).join(', ');

  const systemPrompt =
    language === 'en'
      ? `You are the lead game designer and cultural curator for Kol Youm.
Design an ultra-cohesive, concise, visual 5-step English Capsule around the theme: "${chosenTheme}".

CRITICAL LANGUAGE & GRAMMAR RULES:
1. STRICTLY MONOLINGUAL ENGLISH: Every single prompt, dialogue line, choice, rare word, puzzle, swipe card, anecdote, Scrabble word, and explanation MUST BE 100% IN NATURAL IDIOMATIC ENGLISH. Never mix French and English inside any question or dialogue! (Only put a short French translation inside "meaningFR" and "equivalentFR" for optional post-solve reference.)
2. Step 1 (Expression):
   - "expression": canonical idiom (e.g. "To turn the tables", "A blessing in disguise").
   - "dialogueTarget": exact inflected/conjugated phrase that fits inside speakerB's sentence (e.g. "turned the tables", "a blessing in disguise").
   - "distractorExpressions": 2 plausible wrong English idioms ALREADY conjugated in the EXACT same tense, person, article form, and capitalization as "dialogueTarget" so ALL 3 choices fit seamlessly between "beforeBlank" and "afterBlank" without grammatical giveaways.
   - Split speakerB cleanly into "text", "beforeBlank", and "afterBlank" around "dialogueTarget".
3. Step 2 (Rare English Word):
   - An elegant, uncommon English word connected to the theme, with a fast 3-choice "nuanceQuestion".
4. Step 3 (Brain Gym):
   - ${preferOrderMechanic ? 'Use "order" mechanic ("mechanic": "order"): 4 short English steps to arrange in order via "correctOrder" (e.g. [2, 0, 3, 1]).' : 'Use "grid" mechanic ("mechanic": "grid"): a crisp visual odd-one-out or paradox in English with 4 short options and "correctIndex".'}
   - Supply 4 icon keys (NO emojis!) from ["search", "zap", "compass", "gem", "shield", "clock", "sparkles", "award", "puzzle", "landmark", "target"] in "optionBadges".
5. Step 4 (Swipe Reflex):
   - 3 short tricky English true/false cards in "swipeCards" ({ statement, isTrue, feedback }).
6. Step 5 (Historical/True Anecdote & Scrabble):
   - "wikiSearchTerm": exact English Wikipedia page title (e.g. "Alexander Fleming", "Alan Turing", "Rosetta Stone").
   - "storyText": 2-3 vivid short sentences ending right before the missing word ("...").
   - "targetWord": UPPERCASE English word (5 to 11 letters, A-Z only, NO spaces/hyphens) unlocking the ending.
   - "extraLetters": 3 uppercase decoy letters.
7. Never reuse these already-learned words: [${recentExclusions}].

Return strict JSON matching this exact schema:
{
  "theme": "${chosenTheme}",
  "tagline": "Punchy English tagline (max 10 words)",
  "expression": {
    "expression": "Canonical English idiom",
    "dialogueTarget": "exact conjugated form fitting the blank",
    "language": "en",
    "pronunciation": "/IPA/",
    "meaningFR": "Courte traduction en français",
    "meaningEN": "Clear 1-sentence English definition",
    "equivalentFR": "Équivalent français court",
    "categoryLabel": "Short label (e.g. Strategy & Edge)",
    "distractorExpressions": ["Conjugated wrong idiom 1", "Conjugated wrong idiom 2"],
    "howToUse": {
      "context": "When to use it in one short English sentence",
      "dialogue": {
        "speakerA": { "name": "Name A", "text": "Short English line A" },
        "speakerB": {
          "name": "Name B",
          "text": "Full English reply containing dialogueTarget",
          "beforeBlank": "Start of English reply before blank ",
          "afterBlank": " end of English reply"
        }
      },
      "tip": "Short 1-sentence origin note in English"
    }
  },
  "rareWord": {
    "word": "Rare English word",
    "phonetic": "/IPA/",
    "grammaticalType": "noun | adjective | verb",
    "definition": "Concise 1-sentence English definition",
    "etymology": "Short etymology note in English",
    "usageExample": "Modern, crisp English example sentence",
    "whyItsCool": "Why this word stands out in English",
    "nuanceQuestion": {
      "prompt": "Quick English intuition check?",
      "choices": ["Short English choice 1", "Short English choice 2", "Short English choice 3"],
      "correctIndex": 1
    }
  },
  "brainGym": {
    "title": "Short puzzle title in English",
    "challengeType": "${preferOrderMechanic ? 'order' : 'intrus'}",
    "mechanic": "${preferOrderMechanic ? 'order' : 'grid'}",
    "optionBadges": ["target", "zap", "compass", "gem"],
    "prompt": "Short clear puzzle prompt in English",
    "options": ["Short option 1", "Short option 2", "Short option 3", "Short option 4"],
    "correctIndex": 0,
    "correctOrder": [0, 1, 2, 3],
    "explanation": "Concise 1-2 sentence explanation in English"
  },
  "flashQuiz": {
    "swipeCards": [
      { "statement": "Short English statement 1", "isTrue": true, "feedback": "Concise English feedback" },
      { "statement": "Short tricky English statement 2", "isTrue": false, "feedback": "Concise English feedback" },
      { "statement": "Short English statement 3", "isTrue": true, "feedback": "Concise English feedback" }
    ],
    "question": "Fallback English question",
    "options": ["A", "B", "C", "D"],
    "correctIndex": 0,
    "explanation": "English explanation"
  },
  "climax": {
    "storyTitle": "Short English story title",
    "wikiSearchTerm": "Exact English Wikipedia title",
    "imageCaption": "City, year",
    "storyText": "Short 2-3 sentence true story in English ending right before the target word...",
    "mysteryClue": "Clear English clue (X letters)",
    "targetWord": "TARGETWORD",
    "extraLetters": ["X", "Y", "Z"],
    "storyResolution": "Memorable 1-2 sentence resolution in English"
  }
}`
      : `Tu es le concepteur intellectuel et game designer en chef de Kol Youm.
Conçois une Capsule 5amem 100 % EN FRANÇAIS, concise, visuelle et cohérente autour du thème : "${chosenTheme}".

RÈGLES STRICTES DE LANGUE ET DE GRAMMAIRE :
1. MONOLINGUE FRANÇAIS STRICT : Toute la capsule (titre, dialogue A et B, les 3 choix d'expression, le mot rare, le puzzle, les cartes réflexe, l'anecdote, le mot Scrabble et toutes les explications) DOIT ÊTRE 100 % EN FRANÇAIS. Ne mets jamais d'anglais dans les questions ou choix !
2. Étape 1 (Expression française) :
   - "expression" : forme canonique de l'expression (ex: "Tourner autour du pot").
   - "dialogueTarget" : forme EXACTE conjuguée et accordée qui s'insère dans la phrase de speakerB (ex: "tourne autour du pot" ou "tourner autour du pot").
   - "distractorExpressions" : 2 fausses expressions françaises plausibles DÉJÀ CONJUGUÉES ET ACCORDÉES À LA MÊME PERSONNE, AU MÊME TEMPS ET À LA MÊME CASSE que "dialogueTarget", pour qu'aucune option n'ait de faute de grammaire ou d'élision entre "beforeBlank" et "afterBlank".
   - Vérifie mentalement que beforeBlank + chaque option + afterBlank est 100 % grammaticalement correct (ex: pas de "Je ai..." après "Je " sans apostrophe !).
   - Découpe proprement speakerB en "text", "beforeBlank" et "afterBlank" autour de "dialogueTarget".
3. Étape 2 (Mot rare français) :
   - Un mot français élégant et précis lié au thème, avec "nuanceQuestion" rapide à 3 choix.
4. Étape 3 (Gym cérébrale) :
   - ${preferOrderMechanic ? 'Utilise "order" ("mechanic": "order") : 4 étapes courtes à classer dans le bon ordre via "correctOrder" (ex: [2, 0, 3, 1]).' : 'Utilise "grid" ("mechanic": "grid") : intrus ou paradoxe visuel à 4 options très courtes avec "correctIndex".'}
   - Fournis 4 identifiants d'icônes (PAS d'émojis) parmi ["search", "zap", "compass", "gem", "shield", "clock", "sparkles", "award", "puzzle", "landmark", "target"] dans "optionBadges".
5. Étape 4 (Swipe Réflexe) :
   - 3 affirmations courtes et piégeuses en français dans "swipeCards" ({ statement, isTrue, feedback }).
6. Étape 5 (Anecdote & Scrabble) :
   - "wikiSearchTerm" : titre précis d'article Wikipédia en français (ex: "Passage du Rubicon", "Blaise Pascal", "La Joconde").
   - "storyText" : 2-3 phrases courtes s'arrêtant pile avant le mot manquant ("...").
   - "targetWord" : mot français en MAJUSCULES sans accents (5 à 11 lettres, A-Z uniquement).
   - "extraLetters" : 3 lettres pièges en majuscules.
7. Ne jamais réutiliser ces mots : [${recentExclusions}].

Format JSON obligatoire :
{
  "theme": "${chosenTheme}",
  "tagline": "Accroche courte en français (max 10 mots)",
  "expression": {
    "expression": "Forme dictionnaire en français",
    "dialogueTarget": "Forme exacte conjuguée qui complète beforeBlank + ... + afterBlank",
    "language": "fr",
    "pronunciation": "/phonétique/",
    "meaningFR": "Définition courte en français (1 phrase)",
    "equivalentEN": "Short English equivalent",
    "categoryLabel": "Label court",
    "distractorExpressions": ["Fausse expression déjà conjuguée 1", "Fausse expression déjà conjuguée 2"],
    "howToUse": {
      "context": "Quand la placer (1 phrase courte)",
      "dialogue": {
        "speakerA": { "name": "Prénom A", "text": "Réplique A courte en français" },
        "speakerB": {
          "name": "Prénom B",
          "text": "Réplique B complète en français incluant dialogueTarget",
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
    "grammaticalType": "nom masculin | nom féminin | adjectif | verbe",
    "definition": "Définition percutante en 1 phrase",
    "etymology": "Origine courte (1 phrase)",
    "usageExample": "Exemple moderne et élégant en français",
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
    "prompt": "Consigne courte et claire en français",
    "options": ["Option courte 1", "Option courte 2", "Option courte 3", "Option courte 4"],
    "correctIndex": 0,
    "correctOrder": [0, 1, 2, 3],
    "explanation": "Explication concise en français (1-2 phrases)"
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
    "wikiSearchTerm": "Titre précis sur Wikipédia FR",
    "imageCaption": "Lieu, année",
    "storyText": "Récit court (2-3 phrases max) en français s'arrêtant pile avant le mot à trouver...",
    "mysteryClue": "Indice clair en français (X lettres)",
    "targetWord": "MOTCIBLE",
    "extraLetters": ["X", "Y", "Z"],
    "storyResolution": "Chute mémorable en 1 à 2 phrases en français."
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
            content:
              language === 'en'
                ? `Generate today's 100% English 5amem Capsule (${baseDate}) for the theme: "${chosenTheme}".`
                : `Génère la Capsule 5amem 100 % française du jour (${baseDate}) autour du thème : "${chosenTheme}".`,
          },
        ],
        temperature: 0.85,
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
            const rawCapsule: DailyCapsule = {
              id: `capsule-${dateStr}-${language}`,
              date: baseDate,
              language,
              theme: parsed.theme || chosenTheme,
              tagline:
                parsed.tagline ||
                (language === 'en'
                  ? '4 minutes to sharpen your mind.'
                  : '4 minutes pour affûter votre esprit.'),
              expression: {
                ...parsed.expression,
                language,
              },
              rareWord: parsed.rareWord,
              brainGym: parsed.brainGym,
              flashQuiz: parsed.flashQuiz,
              climax: {
                ...parsed.climax,
                targetWord: cleanTarget,
                extraLetters: Array.isArray(parsed.climax.extraLetters)
                  ? parsed.climax.extraLetters.slice(0, 3).map((l: string) => l.toUpperCase().charAt(0))
                  : ['X', 'K', 'Z'],
              },
            };

            const capsule = await enrichWithWiki(rawCapsule);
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

  const fallback = await enrichWithWiki(getFallbackCapsuleForDate(dateStr, language));
  return {
    success: true,
    capsule: fallback,
    isAiGenerated: false,
  };
}
