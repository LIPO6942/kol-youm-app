'use server';

import type {
  DailyCapsule,
  DailyBrainGym,
  DailyRareWord,
  DailyExpression,
  DailyTimelineSwap,
  TimelineSwapIcon,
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
  normalizeStepOrder,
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
  areWordsRelated,
  checkClimaxCoherence,
  extractAlphaTokens,
  findCapsuleWordCollisions,
  hasMixedLanguageLeak,
  hasRealChronologicalDate,
  isGenericFillerTargetWord,
  isHardReplayCollision,
  isPlaceholderWord,
  looksLikeForeignTargetWord,
  looksLikeWrongLanguage,
  sanitizeClueNoLetterGiveaway,
} from '@/lib/5amem/word-guard';
import {
  computeCapsuleRetryCooldownSeconds,
  getKeyCooldownRemainingSeconds,
  isGroqModelAvailable,
  recordGroqModelStatus,
  setKeyCooldown,
  withInFlightDedup,
} from '@/lib/5amem/groq-guard';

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
- STRICT FACTUALITY (ZERO HALLUCINATIONS): NEVER invent fake scenes, fake dishes, fake quotes, or claim any Tunisian or unrelated dish/country appears in "${movie}". Every factual detail about "${movie}" MUST be 100% real and widely verified! If unsure about a trivia detail, focus on verified themes, craft, or real filmmaking facts instead of guessing.
- MANDATORY DIRECT CONNECTION IN GAMES: Make Step 3 ("brainGym": trivia/logic/order directly about "${movie}" or its real filmmaking craft) AND Step 4 ("flashQuiz": at least 2 of the 3 cards explicitly naming or addressing true facts/myths around "${movie}") AND Step 5 ("climax") authentically rooted in "${movie}"!
- ZERO SPOILERS about any plot twist or ending of "${movie}"!`
      : `\nÉDITION SPÉCIALE — « CINÉ-CLIMAX » (Capsule n°${specialContext.capsuleNumber}) :
