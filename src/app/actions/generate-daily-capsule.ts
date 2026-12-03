'use server';

import type {
  DailyCapsule,
  DailyBrainGym,
  DailyRareWord,
  ExpressionLanguage,
  CapsuleSpecialBadge,
  SpecialCapsuleContext,
} from '@/lib/5amem/capsule-types';
import { getFallbackCapsuleForDate } from '@/lib/5amem/capsule-fallback-db';

const MOVIE_DISH_FALLBACKS = [
  { dish: 'Ramen', movie: 'Tampopo' },
  { dish: 'Ratatouille', movie: 'Ratatouille' },
  { dish: 'Bœuf Bourguignon', movie: 'Julie & Julia' },
  { dish: 'Timpano', movie: 'Big Night' },
  { dish: 'Mole Poblano', movie: 'Chocolat' },
  { dish: 'Strudel aux pommes', movie: 'Inglourious Basterds' },
];

function buildSpecialCapsuleMeta(
  specialContext: SpecialCapsuleContext | undefined,
  language: ExpressionLanguage,
  parsedHighlight?: string,
  allowStaticHighlightFallback = true
): { themeOverride?: string; specialBadge?: CapsuleSpecialBadge; promptInstruction: string } {
  if (!specialContext) {
    return { promptInstruction: '' };
  }

  const isEn = language === 'en';

  if (specialContext.kind === 'cine_climax' && specialContext.movieTitle) {
    const movie = specialContext.movieTitle;
    const themeOverride = isEn
      ? `Ciné-Climax: Behind the Craft of ${movie}`
      : `Ciné-Climax : Dans les coulisses de « ${movie} »`;
    const specialBadge: CapsuleSpecialBadge = {
      kind: 'cine_climax',
      label: isEn ? 'Tfarrej Cameo' : 'Clin d’œil Tfarrej',
      highlight: movie,
      sublabel: isEn
        ? `Special #${specialContext.capsuleNumber}`
        : `Spécial n°${specialContext.capsuleNumber}`,
    };

    const promptInstruction = isEn
      ? `\nSPECIAL EDITION — "CINÉ-CLIMAX" (Capsule #${specialContext.capsuleNumber}):
- Subtle tribute to a film the user already watched on Tfarrej: "${movie}".
- NEVER spoil any plot twist or ending of "${movie}"!
- Connect all 5 steps naturally to true historical, scientific, psychological, linguistic, or behind-the-scenes filmmaking facts inspired by the universe or era of "${movie}".
- Explicitly mention "${movie}" smoothly in "storyContext" or the idiom's tip where natural.`
      : `\nÉDITION SPÉCIALE — « CINÉ-CLIMAX » (Capsule n°${specialContext.capsuleNumber}) :
- Clin d’œil subtil à un film déjà vu par l'utilisateur dans Tfarrej : « ${movie} ».
- NE DIVULGUE JAMAIS la fin ni aucun rebondissement majeur (zéro spoiler) de « ${movie} » !
- Tisse les 5 étapes autour d'anecdotes réelles, historiques, scientifiques, psychologiques ou de secrets de tournage et de cinéma liés à l'univers de « ${movie} ».
- Évoque naturellement « ${movie} » dans "storyContext" ou dans une explication sans jamais inventer de faux faits sur le film.`;

    return { themeOverride, specialBadge, promptInstruction };
  }

  if (specialContext.kind === 'user_dish' && specialContext.dishName) {
    const dish = specialContext.dishName;
    const themeOverride = isEn
      ? `Unusual Plate: The Curious Origins of ${dish}`
      : `Spécialité Insolite : Les secrets de « ${dish} »`;
    const specialBadge: CapsuleSpecialBadge = {
      kind: 'user_dish',
      label: isEn ? 'Khrouj Specialty' : 'Spécialité Khrouj',
      highlight: dish,
      sublabel:
        specialContext.placeName ||
        (isEn
          ? `Special #${specialContext.capsuleNumber}`
          : `Spécial n°${specialContext.capsuleNumber}`),
    };

    const promptInstruction = isEn
      ? `\nSPECIAL EDITION — "UNUSUAL USER SPECIALTY" (Capsule #${specialContext.capsuleNumber}):
- Spotlight a distinctive dish from the user's real outings: "${dish}".
- Build all 5 steps (idiom, rare culinary/sensory word, brain gym logic, swipe myths vs facts, and historical story/Scrabble) around true, surprising culinary history, etymology, spice trade, or food science connected to "${dish}".
- Never fabricate claims about any specific restaurant; stick 100% to verified gastronomic and cultural trivia.`
      : `\nÉDITION SPÉCIALE — « SPÉCIALITÉ INSOLITE KHROUJ » (Capsule n°${specialContext.capsuleNumber}) :
- Mets à l'honneur un plat ou une spécialité marquante goûtée par l'utilisateur : « ${dish} ».
- Construis les 5 étapes (expression savoureuse, mot rare gastronomique ou sensoriel, défi logique culinaire, vrai/faux sur les mythes alimentaires, anecdote historique + Scrabble) autour des origines étonnantes, de l'étymologie ou de la science culinaire liées à « ${dish} ».
- N'invente aucun détail sur un restaurant en particulier ; reste 100 % fidèle aux faits historiques, étymologiques et gastronomiques réels sur « ${dish} ».`;

    return { themeOverride, specialBadge, promptInstruction };
  }

  // Fallback / default: movie_dish
  const seenList = [...(specialContext.seenMoviesToExclude || []), ...(specialContext.usedItemsToExclude || [])];
  const seenLower = new Set(seenList.map((s) => s.toLowerCase()));
  const fallbackPair =
    MOVIE_DISH_FALLBACKS.find(
      (p) => !seenLower.has(p.movie.toLowerCase()) && !seenLower.has(p.dish.toLowerCase())
    ) || MOVIE_DISH_FALLBACKS[0];

  const chosenHighlight =
    parsedHighlight ||
    (allowStaticHighlightFallback ? `${fallbackPair.dish} — ${fallbackPair.movie}` : undefined);
  const themeOverride = isEn
    ? 'Plate & Cinema: An Iconic Dish & Film to Discover'
    : 'Assiette & Cinéma : Un plat culte et un film à découvrir';
  const specialBadge: CapsuleSpecialBadge = {
    kind: 'movie_dish',
    label: isEn ? 'Dish & Film Discovery' : 'Plat & Film à découvrir',
    highlight: chosenHighlight,
    sublabel: isEn
      ? `Special #${specialContext.capsuleNumber}`
      : `Spécial n°${specialContext.capsuleNumber}`,
  };

  const excludedText = seenList.slice(0, 90).join(', ') || 'None';
  const promptInstruction = isEn
    ? `\nSPECIAL EDITION — "DISH & FILM TO DISCOVER" (Capsule #${specialContext.capsuleNumber}):
- Pick ONE iconic or unusual real dish famous for a pivotal scene in a well-known film that the user HAS NOT WATCHED YET.
- STRICTLY FORBIDDEN MOVIES & ITEMS (already watched or already featured): [${excludedText}]. Choose a famous classic or acclaimed film NOT on that list!
- ZERO SPOILERS about the film! Invite the user to watch it and try the dish.
- Include a top-level JSON string field "specialHighlight": "<Dish Name> — <Movie Title>" (e.g. "Ramen — Tampopo").
- Weave the dish's origins, culinary craft, and non-spoiler cinema anecdotes across all 5 steps.`
    : `\nÉDITION SPÉCIALE — « PLAT & FILM À DÉCOUVRIR » (Capsule n°${specialContext.capsuleNumber}) :
- Choisis UN plat réel, emblématique ou insolite lié à une scène marquante d'un film connu que l'utilisateur N'A PAS ENCORE VU.
- LISTE NOIRE STRICTE (films déjà vus dans Tfarrej ou déjà proposés — NE JAMAIS LES CHOISIR) : [${excludedText}].
- ZÉRO SPOILER sur l'intrigue ou la fin du film ! Donne simplement envie de découvrir ce plat et ce film.
- Ajoute le champ JSON racine "specialHighlight": "<Nom du plat> — <Titre du film>" (ex: "Timpano — Big Night").
- Relie les 5 étapes à l'histoire vraie de ce plat, son vocabulaire gastronomique et les secrets culturels autour de cette œuvre.`;

  return { themeOverride, specialBadge, promptInstruction };
}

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

