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
  isPlaceholderWord,
  looksLikeForeignTargetWord,
  looksLikeWrongLanguage,
  sanitizeClueNoLetterGiveaway,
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
- NEVER treat Tunisia as a traveled destination (users already live in Tunisia).
- DO NOT display any country list or app name; instead, slip in 1-2 warm, natural winks inside "tagline", "howToUse.tip", or "storyContext" (for example: "A little nod to your time in ${country}..." or "As you might already know from visiting ${country}...").
- Anchor all 5 steps in "${country}": a useful non-trivial idiom linked to local culture or travel, a vivid word tied to heritage, a clever history/geography logic puzzle about "${country}", true/false cultural facts vs myths, and a surprising real story + a standard English dictionary Scrabble word rooted in that story.`
      : `\nCLIN D'ŒIL DISCRET — PAYS VISITÉ (Capsule n°${specialContext.capsuleNumber}) :
- Cette capsule s'inspire secrètement d'un pays déjà visité par l'utilisateur : « ${country} ».
- NE CITE JAMAIS la Tunisie comme destination de voyage (les utilisateurs y habitent déjà).
- N'affiche jamais de liste de pays ni le nom d'une autre application ; glisse plutôt 1 à 2 clins d'œil complices et naturels dans "tagline", "howToUse.tip" ou "storyContext" (par exemple : « Petit clin d’œil à ton passage en ${country}… » ou « Comme tu le sais peut-être déjà depuis ta visite… »).
- Ancre les 5 étapes dans « ${country} » : une expression française utile (non élémentaire) liée à la culture locale ou au voyage, un mot rare français évocateur, un défi logique d'histoire/géographie sur « ${country} », 3 cartes Vrai/Piège sur des clichés ou faits réels de ce pays, et une anecdote vraie insolite + mot Scrabble strictement français.`;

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
      'UNIVERS PAYS & CULTURES INSOLITES : Choisis un vrai phénomène culturel insolite ou une tradition méconnue d’un pays étranger (ton recherché : culte du cargo au Vanuatu, tango finlandais, plongeuses Haenyeo de Corée, catcheuses Cholitas en Bolivie, villages troglodytes d’Éthiopie, calendrier unique, etc. — varie sans copier ces exemples) et NE CITE JAMAIS la Tunisie comme pays où l’utilisateur aurait voyagé. Relie les 5 étapes à ce même fil rouge.',
    directiveEn:
      'UNUSUAL COUNTRIES & CULTURES UNIVERSE: Pick one genuinely surprising real-world cultural phenomenon or offbeat local tradition (tone examples only — vary freely: Vanuatu cargo cults, Finnish tango culture, Bolivian Cholita wrestlers, Korea’s Haenyeo divers, Iceland’s geothermal baking, Ethiopia’s 13-month calendar, etc.). NEVER treat Tunisia as a country the user traveled to. Tie all 5 steps to that same golden thread.',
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
      'UNIVERS FAITS RÉELS & INSOLITES : Pars d’une histoire vraie hallucinante, peu connue et vérifiable (ex. de ton : culte du cargo au Vanuatu, guerre des émeus en Australie, tango de Finlande, bibliothèques flottantes, ville souterraine — invente d’autres perles inédites) et relie les 5 étapes à la compréhension de ce fait étonnant.',
    directiveEn:
      'STRANGE-BUT-TRUE UNIVERSE: Start from one bizarre, verifiable, little-known true story or cultural paradox (tone examples only — pick fresh unheard-of stories: Vanuatu cargo cults, Finland’s tango obsession, Australia’s Emu War, drifting bottle post experiments, subterranean towns) and weave all 5 steps around that single story.',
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
  'Rites et croyances insolites du Pacifique et des îles (ex. de ton : cultes du cargo, navigation sans boussole)',
  'Passions culturelles inattendues (ex. de ton : tango en Finlande, fanfares des Balkans, opéra dans la jungle)',
  'Guerres absurdes et quiproquos véridiques de l’Histoire',
  'Micro-nations, frontières bizarres et enclaves géographiques',
  'Inventions insolites du XIXe siècle nées d’un heureux hasard',
  'Savoir-faire rares d’Asie, d’Afrique et d’Amérique du Sud',
  'Explorations maritimes, épaves mystérieuses et cartes trompeuses',
  'Calendriers étranges, horlogerie ancienne et mesure du temps',
  'Villes souterraines, architectures extrêmes et lieux oubliés',
  'Métamorphoses surprenantes de la langue et des expressions',
  'Phénomènes naturels rarissimes (lacs roses, foudre éternelle, forêts chantantes)',
  'Instruments de musique bizarres et secrets d’acoustique',
  'Routes des épices et plats nés d’une erreur ou d’un siège',
  'Ruses diplomatiques, bluffs de génie et espionnage insolite',
  'Expériences scientifiques folles mais véridiques et découvertes accidentelles',
  'Coutumes surprenantes d’Europe du Nord, d’Asie centrale ou des Andes',
];