- Hommage concret au film « ${movie} » (déjà vu par l'utilisateur dans Tfarrej).
- RIGUEUR FACTUELLE ABSOLUE (ZÉRO HALLUCINATION) : N'invente JAMAIS de fausse scène, de faux plat, de fausse citation ni de lien fictif (ex. ne prétends JAMAIS qu'un plat tunisien ou étranger sans rapport apparaît dans « ${movie} »). Chaque fait cité sur « ${movie} » doit être 100 % réel et vérifiable ; en cas de doute, reste sur ses thèmes, sa réalisation et ses coulisses avérées.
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
- STRICT FACTUALITY (ZERO HALLUCINATIONS): NEVER fabricate scenes, dishes, quotes, or unrelated country ties in "${series}". Stick strictly to real, widely verified production facts, themes, and storytelling craft.
- MANDATORY DIRECT CONNECTION IN GAMES: Make Step 3 ("brainGym": puzzle/order tied to "${series}"'s world, era, craft, or psychology) AND Step 4 ("flashQuiz": at least 2 of the 3 cards explicitly about verifiable cultural/production facts behind "${series}") AND Step 5 ("climax") directly anchored in "${series}"!
- ZERO SPOILERS! Never reveal plot endings or shocks.`
      : `\nÉDITION SPÉCIALE — « SÉRIE-CLIMAX TFARREJ » (Capsule n°${specialContext.capsuleNumber}) :
- Hommage direct à la série « ${series} » (déjà regardée dans Tfarrej).
- RIGUEUR FACTUELLE ABSOLUE (ZÉRO HALLUCINATION) : N'invente JAMAIS de fausse scène, de faux plat, de fausse citation ni de lien fictif avec un pays dans « ${series} ». Appuie-toi uniquement sur des faits avérés (coulisses, époque, création, thèmes).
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
- STRICT FACTUALITY: Never invent fake customs, laws, quotes, or statistics about "${country}"; use only real verified cultural facts.
- DO NOT display any country list or app name; instead, slip in 1-2 warm, natural winks inside "tagline", "howToUse.tip", or "storyContext" (for example: "A little nod to your time in ${country}..." or "As you might already know from visiting ${country}...").
- Anchor all 5 steps in "${country}": a useful non-trivial idiom linked to local culture or travel, a vivid word tied to heritage, a clever history/geography logic puzzle about "${country}", true/false cultural facts vs myths, and a surprising real story + a standard English dictionary Scrabble word rooted in that story.`
      : `\nCLIN D'ŒIL DISCRET — PAYS VISITÉ (Capsule n°${specialContext.capsuleNumber}) :
- Cette capsule s'inspire secrètement d'un pays déjà visité par l'utilisateur : « ${country} ».
- NE CITE JAMAIS la Tunisie comme destination de voyage (les utilisateurs y habitent déjà).
- RIGUEUR FACTUELLE : N'invente jamais de coutume, statistique ou anecdote fictive sur « ${country} » ; reste fidèle aux faits réels et vérifiables.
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
- Stick 100% to verified gastronomic and cultural facts (NEVER invent fake movie appearances, fake historical quotes, or tie it to any restaurant app).`
      : `\nÉDITION SPÉCIALE — « PLAT À L'HONNEUR : ${dish.toUpperCase()} » (Capsule n°${specialContext.capsuleNumber}) :
- Mets à l'honneur le plat réel « ${dish} »${specialContext.countryName ? ` (${specialContext.countryName})` : ''}.
- CONNEXION DIRECTE OBLIGATOIRE DANS LES JEUX :
  • Étape 2 ("rareWord") : mot culinaire ou sensoriel pertinent ;
  • Étape 3 ("brainGym") : énigme ou chronologie culinaire citant explicitement « ${dish} », ses ingrédients ou son secret de préparation ;
  • Étape 4 ("flashQuiz") : au moins 2 cartes Vrai/Piège dédiées directement à l'histoire vraie ou aux idées reçues sur « ${dish} » ;
  • Étape 5 ("climax") : anecdote historique vraie liée à la naissance ou à la tradition de « ${dish} ».
- Reste 100 % fidèle aux faits gastronomiques, culturels et étymologiques réels (N'invente JAMAIS d'apparition fictive dans un film ni de citation inventée, et inutile de mentionner une application ou un restaurant précis).`;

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
- STRICT FACTUALITY: The dish MUST genuinely appear in a real, famous scene of that exact film — NEVER fabricate a dish/film pairing or insert an unrelated Tunisian/local dish into a movie where it does not exist!
- STRICTLY FORBIDDEN MOVIES & ITEMS (already watched or already featured): [${excludedText}]. Choose a famous classic or acclaimed film NOT on that list!
- ZERO SPOILERS about the film! Invite the user to watch it and try the dish.
- Include a top-level JSON string field "specialHighlight": "<Dish Name> — <Movie Title>" (e.g. "Ramen — Tampopo").
- Weave the dish's origins, culinary craft, and non-spoiler cinema anecdotes across all 5 steps.`
    : `\nÉDITION SPÉCIALE — « PLAT & FILM À DÉCOUVRIR » (Capsule n°${specialContext.capsuleNumber}) :
- Choisis UN plat réel, emblématique ou insolite lié à une scène marquante d'un film connu que l'utilisateur N'A PAS ENCORE VU.
- RIGUEUR FACTUELLE : Le plat doit VÉRITABLEMENT figurer dans une vraie scène célèbre de ce film exact — N'invente JAMAIS une association plat/film fictive !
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
      'ARTS & CULTURE UNIVERSE: Dive into the real backstory of a famous building, song, painting, or food tradition in crisp, engaging English.',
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

const ALLOWED_TIMELINE_ICONS = new Set<TimelineSwapIcon>([
  'compass',
  'sparkles',
  'book',
  'landmark',
  'flame',
  'clock',
  'award',
  'globe',
  'lightbulb',
  'rocket',
]);
const DEFAULT_TIMELINE_ICONS: TimelineSwapIcon[] = ['compass', 'lightbulb', 'flame', 'award'];

function normalizeTimelineSwap(raw: any): DailyTimelineSwap | null {
  if (!raw || !Array.isArray(raw.cards) || raw.cards.length < 4) return null;
  const normalizedCards = raw.cards.slice(0, 4).map((c: any, idx: number) => {
    const label = String(c?.label || '').trim();
    const dateLabel = String(c?.dateLabel || '').trim();
    const revealNote = String(c?.revealNote || '').trim();
    const rawIcon = String(c?.stageIcon || '').trim().toLowerCase() as TimelineSwapIcon;
    const stageIcon = ALLOWED_TIMELINE_ICONS.has(rawIcon)
      ? rawIcon
      : DEFAULT_TIMELINE_ICONS[idx % DEFAULT_TIMELINE_ICONS.length];
    return {
      id: `tl_${idx}`,
      label,
      dateLabel,
      revealNote,
      stageIcon,
      trueOrder: idx,
    };
  });

  if (
    normalizedCards.some(
      (c: { label: string; dateLabel: string; revealNote: string }) =>
        c.label.length < 8 || !hasRealChronologicalDate(c.dateLabel) || c.revealNote.length < 8
    )
  ) {
    return null;
  }
  const uniqueLabels = new Set(normalizedCards.map((c: { label: string }) => c.label.toLowerCase()));
  if (uniqueLabels.size < 4) return null;
  const uniqueDates = new Set(normalizedCards.map((c: { dateLabel: string }) => c.dateLabel.toLowerCase()));
  if (uniqueDates.size < 3) return null;

  return {
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : undefined,
    summary: typeof raw.summary === 'string' && raw.summary.trim() ? raw.summary.trim() : undefined,
    cards: normalizedCards,
  };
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

  const safeCountry =
    reserveBridge.country && !/tunis/i.test(reserveBridge.country)
      ? reserveBridge.country
      : undefined;
  const countryPart = safeCountry
    ? isEn
      ? reserveBridge.isVisitedCountry
        ? ` Also echo the culture or atmosphere of "${safeCountry}" (a country the user already visited — feel free to add 1 short natural wink like "As you may remember from visiting ${safeCountry}..." WITHOUT mentioning any movie/dish/actor title or app name).`
        : ` Also echo a subtle cultural curiosity linked to "${safeCountry}" (WITHOUT mentioning any specific title or list).`
      : reserveBridge.isVisitedCountry
        ? ` Glisse également un discret écho culturel à « ${safeCountry} » (pays déjà visité par l'utilisateur — tu peux ajouter une touche complice du style « Puisque tu as déjà visité ${safeCountry}, tu as peut-être déjà remarqué que… » sans jamais citer de titre ni de nom d'application).`
        : ` Glisse également une touche culturelle ou géographique liée à « ${safeCountry} » (sans jamais dévoiler de titre précis).`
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
- Do NOT duplicate any idiom (even if one differs only by a leading article like "a", "an", "the", or "to"), and match the story mood/setting to today's capsule theme (never write an unrelated random sailor story on a cinema, science, or history capsule!).
- Do NOT write any of these target phrases (nor these decoy idioms already in the user's bank: [${decoyList}]) inside "storyWithBlanks"!
- GRAMMAR & ARTICLES: NEVER double articles or determiners across a blank boundary! If the prose right before [[N]] already ends with "a", "an", "the", "another", etc., do NOT start "insertedForm" with "a/an/the" (and vice versa: prefer clean noun/verb phrasing around [[N]] so each sentence reads flawlessly once filled).
- Write "storyWithBlanks" as ONE cohesive, vivid continuous short story (4 to 6 sentences in crisp, natural English) containing exact placeholders [[1]], [[2]], ... [[${reviewContext.targetExpressions.length}]] where each numbered idiom fits smoothly in context.
- Also output "expressionReview" JSON object:
  "expressionReview": {
    "storyTitle": "Short title for the reunion story matching today's theme",
    "storyContext": "1 short framing sentence aligned with today's theme",
    "storyWithBlanks": "Continuous story text placing [[1]]..[[${reviewContext.targetExpressions.length}]] naturally in context WITHOUT leaking the idioms or doubling articles around any marker",
    "blanks": [
      { "index": 1, "phrase": "${reviewContext.targetExpressions[0]?.phrase}", "insertedForm": "exact conjugated form that replaces [[1]] without duplicated leading article" }
    ],
    "recapNote": "1 celebratory recap sentence"
  }`;
  }

  return `\nÉPREUVE SPÉCIALE — CAPSULE N°${reviewContext.capsuleNumber} HISTOIRE À TROUS DES EXPRESSIONS (FORMAT B, REMPLACE L'ÉTAPE 1) :
- Pour cette 10e capsule en français, l'Étape 1 est remplacée par UNE SEULE histoire continue à trous ("expressionReview") où l'utilisateur doit replacer UNIQUEMENT ces expressions françaises apprises précédemment :
${targetLines}
- INTERDICTION de dupliquer une expression (même si elle ne diffère que par un article initial : un/une/le/la/les/des/l') et ancre impérativement le décor du récit dans le thème du jour (jamais d'histoire de marin hors sujet sur une capsule cinéma ou science !).
- INTERDICTION d'écrire ces expressions cibles (ni les leurres déjà appris [${decoyList}]) en clair dans "storyWithBlanks" !
- GRAMMAIRE & ARTICLES : NE DOUBLE JAMAIS un article ou déterminant autour de [[N]] ! Si le texte juste avant [[N]] finit par « un », « une », « le », « la », « autre », etc., ne commence jamais "insertedForm" par le même article afin que chaque phrase soit irréprochable une fois complétée.
- Rédige "storyWithBlanks" comme un SEUL récit fluide et cohérent (4 à 6 phrases en français naturel) intégrant exactement les marqueurs [[1]], [[2]], ... [[${reviewContext.targetExpressions.length}]] aux endroits précis où chaque expression s'insère naturellement.
- Ajoute l'objet JSON "expressionReview" :
  "expressionReview": {
    "storyTitle": "Titre court du récit continu lié au thème du jour",
    "storyContext": "1 phrase posant le décor en lien avec le thème du jour",
    "storyWithBlanks": "Récit continu contenant chaque marqueur [[1]]..[[${reviewContext.targetExpressions.length}]] sans jamais dévoiler l'expression ni doubler d'article autour du trou",
    "blanks": [
      { "index": 1, "phrase": "${reviewContext.targetExpressions[0]?.phrase}", "insertedForm": "forme exacte accordée qui remplace [[1]] sans article doublé" }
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
  playerSeed = '',
  selectedStepIds?: number[]
): Promise<{
  success: boolean;
  capsule: DailyCapsule | null;
  isAiGenerated?: boolean;
  aiModelUsed?: string;
  fallbackReason?: string;
  retryAfterSeconds?: number;
  allFallbacksExhausted?: boolean;
  error?: string;
}> {
  const dedupKey = `${dateStr}::${language}::${playerSeed || 'anon'}`;
  return withInFlightDedup(dedupKey, async () => {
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
  // Génération IA sélective : ne demander au modèle que les 5 jeux tirés pour cette session
  const isSelectiveMode = Array.isArray(selectedStepIds) && selectedStepIds.length > 0;
  const effectiveSelectedSteps = isSelectiveMode
    ? normalizeStepOrder(selectedStepIds, {
        includeRecall: Boolean(activeWordRecallContext),
        requireStep1: true,
      })
    : [1, 2, 3, 4, ...(activeWordRecallContext ? [6] : []), 5];
  const needsExpression = !activeReviewContext;
  const needsRareWord = !isSelectiveMode || effectiveSelectedSteps.includes(2);
  const needsBrainGym = !isSelectiveMode || effectiveSelectedSteps.includes(3);
  const needsFlashQuizFull = !isSelectiveMode || effectiveSelectedSteps.includes(4);
  const needsSwipeCardsOnly =
    isSelectiveMode && !needsFlashQuizFull && effectiveSelectedSteps.includes(8);
  const needsWordRecall =
    Boolean(activeWordRecallContext) &&
    (!isSelectiveMode || effectiveSelectedSteps.includes(6));
  const needsTimelineSwap = isSelectiveMode && effectiveSelectedSteps.includes(9);

  const initialSpecialMeta = buildSpecialCapsuleMeta(specialContext, language);
  const reserveBridgeInstruction = !specialContext
    ? buildReserveBridgeInstruction(reserveBridge, language)
    : '';
  const reviewPromptInstruction = buildReviewPromptInstruction(activeReviewContext, language);
  const wordRecallPromptInstruction = needsWordRecall
    ? buildWordRecallPromptInstruction(activeWordRecallContext, language)
    : '';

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
            fallbackExpressions: [capsule.climax.wordExplanation],
            targetWord: capsule.climax.targetWord,
            language,
          }) || capsule.climax.mysteryClue,
        secondaryClue: sanitizeClueNoLetterGiveaway({
          clue: capsule.climax.secondaryClue,
          fallbackExpressions: [capsule.climax.wordExplanation, capsule.climax.mysteryClue],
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
    fallbackReason: string,
    retryAfterSeconds?: number
  ): Promise<{
    success: boolean;
    capsule: DailyCapsule | null;
    isAiGenerated?: boolean;
    fallbackReason?: string;
    retryAfterSeconds?: number;
    allFallbacksExhausted?: boolean;
    error?: string;
  }> => {
    if (retryAfterSeconds && retryAfterSeconds > 0) {
      setKeyCooldown(dedupKey, retryAfterSeconds);
    }
    console.warn(`[generateDailyCapsuleAction] Fallback triggered (reason=${fallbackReason}, lang=${language}, cooldown=${retryAfterSeconds || 0}s)`);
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
        retryAfterSeconds,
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
      retryAfterSeconds,
    };
  };

  if (!apiKey) {
    return tryBuildSafeFallback('missing_api_key', 300);
  }

  const activeCooldown = getKeyCooldownRemainingSeconds(dedupKey);
  if (activeCooldown > 0) {
    return tryBuildSafeFallback(`cooldown_${activeCooldown}s`, activeCooldown);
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
  // Si Swap Chronologique (9) est tiré, forcer Brain Gym (3) en grille pour éviter deux jeux d'ordre
  const preferOrderMechanic = !needsTimelineSwap && Math.random() < 0.45;
  // Listes compactes dans le prompt pour rester largement sous le plafond 8 000 TPM de Groq.
  // L'historique COMPLET reste contrôlé côté serveur par findCapsuleWordCollisions.
  const recentExclusions = excludeWords.slice(0, 20).join(', ');
  const recentPlayedStories = (excludeSignatures?.storyTitles || []).slice(0, 15).join(' | ');
  const recentPlayedWikiTerms = (excludeSignatures?.wikiTerms || []).slice(0, 12).join(' | ');
  const recentPlayedExpressions = (excludeSignatures?.expressions || []).slice(0, 10).join(' | ');
  const recentPlayedThemes = (excludeSignatures?.themes || []).slice(0, 8).join(' | ');
  const recentSpecialRefs = (excludeSignatures?.specialReferences || []).slice(0, 8).join(' | ');
  const banSummaryEn = [
    recentExclusions ? `w:[${recentExclusions}]` : '',
    recentPlayedStories ? `s:[${recentPlayedStories}]` : '',
    recentPlayedWikiTerms ? `t:[${recentPlayedWikiTerms}]` : '',
    recentPlayedExpressions ? `i:[${recentPlayedExpressions}]` : '',
    recentSpecialRefs ? `sp:[${recentSpecialRefs}]` : '',
    recentPlayedThemes ? `th:[${recentPlayedThemes}]` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const banSummaryFr = [
    recentExclusions ? `m:[${recentExclusions}]` : '',
    recentPlayedStories ? `h:[${recentPlayedStories}]` : '',
    recentPlayedWikiTerms ? `s:[${recentPlayedWikiTerms}]` : '',
    recentPlayedExpressions ? `e:[${recentPlayedExpressions}]` : '',
    recentSpecialRefs ? `sp:[${recentSpecialRefs}]` : '',
    recentPlayedThemes ? `th:[${recentPlayedThemes}]` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const levelShortEn =
    difficultyLevel === 1
      ? 'L1 B1 clear & useful idiom'
      : difficultyLevel === 3
        ? 'L3 B2-C1 nuanced idiom & subtle traps'
        : difficultyLevel === 4
          ? 'L4 C1-C2 refined literary level'
          : 'L2 B1+-B2 practical non-trivial idiom';

  const levelShortFr =
    difficultyLevel === 1
      ? 'N1 accessible mais enrichissant'
      : difficultyLevel === 3
        ? 'N3 soutenu, leurres crédibles'
        : difficultyLevel === 4
          ? 'N4 érudit, indice métaphorique'
          : 'N2 cultivé standard';

  const extraRuleLinesEn = [
    needsExpression
      ? '- Exact grammar & tense match: beforeBlank+dialogueTarget+afterBlank=speakerB.text; both distractorExpressions match tense/person/case.'
      : '',
    needsRareWord
      ? '- rareWord.word: strictly standard English dictionary word (NO foreign/Aztec/Latin/placeholders), DIFFERENT word & root from climax.targetWord.'
      : '',
    needsBrainGym
      ? `- brainGym:${preferOrderMechanic ? 'mechanic="order", orderedSteps=4 steps in TRUE order 1->4' : 'mechanic="grid", correctOption+3 wrongOptions'}, badges in [search,zap,compass,gem,shield,clock,sparkles,award,puzzle,landmark,target], no index (0)/(1) in explanation.`
      : '',
    needsFlashQuizFull
      ? '- flashQuiz:3 swipeCards {statement,isTrue,feedback} with 12-22w WHY feedback + question/options/correctIndex/explanation.'
      : needsSwipeCardsOnly
        ? '- flashQuiz:ONLY 3 swipeCards {statement,isTrue,feedback} with 12-22w WHY feedback (no question/options needed).'
        : '',
    needsTimelineSwap
      ? '- timelineSwap: 4 REAL dated chronological milestones of the same true story in ascending order 1->4. Each card: label (8-14w moment, NO date/year, NO targetWord), dateLabel (MUST contain a real chronological date/year/century like "1937", "1941", "1997+", "49 av. J.-C.", "XIXe s." — NEVER "Step 2"/"Twist"/"Final"), revealNote (10-16w verified fact, NO targetWord), stageIcon in [compass,sparkles,book,landmark,flame,clock,award,globe,lightbulb,rocket].'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const extraRuleLinesFr = [
    needsExpression
      ? '- Accords & conjugaison parfaits: beforeBlank+dialogueTarget+afterBlank=speakerB.text; 2 distractorExpressions au même temps/personne/casse.'
      : '',
    needsRareWord
      ? '- rareWord.word: vrai mot français du dictionnaire uniquement (pas de mot étranger/aztèque/latin/placeholder), MOT & RACINE DIFFÉRENTS de climax.targetWord.'
      : '',
    needsBrainGym
      ? `- brainGym:${preferOrderMechanic ? 'mechanic="order", orderedSteps=4 étapes dans le VRAI ordre 1->4' : 'mechanic="grid", correctOption+3 wrongOptions'}, badges dans [search,zap,compass,gem,shield,clock,sparkles,award,puzzle,landmark,target], sans index (0)/(1).`
      : '',
    needsFlashQuizFull
      ? '- flashQuiz:3 swipeCards {statement,isTrue,feedback} avec explication POURQUOI (15-25 mots) + question/options/correctIndex/explanation.'
      : needsSwipeCardsOnly
        ? '- flashQuiz:UNIQUEMENT 3 swipeCards {statement,isTrue,feedback} avec explication POURQUOI (15-25 mots) (inutile de générer question/options).'
        : '',
    needsTimelineSwap
      ? '- timelineSwap: 4 VRAIS jalons datés de la même histoire dans l’ordre chronologique croissant 1->4. Chaque carte: label (moment 8-14 mots, SANS date/année ni targetWord), dateLabel (DOIT contenir une vraie date/année/siècle ex. "1937", "1941", "1997+", "49 av. J.-C.", "XIXe s." — JAMAIS "Étape 2"/"Tournant"/"Final"), revealNote (fait vérifié 10-16 mots, SANS targetWord), stageIcon dans [compass,sparkles,book,landmark,flame,clock,award,globe,lightbulb,rocket].'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const jsonFieldsEn = [
    `"theme":"${chosenTheme}"`,
    `"tagline":"max 10w quote"`,
    `"heroSearchTerm":"EN Wiki title"`,
    needsExpression
      ? `"expression":{"expression":"","dialogueTarget":"","language":"en","pronunciation":"/IPA/","meaningFR":"","meaningEN":"","equivalentFR":"","categoryLabel":"","distractorExpressions":["",""],"meaningDistractors":["",""],"howToUse":{"context":"","dialogue":{"speakerA":{"name":"","text":""},"speakerB":{"name":"","text":"","beforeBlank":"","afterBlank":""}},"tip":""}}`
      : '',
    needsRareWord
      ? `"rareWord":{"word":"","phonetic":"/IPA/","grammaticalType":"","definition":"","etymology":"","usageExample":"","whyItsCool":"","meaningFR":"","distractorWords":["",""],"nuanceQuestion":{"prompt":"","correctChoice":"","wrongChoices":["",""]}}`
      : '',
    needsBrainGym
      ? `"brainGym":{"title":"","challengeType":"${preferOrderMechanic ? 'order' : 'intrus'}","mechanic":"${preferOrderMechanic ? 'order' : 'grid'}","optionBadges":["search","compass","zap","award"],"prompt":"",${preferOrderMechanic ? '"orderedSteps":["","","",""]' : '"correctOption":"","wrongOptions":["","",""]'},"explanation":""}`
      : '',
    needsFlashQuizFull
      ? `"flashQuiz":{"swipeCards":[{"statement":"","isTrue":true,"feedback":""},{"statement":"","isTrue":false,"feedback":""},{"statement":"","isTrue":true,"feedback":""}],"question":"","options":["","","",""],"correctIndex":0,"explanation":""}`
      : needsSwipeCardsOnly
        ? `"flashQuiz":{"swipeCards":[{"statement":"","isTrue":true,"feedback":""},{"statement":"","isTrue":false,"feedback":""},{"statement":"","isTrue":true,"feedback":""}]}`
        : '',
    needsTimelineSwap
      ? `"timelineSwap":{"title":"","summary":"","cards":[{"label":"","dateLabel":"","revealNote":"","stageIcon":"compass"},{"label":"","dateLabel":"","revealNote":"","stageIcon":"lightbulb"},{"label":"","dateLabel":"","revealNote":"","stageIcon":"flame"},{"label":"","dateLabel":"","revealNote":"","stageIcon":"award"}]}`
      : '',
    `"climax":{"targetWord":"","storyTitle":"","storyContext":"","wikiSearchTerm":"EN Wiki title","imageCaption":"Place, year","storyText":"","mysteryClue":"","secondaryClue":"","wordExplanation":"","extraLetters":[],"storyResolution":""}`,
  ]
    .filter(Boolean)
    .join(',');

  const jsonFieldsFr = [
    `"theme":"${chosenTheme}"`,
    `"tagline":"citation max 10 mots"`,
    `"heroSearchTerm":"titre Wiki FR"`,
    needsExpression
      ? `"expression":{"expression":"","dialogueTarget":"","language":"fr","pronunciation":"/.../","meaningFR":"","equivalentEN":"","categoryLabel":"","distractorExpressions":["",""],"meaningDistractors":["",""],"howToUse":{"context":"","dialogue":{"speakerA":{"name":"","text":""},"speakerB":{"name":"","text":"","beforeBlank":"","afterBlank":""}},"tip":""}}`
      : '',
    needsRareWord
      ? `"rareWord":{"word":"","phonetic":"/.../","grammaticalType":"","definition":"","etymology":"","usageExample":"","whyItsCool":"","distractorWords":["",""],"nuanceQuestion":{"prompt":"","correctChoice":"","wrongChoices":["",""]}}`
      : '',
    needsBrainGym
      ? `"brainGym":{"title":"","challengeType":"${preferOrderMechanic ? 'order' : 'intrus'}","mechanic":"${preferOrderMechanic ? 'order' : 'grid'}","optionBadges":["search","compass","zap","award"],"prompt":"",${preferOrderMechanic ? '"orderedSteps":["","","",""]' : '"correctOption":"","wrongOptions":["","",""]'},"explanation":""}`
      : '',
    needsFlashQuizFull
      ? `"flashQuiz":{"swipeCards":[{"statement":"","isTrue":true,"feedback":""},{"statement":"","isTrue":false,"feedback":""},{"statement":"","isTrue":true,"feedback":""}],"question":"","options":["","","",""],"correctIndex":0,"explanation":""}`
      : needsSwipeCardsOnly
        ? `"flashQuiz":{"swipeCards":[{"statement":"","isTrue":true,"feedback":""},{"statement":"","isTrue":false,"feedback":""},{"statement":"","isTrue":true,"feedback":""}]}`
        : '',
    needsTimelineSwap
      ? `"timelineSwap":{"title":"","summary":"","cards":[{"label":"","dateLabel":"","revealNote":"","stageIcon":"compass"},{"label":"","dateLabel":"","revealNote":"","stageIcon":"lightbulb"},{"label":"","dateLabel":"","revealNote":"","stageIcon":"flame"},{"label":"","dateLabel":"","revealNote":"","stageIcon":"award"}]}`
      : '',
    `"climax":{"targetWord":"","storyTitle":"","storyContext":"","wikiSearchTerm":"titre Wiki FR","imageCaption":"Lieu, année","storyText":"","mysteryClue":"","secondaryClue":"","wordExplanation":"","extraLetters":[],"storyResolution":""}`,
  ]
    .filter(Boolean)
    .join(',');

  const systemPrompt =
    language === 'en'
      ? `Kol Youm game designer. Reply ONLY valid JSON for a unique ${diffSpec.cefrEn} English capsule containing ONLY the requested keys (5-game selective mode).
