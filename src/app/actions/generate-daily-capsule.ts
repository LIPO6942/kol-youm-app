'use server';

import type {
  DailyCapsule,
  DailyBrainGym,
  DailyRareWord,
  DailyExpression,
  ExpressionLanguage,
  CapsuleSpecialBadge,
  CapsuleUniverse,
  CapsuleDifficultyLevel,
  SpecialCapsuleContext,
  ReserveBridgeContext,
} from '@/lib/5amem/capsule-types';
import {
  DEFAULT_CAPSULE_DIFFICULTY_LEVEL,
  getCapsuleDifficultySpec,
} from '@/lib/5amem/capsule-difficulty';
import {
  findUnplayedFallbackCapsule,
  type FallbackExclusionSignatures,
} from '@/lib/5amem/capsule-fallback-db';
import {
  HERO_LOCAL_POOL,
  STEP_BANNER_POOL,
  pickRotatedLocalImage,
} from '@/lib/5amem/session-variants';
import {
  buildLocalFallbackExpressionReview,
  parseGeneratedExpressionReview,
  type ExpressionReviewContext,
} from '@/lib/5amem/expression-review';
import {
  buildLocalFallbackWordRecall,
  parseGeneratedWordRecall,
  type WordRecallContext,
} from '@/lib/5amem/word-recall';
import {
  findCapsuleWordCollisions,
  isHardReplayCollision,
} from '@/lib/5amem/word-guard';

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
      ? `Ciné-Climax: Inspired by "${movie}"`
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
- Dedicated tribute to the film "${movie}" (already watched by the user on Tfarrej).
- Note: "${movie}" may be the French localized title of an international film (for example "Sam, je suis Sam" = "I Am Sam"). Use clear B1-B2 English referencing its real universe, themes, cinematography, score, psychology, or behind-the-scenes production trivia.
- MANDATORY DIRECT CONNECTION IN GAMES: Make Step 3 ("brainGym": trivia/logic/order directly about "${movie}" or its real filmmaking craft) AND Step 4 ("flashQuiz": at least 2 of the 3 cards explicitly naming or addressing true facts/myths around "${movie}") AND Step 5 ("climax") authentically rooted in "${movie}"!
- ZERO SPOILERS about any plot twist or ending of "${movie}"!`
      : `\nÉDITION SPÉCIALE — « CINÉ-CLIMAX » (Capsule n°${specialContext.capsuleNumber}) :