const CREATIVE_ANGLES_EN = [
  'Surprising island rituals & anthropologic curiosities (tone: cargo cults, star-path voyaging)',
  'Unexpected cultural obsessions (tone: Finnish tango, jungle opera houses, brass-band funerals)',
  'Absurd true historical mix-ups and strange rivalries',
  'Weird borders, enclaves, and forgotten micro-states',
  'Clever 19th-century inventions born from happy accidents',
  'Rare crafts and living traditions across Asia, Africa, and the Andes',
  'Ocean mysteries, vanished maps, and bold navigation feats',
  'Unusual calendars, ancient clocks, and how societies bent time',
  'Underground cities, extreme engineering, and hidden landmarks',
  'Surprising twists behind everyday idioms and word histories',
  'Rare natural wonders (perpetual lightning, singing dunes, pink lakes)',
  'Bizarre musical instruments and acoustic tricks',
  'Food traditions born from sieges, long voyages, or kitchen mistakes',
  'Real-life bluffs, wartime decoys, and diplomatic mind games',
  'Eccentric true science experiments and lucky lab discoveries',
  'Quirky everyday customs from the Arctic, Central Asia, or Oceania',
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
  aiModelUsed?: string;
  fallbackReason?: string;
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
        mysteryClue:
          sanitizeClueNoLetterGiveaway({
            clue: capsule.climax.mysteryClue,
            fallbackExpression: capsule.climax.wordExplanation,
            targetWord: capsule.climax.targetWord,
            language,
          }) || capsule.climax.mysteryClue,
        secondaryClue: sanitizeClueNoLetterGiveaway({
          clue: capsule.climax.secondaryClue,
          fallbackExpression: capsule.climax.wordExplanation || capsule.climax.mysteryClue,
          targetWord: capsule.climax.targetWord,
          language,
        }),
        imageUrl: resolvedClimaxImg,
        imageCaption: capsule.climax.imageCaption || wikiMeta?.caption,
        storyUrl:
          wikiMeta?.articleUrl ||
          capsule.climax.storyUrl ||
          buildWikipediaSearchUrl(wikiTerm, language),
      },
    };
  };

  const tryBuildSafeFallback = async (
    fallbackReason: string
  ): Promise<{
    success: boolean;
    capsule: DailyCapsule | null;
    isAiGenerated?: boolean;
    fallbackReason?: string;
    allFallbacksExhausted?: boolean;
    error?: string;
  }> => {
    console.warn(`[generateDailyCapsuleAction] Fallback triggered (reason=${fallbackReason}, lang=${language})`);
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
        fallbackReason,
        allFallbacksExhausted: true,
        error:
          language === 'en'
            ? 'A fresh unseen capsule is almost ready. Please tap Retry.'
            : 'Une capsule totalement inédite est presque prête. Appuyez sur Réessayer.',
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
      fallbackReason,
    };
  };

  if (!apiKey) {
    return tryBuildSafeFallback('missing_api_key');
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
  // Limiter les listes envoyées au prompt pour rester largement sous le plafond TPM Groq (8 000 TPM sur le free tier Qwen 3.8).
  // L'historique COMPLET reste vérifié strictement côté serveur par findCapsuleWordCollisions.
  const recentExclusions = excludeWords.slice(0, 55).join(', ');
  const recentPlayedStories = (excludeSignatures?.storyTitles || []).slice(0, 35).join(' | ');
  const recentPlayedWikiTerms = (excludeSignatures?.wikiTerms || []).slice(0, 30).join(' | ');
  const recentPlayedExpressions = (excludeSignatures?.expressions || []).slice(0, 30).join(' | ');
  const recentPlayedThemes = (excludeSignatures?.themes || []).slice(0, 15).join(' | ');
  const recentSpecialRefs = (excludeSignatures?.specialReferences || []).slice(0, 15).join(' | ');
  const banSummaryEn = [
    recentExclusions ? `words:[${recentExclusions}]` : '',
    recentPlayedStories ? `stories:[${recentPlayedStories}]` : '',
    recentPlayedWikiTerms ? `topics:[${recentPlayedWikiTerms}]` : '',
    recentPlayedExpressions ? `idioms:[${recentPlayedExpressions}]` : '',
    recentSpecialRefs ? `specials:[${recentSpecialRefs}]` : '',
    recentPlayedThemes ? `themes:[${recentPlayedThemes}]` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const banSummaryFr = [
    recentExclusions ? `mots:[${recentExclusions}]` : '',
    recentPlayedStories ? `histoires:[${recentPlayedStories}]` : '',
    recentPlayedWikiTerms ? `sujets:[${recentPlayedWikiTerms}]` : '',
    recentPlayedExpressions ? `expressions:[${recentPlayedExpressions}]` : '',
    recentSpecialRefs ? `spéciaux:[${recentSpecialRefs}]` : '',
    recentPlayedThemes ? `thèmes:[${recentPlayedThemes}]` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const levelShortEn =
    difficultyLevel === 1
      ? 'L1 B1 accessible yet genuinely useful: vivid real idiom (never childish basics like "break the ice" or "good luck"), crisp phrasing, clear distractors.'
      : difficultyLevel === 3
        ? 'L3 B2-C1 rich: nuanced idiomatic phrase people actually use, elevated vocabulary, subtle distractors, sharper puzzle.'
        : difficultyLevel === 4
          ? 'L4 C1-C2 advanced: refined idiom, sharp literary vocab, tricky distractors, indirect poetic clue.'
          : 'L2 B1+-B2 practical & non-trivial: genuinely useful idiom worth memorizing, witty dialogue, balanced puzzles.';

  const levelShortFr =
    difficultyLevel === 1
      ? 'N1 accessible mais enrichissant : expression française utile (jamais enfantine ni trop banale), mot précis, indices nets, distracteurs crédibles.'
      : difficultyLevel === 3
        ? 'N3 soutenu : tournure nuancée et expressive, mot exigeant, leurres crédibles, énigme pointue.'
        : difficultyLevel === 4
          ? 'N4 érudit : tournure ciselée et peu galvaudée, mot précis, leurres subtils, indice métaphorique.'
          : 'N2 cultivé standard : expression utile et non triviale, mot rare élégant, énigmes équilibrées.';

  const systemPrompt =
    language === 'en'
      ? `Kol Youm game designer. Output ONLY valid JSON for a unique ${diffSpec.cefrEn} English Capsule matching our editorial capsule blueprint.
Theme:"${chosenTheme}" | Angle:"${chosenCreativeAngle}" | Seed:${sessionNonce}.${universeDirective}${initialSpecialMeta.promptInstruction}${reserveBridgeInstruction}${reviewPromptInstruction}${wordRecallPromptInstruction}
Level: ${levelShortEn}
FORBIDDEN (never repeat/translate/paraphrase): ${banSummaryEn || 'none'}.
Editorial vision (single golden thread across ALL 5 steps):
- Choose ONE genuinely surprising, offbeat, verifiable true cultural or historical story (curiosity vibe like Vanuatu cargo cults or Finnish tango — never copy those exact subjects every time!). NEVER cite Tunisia as a destination the user traveled to (users already live in Tunisia).
- STRICT LANGUAGE PURITY: Every word to guess — especially rareWord.word AND climax.targetWord — MUST be a real, standard English dictionary word (Oxford/Merriam-Webster). NEVER use foreign/untranslated words (NO Nahuatl/Aztec words like AHUACATL, NO French/Latin/Japanese/Spanish words, NO placeholders like "rare-word").
- PERFECT GRAMMAR & CONJUGATION: Every word or phrase placed inside a blank (expression.dialogueTarget, rareWord.usageExample, expressionReview, wordRecall) MUST be conjugated and grammatically agreed EXACTLY with its surrounding sentence. Keep beforeBlank + dialogueTarget + afterBlank identical to speakerB.text. Write BOTH distractorExpressions in the EXACT SAME tense, person, number, and structure as dialogueTarget!
- expression: useful, non-trivial English idiom worth learning (skip overly easy ones like "good luck" or "break the ice"), exact conjugated dialogueTarget + 2 matching-tense distractors + 2 meaningDistractors.
- rareWord: genuine standard English word tying into the theme, concise def, meaningFR, 2 same-POS distractors, nuanceQuestion (correctChoice + 2 wrongChoices).
- brainGym: ${preferOrderMechanic ? 'mechanic="order", orderedSteps=4 steps ALREADY in true logical order anchored in the story/theme' : 'mechanic="grid", correctOption + 3 wrongOptions anchored in the story/theme'}, optionBadges from [search,zap,compass,gem,shield,clock,sparkles,award,puzzle,landmark,target], NO numeric index like (0)/(1) in explanation.
- flashQuiz: 3 swipeCards {statement,isTrue,feedback} testing the idiom, the rare word, AND the real story fact/myth; feedback explains WHY in 12-25 words (never just "True!"/"Trap!").
- climax: storyContext (1 vivid framing sentence) + storyText (2-3 suspenseful sentences ending with "..." right before the missing word) + targetWord (UPPERCASE A-Z standard English dictionary word ONLY, ${diffSpec.targetWordMin}-${diffSpec.targetWordMax} letters, NEVER foreign/Aztec/Latin/placeholder, NOT in clues/title/storyText/rareWord/forbidden) + mysteryClue & secondaryClue (coherent, vivid English clues describing THIS exact targetWord — NEVER say "starts with", "ends with", "first/last letter", or letter counts!) + wordExplanation + extraLetters (${diffSpec.extraLetterCount} common A-Z) + storyResolution.
JSON schema:
{"theme":"${chosenTheme}","tagline":"short evocative quote (max 10w)","heroSearchTerm":"visual EN Wikipedia title","expression":{"expression":"","dialogueTarget":"","language":"en","pronunciation":"/IPA/","meaningFR":"","meaningEN":"","equivalentFR":"","categoryLabel":"","distractorExpressions":["",""],"meaningDistractors":["",""],"howToUse":{"context":"","dialogue":{"speakerA":{"name":"","text":""},"speakerB":{"name":"","text":"","beforeBlank":"","afterBlank":""}},"tip":""}},"rareWord":{"word":"","phonetic":"/IPA/","grammaticalType":"","definition":"","etymology":"","usageExample":"","whyItsCool":"","meaningFR":"","distractorWords":["",""],"nuanceQuestion":{"prompt":"","correctChoice":"","wrongChoices":["",""]}},"brainGym":{"title":"","challengeType":"${preferOrderMechanic ? 'order' : 'intrus'}","mechanic":"${preferOrderMechanic ? 'order' : 'grid'}","optionBadges":["search","compass","zap","award"],"prompt":"",${preferOrderMechanic ? '"orderedSteps":["","","",""]' : '"correctOption":"","wrongOptions":["","",""]'},"explanation":""},"flashQuiz":{"swipeCards":[{"statement":"","isTrue":true,"feedback":""},{"statement":"","isTrue":false,"feedback":""},{"statement":"","isTrue":true,"feedback":""}],"question":"","options":["","","",""],"correctIndex":0,"explanation":""},"climax":{"storyTitle":"","storyContext":"","wikiSearchTerm":"EN Wikipedia title","imageCaption":"Place, year","storyText":"","mysteryClue":"","secondaryClue":"","wordExplanation":"","targetWord":"","extraLetters":[],"storyResolution":""}}`
      : `Game designer Kol Youm. Réponds UNIQUEMENT en JSON valide pour une Capsule 5amem 100 % FRANÇAISE, fidèle à la vision éditoriale des capsules de référence.
Thème:"${chosenTheme}" | Angle:"${chosenCreativeAngle}" | Seed:${sessionNonce}.${universeDirective}${initialSpecialMeta.promptInstruction}${reserveBridgeInstruction}${reviewPromptInstruction}${wordRecallPromptInstruction}
Niveau : ${levelShortFr}
INTERDIT (ne jamais répéter/traduire/paraphraser ni choisir un sujet proche) : ${banSummaryFr || 'aucun'}.
Vision éditoriale (un SEUL fil rouge reliant les 5 étapes) :
- Choisis UNE histoire vraie insolite, étonnante et vérifiable (esprit : cultes du cargo au Vanuatu, tango en Finlande, guerre des émeus — varie librement sans recopier ces exemples !). NE CITE JAMAIS la Tunisie comme destination où l’utilisateur aurait voyagé (les utilisateurs y habitent déjà).
- PURETÉ LINGUISTIQUE STRICTE : chaque mot à deviner — surtout rareWord.word ET climax.targetWord — doit être un VRAI mot du dictionnaire français (Larousse / Robert). INTERDICTION absolue de mots étrangers ou intraduits (PAS de mot aztèque/nahuatl comme AHUACATL, PAS d'anglais, latin, japonais, espagnol, ni de libellé technique comme "rare-word").
- CONJUGAISON & ACCORDS IMPECCABLES : chaque mot ou expression inséré dans un trou (expression.dialogueTarget, rareWord.usageExample, expressionReview, wordRecall) doit être parfaitement conjugué et accordé avec sa phrase (personne, temps, genre, nombre, élision j'/ne/n'). Vérifie que beforeBlank + dialogueTarget + afterBlank === speakerB.text et sonne parfaitement naturel. Les 2 distractorExpressions doivent être conjuguées à la MÊME personne, temps et construction !
- expression : expression française utile et pas trop facile (évite les tournures trop basiques), forme dictionnaire + dialogueTarget conjugué + 2 distracteurs conjugués à l'identique + 2 meaningDistractors.
- rareWord : vrai mot rare français lié au thème, définition 1 phrase, 2 distractorWords de même nature grammaticale, nuanceQuestion (correctChoice + 2 wrongChoices).
- brainGym : ${preferOrderMechanic ? 'mechanic="order", orderedSteps=4 étapes DÉJÀ dans le vrai ordre logique 1->4 ancrées dans le récit' : 'mechanic="grid", correctOption + 3 wrongOptions ancrées dans le récit'}, optionBadges dans [search,zap,compass,gem,shield,clock,sparkles,award,puzzle,landmark,target], JAMAIS d'index technique (0)/(1) dans explanation.
- flashQuiz : 3 swipeCards {statement,isTrue,feedback} couvrant l'expression, le mot rare ET le fait réel du récit ; feedback explique POURQUOI en 15-30 mots (jamais seulement "Exact !"/"Piège !").
- climax : storyContext (1 phrase cadre vivante) + storyText (2-3 phrases à suspense finissant par "..." juste avant le mot manquant) + targetWord (MAJUSCULES A-Z sans accents, VRAI mot français uniquement, ${diffSpec.targetWordMin}-${diffSpec.targetWordMax} lettres, JAMAIS mot étranger/aztèque/latin/placeholder, absent de storyTitle/storyContext/storyText/mysteryClue/secondaryClue/rareWord/interdits) + mysteryClue et secondaryClue (indices cohérents en français décrivant CE mot exact — INTERDICTION de dire « commence par », « finit par », « première/dernière lettre » ou le nombre de lettres !) + wordExplanation + extraLetters (${diffSpec.extraLetterCount} lettres fréquentes E,R,S,N,T,A,I,L,O,M) + storyResolution.
Schéma JSON :
{"theme":"${chosenTheme}","tagline":"citation évocatrice liée au récit (max 10 mots)","heroSearchTerm":"titre Wikipédia FR visuel","expression":{"expression":"","dialogueTarget":"","language":"fr","pronunciation":"/.../","meaningFR":"","equivalentEN":"","categoryLabel":"","distractorExpressions":["",""],"meaningDistractors":["",""],"howToUse":{"context":"","dialogue":{"speakerA":{"name":"","text":""},"speakerB":{"name":"","text":"","beforeBlank":"","afterBlank":""}},"tip":""}},"rareWord":{"word":"","phonetic":"/.../","grammaticalType":"","definition":"","etymology":"","usageExample":"","whyItsCool":"","distractorWords":["",""],"nuanceQuestion":{"prompt":"","correctChoice":"","wrongChoices":["",""]}},"brainGym":{"title":"","challengeType":"${preferOrderMechanic ? 'order' : 'intrus'}","mechanic":"${preferOrderMechanic ? 'order' : 'grid'}","optionBadges":["search","compass","zap","award"],"prompt":"",${preferOrderMechanic ? '"orderedSteps":["","","",""]' : '"correctOption":"","wrongOptions":["","",""]'},"explanation":""},"flashQuiz":{"swipeCards":[{"statement":"","isTrue":true,"feedback":""},{"statement":"","isTrue":false,"feedback":""},{"statement":"","isTrue":true,"feedback":""}],"question":"","options":["","","",""],"correctIndex":0,"explanation":""},"climax":{"storyTitle":"","storyContext":"","wikiSearchTerm":"titre Wikipédia FR","imageCaption":"Lieu, année","storyText":"","mysteryClue":"","secondaryClue":"","wordExplanation":"","targetWord":"","extraLetters":[],"storyResolution":""}}`;

  const primaryModel = 'qwen/qwen3.8-27b';
  const fallbackModel = 'llama-3.3-70b-versatile';
  const tertiaryModel = 'openai/gpt-oss-120b';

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
    attemptIndex: number,
    options?: { disableReasoningParam?: boolean }
  ) => {
    const rotatedAngle =
      attemptIndex === 0
        ? chosenCreativeAngle
        : anglePool[(computeSeedHash(`${sessionNonce}-angle`) + attemptIndex * 5) % anglePool.length];
    const attemptNonce = `${sessionNonce}-a${attemptIndex}`;
    const baseUserMsg =
      language === 'en'
        ? `Unique ${diffSpec.cefrEn} EN capsule (${baseDate}, seed=${attemptNonce}, angle="${rotatedAngle}", target=${diffSpec.targetWordMin}-${diffSpec.targetWordMax}L). JSON only.`
        : `Capsule FR inédite (${baseDate}, seed=${attemptNonce}, angle="${rotatedAngle}", mot=${diffSpec.targetWordMin}-${diffSpec.targetWordMax}L). JSON uniquement.`;

    const isQwenModel = model.startsWith('qwen/');
    const isGptOssModel = model.startsWith('openai/gpt-oss');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 14500);
    try {
      return await fetch('https://api.groq.com/openai/v1/chat/completions', {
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
              content: retryCorrection ? `${baseUserMsg}\n${retryCorrection}` : baseUserMsg,
            },
          ],
          temperature: retryCorrection ? 0.92 : 0.85,
          max_tokens: 3072,
          ...(isQwenModel && !options?.disableReasoningParam ? { reasoning_effort: 'none' } : {}),
          ...(isGptOssModel && !options?.disableReasoningParam ? { reasoning_effort: 'low' } : {}),
          ...(withJsonFormat ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal: controller.signal,
        cache: 'no-store',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const tryExtractCapsuleFromResponse = async (
    res: Response,
    allowLocalReviewFallback: boolean,
    allowSoftPriorStepOverlap: boolean
  ): Promise<{ capsule: DailyCapsule | null; rejectionReason?: string; isHardReplay?: boolean }> => {
    if (!res.ok) return { capsule: null };
    const data = await res.json().catch(() => null);
    const rawText = data?.choices?.[0]?.message?.content;
    if (!rawText) return { capsule: null, rejectionReason: 'EMPTY RESPONSE: return JSON object.' };

    let parsed: any;
    try {
      parsed = cleanAndParseJson(rawText);
    } catch {
      console.warn('[generateDailyCapsuleAction] JSON parse failed, snippet:', String(rawText).slice(0, 180));
      return { capsule: null, rejectionReason: 'INVALID JSON: return strictly valid JSON only.' };
    }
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
      console.warn('[generateDailyCapsuleAction] Missing required capsule fields:', {
        hasExpr: Boolean(effectiveExpression),
        hasRareWord: Boolean(parsed?.rareWord?.word),
        hasBrainGym: Boolean(normalizedBrainGym),
        hasTarget: Boolean(parsed?.climax?.targetWord),
      });
      return {
        capsule: null,
        rejectionReason:
          'MISSING FIELDS: include expression, rareWord.word, brainGym, and climax.targetWord.',
      };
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

    if (isPlaceholderWord(parsed.rareWord.word)) {
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED: rareWord.word ("${parsed.rareWord.word}") is a placeholder. Provide a genuine ${language === 'en' ? 'English' : 'French'} dictionary word.`,
      };
    }

    if (isPlaceholderWord(cleanTarget)) {
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED: climax.targetWord ("${cleanTarget}") is a placeholder. Provide a genuine ${language === 'en' ? 'English' : 'French'} dictionary word.`,
      };
    }

    if (
      looksLikeWrongLanguage(parsed.rareWord.word, language) ||
      looksLikeWrongLanguage(parsed.rareWord.definition, language)
    ) {
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED: rareWord must be strictly in ${language === 'en' ? 'English' : 'French'} (word + definition).`,
      };
    }

    const clueRaw = typeof parsed.climax?.mysteryClue === 'string' ? parsed.climax.mysteryClue.trim() : '';
    if (clueRaw.length < 8 || looksLikeWrongLanguage(clueRaw, language)) {
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED: climax.mysteryClue must be a coherent clue (>= 8 chars) strictly in ${language === 'en' ? 'English' : 'French'} matching "${cleanTarget}".`,
      };
    }

    if (
      looksLikeForeignTargetWord({
        targetWord: cleanTarget,
        mysteryClue: clueRaw,
        secondaryClue: parsed.climax?.secondaryClue,
        wordExplanation: parsed.climax?.wordExplanation,
        language,
      })
    ) {
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED: climax.targetWord ("${cleanTarget}") must be a genuine standard ${language === 'en' ? 'English (Oxford/Merriam-Webster)' : 'French (Larousse/Robert)'} word — NEVER a foreign/Aztec/Nahuatl/Japanese/Latin word! Replace targetWord and write matching mysteryClue/secondaryClue/wordExplanation in ${language === 'en' ? 'English' : 'French'}.`,
      };
    }

    // Harmoniser beforeBlank + dialogueTarget + afterBlank pour garantir une phrase correctement conjuguée
    if (effectiveExpression.howToUse?.dialogue?.speakerB) {
      const b = effectiveExpression.howToUse.dialogue.speakerB;
      const targetForm = (effectiveExpression.dialogueTarget || effectiveExpression.expression || '').trim();
      if (b.beforeBlank !== undefined && targetForm) {
        const after = b.afterBlank || '';
        const rebuilt = `${b.beforeBlank}${targetForm}${after}`.replace(/\s{2,}/g, ' ').trim();
        if (rebuilt.length >= targetForm.length) {
          b.text = rebuilt;
        }
      }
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

    // Ne pas jeter une capsule IA inédite si seul le formatage du rappel de mots a dévié :
    // le fallback déterministe wordRecall garantit 100 % des mots dans la bonne langue.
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
      requireStrictSpecialSubject: !allowSoftPriorStepOverlap && !allowLocalReviewFallback,
    });
    if (collision.hasCollision) {
      const isReplay = isHardReplayCollision(collision.source);
      // Ne jamais gaspiller un appel IA supplémentaire sur un simple mot banal mentionné dans une étape antérieure
      // si la capsule est totalement inédite et que l'on est déjà sur une passe de secours/retry.
      if (allowSoftPriorStepOverlap && collision.source === 'prior_step') {
        console.info('[generateDailyCapsuleAction] Soft prior_step overlap tolerated to preserve AI quota:', collision.reason);
      } else {
        console.warn('[generateDailyCapsuleAction] Word/signature/relevance rejected:', collision.reason);
        return {
          capsule: null,
          isHardReplay: isReplay,
          rejectionReason: isReplay
            ? `HARD REPLAY BLOCKED: ${collision.reason} Choose a completely different country/era/figure/story/word.`
            : `FIX: ${collision.reason}`,
        };
      }
    }

    return { capsule: await enrichWithWiki(rawCapsule) };
  };

  const failureTrace: string[] = [];
  let lastFailureReason = 'unknown';
  try {
    // Stratégie IA résiliente multi-modèles (3 quotas Groq indépendants) :
    // 1) qwen/qwen3.8-27b (principal, JSON strict)
    // 2) llama-3.3-70b-versatile (quota séparé)
    // 3) openai/gpt-oss-120b (~500 tps, quota séparé — garantit quasi 0 % de fallback !)
    const runSingleAttempt = async (
      model: string,
      withJson: boolean,
      retryFeedback: string,
      attemptIdx: number,
      allowSoftPrior: boolean,
      disableReasoningParam = false
    ): Promise<{
      capsule?: DailyCapsule;
      status?: number;
      rejectionReason?: string;
      isHardReplay?: boolean;
      errorTag?: string;
    }> => {
      try {
        const res = await callGroq(model, withJson, retryFeedback, attemptIdx, {
          disableReasoningParam,
        });
        if (!res.ok) {
          const errSnippet = await res.text().catch(() => '');
          const tag =
            res.status === 401
              ? 'auth_401'
              : res.status === 429
                ? 'rate_limited_429'
                : `http_${res.status}`;
          failureTrace.push(`${model.split('/').pop()}:${tag}`);
          console.warn(
            `[generateDailyCapsuleAction] ${model} (json=${withJson}) status=${res.status}: ${errSnippet.slice(0, 200)}`
          );
          return { status: res.status, errorTag: tag };
        }
        const extracted = await tryExtractCapsuleFromResponse(
          res,
          attemptIdx >= 1,
          allowSoftPrior
        );
        if (extracted.capsule) {
          return { capsule: extracted.capsule, status: 200 };
        }
        const tag = extracted.isHardReplay ? 'collision_rejected' : 'validation_error';
        failureTrace.push(`${model.split('/').pop()}:${tag}`);
        return {
          status: 200,
          rejectionReason: extracted.rejectionReason,
          isHardReplay: extracted.isHardReplay,
          errorTag: tag,
        };
      } catch (err: any) {
        const isAbort = err?.name === 'AbortError';
        const tag = isAbort ? 'timeout' : 'network_error';
        failureTrace.push(`${model.split('/').pop()}:${tag}`);
        console.warn(
          `[generateDailyCapsuleAction] ${model} (json=${withJson}) exception (${tag}):`,
          err?.message || err
        );
        return { errorTag: tag };
      }
    };

    // Tentative 1 : Qwen 3.8 (modèle principal)
    const first = await runSingleAttempt(primaryModel, true, '', 0, false);
    if (first.capsule) {
      return {
        success: true,
        capsule: first.capsule,
        isAiGenerated: true,
        aiModelUsed: primaryModel,
      };
    }
    if (first.status === 401) {
      return tryBuildSafeFallback('auth_401');
    }
    lastFailureReason = first.errorTag || lastFailureReason;

    // Si Qwen a refusé json_object ou reasoning_effort (HTTP 400), réessayer Qwen sans ces options
    if (first.status === 400) {
      const qwenRaw = await runSingleAttempt(primaryModel, false, '', 1, true, true);
      if (qwenRaw.capsule) {
        return {
          success: true,
          capsule: qwenRaw.capsule,
          isAiGenerated: true,
          aiModelUsed: primaryModel,
        };
      }
      if (qwenRaw.status === 401) {
        return tryBuildSafeFallback('auth_401');
      }
      lastFailureReason = qwenRaw.errorTag || lastFailureReason;
    }

    // Tentative 2 : Llama 3.3 70B (quota séparé, correction ciblée si tentative 1 rejetée)
    const retryNote = first.rejectionReason || '';
    const llama = await runSingleAttempt(fallbackModel, true, retryNote, 2, true);
    if (llama.capsule) {
      return {
        success: true,
        capsule: llama.capsule,
        isAiGenerated: true,
        aiModelUsed: fallbackModel,
      };
    }
    if (llama.status === 401) {
      return tryBuildSafeFallback('auth_401');
    }
    if (llama.errorTag) {
      lastFailureReason = llama.errorTag;
    }

    // Tentative 3 : GPT-OSS 120B (quota indépendant Groq, ultra rapide ~500 tps)
    const combinedNote = [retryNote, llama.rejectionReason].filter(Boolean).join('\n');
    const gptOss = await runSingleAttempt(tertiaryModel, true, combinedNote, 3, true);
    if (gptOss.capsule) {
      return {
        success: true,
        capsule: gptOss.capsule,
        isAiGenerated: true,
        aiModelUsed: tertiaryModel,
      };
    }
    if (gptOss.status === 400) {
      const gptOssRaw = await runSingleAttempt(tertiaryModel, false, combinedNote, 4, true, true);
      if (gptOssRaw.capsule) {
        return {
          success: true,
          capsule: gptOssRaw.capsule,
          isAiGenerated: true,
          aiModelUsed: tertiaryModel,
        };
      }
    }
    if (gptOss.errorTag) {
      lastFailureReason = gptOss.errorTag;
    }

    // Tentative 4 ultime sur Qwen si Qwen n'était ni en 429 ni en timeout (erreur de validation corrigible)
    if (
      first.status !== 429 &&
      first.status !== 404 &&
      first.errorTag !== 'timeout' &&
      (gptOss.rejectionReason || llama.rejectionReason)
    ) {
      const finalNote = [combinedNote, gptOss.rejectionReason].filter(Boolean).join('\n');
      const finalQwen = await runSingleAttempt(primaryModel, true, finalNote, 5, true);
      if (finalQwen.capsule) {
        return {
          success: true,
          capsule: finalQwen.capsule,
          isAiGenerated: true,
          aiModelUsed: primaryModel,
        };
      }
      if (finalQwen.errorTag) {
        lastFailureReason = finalQwen.errorTag;
      }
    }
  } catch (err) {
    console.error('[generateDailyCapsuleAction] Erreur Groq, utilisation du fallback local:', err);
    lastFailureReason = 'unexpected_error';
  }

  // En cas de panne complète de tous les modèles : fallback inédit avec trace de diagnostic
  const finalReason =
    failureTrace.length > 0 ? failureTrace.join('|') : lastFailureReason;
  return tryBuildSafeFallback(finalReason);
}