Theme:"${chosenTheme}" | Angle:"${chosenCreativeAngle}" | Seed:${sessionNonce}.${universeDirective}${initialSpecialMeta.promptInstruction}${reserveBridgeInstruction}${reviewPromptInstruction}${wordRecallPromptInstruction}
Level:${levelShortEn}. NEVER repeat/paraphrase:${banSummaryEn || 'none'}.
Rules:
- One true surprising non-cliché story linking the capsule (never cite Tunisia as traveled).
- SELF-CONTAINED CONTEXT: climax.storyContext MUST clearly introduce who/where/when and the twist in 1-2 crisp non-spoiler sentences (never leak targetWord); every prompt/card MUST name its subject explicitly so it makes sense on its own.
- NEVER fabricate scenes, dishes, quotes, awards, or country ties in a real film, series, or historical event; state only 100% verified real facts (and NEVER claim an unrelated dish appears in a movie).
- Strictly standard English dictionary words (NO foreign/Aztec/Latin/placeholders). NEVER mix French and English inside any prompt, option, card, story, or clue (except inside meaningFR).
${extraRuleLinesEn}
- climax COHERENCE CONTRACT (DECIDE targetWord FIRST!): pick targetWord FIRST (UPPERCASE A-Z,${diffSpec.targetWordMin}-${diffSpec.targetWordMax}L,CONCRETE evocative word, NEVER generic filler like EVERYDAY/WORLD/THING/ALWAYS); THEN write storyContext+storyText(2 crisp sentences so prologue & climax split cleanly, ending with "..." right where targetWord fits grammatically; absent from clues/story); THEN write mysteryClue & secondaryClue BOTH strictly defining THAT EXACT targetWord (NEVER unrelated objects, NEVER "starts/ends with" or letter count); THEN wordExplanation explicitly naming and explaining THAT exact targetWord; THEN extraLetters(${diffSpec.extraLetterCount} common A-Z)+storyResolution.
JSON:{${jsonFieldsEn}}`
      : `Game designer Kol Youm. Réponds UNIQUEMENT JSON valide pour une capsule 100 % FRANÇAISE unique contenant UNIQUEMENT les clés demandées (mode sélectif 5 jeux).