- Hommage concret au film « ${movie} » (déjà vu par l'utilisateur dans Tfarrej).
- CONNEXION DIRECTE OBLIGATOIRE DANS LES JEUX :
  • Étape 3 ("brainGym") : un défi logique, ordre de création ou énigme culturelle directement ancré dans « ${movie} » (son époque, sa réalisation, sa musique ou ses thèmes) ;
  • Étape 4 ("flashQuiz") : au moins 2 cartes Vrai/Piège évoquant explicitement « ${movie} » ou des anecdotes vraies sur ce film et ses coulisses ;
  • Étape 5 ("climax") : une histoire vraie/coulisse liée à l'univers de « ${movie} » (avec « ${movie} » cité naturellement dans "storyContext").
- ZÉRO SPOILER sur les rebondissements ou la fin de « ${movie} » !`;

    return { themeOverride, specialBadge, promptInstruction };
  }

  if (specialContext.kind === 'serie_climax' && specialContext.seriesTitle) {
    const series = specialContext.seriesTitle;
    const themeOverride = isEn
      ? `Series Spotlight: World of "${series}"`
      : `Série-Climax : Dans l’univers de « ${series} »`;
    const specialBadge: CapsuleSpecialBadge = {
      kind: 'serie_climax',
      label: isEn ? 'Tfarrej Series' : 'Série Tfarrej',
      highlight: series,
      sublabel: isEn
        ? `Special #${specialContext.capsuleNumber}`
        : `Spécial n°${specialContext.capsuleNumber}`,
    };

    const promptInstruction = isEn
      ? `\nSPECIAL EDITION — "SERIES SPOTLIGHT" (Capsule #${specialContext.capsuleNumber}):
- Tribute to the TV series "${series}" (already watched on Tfarrej).
- MANDATORY DIRECT CONNECTION IN GAMES: Make Step 3 ("brainGym": puzzle/order tied to "${series}"'s world, era, craft, or psychology) AND Step 4 ("flashQuiz": at least 2 of the 3 cards explicitly about verifiable cultural/production facts behind "${series}") AND Step 5 ("climax") directly anchored in "${series}"!
- ZERO SPOILERS! Never reveal plot endings or shocks.`
      : `\nÉDITION SPÉCIALE — « SÉRIE-CLIMAX TFARREJ » (Capsule n°${specialContext.capsuleNumber}) :
- Hommage direct à la série « ${series} » (déjà regardée dans Tfarrej).
- CONNEXION DIRECTE OBLIGATOIRE DANS LES JEUX : ancre explicitement l'Étape 3 ("brainGym"), au moins 2 cartes de l'Étape 4 ("flashQuiz") et l'Étape 5 ("climax") dans l'univers, les coulisses, les thèmes ou l'histoire réelle qui inspire « ${series} ».
- ZÉRO SPOILER sur les rebondissements de « ${series} » !`;

    return { themeOverride, specialBadge, promptInstruction };
  }

  if (specialContext.kind === 'visited_country' && specialContext.countryName) {
    const country = specialContext.countryName;
    const themeOverride = isEn
      ? `Cultural Horizon: Secrets of ${country}`
      : `Escapade Culturelle : Les secrets de ${country}`;
    const specialBadge: CapsuleSpecialBadge = {
      kind: 'visited_country',
      label: isEn ? 'Travel Echo' : 'Écho de Voyage',
      highlight: country,
      hidden: true,
    };

    const promptInstruction = isEn
      ? `\nDISCREET PERSONAL TOUCH — VISITED COUNTRY (Capsule #${specialContext.capsuleNumber}):
- Silently weave in a tribute to "${country}", a country the user has ALREADY visited.
- DO NOT display any country list or app name; instead, slip in 1-2 warm, natural winks inside "tagline", "howToUse.tip", or "storyContext" (for example: "A little nod to your time in ${country}..." or "As you might already know from visiting ${country}...").
- Anchor all 5 steps in "${country}": a cultural/travel-linked idiom, a vivid word tied to heritage, a clever history/geography logic puzzle about "${country}", true/false cultural facts vs myths, and a real surprising story + Scrabble word rooted in "${country}".`
      : `\nCLIN D'ŒIL DISCRET — PAYS VISITÉ (Capsule n°${specialContext.capsuleNumber}) :
- Cette capsule s'inspire secrètement d'un pays déjà visité par l'utilisateur : « ${country} ».
- N'affiche jamais de liste de pays ni le nom d'une autre application ; glisse plutôt 1 à 2 clins d'œil complices et naturels dans "tagline", "howToUse.tip" ou "storyContext" (par exemple : « Petit clin d’œil à ton passage en ${country}… » ou « Comme tu le sais peut-être déjà depuis ta visite… »).
- Ancre les 5 étapes dans « ${country} » : une expression évocatrice liée à la culture locale ou au voyage, un mot rare évocateur, un défi logique d'histoire/géographie sur « ${country} », 3 cartes Vrai/Piège sur des clichés ou faits réels de ce pays, et une anecdote vraie + mot Scrabble enracinée dans « ${country} ».`;

    return { themeOverride, specialBadge, promptInstruction };
  }

  if ((specialContext.kind === 'user_dish' || specialContext.kind === 'general_dish') && specialContext.dishName) {
    const dish = specialContext.dishName;
    const isGeneral = specialContext.kind === 'general_dish';
    const themeOverride = isEn
      ? `World Flavors: The Secrets of ${dish}`
      : isGeneral
        ? `Saveurs du Monde : Les secrets de « ${dish} »`
        : `Spécialité Insolite : Les secrets de « ${dish} »`;
    const specialBadge: CapsuleSpecialBadge = {
      kind: isGeneral ? 'general_dish' : 'user_dish',
      label: isEn
        ? isGeneral
          ? 'World Dish'
          : 'Tasted Dish'
        : isGeneral
          ? 'Saveurs du Monde'
          : 'Spécialité Khrouj',
      highlight: dish,
      sublabel:
        specialContext.countryName ||
        specialContext.placeName ||
        (isEn
          ? `Special #${specialContext.capsuleNumber}`
          : `Spécial n°${specialContext.capsuleNumber}`),
    };

    const promptInstruction = isEn
      ? `\nSPECIAL EDITION — "${isGeneral ? 'WORLD DISH' : 'FAVORITE DISH'}" (Capsule #${specialContext.capsuleNumber}):
- Spotlight the real dish "${dish}"${specialContext.countryName ? ` (${specialContext.countryName})` : ''}.
- MANDATORY DIRECT CONNECTION IN GAMES: Make Step 2 (sensory/culinary vocabulary), Step 3 ("brainGym": recipe logic, origin puzzle, or cooking order specifically about "${dish}"), Step 4 ("flashQuiz": at least 2 of 3 cards explicitly citing verified gastronomic history/myths about "${dish}"), and Step 5 ("climax") truly about "${dish}" and its real culinary history/culture!
- Stick 100% to verified gastronomic and cultural facts (do NOT tie it to any restaurant app).`
      : `\nÉDITION SPÉCIALE — « PLAT À L'HONNEUR : ${dish.toUpperCase()} » (Capsule n°${specialContext.capsuleNumber}) :
- Mets à l'honneur le plat réel « ${dish} »${specialContext.countryName ? ` (${specialContext.countryName})` : ''}.
- CONNEXION DIRECTE OBLIGATOIRE DANS LES JEUX :
  • Étape 2 ("rareWord") : mot culinaire ou sensoriel pertinent ;
  • Étape 3 ("brainGym") : énigme ou chronologie culinaire citant explicitement « ${dish} », ses ingrédients ou son secret de préparation ;
  • Étape 4 ("flashQuiz") : au moins 2 cartes Vrai/Piège dédiées directement à l'histoire vraie ou aux idées reçues sur « ${dish} » ;
  • Étape 5 ("climax") : anecdote historique vraie liée à la naissance ou à la tradition de « ${dish} ».
- Reste 100 % fidèle aux faits gastronomiques, culturels et étymologiques réels (inutile de mentionner une application ou un restaurant précis).`;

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

interface UniverseConfig {
  universe: CapsuleUniverse;
  themesFr: string[];
  themesEn: string[];
  directiveFr: string;
  directiveEn: string;
}

const CAPSULE_UNIVERSE_POOL: UniverseConfig[] = [
  {
    universe: 'country_culture',
    themesFr: [
      'Escales Insolites : Pays & Traditions Cachées',
      'Géographie Vivante : Secrets d’un Territoire',
      'Carnets du Monde : Coutumes & Merveilles Locales',
    ],
    themesEn: [
      'Hidden Places: A Surprising Country & Its Culture',
      'Living Geography: Local Secrets Around the World',
      'Traveler Notes: Everyday Wonders from Abroad',
    ],
    directiveFr:
      'UNIVERS PAYS & CULTURES : Choisis un vrai pays fascinant (Japon, Islande, Pérou, Maroc, Corée, Portugal, Géorgie, etc.) et ancre toute la capsule (expression, mot rare, énigme géographique/culturelle, vrai/faux sur les idées reçues du pays, et anecdote vraie + mot Scrabble) dans ce pays précis.',
    directiveEn:
      'COUNTRY & CULTURE UNIVERSE: Pick one fascinating real country (Japan, Iceland, Peru, Morocco, Italy, Norway, etc.) and anchor all 5 steps in that country (simple everyday idiom, useful word, geography/culture puzzle, fun true/false facts about the country, and a true local story).',
  },
  {
    universe: 'remarkable_figure',
    themesFr: [
      'Destins Hors Norme : Figures & Audace',
      'Portraits Oubliés : Génies & Explorateurs',
      'L’Empreinte d’un Personnage Inclassable',
    ],
    themesEn: [
      'Extraordinary Lives: Bold Minds in History',
      'Unsung Pioneers: Explorers & Inventors',
      'Profiles of Curiosity: People Who Changed the Game',
    ],
    directiveFr:
      'UNIVERS PERSONNAGES : Mets à l’honneur un vrai personnage historique, scientifique, artiste ou explorateur captivant (ex : Ada Lovelace, Ibn Battuta, Hedy Lamarr, Shackleton, Frida Kahlo, Nikola Tesla, etc.) et tisse toutes les étapes autour de son parcours réel, de ses traits de caractère et d’une anecdote vraie.',
    directiveEn:
      'REMARKABLE FIGURE UNIVERSE: Spotlight one real captivating historical person, inventor, explorer, or artist (e.g. Ada Lovelace, Ibn Battuta, Hedy Lamarr, Ernest Shackleton, Marie Curie) and connect every step simply to their real life and a vivid story.',
  },
  {
    universe: 'true_fact',
    themesFr: [
      'Faits Incroyables mais Vrais',
      'Coïncidences & Énigmes de l’Histoire',
      'Les Mystères Résolus de Notre Monde',
    ],
    themesEn: [
      'Strange But True: Amazing Real Facts',
      'History’s Greatest Surprises & Coincidences',
      'Real-World Mysteries Solved',
    ],
    directiveFr:
      'UNIVERS FAITS RÉELS & ÉNIGMES : Pars d’un fait divers historique hallucinant, d’un mystère naturel ou d’une coïncidence vraie peu connue, vérifiable historiquement, et relie les 5 étapes à la compréhension de ce fait étonnant.',
    directiveEn:
      'TRUE FACTS & MYSTERIES UNIVERSE: Start from one astonishing verified true event, natural wonder, or surprising historical coincidence, and connect all 5 simple steps to unraveling that real story.',
  },
  {
    universe: 'science_invention',
    themesFr: [
      "L'Intuition Scientifique et les Coups de Génie",
      "L'Art de l'Inattendu et des Découvertes",
      'Secrets d’Inventions Qui Ont Changé Nos Vies',
    ],
    themesEn: [
      'Everyday Inventions & Happy Accidents',
      'Simple Science & Eureka Moments',
      'How Small Ideas Built the Modern World',
    ],
    directiveFr:
      'UNIVERS SCIENCE & INVENTIONS : Explore une découverte scientifique surprenante, l’origine inattendue d’un objet du quotidien ou un phénomène naturel fascinant.',
    directiveEn:
      'SCIENCE & INVENTIONS UNIVERSE: Explore one surprising scientific breakthrough or how an everyday invention started by pure luck.',
  },
  {
    universe: 'arts_culture',
    themesFr: [
      'Secrets de Chefs-d’Œuvre, Musique & Architecture',
      'Saveurs, Arts & Histoires de Création',
      'Les Coulisses d’un Monument Culturel',
    ],
    themesEn: [
      'Behind Great Art, Music & Food Traditions',
      'Iconic Landmarks & Creative Stories',
      'Hidden Stories of Everyday Culture',
    ],
    directiveFr:
      'UNIVERS ARTS & GASTRONOMIE : Plonge dans l’histoire cachée d’un monument célèbre, d’un tableau, d’un instrument de musique ou d’une tradition culinaire authentique.',
    directiveEn:
      'ARTS & CULTURE UNIVERSE: Dive into the real backstory of a famous building, song, painting, or food tradition in clear A2-B1 English.',
  },
  {
    universe: 'psychology_strategy',
    themesFr: [
      'La Psychologie Humaine et les Biais Subtils',
      'La Pensée Latérale et les Solutions Hors-Cadre',
      "L'Éloquence et le Pouvoir des Mots Justes",
    ],
    themesEn: [
      'Smart Thinking & Everyday Habits',
      'Lateral Thinking and Simple Solutions',
      'Everyday Communication & Social Skills',
    ],
    directiveFr:
      'UNIVERS PSYCHOLOGIE & STRATÉGIE : Décrypte un biais cognitif malin, une ruse célèbre ou l’art de communiquer avec finesse.',
    directiveEn:
      'MINDSET & STRATEGY UNIVERSE: Explore a clever everyday mindset trick, smart negotiation habit, or fun human behavior fact.',
  },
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

const GENERIC_FEEDBACK_ONLY_RX =
  /^(exact|tout juste|bravo|bien vu|parfait|c'est vrai|c'est juste|c'est faux|vrai|faux|pi[eè]ge|correct|spot on|true|false|trap|well spotted|well done|good job|right|nice|bonne r[eé]ponse|bien jou[eé])[\s!?.]*$/i;

function normalizeFlashQuiz(raw: any, language: ExpressionLanguage): any {
  const isEn = language === 'en';
  const baseExplanation = sanitizeExplanationText(raw?.explanation);

  const cards = Array.isArray(raw?.swipeCards)
    ? raw.swipeCards.map((card: any) => {
        const isTrue = Boolean(card?.isTrue);
        let feedback = sanitizeExplanationText(card?.feedback);
        const strippedLen = feedback.replace(/[^\p{L}\p{N}]/gu, '').length;

        if (!feedback || GENERIC_FEEDBACK_ONLY_RX.test(feedback) || strippedLen < 22) {
          const usableBase =
            baseExplanation &&
            baseExplanation.length >= 20 &&
            !GENERIC_FEEDBACK_ONLY_RX.test(baseExplanation)
              ? baseExplanation
              : '';
          const fallbackDetail =
            usableBase ||
            (isEn
              ? `This statement is ${isTrue ? 'factually accurate' : 'a common trap or misconception'} in light of today's topic.`
              : `Cette affirmation est ${isTrue ? 'factuellement exacte' : 'un piège courant'} au regard du mécanisme ou du fait étudié aujourd'hui.`);
          feedback = isTrue
            ? `${isEn ? 'True:' : 'Vrai :'} ${fallbackDetail}`
            : `${isEn ? 'False (trap):' : 'Faux (piège) :'} ${fallbackDetail}`;
        }

        return {
          statement: sanitizeExplanationText(card?.statement),
          isTrue,
          feedback,
        };
      })
    : [];

  return {
    ...raw,
    swipeCards: cards,
    explanation: baseExplanation,
  };
}

function buildReserveBridgeInstruction(
  reserveBridge: ReserveBridgeContext | undefined,
  language: ExpressionLanguage
): string {
  if (!reserveBridge) return '';
  const isEn = language === 'en';
  const domainLabel =
    reserveBridge.kind === 'dish'
      ? isEn
        ? 'culinary curiosity and flavors'
        : 'gastronomie, saveurs et art de la table'
      : reserveBridge.kind === 'documentary'
        ? isEn
          ? 'true-story investigation and real-world discovery'
          : 'documentaire, enquête réelle et découverte du monde'
        : reserveBridge.kind === 'actor'
          ? isEn
            ? 'charisma, performance craft, and storytelling'
            : 'jeu d’acteur, charisme et coulisses du septième art'
          : reserveBridge.kind === 'series'
            ? isEn
              ? 'long-form storytelling and memorable characters'
              : 'récits en série, tension narrative et personnages marquants'
            : isEn
              ? 'cinema mood and visual storytelling'
              : 'cinéma, mise en scène et regard visuel';

  const countryPart = reserveBridge.country
    ? isEn
      ? reserveBridge.isVisitedCountry
        ? ` Also echo the culture or atmosphere of "${reserveBridge.country}" (a country the user already visited — feel free to add 1 short natural wink like "As you may remember from visiting ${reserveBridge.country}..." WITHOUT mentioning any movie/dish/actor title or app name).`
        : ` Also echo a subtle cultural curiosity linked to "${reserveBridge.country}" (WITHOUT mentioning any specific title or list).`
      : reserveBridge.isVisitedCountry
        ? ` Glisse également un discret écho culturel à « ${reserveBridge.country} » (pays déjà visité par l'utilisateur — tu peux ajouter une touche complice du style « Puisque tu as déjà visité ${reserveBridge.country}, tu as peut-être déjà remarqué que… » sans jamais citer de titre ni de nom d'application).`
        : ` Glisse également une touche culturelle ou géographique liée à « ${reserveBridge.country} » (sans jamais dévoiler de titre précis).`
    : '';

  const essencePart = reserveBridge.clueEssence
    ? isEn
      ? ` Mirror this creative essence in at least one game/clue (${reserveBridge.genreOrOrigin || domainLabel}): "${reserveBridge.clueEssence}" — WITHOUT naming the secret title!`
      : ` Relie véritablement au moins un des jeux (Étape 3, 4 ou ambiance du Climax) à cet univers (${reserveBridge.genreOrOrigin || domainLabel}) : « ${reserveBridge.clueEssence} » — sans jamais révéler le titre ou nom secret !`
    : '';

  return isEn
    ? `\nTHEMATIC BRIDGE (GENUINE LINK, ZERO SPOILERS): Connect the theme mood and 1–2 games naturally to ${domainLabel}.${countryPart}${essencePart}`
    : `\nPONT THÉMATIQUE RÉEL (ZÉRO SPOILER) : Crée un vrai lien d'ambiance et de jeu avec ${domainLabel}.${countryPart}${essencePart}`;
}

function buildRealisticExtraLetters(
  rawExtras: unknown,
  targetWord: string,
  language: ExpressionLanguage,
  reserveHintLetters: string[] = [],
  difficultyLevel: CapsuleDifficultyLevel = DEFAULT_CAPSULE_DIFFICULTY_LEVEL
): string[] {
  const spec = getCapsuleDifficultySpec(difficultyLevel, language);
  const desirableCount =
    language === 'en'
      ? spec.extraLetterCount
      : targetWord.length >= 9
        ? Math.max(4, spec.extraLetterCount)
        : spec.extraLetterCount;
  const rareLetters = new Set(['X', 'K', 'Z', 'Q', 'W']);
  const commonPool =
    language === 'en'
      ? ['E', 'T', 'A', 'R', 'S', 'N', 'I', 'O', 'L', 'D']
      : ['E', 'R', 'S', 'T', 'A', 'N', 'I', 'L', 'O', 'M'];

  const seededReserve = reserveHintLetters
    .map((l) =>
      String(l || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .charAt(0)
    )
    .filter((ch) => ch.length === 1)
    .slice(0, Math.min(3, desirableCount));

  const cleanedExtras = Array.isArray(rawExtras)
    ? rawExtras
        .map((l) =>
          String(l || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/[^A-Z]/g, '')
            .charAt(0)
        )
        .filter((ch) => ch.length === 1 && !rareLetters.has(ch))
    : [];

  const result: string[] = [...seededReserve];
  for (const ch of cleanedExtras) {
    if (result.length >= desirableCount) break;
    if (!result.includes(ch)) {
      result.push(ch);
    }
  }

  const poolRotated = shuffleArray(commonPool);
  for (const fallbackChar of poolRotated) {
    if (result.length >= desirableCount) break;
    if (!result.includes(fallbackChar)) {
      result.push(fallbackChar);
    }
  }

  return shuffleArray(result);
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

function buildReviewPromptInstruction(
  reviewContext: ExpressionReviewContext | undefined,
  language: ExpressionLanguage
): string {
  if (!reviewContext || reviewContext.targetExpressions.length < 3) return '';
  const isEn = language === 'en';
  const targetLines = reviewContext.targetExpressions
    .map(
      (item, i) =>
        `  ${i + 1}. "${item.phrase}"${item.meaning ? ` (meaning: "${item.meaning}")` : ''}`
    )
    .join('\n');
  const decoyList = reviewContext.distractorExpressions.length
    ? reviewContext.distractorExpressions.map((d) => `"${d.phrase}"`).join(', ')
    : isEn
      ? 'none'
      : 'aucun';

  if (isEn) {
    return `\nSPECIAL MILESTONE — CAPSULE #${reviewContext.capsuleNumber} EXPRESSION REVIEW STORY (FORMAT B, REPLACES STEP 1):
- In this milestone English capsule, Step 1 is replaced by a SINGLE continuous connected story ("expressionReview") where the user must slot ONLY these previously learned English idioms:
${targetLines}
- Do NOT write any of these target phrases (nor these decoy idioms already in the user's bank: [${decoyList}]) inside "storyWithBlanks"!
- Write "storyWithBlanks" as ONE cohesive, vivid continuous short story (4 to 6 sentences in clear A2-B1 English) containing exact placeholders [[1]], [[2]], ... [[${reviewContext.targetExpressions.length}]] where each numbered idiom fits smoothly in context.
- Also output "expressionReview" JSON object:
  "expressionReview": {
    "storyTitle": "Short title for the reunion story",
    "storyContext": "1 short framing sentence",
    "storyWithBlanks": "Continuous story text placing [[1]]..[[${reviewContext.targetExpressions.length}]] naturally in context WITHOUT leaking the idioms around any marker",
    "blanks": [
      { "index": 1, "phrase": "${reviewContext.targetExpressions[0]?.phrase}", "insertedForm": "exact conjugated form that replaces [[1]]" }
    ],
    "recapNote": "1 celebratory recap sentence"
  }`;
  }

  return `\nÉPREUVE SPÉCIALE — CAPSULE N°${reviewContext.capsuleNumber} HISTOIRE À TROUS DES EXPRESSIONS (FORMAT B, REMPLACE L'ÉTAPE 1) :
- Pour cette 10e capsule en français, l'Étape 1 est remplacée par UNE SEULE histoire continue à trous ("expressionReview") où l'utilisateur doit replacer UNIQUEMENT ces expressions françaises apprises précédemment :
${targetLines}
- INTERDICTION d'écrire ces expressions cibles (ni les leurres déjà appris [${decoyList}]) en clair dans "storyWithBlanks" !
- Rédige "storyWithBlanks" comme un SEUL récit fluide et cohérent (4 à 6 phrases en français naturel) intégrant exactement les marqueurs [[1]], [[2]], ... [[${reviewContext.targetExpressions.length}]] aux endroits précis où chaque expression s'insère naturellement.
- Ajoute l'objet JSON "expressionReview" :
  "expressionReview": {
    "storyTitle": "Titre court du récit continu",
    "storyContext": "1 phrase posant le décor",
    "storyWithBlanks": "Récit continu contenant chaque marqueur [[1]]..[[${reviewContext.targetExpressions.length}]] sans jamais dévoiler l'expression autour du trou",
    "blanks": [
      { "index": 1, "phrase": "${reviewContext.targetExpressions[0]?.phrase}", "insertedForm": "forme exacte accordée qui remplace [[1]]" }
    ],
    "recapNote": "1 courte phrase de félicitation récapitulant ces expressions."
  }`;
}

function buildWordRecallPromptInstruction(
  wordRecallContext: WordRecallContext | undefined,
  language: ExpressionLanguage
): string {
  if (!wordRecallContext || wordRecallContext.targetWords.length === 0) return '';
  const isEn = language === 'en';

  if (wordRecallContext.mode === 'place_in_context') {
    const wordLines = wordRecallContext.targetWords
      .map((w, i) => `  ${i + 1}. "${w.word}" (definition: "${w.definition}")`)
      .join('\n');

    if (isEn) {
      return `\nMEMORY RECALL GAME IN THIS CAPSULE (ONLY 1 RECALL GAME — "place_in_context"):
- The user already unlocked these English words earlier. Craft ONE short, natural 2-3 sentence mini-story ("wordRecall.storyWithBlanks") with placeholders [[1]]..[[${wordRecallContext.targetWords.length}]] where ONLY these words fit:
${wordLines}
- NEVER print any of those words directly in the text outside the marker!
- Output JSON key:
  "wordRecall": {
    "title": "Short title",
    "intro": "1 short prompt sentence",
    "storyWithBlanks": "Cohesive 2-3 sentence mini-text with exact [[1]]..[[${wordRecallContext.targetWords.length}]] markers",
    "blanks": [{ "index": 1, "word": "${wordRecallContext.targetWords[0]?.word}", "insertedForm": "exact form in sentence" }],
    "explanation": "Quick 1-sentence recap"
  }`;
    }

    return `\nJEU RAPPEL DE MOTS APPRIS (UN SEUL JEU PAR CAPSULE — "place_in_context") :
- L'utilisateur a déjà découvert ces mots dans de précédentes capsules. Rédige UN court texte fluide de 2 à 3 phrases ("wordRecall.storyWithBlanks") contenant exactement les marqueurs [[1]]..[[${wordRecallContext.targetWords.length}]] où chacun s'insère au bon endroit :
${wordLines}
- INTERDICTION d'écrire ces mots ou leur racine en clair autour des marqueurs !
- Ajoute le champ JSON "wordRecall" :
  "wordRecall": {
    "title": "Titre court du rappel",
    "intro": "1 courte phrase de consigne",
    "storyWithBlanks": "Récit cohérent de 2-3 phrases avec [[1]]..[[${wordRecallContext.targetWords.length}]]",
    "blanks": [{ "index": 1, "word": "${wordRecallContext.targetWords[0]?.word}", "insertedForm": "forme exacte accordée dans la phrase" }],
    "explanation": "Courte explication récapitulative."
  }`;
  }

  const focus = wordRecallContext.targetWords[0];
  if (wordRecallContext.mode === 'find_definition') {
    if (isEn) {
      return `\nMEMORY RECALL GAME IN THIS CAPSULE (ONLY 1 RECALL GAME — "find_definition"):
- Test whether the user remembers the true meaning of previously learned word "${focus.word}" (true meaning: "${focus.definition}").
- Add JSON key:
  "wordRecall": {
    "title": "Memory Check: True Meaning",
    "prompt": "Which definition matches '${focus.word}'?",
    "wrongDefinitions": ["Plausible wrong English definition 1", "Plausible wrong English definition 2"],
    "explanation": "Short friendly reminder of why '${focus.word}' means that."
  }`;
    }
    return `\nJEU RAPPEL DE MOTS APPRIS (UN SEUL JEU PAR CAPSULE — "find_definition") :
- Teste si l'utilisateur retrouve la vraie définition du mot déjà appris « ${focus.word} » (vrai sens : « ${focus.definition} »).
- Ajoute le champ JSON "wordRecall" :
  "wordRecall": {
    "title": "Mémoire : Sens du mot appris",
    "prompt": "Quelle définition correspond exactement à « ${focus.word} » ?",
    "wrongDefinitions": ["Fausse définition plausible mais inexacte 1", "Fausse définition plausible mais inexacte 2"],
    "explanation": "Courte explication pédagogique rappelant le vrai sens de « ${focus.word} »."
  }`;
  }

  // find_word_from_definition
  if (isEn) {
    return `\nMEMORY RECALL GAME IN THIS CAPSULE (ONLY 1 RECALL GAME — "find_word_from_definition"):
- Show the saved definition "${focus.definition}" and let the user pick "${focus.word}".
- Add JSON key:
  "wordRecall": {
    "title": "Memory Check: Recall the Word",
    "prompt": "Which previously learned word fits this definition?",
    "wrongWords": ["DecoyWord1", "DecoyWord2", "DecoyWord3"],
    "explanation": "1 short recap sentence connecting '${focus.word}' to its meaning."
  }`;
  }
  return `\nJEU RAPPEL DE MOTS APPRIS (UN SEUL JEU PAR CAPSULE — "find_word_from_definition") :
- Affiche la définition déjà apprise « ${focus.definition} » pour retrouver le mot exact « ${focus.word} ».
- Ajoute le champ JSON "wordRecall" :
  "wordRecall": {
    "title": "Mémoire : Retrouver le mot",
    "prompt": "Quel mot déjà appris correspond exactement à cette définition ?",
    "wrongWords": ["AutreMot1", "AutreMot2", "AutreMot3"],
    "explanation": "1 courte phrase rappelant l'usage de « ${focus.word} »."
  }`;
}

const CREATIVE_ANGLES_FR = [
  'Antiquité & bassin méditerranéen',
  'Inventions insolites du XIXe siècle',
  'Asie de l’Est : arts, savoir-faire et traditions',
  'Explorations maritimes et grandes traversées',
  'Astronomie, horlogerie et mesure du temps',
  'Architecture audacieuse et monuments méconnus',
  'Origine surprenante des mots et expressions',
  'Océans, déserts et phénomènes naturels rares',
  'Musique, acoustique et instruments oubliés',
  'Gastronomie du monde et routes des épices',
  'Ruses historiques, diplomatie et stratégie',
  'Médecine, botanique et découvertes de hasard',
  'Europe du Nord : climat, mythes et ingéniosité',
  'Afrique : carrefours commerciaux et manuscrits anciens',
  'Amériques : civilisations anciennes et grands défis',
  'Physique du quotidien, optique et illusions d’optique',
];

const CREATIVE_ANGLES_EN = [
  'Ancient Mediterranean worlds and daily life',
  'Clever 19th-century inventions and happy accidents',
  'East Asian craft, design, and surprising habits',
  'Ocean voyages, maps, and navigation mysteries',
  'Stars, clocks, and how humans learned to measure time',
  'Unusual buildings and clever engineering around the world',
  'Fun word origins and everyday language surprises',
  'Wild nature, volcanoes, oceans, and rare weather',
  'Music, sound tricks, and forgotten instruments',
  'World food traditions and spice route stories',
  'Clever real-life bluffs, puzzles, and smart decisions',
  'Nature, plants, and accidental science discoveries',
  'Northern Europe life, climate tricks, and folklore',
  'African crossroads, old libraries, and trade cities',
  'Ancient Americas and bold explorers',
  'Everyday physics, light, mirrors, and optical illusions',
];

function computeSeedHash(raw: string): number {
  let h = 0;
  for (let i = 0; i < raw.length; i++) {
    h = (h << 5) - h + raw.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

export async function generateDailyCapsuleAction(
  dateStr: string,
  excludeWords: string[] = [],
  clientGroqKey?: string,
  language: ExpressionLanguage = 'fr',
  specialContext?: SpecialCapsuleContext,
  reserveHintLetters: string[] = [],
  reserveBridge?: ReserveBridgeContext,
  expressionReviewContext?: ExpressionReviewContext,
  wordRecallContext?: WordRecallContext,
  excludeSignatures?: FallbackExclusionSignatures,
  difficultyLevel: CapsuleDifficultyLevel = DEFAULT_CAPSULE_DIFFICULTY_LEVEL,
  playerSeed = ''
): Promise<{
  success: boolean;
  capsule: DailyCapsule | null;
  isAiGenerated?: boolean;
  allFallbacksExhausted?: boolean;
  error?: string;
}> {
  const diffSpec = getCapsuleDifficultySpec(difficultyLevel, language);
  const apiKey = process.env.GROQ_API_KEY?.trim() || clientGroqKey?.trim();
  const baseDate = dateStr.replace(/-bonus$/, '');
  const sessionNonce = `${playerSeed || 'guest'}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  const activeReviewContext =
    expressionReviewContext &&
    expressionReviewContext.language === language &&
    expressionReviewContext.targetExpressions.length >= 3
      ? expressionReviewContext
      : undefined;
  const activeWordRecallContext =
    !activeReviewContext &&
    wordRecallContext &&
    wordRecallContext.language === language &&
    wordRecallContext.targetWords.length >= 1
      ? wordRecallContext
      : undefined;
  const initialSpecialMeta = buildSpecialCapsuleMeta(specialContext, language);
  const reserveBridgeInstruction = buildReserveBridgeInstruction(reserveBridge, language);
  const reviewPromptInstruction = buildReviewPromptInstruction(activeReviewContext, language);
  const wordRecallPromptInstruction = buildWordRecallPromptInstruction(
    activeWordRecallContext,
    language
  );

  const pickUniverseConfig = (): UniverseConfig => {
    if (specialContext?.kind === 'visited_country') {
      return CAPSULE_UNIVERSE_POOL.find((u) => u.universe === 'country_culture')!;
    }
    if (
      specialContext?.kind === 'user_dish' ||
      specialContext?.kind === 'general_dish' ||
      specialContext?.kind === 'movie_dish'
    ) {
      return CAPSULE_UNIVERSE_POOL.find((u) => u.universe === 'arts_culture')!;
    }
    return CAPSULE_UNIVERSE_POOL[Math.floor(Math.random() * CAPSULE_UNIVERSE_POOL.length)];
  };

  const chosenUniverseCfg = pickUniverseConfig();
  const chosenUniverse = chosenUniverseCfg.universe;

  const enrichWithWiki = async (capsule: DailyCapsule): Promise<DailyCapsule> => {
    const wikiTerm = capsule.climax.wikiSearchTerm || capsule.climax.storyTitle;
    const heroTerm = capsule.heroSearchTerm || wikiTerm;
    const [wikiMeta, heroMeta] = await Promise.all([
      fetchWikipediaMeta(wikiTerm, language),
      heroTerm && heroTerm !== wikiTerm ? fetchWikipediaMeta(heroTerm, language) : Promise.resolve(null),
    ]);

    const saltBase = `${dateStr}-${language}-${chosenUniverse}-${playerSeed || 'anon'}-${Date.now().toString(36)}`;
    const rotatedHeroFallback = pickRotatedLocalImage(`${saltBase}-hero`, HERO_LOCAL_POOL);
    const externalHero =
      capsule.heroImageUrl && !capsule.heroImageUrl.startsWith('/images/5amem/')
        ? capsule.heroImageUrl
        : undefined;
    const externalClimax =
      capsule.climax.imageUrl && !capsule.climax.imageUrl.startsWith('/images/5amem/')
        ? capsule.climax.imageUrl
        : undefined;
    const resolvedHeroImg =
      heroMeta?.imageUrl ||
      wikiMeta?.imageUrl ||
      externalHero ||
      rotatedHeroFallback;
    const resolvedClimaxImg =
      wikiMeta?.imageUrl ||
      externalClimax ||
      pickRotatedLocalImage(`${saltBase}-climax`, HERO_LOCAL_POOL);

    // Garantir 4 bannières distinctes dans la même capsule autant que possible
    const pickDistinctStepImg = (seedKey: string, used: Set<string>): string => {
      const start = computeSeedHash(seedKey) % STEP_BANNER_POOL.length;
      for (let off = 0; off < STEP_BANNER_POOL.length; off++) {
        const candidate = STEP_BANNER_POOL[(start + off) % STEP_BANNER_POOL.length];
        if (!used.has(candidate)) {
          used.add(candidate);
          return candidate;
        }
      }
      return STEP_BANNER_POOL[start];
    };
    const usedStepImgs = new Set<string>();
    const step1Img = capsule.stepImages?.step1 || pickDistinctStepImg(`${saltBase}-s1`, usedStepImgs);
    usedStepImgs.add(step1Img);
    const step2Img = capsule.stepImages?.step2 || pickDistinctStepImg(`${saltBase}-s2`, usedStepImgs);
    usedStepImgs.add(step2Img);
    const step3Img = capsule.stepImages?.step3 || pickDistinctStepImg(`${saltBase}-s3`, usedStepImgs);
    usedStepImgs.add(step3Img);
    const step4Img =
      capsule.stepImages?.step4 ||
      (wikiMeta?.imageUrl && wikiMeta.imageUrl !== resolvedHeroImg && !usedStepImgs.has(wikiMeta.imageUrl)
        ? wikiMeta.imageUrl
        : pickDistinctStepImg(`${saltBase}-s4`, usedStepImgs));

    return {
      ...capsule,
      language,
      difficultyLevel,
      universe: capsule.universe || chosenUniverse,
      heroImageUrl: resolvedHeroImg,
      stepImages: {
        step1: step1Img,
        step2: step2Img,
        step3: step3Img,
        step4: step4Img,
      },
      climax: {
        ...capsule.climax,
        imageUrl: resolvedClimaxImg,
        imageCaption: capsule.climax.imageCaption || wikiMeta?.caption,
        storyUrl:
          wikiMeta?.articleUrl ||
          capsule.climax.storyUrl ||
          buildWikipediaSearchUrl(wikiTerm, language),
      },
    };
  };

  const tryBuildSafeFallback = async (): Promise<{
    success: boolean;
    capsule: DailyCapsule | null;
    isAiGenerated?: boolean;
    allFallbacksExhausted?: boolean;
    error?: string;
  }> => {
    const baseFallback = findUnplayedFallbackCapsule(
      dateStr,
      language,
      excludeWords,
      excludeSignatures,
      difficultyLevel,
      playerSeed
    );
    if (!baseFallback) {
      return {
        success: false,
        capsule: null,
        isAiGenerated: false,
        allFallbacksExhausted: true,
        error:
          language === 'en'
            ? 'Could not generate a brand-new unseen capsule right now (AI temporarily unavailable and all offline backups have already been played). Please retry.'
            : 'Impossible de générer une capsule inédite pour le moment (IA temporairement indisponible et toutes les capsules de secours ont déjà été jouées). Réessayez.',
      };
    }

    const attachedReview = activeReviewContext
      ? buildLocalFallbackExpressionReview(activeReviewContext, baseFallback.theme)
      : undefined;
    const attachedRecall = activeWordRecallContext
      ? buildLocalFallbackWordRecall(activeWordRecallContext)
      : undefined;
    const fallback = await enrichWithWiki({
      ...baseFallback,
      ...(attachedReview ? { expressionReview: attachedReview } : {}),
      ...(attachedRecall ? { wordRecall: attachedRecall } : {}),
      climax: {
        ...baseFallback.climax,
        extraLetters: buildRealisticExtraLetters(
          baseFallback.climax.extraLetters,
          baseFallback.climax.targetWord,
          language,
          reserveHintLetters,
          difficultyLevel
        ),
      },
    });
    return {
      success: true,
      capsule: fallback,
      isAiGenerated: false,
    };
  };

  if (!apiKey) {
    return tryBuildSafeFallback();
  }

  const themePool =
    language === 'en' ? chosenUniverseCfg.themesEn : chosenUniverseCfg.themesFr;
  const anglePool = language === 'en' ? CREATIVE_ANGLES_EN : CREATIVE_ANGLES_FR;
  const chosenTheme =
    initialSpecialMeta.themeOverride ||
    themePool[computeSeedHash(`${sessionNonce}-theme`) % themePool.length];
  const chosenCreativeAngle =
    anglePool[computeSeedHash(`${sessionNonce}-angle`) % anglePool.length];
  const universeDirective =
    !initialSpecialMeta.themeOverride
      ? `\n${language === 'en' ? chosenUniverseCfg.directiveEn : chosenUniverseCfg.directiveFr}`
      : '';
  const preferOrderMechanic = Math.random() < 0.45;
  const recentExclusions = excludeWords.slice(0, 180).join(', ');
  const recentPlayedStories = (excludeSignatures?.storyTitles || []).slice(0, 100).join(' | ');
  const recentPlayedWikiTerms = (excludeSignatures?.wikiTerms || []).slice(0, 80).join(' | ');
  const recentPlayedExpressions = (excludeSignatures?.expressions || []).slice(0, 80).join(' | ');
  const recentPlayedThemes = (excludeSignatures?.themes || []).slice(0, 50).join(' | ');
  const recentSpecialRefs = (excludeSignatures?.specialReferences || []).slice(0, 50).join(' | ');
  const uniquenessDirectiveEn = `\nUNIQUE PERSONAL EDITION (nonce: ${sessionNonce}):
- This capsule is crafted UNIQUELY for this individual player — different players on the same date MUST receive completely different stories, countries, historical figures, idioms, and words!
- Creative sub-angle to explore today (unless overridden by a special movie/dish edition): "${chosenCreativeAngle}".
- STRICT ZERO-REPLAY & ZERO-SIMILARITY RULE (cross-language): NEVER repeat, translate, adapt, or pick a topic closely related to ANY already-played story [${recentPlayedStories || 'none yet'}], Wikipedia subject/person/event [${recentPlayedWikiTerms || 'none yet'}], special subject [${recentSpecialRefs || 'none yet'}], or theme [${recentPlayedThemes || 'none yet'}]. Pick a COMPLETELY unrelated historical event, country, figure, or discovery!`;
  const uniquenessDirectiveFr = `\nÉDITION PERSONNELLE UNIQUE (jeton : ${sessionNonce}) :
- Cette capsule est créée SPÉCIFIQUEMENT pour ce joueur — deux joueurs le même jour NE doivent PAS recevoir la même histoire, le même pays, le même personnage ni la même expression !
- Angle créatif inédit à privilégier aujourd'hui (sauf édition spéciale film/série/plat) : « ${chosenCreativeAngle} ».
- RÈGLE STRICTE ZÉRO REJEU ET ZÉRO SUJET PROCHE (FR & EN confondus) : INTERDICTION ABSOLUE de reprendre, traduire, paraphraser ou frôler l'un des récits déjà joués [${recentPlayedStories || 'aucun encore'}], sujets/personnages/lieux Wikipédia déjà abordés [${recentPlayedWikiTerms || 'aucun encore'}], références spéciales [${recentSpecialRefs || 'aucune encore'}] ou thèmes récents [${recentPlayedThemes || 'aucun encore'}]. Choisis un fait, un lieu ou un personnage RADICALEMENT différent !`;

  const adaptiveLevelDirectiveEn =
    difficultyLevel === 1
      ? `ADAPTIVE DIFFICULTY — LEVEL 1 (GENTLE A1-A2):
- User scored under 15/20 last time in English: make this capsule noticeably EASIER, warmer, and immediately accessible.
- Use very short everyday sentences (max 10 words), ultra-common high-frequency idioms (e.g. "Break the ice", "Once in a blue moon"), clear obvious distractors, straightforward Brain Gym & Swipe questions, a familiar 4-5 letter concrete "targetWord", and only 1 decoy letter in "extraLetters".`
      : difficultyLevel === 3
        ? `ADAPTIVE DIFFICULTY — LEVEL 3 (STEPPED UP B1+-B2):
- User scored > 18/20 last time in English: RAISE the challenge thoughtfully!
- Use natural, richer B1+-B2 English with nuanced phrasing, less obvious idiomatic expressions, plausible subtle distractors, deeper analytical Brain Gym & tricky Swipe Reflex cards, a richer ${diffSpec.targetWordMin}-${diffSpec.targetWordMax} letter "targetWord", and ${diffSpec.extraLetterCount} realistic decoy letters.`
        : difficultyLevel === 4
          ? `ADAPTIVE DIFFICULTY — LEVEL 4 (ADVANCED B2-C1):
- User excelled (> 18/20 repeatedly) in English: craft an ELEVATED B2-C1 intellectual capsule.
- Use crisp B2-C1 idiomatic expressions, sophisticated nuanced vocabulary in Step 2, subtle near-plausible distractors, sharp lateral-thinking puzzles & counter-intuitive true/false myths, a ${diffSpec.targetWordMin}-${diffSpec.targetWordMax} letter nuanced "targetWord" with indirect clues, and ${diffSpec.extraLetterCount} plausible decoy letters.`
          : `ADAPTIVE DIFFICULTY — LEVEL 2 (STANDARD A2-B1):
- Write clear, accessible A2-B1 everyday English sentences (max 10-14 words each) that any French-speaking learner understands smoothly, with a concrete ${diffSpec.targetWordMin}-${diffSpec.targetWordMax} letter "targetWord" and ${diffSpec.extraLetterCount} decoy letters.`;

  const adaptiveLevelDirectiveFr =
    difficultyLevel === 1
      ? `NIVEAU ADAPTATIF — PALIER 1 (ACCESSIBLE & FLUIDE) :
- L'utilisateur a obtenu moins de 15/20 la dernière fois en français : RENDS cette capsule plus accessible et encourageante.
- Choisis une expression courante limpide, un mot juste concret et non obscur, des distracteurs franchement distincts pour éviter les pièges ambigus, des indices Scrabble explicites, un "targetWord" de ${diffSpec.targetWordMin} à ${diffSpec.targetWordMax} lettres maximum et ${diffSpec.extraLetterCount} lettres pièges.`
      : difficultyLevel === 3
        ? `NIVEAU ADAPTATIF — PALIER 3 (SOUTENU & EXIGEANT) :
- L'utilisateur a dépassé 18/20 la dernière fois en français : AUGMENTE nettement le niveau !
- Utilise une expression idiomatique plus fine ou littéraire, un mot rare exigeant et élégant, des distracteurs crédibles et proches sémantiquement, des énigmes de réflexion plus pointues, des cartes Swipe piégeuses nuancées, un "targetWord" de ${diffSpec.targetWordMin} à ${diffSpec.targetWordMax} lettres peu évident avec un indice indirect, et ${diffSpec.extraLetterCount} lettres pièges réalistes.`
        : difficultyLevel === 4
          ? `NIVEAU ADAPTATIF — PALIER 4 (ÉRUDIT & EXPERT) :
- L'utilisateur excelle (> 18/20 à répétition) en français : conçois une capsule d'un niveau littéraire, intellectuel et stratégique relevé.
- Privilégie une tournure idiomatique rare ou classique, un vocable recherché de haute précision, des leurres très crédibles demandant un vrai discernement, une énigme complexe, un "targetWord" soutenu de ${diffSpec.targetWordMin} à ${diffSpec.targetWordMax} lettres aux indices métaphoriques subtils et ${diffSpec.extraLetterCount} lettres pièges très fréquentes.`
          : `NIVEAU ADAPTATIF — PALIER 2 (CULTIVÉ STANDARD) :
- Niveau cultivé équilibré : expression riche mais naturelle, mot rare élégant, énigmes stimulantes, "targetWord" de ${diffSpec.targetWordMin} à ${diffSpec.targetWordMax} lettres et ${diffSpec.extraLetterCount} lettres pièges réalistes.`;

  const systemPrompt =
    language === 'en'
      ? `You are the lead game designer and cultural curator for Kol Youm.
Design a ${diffSpec.cefrEn} English Capsule around the theme: "${chosenTheme}".${universeDirective}${uniquenessDirectiveEn}${initialSpecialMeta.promptInstruction}${reserveBridgeInstruction}${reviewPromptInstruction}${wordRecallPromptInstruction}

${adaptiveLevelDirectiveEn}

CRITICAL LANGUAGE & GRAMMAR RULES:
1. STRICT MONOLINGUAL ENGLISH (target CEFR level: ${diffSpec.cefrEn}): Match vocabulary, sentence complexity, and trap subtlety to Level ${difficultyLevel} (${diffSpec.cefrEn}). Provide accurate helpful French translations inside "meaningFR" and "equivalentFR".
2. Step 1 (English Idiom at ${diffSpec.cefrEn} level):
   - "expression": English idiom adapted to ${diffSpec.cefrEn} (e.g. Level 1-2: "Break the ice", "Piece of cake"; Level 3-4: "Beat around the bush", "Cut corners", "A blessing in disguise", "Play devil's advocate").
   - "dialogueTarget": exact conjugated phrase fitting inside speakerB's reply.
   - "distractorExpressions": 2 wrong idioms ALREADY conjugated in the EXACT same tense, person, article form, and case as "dialogueTarget".
   - "meaningDistractors": 2 plausible wrong 1-sentence English explanations scaled in subtlety to Level ${difficultyLevel}.
   - Split speakerB cleanly into "text", "beforeBlank", and "afterBlank" around "dialogueTarget".
3. Step 2 (${diffSpec.cefrEn} Vocabulary Word):
   - Choose a fitting English word calibrated to Level ${difficultyLevel} (${diffSpec.cefrEn}). Keep "definition" concise (1 clear sentence).
   - Fill "meaningFR" with an accurate French translation AND "distractorWords" with 2 English words of the same grammatical type.
   - In "nuanceQuestion", provide "correctChoice" (the accurate nuance) and "wrongChoices" (2 wrong choices). The server will shuffle them.
4. Step 3 (Brain Gym - ZERO INDEX CALCULATION):
   - ${preferOrderMechanic ? 'Use "order" mechanic: output "orderedSteps" as 4 clear English steps ALREADY IN THEIR TRUE CHRONOLOGICAL/LOGICAL ORDER from step 1 to step 4. NEVER output index numbers like (0), (1), (2), (3) in the explanation!' : 'Use "grid" mechanic: output "correctOption" (the single true/odd-one-out answer) and "wrongOptions" (3 plausible distractors scaled to Level ' + difficultyLevel + '). Keep facts verifiable. NEVER cite array indices like (0), (1) in the explanation!'}
   - Supply 4 icon keys (NO emojis!) from ["search", "zap", "compass", "gem", "shield", "clock", "sparkles", "award", "puzzle", "landmark", "target"] in "optionBadges".
5. Step 4 (Swipe Reflex):
   - 3 crisp English true/false statements in "swipeCards" ({ statement, isTrue, feedback }).
   - CRITICAL EXPLANATION RULE: Every card's "feedback" MUST explain clearly WHY the statement is true or false in 1-2 complete sentences (12-28 words). NEVER output empty praise like "Correct!" or "Trap!" alone.
6. Step 5 (Contextual Story & ${diffSpec.targetWordMin}-${diffSpec.targetWordMax} Letter Scrabble):
   - Provide "storyContext" (1 framing sentence setting era, place, and link to "${chosenTheme}").
   - "wikiSearchTerm": exact English Wikipedia page title.
   - "storyText": 2-3 cohesive sentences continuing naturally from "storyContext" and stopping right before the missing word ("...").
   - "targetWord": UPPERCASE English word (**${diffSpec.targetWordMin} to ${diffSpec.targetWordMax} letters**, A-Z ONLY) calibrated to Level ${difficultyLevel} (${diffSpec.cefrEn}).
   - STRICT ZERO-COLLISION RULE: "targetWord" (including plurals or same grammatical root) MUST NEVER match or appear anywhere inside Step 1 ("expression" / "expressionReview"), Step 2 ("rareWord"), Step 3 ("brainGym"), Step 4 ("flashQuiz"), nor any previously learned word in [${recentExclusions}].
   - STRICT ANTI-LEAK RULE: NEVER include "targetWord", its grammatical root, or any obvious cognate inside "storyTitle", "storyContext", "storyText", "mysteryClue", or "secondaryClue".
   - "mysteryClue": a well-calibrated clue matching Level ${difficultyLevel}.
   - "secondaryClue": a second helpful angle (etymology or nuance, no root leak) shown when asking for a second hint.
   - "wordExplanation": clear 1-2 sentence explanation of what "targetWord" means.
   - "extraLetters": strictly ${diffSpec.extraLetterCount} realistic decoy letter${diffSpec.extraLetterCount > 1 ? 's' : ''} (A-Z).
7. Never reuse these already-learned words: [${recentExclusions}], nor already-played stories [${recentPlayedStories}], nor already-played idioms [${recentPlayedExpressions}]. Create a fresh, never-played capsule.
8. NEVER present an answer or fact without a clear brief explanation.

Return strict JSON matching this schema:
{
  "theme": "${chosenTheme}",
  "tagline": "Evocative short quote or literary subtitle tied to today's story/subject (max 10 words, never a generic slogan)",
  "heroSearchTerm": "Exact visual English Wikipedia page title representing this country, figure, or topic for the hero image",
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
    "meaningDistractors": ["Plausible wrong English meaning 1", "Plausible wrong English meaning 2"],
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
    "whyItsCool": "Why this word is handy in English",
    "meaningFR": "Traduction courte en français",
    "distractorWords": ["Other English word 1", "Other English word 2"],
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
      { "statement": "Short English statement 1", "isTrue": true, "feedback": "True: clear 1-2 sentence explanation of why this fact or origin holds." },
      { "statement": "Short tricky English statement 2", "isTrue": false, "feedback": "False (trap): clear 1-2 sentence explanation revealing what is actually true instead." },
      { "statement": "Short English statement 3", "isTrue": true, "feedback": "True: clear 1-2 sentence explanation giving the concrete context or mechanism." }
    ],
    "question": "Fallback English question",
    "options": ["A", "B", "C", "D"],
    "correctIndex": 0,
    "explanation": "Concise factual English explanation"
  },
  "climax": {
    "storyTitle": "Short English story title",
    "storyContext": "1 framing sentence setting era, place, stakes, and link to today's theme",
    "wikiSearchTerm": "Exact English Wikipedia title",
    "imageCaption": "City, year",
    "storyText": "Short 2-3 sentence true story in English ending right before the target word (NEVER mention the target word or its root anywhere)...",
    "mysteryClue": "Indirect riddle calibrated to Level ${difficultyLevel} without root words",
    "secondaryClue": "Different explanatory angle or etymological hint without root words",
    "wordExplanation": "Clear 1-2 sentence explanation of targetWord's exact meaning and nuance",
    "targetWord": "TARGET",
    "extraLetters": ["E", "T"],
    "storyResolution": "Memorable 1-2 sentence resolution in English"
  }
}`
      : `Tu es le concepteur intellectuel et game designer en chef de Kol Youm.
Conçois une Capsule 5amem 100 % EN FRANÇAIS (${diffSpec.labelFr}), factuellement rigoureuse, visuelle et cohérente autour du thème : "${chosenTheme}".${universeDirective}${uniquenessDirectiveFr}${initialSpecialMeta.promptInstruction}${reserveBridgeInstruction}${reviewPromptInstruction}${wordRecallPromptInstruction}

${adaptiveLevelDirectiveFr}

RÈGLES STRICTES DE LANGUE, VÉRACITÉ ET LOGIQUE :
1. MONOLINGUE FRANÇAIS STRICT : Toute la capsule (titre, dialogue A et B, les 3 choix, mot rare, puzzle, cartes réflexe, anecdote, mot Scrabble et explications) DOIT ÊTRE 100 % EN FRANÇAIS.
2. Étape 1 (Expression française) :
   - "expression" : forme dictionnaire (ex: "Tourner autour du pot").
   - "dialogueTarget" : forme EXACTE conjuguée/accordée qui complète speakerB.
   - "distractorExpressions" : 2 fausses expressions DÉJÀ CONJUGUÉES à la même personne, au même temps et à la même casse que "dialogueTarget" pour qu'elles s'insèrent toutes sans faute de grammaire ni d'élision entre "beforeBlank" et "afterBlank".
   - Découpe proprement speakerB en "text", "beforeBlank" et "afterBlank" autour de "dialogueTarget".
3. Étape 2 (Mot rare français) :
   - Un mot français adapté au palier ${difficultyLevel} (${diffSpec.frTierName}), précis et exact, lié au thème.
   - Dans "nuanceQuestion", fournis "correctChoice" (la bonne nuance) et "wrongChoices" (2 mauvaises nuances). Le serveur mélangera automatiquement.
4. Étape 3 (Gym cérébrale — ZÉRO CALCUL D'INDEX) :
   - ${preferOrderMechanic ? 'Utilise le mode "order" : fournis "orderedSteps" contenant les 4 étapes DÉJÀ CLASSÉES DANS LE VRAI ORDRE LOGIQUE ET CHRONOLOGIQUE, de la 1re à la 4e ! N’écris JAMAIS de numéros d’index techniques comme (0), (1), (2), (3) dans "explanation" !' : 'Utilise le mode "grid" : fournis "correctOption" (le texte exact de la seule bonne réponse) et "wrongOptions" (3 distracteurs crédibles adaptés au niveau). Vérifie que tes faits sont 100 % exacts. N’écris JAMAIS d’index techniques comme (0), (1) dans "explanation" !'}
   - Fournis 4 identifiants d'icônes (PAS d'émojis) parmi ["search", "zap", "compass", "gem", "shield", "clock", "sparkles", "award", "puzzle", "landmark", "target"] dans "optionBadges".
5. Étape 4 (Swipe Réflexe) :
   - 3 affirmations factuelles courtes en français dans "swipeCards" ({ statement, isTrue, feedback }).
   - RÈGLE D'EXPLICATION OBLIGATOIRE : dans "feedback", explique TOUJOURS clairement POURQUOI l'affirmation est vraie ou POURQUOI c'est un piège en 1 à 2 phrases pédagogiques (15 à 35 mots : donne le vrai fait, le mécanisme ou la correction). INTERDIT de répondre seulement "Exact !", "Bravo !", "Tout juste !" ou "Piège !" sans explication.
6. Étape 5 (Anecdote contextualisée & Scrabble — ${diffSpec.targetWordMin} à ${diffSpec.targetWordMax} lettres) :
   - Ne parachute JAMAIS une histoire sans préambule ! Fournis "storyContext" (1 phrase claire qui situe l'époque, le lieu, les enjeux ET le lien direct avec le thème "${chosenTheme}").
   - "wikiSearchTerm" : titre précis d'article Wikipédia en français.
   - "storyText" : 2-3 phrases courtes dans la continuité fluide de "storyContext", s'arrêtant pile avant le mot manquant ("...").
   - "targetWord" : mot français adapté au niveau ${difficultyLevel} en MAJUSCULES sans accents (**${diffSpec.targetWordMin} à ${diffSpec.targetWordMax} lettres**, A-Z uniquement). INTERDICTION d'utiliser des mots trop faciles/clichés comme COURAGE, SECRET, ESPOIR, VISION, CHANCE, TALENT, FORCE, BRAVO.
   - RÈGLE ZÉRO COLLISION STRICTE : "targetWord" (ainsi que ses pluriels ou mots de la même famille/racine) NE DOIT JAMAIS figurer nulle part dans l'Étape 1 ("expression" / "expressionReview"), l'Étape 2 ("rareWord"), l'Étape 3 ("brainGym"), l'Étape 4 ("flashQuiz"), ni parmi les mots déjà joués [${recentExclusions}].
   - RÈGLE ANTI-FUITE STRICTE : le "targetWord", son radical ou un mot de la même famille ne doivent JAMAIS apparaître dans "storyTitle", "storyContext", "storyText" ni "mysteryClue".
   - "mysteryClue" : un indice calibré pour le palier ${difficultyLevel} (jamais un synonyme trop évident qui donne la réponse d'emblée).
   - "secondaryClue" : une DEUXIÈME explication différente (angle étymologique, métaphore ou nuance culturelle, toujours sans révéler le mot ni sa racine) affichée au 2e clic sur Indice.
   - "wordExplanation" : explication claire en 1 à 2 phrases du sens exact, de la nuance et de l'usage de "targetWord" (affichée lorsque l'utilisateur touche le mot après résolution).
   - "extraLetters" : ${diffSpec.extraLetterCount} lettres pièges réalistes et fréquentes en français (ex: ["E", "R", "S", "N", "T"]) — ÉVITE les lettres rares trop faciles à éliminer comme X, K, Z, Q.
7. Ne jamais réutiliser ces mots déjà joués : [${recentExclusions}], ni ces anecdotes déjà jouées : [${recentPlayedStories}], ni ces expressions déjà apprises : [${recentPlayedExpressions}]. Invente une capsule totalement inédite.
8. Règle absolue : ne donne JAMAIS une information, un fait ou une réponse sans expliquer brièvement le pourquoi.

Format JSON obligatoire :
{
  "theme": "${chosenTheme}",
  "tagline": "Citation ou sous-titre évocateur lié à l'anecdote du jour (max 10 mots, ex: « L'incendie qui ne fit que des curieux », jamais un slogan générique)",
  "heroSearchTerm": "Titre exact d'un article Wikipédia en français très visuel illustrant ce pays, personnage ou fait du jour",
  "expression": {
    "expression": "Forme dictionnaire en français",
    "dialogueTarget": "Forme exacte conjuguée qui complète beforeBlank + ... + afterBlank",
    "language": "fr",
    "pronunciation": "/phonétique/",
    "meaningFR": "Définition courte en français (1 phrase)",
    "equivalentEN": "Short English equivalent",
    "categoryLabel": "Label court",
    "distractorExpressions": ["Fausse expression déjà conjuguée 1", "Fausse expression déjà conjuguée 2"],
    "meaningDistractors": ["Fausse définition plausible 1", "Fausse définition plausible 2"],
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
    "distractorWords": ["Autre mot français 1", "Autre mot français 2"],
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
      { "statement": "Affirmation courte 1", "isTrue": true, "feedback": "Vrai : explication concrète en 1-2 phrases précisant pourquoi c'est exact." },
      { "statement": "Affirmation piège 2", "isTrue": false, "feedback": "Faux (piège) : explication précise en 1-2 phrases qui rétablit la vérité." },
      { "statement": "Affirmation courte 3", "isTrue": true, "feedback": "Vrai : explication concrète en 1-2 phrases donnant le fait ou mécanisme." }
    ],
    "question": "Question de secours",
    "options": ["A", "B", "C", "D"],
    "correctIndex": 0,
    "explanation": "Explication pédagogique complète"
  },
  "climax": {
    "storyTitle": "Titre court de l'anecdote",
    "storyContext": "1 phrase situant l'époque, le lieu, l'enjeu et le lien avec le thème du jour",
    "wikiSearchTerm": "Titre précis sur Wikipédia FR",
    "imageCaption": "Lieu, année",
    "storyText": "Récit court (2-3 phrases max) en français s'arrêtant pile avant le mot à trouver (sans jamais citer ce mot ni sa racine)...",
    "mysteryClue": "Indice subtil et indirect sans mot de la même famille",
    "secondaryClue": "Deuxième angle explicatif ou étymologique sans mot de la même famille",
    "wordExplanation": "Explication claire en 1 à 2 phrases du sens et de la nuance exacte du mot cible",
    "targetWord": "MOTCIBLE",
    "extraLetters": ["E", "R", "S", "N", "T"],
    "storyResolution": "Chute mémorable en 1 à 2 phrases en français."
  }
}`;

  const primaryModel = 'qwen/qwen3.8-27b';
  const fallbackModel = 'llama-3.3-70b-versatile';

  const buildSyntheticExpressionPlaceholder = (lang: ExpressionLanguage): DailyExpression => ({
    expression: activeReviewContext?.targetExpressions[0]?.phrase || chosenTheme,
    dialogueTarget: activeReviewContext?.targetExpressions[0]?.phrase || chosenTheme,
    language: lang,
    meaningFR: activeReviewContext?.targetExpressions[0]?.meaning || chosenTheme,
    meaningEN: activeReviewContext?.targetExpressions[0]?.meaning || chosenTheme,
    categoryLabel: lang === 'en' ? 'Review' : 'Révision',
    howToUse: {
      context: chosenTheme,
      dialogue: {
        speakerA: { name: 'A', text: chosenTheme },
        speakerB: {
          name: 'B',
          text: activeReviewContext?.targetExpressions[0]?.phrase || chosenTheme,
        },
      },
    },
  });

  const callGroq = async (
    model: string,
    withJsonFormat: boolean,
    retryCorrection: string,
    attemptIndex: number
  ) => {
    const rotatedAngle =
      attemptIndex === 0
        ? chosenCreativeAngle
        : anglePool[(computeSeedHash(`${sessionNonce}-angle`) + attemptIndex * 5) % anglePool.length];
    const attemptNonce = `${sessionNonce}-a${attemptIndex}`;
    const baseUserMsg =
      language === 'en'
        ? `Generate a brand-new, unique ${diffSpec.cefrEn} English 5amem Capsule (${baseDate}, seed=${attemptNonce}, angle="${rotatedAngle}", adaptive level ${difficultyLevel}/4) for the theme: "${chosenTheme}". Pick a totally novel story/person/place NOT similar to anything played before. TargetWord ${diffSpec.targetWordMin}-${diffSpec.targetWordMax} letters, extraLetters ${diffSpec.extraLetterCount} letters. Reply ONLY with valid JSON.`
        : `Génère une Capsule 5amem 100 % française totalement inédite et unique (${baseDate}, seed=${attemptNonce}, angle="${rotatedAngle}", niveau adaptatif ${difficultyLevel}/4 — ${diffSpec.frTierName}) autour du thème : "${chosenTheme}". Choisis un sujet, personnage ou lieu radicalement nouveau et éloigné de tout sujet déjà joué. Mot cible ${diffSpec.targetWordMin}-${diffSpec.targetWordMax} lettres, ${diffSpec.extraLetterCount} extraLetters. Réponds UNIQUEMENT en JSON valide.`;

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
            content: retryCorrection ? `${baseUserMsg}\n\n${retryCorrection}` : baseUserMsg,
          },
        ],
        temperature: retryCorrection ? 1.0 : 0.95,
        ...(withJsonFormat ? { response_format: { type: 'json_object' } } : {}),
      }),
      cache: 'no-store',
    });
  };

  const tryExtractCapsuleFromResponse = async (
    res: Response,
    allowLocalReviewFallback: boolean
  ): Promise<{ capsule: DailyCapsule | null; rejectionReason?: string }> => {
    if (!res.ok) return { capsule: null };
    const data = await res.json().catch(() => null);
    const rawText = data?.choices?.[0]?.message?.content;
    if (!rawText) return { capsule: null };

    const parsed = cleanAndParseJson(rawText);
    const normalizedBrainGym = normalizeBrainGym(parsed?.brainGym);

    const parsedReview = activeReviewContext
      ? parseGeneratedExpressionReview({
          raw: parsed?.expressionReview,
          context: activeReviewContext,
        })
      : undefined;

    if (activeReviewContext && !parsedReview && !allowLocalReviewFallback) {
      return {
        capsule: null,
        rejectionReason:
          'CORRECTION REQUIRED: Your "expressionReview" object failed validation. Write one continuous story in "expressionReview.storyWithBlanks" containing exact markers [[1]]..' +
          `[[${activeReviewContext.targetExpressions.length}]]` +
          ' once each, using ONLY the provided learned phrases without writing any phrase directly in prose around its marker.',
      };
    }

    const effectiveExpression: DailyExpression | null = parsed?.expression?.expression
      ? {
          ...parsed.expression,
          language,
        }
      : parsedReview
        ? buildSyntheticExpressionPlaceholder(language)
        : null;

    if (
      !effectiveExpression ||
      !parsed?.rareWord?.word ||
      !normalizedBrainGym ||
      !parsed?.climax?.targetWord
    ) {
      return { capsule: null };
    }

    const cleanTarget = String(parsed.climax.targetWord)
      .replace(/œ/g, 'oe')
      .replace(/Œ/g, 'OE')
      .replace(/æ/g, 'ae')
      .replace(/Æ/g, 'AE')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '');

    if (cleanTarget.length < 4 || cleanTarget.length > 16) {
      return {
        capsule: null,
        rejectionReason: 'CORRECTION REQUIRED: climax.targetWord must be 4 to 16 A-Z letters.',
      };
    }

    const resolvedReview = activeReviewContext
      ? parsedReview ||
        buildLocalFallbackExpressionReview(
          activeReviewContext,
          parsed.theme || chosenTheme
        )
      : undefined;

    const parsedWordRecall = activeWordRecallContext
      ? parseGeneratedWordRecall({
          raw: parsed?.wordRecall,
          context: activeWordRecallContext,
        })
      : undefined;

    if (activeWordRecallContext && !parsedWordRecall && !allowLocalReviewFallback) {
      return {
        capsule: null,
        rejectionReason:
          activeWordRecallContext.mode === 'place_in_context'
            ? `CORRECTION REQUIRED: Your "wordRecall" object failed validation. Write one cohesive 2-3 sentence text containing [[1]]..[[${activeWordRecallContext.targetWords.length}]] once each using the exact learned words without leaking them around blanks.`
            : 'CORRECTION REQUIRED: Your "wordRecall" object was incomplete for the requested memory mode.',
      };
    }

    const resolvedWordRecall = activeWordRecallContext
      ? parsedWordRecall || buildLocalFallbackWordRecall(activeWordRecallContext)
      : undefined;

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
      difficultyLevel,
      universe: chosenUniverse,
      theme: parsed.theme || chosenTheme,
      tagline:
        (typeof parsed.tagline === 'string' && parsed.tagline.trim()) ||
        (typeof parsed.climax?.storyTitle === 'string' && parsed.climax.storyTitle.trim()) ||
        (language === 'en'
          ? '4 minutes to sharpen your mind.'
          : '4 minutes pour affûter votre esprit.'),
      heroSearchTerm:
        typeof parsed.heroSearchTerm === 'string' && parsed.heroSearchTerm.trim()
          ? parsed.heroSearchTerm.trim()
          : undefined,
      specialBadge: resolvedSpecialMeta.specialBadge,
      ...(specialContext?.watchedMemory
        ? { watchedMemory: specialContext.watchedMemory }
        : {}),
      expression: effectiveExpression,
      ...(resolvedReview ? { expressionReview: resolvedReview } : {}),
      ...(resolvedWordRecall ? { wordRecall: resolvedWordRecall } : {}),
      rareWord: {
        ...parsed.rareWord,
        nuanceQuestion: normalizeNuanceQuestion(parsed.rareWord.nuanceQuestion),
      },
      brainGym: normalizedBrainGym,
      flashQuiz: normalizeFlashQuiz(parsed.flashQuiz, language),
      climax: {
        ...parsed.climax,
        targetWord: cleanTarget,
        extraLetters: buildRealisticExtraLetters(
          parsed.climax.extraLetters,
          cleanTarget,
          language,
          reserveHintLetters,
          difficultyLevel
        ),
      },
    };

    const collision = findCapsuleWordCollisions(rawCapsule, excludeWords, {
      storyTitles: excludeSignatures?.storyTitles,
      wikiTerms: excludeSignatures?.wikiTerms,
      taglines: excludeSignatures?.taglines,
      expressions: excludeSignatures?.expressions,
      specialReferences: excludeSignatures?.specialReferences,
      specialContext,
      requireStrictSpecialSubject: !allowLocalReviewFallback,
    });
    if (collision.hasCollision) {
      console.warn('[generateDailyCapsuleAction] Word/signature/relevance rejected:', collision.reason);
      const isReplay = isHardReplayCollision(collision.source);
      return {
        capsule: null,
        rejectionReason: isReplay
          ? `HARD REPLAY BLOCKED: ${collision.reason} Switch to a COMPLETELY DIFFERENT country, era, historical figure, scientific fact, story, idiom, and vocabulary word. Never reuse or paraphrase anything similar.`
          : `CORRECTION REQUIRED: ${collision.reason} Choose fresh non-repeating content and keep all games strongly aligned with any active special film/series/dish.`,
      };
    }

    return { capsule: await enrichWithWiki(rawCapsule) };
  };

  try {
    const attempts: Array<[string, boolean]> = [
      [primaryModel, true],
      [primaryModel, false],
      [fallbackModel, true],
      [fallbackModel, false],
      [primaryModel, true],
      [fallbackModel, true],
    ];

    const rejectedReasons: string[] = [];
    for (let idx = 0; idx < attempts.length; idx++) {
      const [model, withJson] = attempts[idx];
      const isLastAttempt = idx === attempts.length - 1;
      const retryFeedback = rejectedReasons.slice(-2).join('\n');
      try {
        const res = await callGroq(model, withJson, retryFeedback, idx);
        if (res.status === 401) break;
        if (res.ok) {
          const { capsule: built, rejectionReason } = await tryExtractCapsuleFromResponse(
            res,
            isLastAttempt || idx >= 1
          );
          if (built) {
            return {
              success: true,
              capsule: built,
              isAiGenerated: true,
            };
          }
          if (rejectionReason) {
            rejectedReasons.push(rejectionReason);
          }
        } else {
          const errSnippet = await res.text().catch(() => '');
          console.warn(`[generateDailyCapsuleAction] ${model} (json=${withJson}) status=${res.status}: ${errSnippet.slice(0, 180)}`);
        }
      } catch (attemptErr) {
        console.warn(`[generateDailyCapsuleAction] ${model} (json=${withJson}) exception:`, attemptErr);
      }
    }
  } catch (err) {
    console.error('[generateDailyCapsuleAction] Erreur Groq, utilisation du fallback local:', err);
  }

  // En cas de panne réseau/API ou de rejets répétés : uniquement un fallback JAMAIS joué (sinon erreur + bouton réessayer)
  return tryBuildSafeFallback();
}