const DEFAULT_BADGES = ['search', 'zap', 'compass', 'gem'];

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

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Nettoie toute fuite d'index technique (0), (1), (2), (3) dans les textes affichés */
function sanitizeExplanationText(text?: string): string {
  if (!text) return '';
  return String(text)
    .replace(/\s*\(\s*[0-3]\s*\)/g, '')
    .replace(/\s*\[\s*[0-3]\s*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeNuanceQuestion(raw: any): DailyRareWord['nuanceQuestion'] | undefined {
  if (!raw || !raw.prompt) return undefined;

  if (raw.correctChoice && Array.isArray(raw.wrongChoices) && raw.wrongChoices.length >= 1) {
    const pool = [
      { text: String(raw.correctChoice), isCorrect: true },
      ...raw.wrongChoices.slice(0, 2).map((c: any) => ({ text: String(c), isCorrect: false })),
    ];
    const shuffled = shuffleArray(pool);
    return {
      prompt: String(raw.prompt),
      choices: shuffled.map((x) => x.text),
      correctIndex: Math.max(0, shuffled.findIndex((x) => x.isCorrect)),
    };
  }

  if (Array.isArray(raw.choices) && raw.choices.length >= 2) {
    const idx = Number(raw.correctIndex);
    return {
      prompt: String(raw.prompt),
      choices: raw.choices.map((c: any) => String(c)),
      correctIndex: Number.isInteger(idx) && idx >= 0 && idx < raw.choices.length ? idx : 0,
    };
  }

  return undefined;
}

/**
 * Construit le BrainGym de façon 100 % déterministe côté serveur :
 * l'IA fournit les étapes dans l'ordre (orderedSteps) ou la bonne réponse exacte (correctOption),
 * et le serveur effectue le mélange et calcule correctOrder / correctIndex mathématiquement.
 */
function normalizeBrainGym(raw: any): DailyBrainGym | null {
  if (!raw || !raw.prompt) return null;

  const badges: string[] = Array.isArray(raw.optionBadges)
    ? raw.optionBadges.map((b: any) => String(b))
    : DEFAULT_BADGES;

  // Cas 1 : Séquence logique "orderedSteps" (ordre 1 -> 4 garanti)
  if (Array.isArray(raw.orderedSteps) && raw.orderedSteps.length >= 3) {
    const steps = raw.orderedSteps.slice(0, 4).map((s: any) => String(s));
    const items = steps.map((text: string, rank: number) => ({
      text,
      badge: badges[rank] || DEFAULT_BADGES[rank % DEFAULT_BADGES.length],
      rank,
    }));

    let shuffled = shuffleArray(items);
    if (shuffled.every((x, i) => x.rank === i) && shuffled.length > 1) {
      shuffled = [...shuffled.slice(1), shuffled[0]];
    }

    const correctOrder = items.map((_, rank) => shuffled.findIndex((x) => x.rank === rank));

    return {
      title: String(raw.title || 'Séquence Logique'),
      challengeType: 'order',
      mechanic: 'order',
      optionBadges: shuffled.map((x) => x.badge),
      prompt: String(raw.prompt),
      options: shuffled.map((x) => x.text),
      correctIndex: 0,
      correctOrder,
      explanation: sanitizeExplanationText(raw.explanation),
    };
  }

  // Cas 2 : Grille visuelle "correctOption" + "wrongOptions"
  if (raw.correctOption && Array.isArray(raw.wrongOptions) && raw.wrongOptions.length >= 2) {
    const items = [
      {
        text: String(raw.correctOption),
        badge: badges[0] || DEFAULT_BADGES[0],
        isCorrect: true,
      },
      ...raw.wrongOptions.slice(0, 3).map((w: any, i: number) => ({
        text: String(w),
        badge: badges[i + 1] || DEFAULT_BADGES[(i + 1) % DEFAULT_BADGES.length],
        isCorrect: false,
      })),
    ];

    const shuffled = shuffleArray(items);
    const correctIndex = Math.max(0, shuffled.findIndex((x) => x.isCorrect));

    return {
      title: String(raw.title || 'Défi Visuel'),
      challengeType: raw.challengeType === 'paradoxe' || raw.challengeType === 'deduction' ? raw.challengeType : 'intrus',
      mechanic: 'grid',
      optionBadges: shuffled.map((x) => x.badge),
      prompt: String(raw.prompt),
      options: shuffled.map((x) => x.text),
      correctIndex,
      explanation: sanitizeExplanationText(raw.explanation),
    };
  }

  // Cas 3 : Repli sécurisé si format classique options
  if (Array.isArray(raw.options) && raw.options.length >= 3) {
    const options = raw.options.slice(0, 4).map((o: any) => String(o));
    const idx = Number(raw.correctIndex);
    const validIndex = Number.isInteger(idx) && idx >= 0 && idx < options.length ? idx : 0;

    return {
      title: String(raw.title || 'Défi Visuel'),
      challengeType: 'intrus',
      mechanic: 'grid',
      optionBadges: badges.slice(0, options.length),
      prompt: String(raw.prompt),
      options,
      correctIndex: validIndex,
      explanation: sanitizeExplanationText(raw.explanation),
    };
  }

  return null;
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
  language: ExpressionLanguage = 'fr',
  specialContext?: SpecialCapsuleContext
): Promise<{ success: boolean; capsule: DailyCapsule; isAiGenerated?: boolean; error?: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim() || clientGroqKey?.trim();
  const baseDate = dateStr.replace(/-bonus$/, '');
  const initialSpecialMeta = buildSpecialCapsuleMeta(specialContext, language);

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
    const baseFallback = getFallbackCapsuleForDate(dateStr, language);
    const fallback = await enrichWithWiki({
      ...baseFallback,
      theme: initialSpecialMeta.themeOverride || baseFallback.theme,
      specialBadge: initialSpecialMeta.specialBadge,
    });
    return {
      success: true,
      capsule: fallback,
      isAiGenerated: false,
    };
  }

  const themePool = language === 'en' ? CAPSULE_THEMES_EN : CAPSULE_THEMES_FR;
  const chosenTheme =
    initialSpecialMeta.themeOverride ||
    themePool[Math.floor(Math.random() * themePool.length)];
  const preferOrderMechanic = Math.random() < 0.45;
  const recentExclusions = excludeWords.slice(-50).join(', ');

  const systemPrompt =
    language === 'en'
      ? `You are the lead game designer and cultural curator for Kol Youm.
Design an ultra-cohesive, factual, visual 5-step English Capsule around the theme: "${chosenTheme}".${initialSpecialMeta.promptInstruction}

CRITICAL LANGUAGE, LOGIC & GRAMMAR RULES:
1. STRICTLY MONOLINGUAL ENGLISH: Every prompt, dialogue, option, rare word, puzzle, swipe card, story, Scrabble word, and explanation MUST BE 100% NATURAL ENGLISH. Never mix French and English inside questions or options! (Only fill "meaningFR" and "equivalentFR" in French for optional post-solve reference.)
2. Step 1 (Expression):
   - "expression": canonical idiom (e.g. "To turn the tables", "A blessing in disguise").
   - "dialogueTarget": exact conjugated phrase fitting inside speakerB's sentence.
   - "distractorExpressions": 2 wrong idioms ALREADY conjugated in the EXACT same tense, person, article form, and case as "dialogueTarget" so all 3 choices fit seamlessly between "beforeBlank" and "afterBlank".
   - Split speakerB cleanly into "text", "beforeBlank", and "afterBlank" around "dialogueTarget".
3. Step 2 (Rare English Word):
   - Uncommon, accurate English word connected to the theme.
   - In "nuanceQuestion", provide "correctChoice" (1 accurate choice) and "wrongChoices" (2 clearly distinct wrong choices). The server will shuffle them.
4. Step 3 (Brain Gym - ZERO INDEX CALCULATION):
   - ${preferOrderMechanic ? 'Use "order" mechanic: output "orderedSteps" as an array of 4 short English steps ALREADY IN THEIR TRUE CHRONOLOGICAL/LOGICAL ORDER from step 1 (first) to step 4 (last). NEVER output index numbers like (0), (1), (2), (3) in the explanation!' : 'Use "grid" mechanic: output "correctOption" (the single true/odd-one-out answer text) and "wrongOptions" (3 clear distractors). Make sure the facts are 100% historically/scientifically true and unambiguous. NEVER cite array indices like (0), (1) in the explanation!'}
   - Supply 4 icon keys (NO emojis!) from ["search", "zap", "compass", "gem", "shield", "clock", "sparkles", "award", "puzzle", "landmark", "target"] in "optionBadges".
5. Step 4 (Swipe Reflex):
   - 3 short factual English true/false statements in "swipeCards" ({ statement, isTrue, feedback }).
6. Step 5 (Contextualized Story & Scrabble):
   - NEVER drop an anecdote out of nowhere! Provide "storyContext" (1 clear framing sentence setting the historical/scientific era, place, stakes, AND explicit bridge to "${chosenTheme}").
   - "wikiSearchTerm": exact English Wikipedia page title.
   - "storyText": 2-3 vivid sentences continuing naturally from "storyContext" and stopping cleanly on the missing target word ("...").
   - "targetWord": UPPERCASE English word (5 to 11 letters, A-Z only) unlocking the ending.
   - "extraLetters": 3 uppercase decoy letters.
7. Never reuse these already-learned words: [${recentExclusions}].

Return strict JSON matching this schema:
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
    "categoryLabel": "Short label",
    "distractorExpressions": ["Conjugated wrong idiom 1", "Conjugated wrong idiom 2"],
    "howToUse": {
      "context": "When to use it in 1 short sentence",
      "dialogue": {
        "speakerA": { "name": "Name A", "text": "Short English line A" },
        "speakerB": {
          "name": "Name B",
          "text": "Full English reply containing dialogueTarget",
          "beforeBlank": "Start of reply before blank ",
          "afterBlank": " end of reply"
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
      "correctChoice": "The single accurate nuance",
      "wrongChoices": ["Wrong nuance 1", "Wrong nuance 2"]
    }
  },
  "brainGym": {
    "title": "Short puzzle title in English",
    "challengeType": "${preferOrderMechanic ? 'order' : 'intrus'}",
    "mechanic": "${preferOrderMechanic ? 'order' : 'grid'}",
    "optionBadges": ["search", "compass", "zap", "award"],
    "prompt": "Short clear puzzle prompt in English",
    ${preferOrderMechanic ? '"orderedSteps": ["First logical step", "Second logical step", "Third logical step", "Fourth logical step"],' : '"correctOption": "Exact text of the right option",\n    "wrongOptions": ["Wrong option 1", "Wrong option 2", "Wrong option 3"],'}
    "explanation": "Concise explanation in natural English WITHOUT any index numbers like (0) or (1)"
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
    "storyContext": "1 framing sentence setting era, place, stakes, and link to today's theme",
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
Conçois une Capsule 5amem 100 % EN FRANÇAIS, factuellement rigoureuse, visuelle et cohérente autour du thème : "${chosenTheme}".${initialSpecialMeta.promptInstruction}

RÈGLES STRICTES DE LANGUE, VÉRACITÉ ET LOGIQUE :
1. MONOLINGUE FRANÇAIS STRICT : Toute la capsule (titre, dialogue A et B, les 3 choix, mot rare, puzzle, cartes réflexe, anecdote, mot Scrabble et explications) DOIT ÊTRE 100 % EN FRANÇAIS.
2. Étape 1 (Expression française) :
   - "expression" : forme dictionnaire (ex: "Tourner autour du pot").
   - "dialogueTarget" : forme EXACTE conjuguée/accordée qui complète speakerB.
   - "distractorExpressions" : 2 fausses expressions DÉJÀ CONJUGUÉES à la même personne, au même temps et à la même casse que "dialogueTarget" pour qu'elles s'insèrent toutes sans faute de grammaire ni d'élision entre "beforeBlank" et "afterBlank".
   - Découpe proprement speakerB en "text", "beforeBlank" et "afterBlank" autour de "dialogueTarget".
3. Étape 2 (Mot rare français) :
   - Un mot français élégant, précis et exact lié au thème.
   - Dans "nuanceQuestion", fournis "correctChoice" (la bonne nuance) et "wrongChoices" (2 mauvaises nuances). Le serveur mélangera automatiquement.
4. Étape 3 (Gym cérébrale — ZÉRO CALCUL D'INDEX) :
   - ${preferOrderMechanic ? 'Utilise le mode "order" : fournis "orderedSteps" contenant les 4 étapes DÉJÀ CLASSÉES DANS LE VRAI ORDRE LOGIQUE ET CHRONOLOGIQUE, de la 1re à la 4e ! N’écris JAMAIS de numéros d’index techniques comme (0), (1), (2), (3) dans "explanation" !' : 'Utilise le mode "grid" : fournis "correctOption" (le texte exact de la seule bonne réponse) et "wrongOptions" (3 distracteurs clairement faux). Vérifie que tes faits sont 100 % exacts. N’écris JAMAIS d’index techniques comme (0), (1) dans "explanation" !'}
   - Fournis 4 identifiants d'icônes (PAS d'émojis) parmi ["search", "zap", "compass", "gem", "shield", "clock", "sparkles", "award", "puzzle", "landmark", "target"] dans "optionBadges".
5. Étape 4 (Swipe Réflexe) :
   - 3 affirmations factuelles courtes en français dans "swipeCards" ({ statement, isTrue, feedback }).
6. Étape 5 (Anecdote contextualisée & Scrabble) :
   - Ne parachute JAMAIS une histoire sans préambule ! Fournis "storyContext" (1 phrase claire qui situe l'époque, le lieu, les enjeux ET le lien direct avec le thème "${chosenTheme}").
   - "wikiSearchTerm" : titre précis d'article Wikipédia en français.
   - "storyText" : 2-3 phrases courtes dans la continuité fluide de "storyContext", s'arrêtant pile avant le mot manquant ("...").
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
      "correctChoice": "La bonne nuance exacte",
      "wrongChoices": ["Fausse nuance 1", "Fausse nuance 2"]
    }
  },
  "brainGym": {
    "title": "Titre court du défi",
    "challengeType": "${preferOrderMechanic ? 'order' : 'intrus'}",
    "mechanic": "${preferOrderMechanic ? 'order' : 'grid'}",
    "optionBadges": ["search", "compass", "zap", "award"],
    "prompt": "Consigne courte et claire en français",
    ${preferOrderMechanic ? '"orderedSteps": ["1re étape logique", "2e étape logique", "3e étape logique", "4e étape logique"],' : '"correctOption": "Texte exact de la bonne réponse",\n    "wrongOptions": ["Mauvaise réponse 1", "Mauvaise réponse 2", "Mauvaise réponse 3"],'}
    "explanation": "Explication fluide en français SANS aucun numéro d'index entre parenthèses comme (0) ou (1)"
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
    "storyContext": "1 phrase situant l'époque, le lieu, l'enjeu et le lien avec le thème du jour",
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
        temperature: 0.82,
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
        const normalizedBrainGym = normalizeBrainGym(parsed?.brainGym);

        if (
          parsed?.expression?.expression &&
          parsed?.rareWord?.word &&
          normalizedBrainGym &&
          parsed?.climax?.targetWord
        ) {
          const cleanTarget = String(parsed.climax.targetWord)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/[^A-Z]/g, '');

          if (cleanTarget.length >= 4 && cleanTarget.length <= 13) {
            const rawHighlight =
              typeof parsed.specialHighlight === 'string' && parsed.specialHighlight.trim()
                ? parsed.specialHighlight.trim()
                : typeof parsed.climax?.storyTitle === 'string'
                  ? parsed.climax.storyTitle.trim()
                  : undefined;

            const resolvedSpecialMeta = buildSpecialCapsuleMeta(
              specialContext,
              language,
              rawHighlight,
              false
            );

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
              specialBadge: resolvedSpecialMeta.specialBadge,
              expression: {
                ...parsed.expression,
                language,
              },
              rareWord: {
                ...parsed.rareWord,
                nuanceQuestion: normalizeNuanceQuestion(parsed.rareWord.nuanceQuestion),
              },
              brainGym: normalizedBrainGym,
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

  const baseFallback = getFallbackCapsuleForDate(dateStr, language);
  const fallback = await enrichWithWiki({
    ...baseFallback,
    theme: initialSpecialMeta.themeOverride || baseFallback.theme,
    specialBadge: initialSpecialMeta.specialBadge,
  });
  return {
    success: true,
    capsule: fallback,
    isAiGenerated: false,
  };
}