Thème:"${chosenTheme}" | Angle:"${chosenCreativeAngle}" | Seed:${sessionNonce}.${universeDirective}${initialSpecialMeta.promptInstruction}${reserveBridgeInstruction}${reviewPromptInstruction}${wordRecallPromptInstruction}
Niveau:${levelShortFr}. INTERDIT (répéter/sujet proche):${banSummaryFr || 'aucun'}.
Règles:
- Une histoire vraie insolite et vérifiable en fil rouge (jamais la Tunisie comme pays visité).
- CONTEXTE CLAIR & JEUX AUTONOMES : climax.storyContext doit poser clairement qui/où/quand et le fait insolite en 1-2 phrases sans spoiler ni targetWord ; chaque énoncé/carte doit nommer explicitement son sujet pour être compris même hors ordre.
- N'INVENTE JAMAIS de scène, plat, citation, récompense ou lien avec un pays dans un vrai film, une série ou un fait historique ; reste strictement factuel et vérifié.
- Mots français purs du dictionnaire uniquement (pas de mot étranger/aztèque/latin/placeholder). INTERDICTION ABSOLUE de mélanger anglais et français dans les questions, options, cartes, récits ou indices (sauf equivalentEN).
${extraRuleLinesFr}
- climax CONTRAT DE COHÉRENCE (CHOISIS targetWord EN PREMIER !): choisis d’abord targetWord (MAJ A-Z,${diffSpec.targetWordMin}-${diffSpec.targetWordMax}L,mot CONCRET évocateur, JAMAIS un mot vague comme QUOTIDIEN/MONDE/CHOSE/TOUJOURS); PUIS écris storyContext+storyText (2 phrases nettes pour pouvoir couper en Prologue + suite finale, finissant par "..." juste avant targetWord; absent des indices/récit); PUIS mysteryClue & secondaryClue définissant TOUS DEUX CE MÊME targetWord exact (JAMAIS un autre objet sans rapport, JAMAIS "commence/finit par" ni nb lettres); PUIS wordExplanation nommant et expliquant CE targetWord exact; PUIS extraLetters(${diffSpec.extraLetterCount} lettres fréquentes)+storyResolution.
JSON:{${jsonFieldsFr}}`;

  // Modèles ordonnés ; un circuit breaker 403/404 (6h) et 429 (Retry-After/60s) coupe immédiatement tout modèle bloqué ou saturé.
  const primaryModel = 'qwen/qwen3.8-27b';
  const fallbackModel = 'openai/gpt-oss-120b';
  const tertiaryModel = 'openai/gpt-oss-20b';
  const allCandidateModels = [primaryModel, fallbackModel, tertiaryModel];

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
    const estimatedBudget =
      1050 +
      (needsExpression ? 260 : 180) +
      (needsRareWord ? 300 : 0) +
      (needsBrainGym ? 280 : 0) +
      (needsFlashQuizFull ? 320 : needsSwipeCardsOnly ? 200 : 0) +
      (needsWordRecall ? 280 : 0) +
      (needsTimelineSwap ? 240 : 0);
    const completionBudget = isGptOssModel
      ? Math.min(3400, Math.max(2450, estimatedBudget + 750))
      : Math.min(2600, Math.max(1850, estimatedBudget + 150));
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);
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
          // max_completion_tokens ajusté dynamiquement aux seuls jeux demandés (inclut le raisonnement gpt-oss)
          max_completion_tokens: completionBudget,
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
    model: string,
    allowLocalReviewFallback: boolean,
    allowSoftPriorStepOverlap: boolean
  ): Promise<{ capsule: DailyCapsule | null; rejectionReason?: string; isHardReplay?: boolean }> => {
    if (!res.ok) return { capsule: null };
    const data = await res.json().catch(() => null);
    const finishReason = data?.choices?.[0]?.finish_reason;
    const totalTokens = data?.usage?.total_tokens;
    const rawText = data?.choices?.[0]?.message?.content;
    if (!rawText) {
      console.warn('[generateDailyCapsuleAction] Empty content:', {
        lang: language,
        model,
        finishReason,
        totalTokens,
      });
      return { capsule: null, rejectionReason: 'EMPTY RESPONSE: return JSON object.' };
    }

    let parsed: any;
    try {
      parsed = cleanAndParseJson(rawText);
    } catch {
      console.warn('[generateDailyCapsuleAction] JSON parse failed:', {
        lang: language,
        model,
        finishReason,
        totalTokens,
        snippet: String(rawText).slice(0, 180),
      });
      return {
        capsule: null,
        rejectionReason:
          finishReason === 'length'
            ? 'TRUNCATED JSON: keep every sentence shorter and return complete valid JSON.'
            : 'INVALID JSON: return strictly valid JSON only.',
      };
    }
    const normalizedBrainGym = needsBrainGym ? normalizeBrainGym(parsed?.brainGym) : null;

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
      : parsedReview || activeReviewContext
        ? buildSyntheticExpressionPlaceholder(language)
        : null;

    const hasRequiredRareWord = !needsRareWord || Boolean(parsed?.rareWord?.word);
    const hasRequiredBrainGym = !needsBrainGym || Boolean(normalizedBrainGym);

    if (
      !effectiveExpression ||
      !hasRequiredRareWord ||
      !hasRequiredBrainGym ||
      !parsed?.climax?.targetWord
    ) {
      const missingList = [
        !effectiveExpression ? 'expression' : '',
        !hasRequiredRareWord ? 'rareWord.word' : '',
        !hasRequiredBrainGym ? 'brainGym' : '',
        !parsed?.climax?.targetWord ? 'climax.targetWord' : '',
      ].filter(Boolean);
      console.warn('[generateDailyCapsuleAction] Missing required capsule fields:', {
        lang: language,
        model,
        missingList,
        selectedSteps: effectiveSelectedSteps,
      });
      return {
        capsule: null,
        rejectionReason: `MISSING FIELDS: include ${missingList.join(', ')}.`,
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

    const maxTargetLen = Math.min(12, Math.max(diffSpec.targetWordMax, 7));
    if (cleanTarget.length < 4 || cleanTarget.length > maxTargetLen) {
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED: climax.targetWord ("${cleanTarget}", ${cleanTarget.length}L) must be ${diffSpec.targetWordMin} to ${maxTargetLen} A-Z letters — pick a shorter, clear word anchored in this exact story.`,
      };
    }

    if (needsRareWord && isPlaceholderWord(parsed.rareWord.word)) {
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

    if (isGenericFillerTargetWord(cleanTarget)) {
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED: climax.targetWord ("${cleanTarget}") is a generic filler word. Replace it with a concrete, story-defining ${language === 'en' ? 'English' : 'French'} noun/concept that fits right after storyText's "..." and matches mysteryClue, secondaryClue, and wordExplanation.`,
      };
    }

    if (
      needsRareWord &&
      (looksLikeWrongLanguage(parsed.rareWord.word, language) ||
        looksLikeWrongLanguage(parsed.rareWord.definition, language))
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

    const climaxCoherence = checkClimaxCoherence({
      targetWord: cleanTarget,
      storyText: parsed.climax?.storyText,
      mysteryClue: clueRaw,
      secondaryClue: parsed.climax?.secondaryClue,
      wordExplanation: parsed.climax?.wordExplanation,
      language,
      maxTargetLength: maxTargetLen,
    });
    if (!climaxCoherence.ok) {
      console.warn('[generateDailyCapsuleAction] Climax coherence rejected:', {
        lang: language,
        model,
        targetWord: cleanTarget,
        reason: climaxCoherence.reason,
      });
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED (CLIMAX COHERENCE): ${climaxCoherence.reason}`,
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

    // Anti-mélange FR/EN strict uniquement sur les jeux réellement demandés pour cette session
    const normalizedNuanceQuestion = needsRareWord
      ? normalizeNuanceQuestion(parsed.rareWord?.nuanceQuestion)
      : undefined;
    const shouldNormalizeFlash = needsFlashQuizFull || needsSwipeCardsOnly;
    const normalizedFlashQuizPreview = shouldNormalizeFlash
      ? normalizeFlashQuiz(parsed.flashQuiz, language)
      : { swipeCards: [], question: '', options: [], correctIndex: 0, explanation: '' };
    const validSwipeCardCount = Array.isArray(normalizedFlashQuizPreview.swipeCards)
      ? normalizedFlashQuizPreview.swipeCards.filter(
          (c: any) =>
            c &&
            typeof c.statement === 'string' &&
            c.statement.replace(/[^\p{L}\p{N}]/gu, '').length >= 8
        ).length
      : 0;
    const hasValidFlashFallbackQ =
      String(normalizedFlashQuizPreview.question || '').trim().length >= 8 &&
      Array.isArray(normalizedFlashQuizPreview.options) &&
      normalizedFlashQuizPreview.options.filter((o: any) => String(o || '').trim().length > 0).length >= 2;
    if (shouldNormalizeFlash && validSwipeCardCount < 2 && !hasValidFlashFallbackQ) {
      return {
        capsule: null,
        rejectionReason:
          'CORRECTION REQUIRED (FLASH QUIZ): Provide at least 3 non-empty swipeCards with {statement (>=12 chars), isTrue, feedback (>=15 chars)}.',
      };
    }
    const normalizedTimelineSwap = needsTimelineSwap
      ? normalizeTimelineSwap(parsed?.timelineSwap)
      : null;
    if (needsTimelineSwap && !normalizedTimelineSwap) {
      return {
        capsule: null,
        rejectionReason:
          'CORRECTION REQUIRED (TIMELINE SWAP): Provide exactly 4 distinct dated cards in "timelineSwap.cards" in ascending chronological order. EVERY card dateLabel MUST be a real year/century/era (e.g. "1832", "1941", "1997+", "XIXe s.") — NEVER generic words like "Étape 2", "Tournant", "Final", "Step 2" or "Twist".',
      };
    }
    const timelineLeaksTarget =
      Boolean(normalizedTimelineSwap) &&
      normalizedTimelineSwap!.cards.some((c) =>
        extractAlphaTokens(`${c.label} ${c.revealNote}`, 4).some((tok) =>
          areWordsRelated(tok, cleanTarget)
        )
      );
    if (timelineLeaksTarget && !allowLocalReviewFallback) {
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED (TIMELINE SWAP): Never mention climax.targetWord ("${cleanTarget}") or its root inside timelineSwap cards!`,
      };
    }
    const safeTimelineSwap =
      normalizedTimelineSwap && !timelineLeaksTarget ? normalizedTimelineSwap : undefined;
    const safeBrainGym: DailyBrainGym = normalizedBrainGym || {
      title: '',
      challengeType: 'intrus',
      mechanic: 'grid',
      prompt: '',
      options: [],
      correctIndex: 0,
      explanation: '',
    };
    const safeRareWord: DailyRareWord = needsRareWord
      ? {
          ...parsed.rareWord,
          nuanceQuestion: normalizedNuanceQuestion,
        }
      : {
          word: '',
          grammaticalType: '',
          definition: '',
          usageExample: '',
          whyItsCool: '',
        };
    const languageCheckEntries: Array<{ field: string; text?: string | null }> = [
      { field: 'theme', text: parsed.theme },
      { field: 'tagline', text: parsed.tagline },
      ...(needsExpression
        ? [
            {
              field: language === 'en' ? 'expression.meaningEN' : 'expression.meaningFR',
              text:
                language === 'en' ? effectiveExpression.meaningEN : effectiveExpression.meaningFR,
            },
            { field: 'expression.howToUse.context', text: effectiveExpression.howToUse?.context },
            {
              field: 'expression.dialogue.speakerA',
              text: effectiveExpression.howToUse?.dialogue?.speakerA?.text,
            },
            {
              field: 'expression.dialogue.speakerB',
              text: effectiveExpression.howToUse?.dialogue?.speakerB?.text,
            },
            ...(Array.isArray(effectiveExpression.meaningDistractors)
              ? effectiveExpression.meaningDistractors.map((t, i) => ({
                  field: `expression.meaningDistractors[${i}]`,
                  text: t,
                }))
              : []),
          ]
        : []),
      ...(needsRareWord
        ? [
            { field: 'rareWord.usageExample', text: parsed.rareWord?.usageExample },
            { field: 'rareWord.etymology', text: parsed.rareWord?.etymology },
            { field: 'rareWord.whyItsCool', text: parsed.rareWord?.whyItsCool },
            ...(normalizedNuanceQuestion
              ? [
                  { field: 'rareWord.nuanceQuestion.prompt', text: normalizedNuanceQuestion.prompt },
                  ...normalizedNuanceQuestion.choices.map((t, i) => ({
                    field: `rareWord.nuanceQuestion.choices[${i}]`,
                    text: t,
                  })),
                ]
              : []),
          ]
        : []),
      ...(needsBrainGym
        ? [
            { field: 'brainGym.title', text: safeBrainGym.title },
            { field: 'brainGym.prompt', text: safeBrainGym.prompt },
            { field: 'brainGym.explanation', text: safeBrainGym.explanation },
            ...safeBrainGym.options.map((t, i) => ({
              field: `brainGym.options[${i}]`,
              text: t,
            })),
          ]
        : []),
      ...(needsFlashQuizFull
        ? [
            { field: 'flashQuiz.question', text: normalizedFlashQuizPreview.question },
            { field: 'flashQuiz.explanation', text: normalizedFlashQuizPreview.explanation },
            ...normalizedFlashQuizPreview.options.map((t, i) => ({
              field: `flashQuiz.options[${i}]`,
              text: t,
            })),
          ]
        : []),
      ...(shouldNormalizeFlash && Array.isArray(normalizedFlashQuizPreview.swipeCards)
        ? normalizedFlashQuizPreview.swipeCards.flatMap((c, i) => [
            { field: `flashQuiz.swipeCards[${i}].statement`, text: c.statement },
            { field: `flashQuiz.swipeCards[${i}].feedback`, text: c.feedback },
          ])
        : []),
      ...(safeTimelineSwap
        ? [
            { field: 'timelineSwap.title', text: safeTimelineSwap.title },
            { field: 'timelineSwap.summary', text: safeTimelineSwap.summary },
            ...safeTimelineSwap.cards.flatMap((c, i) => [
              { field: `timelineSwap.cards[${i}].label`, text: c.label },
              { field: `timelineSwap.cards[${i}].revealNote`, text: c.revealNote },
            ]),
          ]
        : []),
      { field: 'climax.storyTitle', text: parsed.climax?.storyTitle },
      { field: 'climax.storyContext', text: parsed.climax?.storyContext },
      { field: 'climax.storyResolution', text: parsed.climax?.storyResolution },
    ];
    const criticalLanguageEntries = allowLocalReviewFallback
      ? languageCheckEntries.filter(
          (e) => e.field !== 'tagline' && e.field !== 'rareWord.etymology' && e.field !== 'rareWord.whyItsCool'
        )
      : languageCheckEntries;
    const mixedEntry = criticalLanguageEntries.find(
      (entry) => entry.text && hasMixedLanguageLeak(entry.text, language)
    );
    if (mixedEntry) {
      console.warn('[generateDailyCapsuleAction] Mixed language leak rejected:', {
        lang: language,
        model,
        field: mixedEntry.field,
        snippet: String(mixedEntry.text).slice(0, 140),
      });
      return {
        capsule: null,
        rejectionReason: `CORRECTION REQUIRED (LANGUAGE MIX): Field "${mixedEntry.field}" mixed French and English! Rewrite EVERY single field strictly in ${language === 'en' ? 'English (except meaningFR)' : 'French (except equivalentEN)'}.`,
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

    const parsedWordRecall = needsWordRecall && activeWordRecallContext
      ? parseGeneratedWordRecall({
          raw: parsed?.wordRecall,
          context: activeWordRecallContext,
        })
      : undefined;

    // Ne pas jeter une capsule IA inédite si seul le formatage du rappel de mots a dévié :
    // le fallback déterministe wordRecall garantit 100 % des mots dans la bonne langue.
    const resolvedWordRecall = needsWordRecall && activeWordRecallContext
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
      ...(isSelectiveMode ? { generatedStepIds: effectiveSelectedSteps } : {}),
      expression: effectiveExpression,
      ...(resolvedReview ? { expressionReview: resolvedReview } : {}),
      ...(resolvedWordRecall ? { wordRecall: resolvedWordRecall } : {}),
      ...(safeTimelineSwap ? { timelineSwap: safeTimelineSwap } : {}),
      rareWord: safeRareWord,
      brainGym: safeBrainGym,
      flashQuiz: normalizedFlashQuizPreview,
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
      // Ne jamais jeter une capsule IA totalement inédite pour un chevauchement interne mineur :
      // - prior_step : toujours toléré (économie de quota).
      // - rareWord === targetWord : corrigé au 2e essai via rejectionReason, puis toléré au dernier essai
      //   plutôt que d'abandonner une capsule IA fraîche au profit du mode Standard.
      if (allowSoftPriorStepOverlap && collision.source === 'prior_step') {
        console.info('[generateDailyCapsuleAction] Soft prior_step overlap tolerated to preserve AI quota:', collision.reason);
      } else if (allowLocalReviewFallback && collision.source === 'rareWord') {
        console.info('[generateDailyCapsuleAction] Tolerated rareWord/targetWord overlap on retry to preserve fresh AI capsule:', collision.reason);
      } else {
        console.warn('[generateDailyCapsuleAction] Word/signature/relevance rejected:', {
          lang: language,
          model,
          source: collision.source,
          reason: collision.reason,
        });
        return {
          capsule: null,
          isHardReplay: isReplay,
          rejectionReason: isReplay
            ? `HARD REPLAY BLOCKED: ${collision.reason} Choose a completely different country/era/figure/story/word.`
            : collision.source === 'rareWord'
              ? `FIX: rareWord.word ("${rawCapsule.rareWord.word}") and climax.targetWord ("${cleanTarget}") MUST be 2 DIFFERENT words and roots! Keep your fresh story, keep rareWord.word or change climax.targetWord to another concrete word from the story.`
              : `FIX: ${collision.reason}`,
        };
      }
    }

    return { capsule: await enrichWithWiki(rawCapsule) };
  };

  const failureTrace: string[] = [];
  let lastFailureReason = 'unknown';
  const availableModels = allCandidateModels.filter((m) => isGroqModelAvailable(m));
  try {
    // Jusqu'à 2 appels max sur les modèles actifs non bloqués par le circuit breaker.
    const runSingleAttempt = async (
      model: string,
      withJson: boolean,
      retryFeedback: string,
      attemptIdx: number,
      allowSoftPrior: boolean,
      isFinalAttempt: boolean,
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
          recordGroqModelStatus(model, res.status, res.headers.get('retry-after'));
          const errSnippet = await res.text().catch(() => '');
          const rlMeta = {
            remReq: res.headers.get('x-ratelimit-remaining-requests'),
            remTok: res.headers.get('x-ratelimit-remaining-tokens'),
            retryAfter: res.headers.get('retry-after'),
          };
          const tag =
            res.status === 401
              ? 'auth_401'
              : res.status === 403
                ? 'forbidden_403'
                : res.status === 404
                  ? 'not_found_404'
                  : res.status === 429
                    ? 'rate_limited_429'
                    : `http_${res.status}`;
          failureTrace.push(`${model.split('/').pop()}:${tag}`);
          console.warn(
            `[generateDailyCapsuleAction] ${model} (json=${withJson}) status=${res.status} meta=${JSON.stringify(rlMeta)}: ${errSnippet.slice(0, 220)}`
          );
          return { status: res.status, errorTag: tag };
        }
        recordGroqModelStatus(model, 200);
        const extracted = await tryExtractCapsuleFromResponse(
          res,
          model,
          attemptIdx >= 1 || isFinalAttempt,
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

    // Budget maîtrisé : jusqu'à 3 appels max (1 par modèle actif distinct : Qwen 3.8 -> GPT-OSS 120B -> GPT-OSS 20B)
    // avec circuit breaker 403/404 (6h) et 429 (Retry-After/60s).
    const MAX_CALLS_PER_CAPSULE = 3;
    let callsUsed = 0;
    let combinedRetryNote = '';

    for (let idx = 0; idx < availableModels.length && callsUsed < MAX_CALLS_PER_CAPSULE; idx++) {
      const model = availableModels[idx];
      const hasMoreDistinctModels = idx + 1 < availableModels.length;

      callsUsed += 1;
      const attempt = await runSingleAttempt(
        model,
        true,
        combinedRetryNote,
        idx,
        true,
        !hasMoreDistinctModels || callsUsed >= MAX_CALLS_PER_CAPSULE
      );
      if (attempt.capsule) {
        return {
          success: true,
          capsule: attempt.capsule,
          isAiGenerated: true,
          aiModelUsed: model,
        };
      }
      if (attempt.status === 401) {
        return tryBuildSafeFallback('auth_401', 300);
      }
      if (attempt.errorTag) {
        lastFailureReason = attempt.errorTag;
      }

      // Retry sans response_format/reasoning_effort UNIQUEMENT si HTTP 400 et qu'aucun autre modèle n'est disponible en priorité
      if (attempt.status === 400 && !hasMoreDistinctModels && callsUsed < MAX_CALLS_PER_CAPSULE) {
        callsUsed += 1;
        const rawAttempt = await runSingleAttempt(
          model,
          false,
          combinedRetryNote,
          idx,
          true,
          true,
          true
        );
        if (rawAttempt.capsule) {
          return {
            success: true,
            capsule: rawAttempt.capsule,
            isAiGenerated: true,
            aiModelUsed: model,
          };
        }
        if (rawAttempt.status === 401) {
          return tryBuildSafeFallback('auth_401', 300);
        }
        if (rawAttempt.errorTag) {
          lastFailureReason = rawAttempt.errorTag;
        }
        if (rawAttempt.rejectionReason) {
          combinedRetryNote = rawAttempt.rejectionReason;
        }
        continue;
      }

      if (attempt.rejectionReason) {
        combinedRetryNote = attempt.rejectionReason;
      }
    }
  } catch (err) {
    console.error('[generateDailyCapsuleAction] Erreur Groq, utilisation du fallback local:', err);
    lastFailureReason = 'unexpected_error';
  }

  // En cas de panne ou de quota : fallback inédit + cooldown proportionné (15s validation, 30s 429/timeout, exact si tout bloqué)
  const retryAfterSeconds = computeCapsuleRetryCooldownSeconds(
    allCandidateModels,
    failureTrace
  );
    const finalReason =
      failureTrace.length > 0
        ? failureTrace.join('|')
        : availableModels.length === 0
          ? 'all_models_cooldown'
          : lastFailureReason;
    return tryBuildSafeFallback(finalReason, retryAfterSeconds);
  });
}
