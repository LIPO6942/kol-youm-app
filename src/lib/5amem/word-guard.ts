import type {
  DailyCapsule,
  CompletedCapsuleRecord,
  SpecialCapsuleContext,
} from './capsule-types';

const PREFIX_APOSTROPHE_RX =
  /(?:^|[\s"'«»(,;:.!?])(?:l|d|s|qu|n|m|t|c|j)['’]/gi;

const INFLECTION_SUFFIXES = [
  'S',
  'X',
  'ES',
  'ED',
  'ER',
  'ERS',
  'ING',
  'INGS',
  'ION',
  'IONS',
  'MENT',
  'MENTS',
  'TE',
  'TES',
  'ITE',
  'ITES',
  'ABLE',
  'ABLES',
];

const SILENT_E_INFLECTION_SUFFIXES = [
  'ES',
  'ED',
  'ER',
  'ERS',
  'ING',
  'INGS',
  'ABLE',
  'ABLES',
  'ATION',
  'ATIONS',
  'ANT',
  'ANTS',
  'EUR',
  'EURS',
  'EUSE',
  'EUSES',
];

const DOUBLED_CONSONANT_SUFFIXES = ['ING', 'ED', 'ER', 'EUR', 'EURS', 'EMENT'];

const FUNCTION_STOPWORDS = new Set([
  'DANS', 'POUR', 'AVEC', 'SANS', 'TOUT', 'TOUS', 'TOUTE', 'TOUTES', 'TRES',
  'PLUS', 'MOINS', 'QUEL', 'QUELLE', 'CETTE', 'CEUX', 'ELLE', 'ELLES', 'NOUS',
  'VOUS', 'LEUR', 'LEURS', 'SONT', 'ETAIT', 'ETRE', 'AVOIR', 'FAIT', 'FAIRE',
  'DIRE', 'COMME', 'AINSI', 'MAIS', 'DONC', 'ALORS', 'MEME', 'AUSSI', 'ENTRE',
  'APRES', 'AVANT', 'PENDANT', 'BIEN', 'JOUR', 'JOURS',
  'THIS', 'THAT', 'WITH', 'FROM', 'THEY', 'THEM', 'THEIR', 'HAVE', 'BEEN',
  'WERE', 'WHEN', 'WHAT', 'WHICH', 'WHERE', 'YOUR', 'MORE', 'MOST', 'SOME',
  'ONLY', 'VERY', 'INTO', 'OVER', 'ABOUT', 'THERE', 'HERE', 'DOES', 'WILL',
  'JUST', 'MUCH', 'SUCH', 'EACH', 'BOTH', 'BEING', 'MADE', 'MAKE', 'SAID',
]);

/**
 * Normalise un mot ou identifiant en lettres ASCII majuscules A-Z sans accents ni ligatures.
 */
export function normalizeWordASCII(raw: string): string {
  return String(raw || '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

/**
 * Extrait tous les tokens alphabétiques normalisés (>= minLen lettres) d'un texte.
 */
export function extractAlphaTokens(text?: string | null, minLen = 4): string[] {
  if (!text) return [];
  const cleaned = String(text)
    .replace(PREFIX_APOSTROPHE_RX, ' ')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const matches = cleaned.match(/[A-Z]+/g) || [];
  return matches.filter((tok) => tok.length >= minLen && !FUNCTION_STOPWORDS.has(tok));
}

function commonPrefixLength(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let i = 0;
  while (i < limit && a.charCodeAt(i) === b.charCodeAt(i)) {
    i++;
  }
  return i;
}

/**
 * Détecte si deux mots sont identiques, flexion l'un de l'autre (pluriel/féminin/conjugaison)
 * ou clairement de la même famille lexicale.
 */
export function areWordsRelated(rawA?: string | null, rawB?: string | null): boolean {
  const a = normalizeWordASCII(rawA || '');
  const b = normalizeWordASCII(rawB || '');
  if (a.length < 4 || b.length < 4) return false;
  if (a === b) return true;

  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];

  for (const suffix of INFLECTION_SUFFIXES) {
    if (longer === shorter + suffix) return true;
  }

  // Féminin français simple (ex: SEREIN / SEREINE) à partir de 5 lettres
  if (shorter.length >= 5 && longer === `${shorter}E`) {
    return true;
  }

  // Élision du E final avant suffixe (ex: CODE -> CODING, OBSERVE -> OBSERVATION)
  if (shorter.endsWith('E') && shorter.length >= 4) {
    const stem = shorter.slice(0, -1);
    if (stem.length >= 3) {
      for (const suffix of SILENT_E_INFLECTION_SUFFIXES) {
        if (longer === stem + suffix) return true;
      }
    }
  }

  // Redoublement de consonne finale (ex: SPARK / STEP -> STEPPING)
  const lastChar = shorter.charAt(shorter.length - 1);
  for (const suffix of DOUBLED_CONSONANT_SUFFIXES) {
    if (longer === shorter + lastChar + suffix) return true;
  }

  // Racine lexicale forte partagée (ex: PERSPICACE / PERSPICACITE, TEMERITE / TEMERAIRE, AURORE / AURORES)
  const prefixLen = commonPrefixLength(shorter, longer);
  if (shorter.length === 5 && prefixLen === 5 && longer.length <= 9) {
    return true;
  }
  if (shorter.length >= 6 && prefixLen >= 5) {
    const suffixTailLen = longer.length - prefixLen;
    if (
      suffixTailLen <= 5 &&
      (prefixLen >= shorter.length - 2 || prefixLen / longer.length >= 0.55)
    ) {
      return true;
    }
  }

  return false;
}

export interface CapsuleCollisionReport {
  hasCollision: boolean;
  source?:
    | 'rareWord'
    | 'prior_step'
    | 'climax_leak'
    | 'history_target'
    | 'history_rareWord'
    | 'history_storyTitle'
    | 'history_wikiTerm'
    | 'history_tagline'
    | 'history_expression'
    | 'history_specialReference'
    | 'special_relevance';
  collidedWith?: string;
  reason?: string;
}

export interface ExcludeCapsuleSignatureSet {
  storyTitles?: string[];
  wikiTerms?: string[];
  taglines?: string[];
  expressions?: string[];
  specialReferences?: string[];
  specialContext?: SpecialCapsuleContext;
  requireStrictSpecialSubject?: boolean;
}

const GENERIC_TOPIC_TOKENS = new Set([
  'dans', 'avec', 'pour', 'sans', 'sous', 'vers', 'chez', 'plus', 'moins', 'tout', 'tous',
  'toute', 'toutes', 'cette', 'leur', 'leurs', 'dont', 'mais', 'alors', 'ainsi', 'entre',
  'apres', 'avant', 'encore', 'meme', 'aussi', 'comment', 'pourquoi', 'quand', 'quel',
  'quelle', 'from', 'with', 'that', 'this', 'these', 'those', 'into', 'over', 'about',
  'when', 'where', 'what', 'which', 'while', 'through', 'under', 'only', 'very', 'just',
  'secret', 'secrets', 'story', 'stories', 'histoire', 'histoires', 'mystere', 'mysteres',
  'mystery', 'mysteries', 'enigme', 'enigmes', 'incroyable', 'incroyables', 'amazing',
  'strange', 'true', 'vrai', 'vrais', 'faux', 'false', 'cache', 'cachee', 'caches', 'hidden',
  'oublie', 'oubliee', 'oublies', 'forgotten', 'unknown', 'meconnu', 'meconnue', 'insolite',
  'insolites', 'unusual', 'surprising', 'fascinant', 'fascinante', 'monde', 'world', 'temps',
  'time', 'jour', 'jours', 'nuit', 'nuits', 'night', 'nights', 'premier', 'premiere', 'first',
  'grand', 'grande', 'grands', 'grandes', 'great', 'petit', 'petite', 'little', 'small',
  'long', 'longue', 'ancien', 'ancienne', 'ancient', 'moderne', 'modern', 'nouveau', 'nouvelle',
  'siecle', 'siecles', 'century', 'annee', 'annees', 'year', 'years', 'origine', 'origines',
  'origin', 'origins', 'tradition', 'traditions', 'culture', 'cultures', 'science', 'nature',
  'history', 'historique', 'coulisses', 'behind', 'scenes', 'portrait', 'portraits', 'destin',
  'destins', 'legende', 'legend', 'mythe', 'mythes', 'myth', 'verite', 'truth', 'decouverte',
  'discovery', 'invention', 'inventions', 'voyage', 'voyages', 'escale', 'escales', 'carnet',
  'carnets', 'capsule', 'edition', 'special', 'speciale', 'climax', 'film', 'films', 'movie',
  'movies', 'serie', 'series', 'plat', 'plats', 'dish', 'dishes', 'recette', 'recipe', 'saveur',
  'saveurs', 'flavor', 'cuisine', 'homme', 'femme', 'person', 'people', 'maison', 'ville',
  'pays', 'city', 'country', 'route', 'routes', 'pierre', 'pierres', 'stone', 'mort', 'guerre',
  'paix', 'livre', 'lettre', 'note', 'notes', 'maison', 'silence', 'ombre', 'flamme', 'lumiere',
  'musique', 'music', 'archive', 'archives', 'article', 'reponse', 'question', 'force', 'power',
  'magic', 'magie', 'simple', 'smart', 'clever', 'bold', 'warm', 'cold', 'dark', 'light',
  'noir', 'blanc', 'rouge', 'bleu', 'dore', 'gold', 'golden', 'silver', 'blue', 'quiet',
  'made', 'make', 'built', 'born', 'found', 'used', 'called', 'named', 'known', 'famous',
  'other', 'others', 'autre', 'autres', 'two', 'deux', 'three', 'trois', 'four', 'quatre',
  'how', 'why', 'who', 'did', 'was', 'were', 'had', 'has', 'have', 'been', 'will', 'would',
]);

const BILINGUAL_ENTITY_CANONICAL: Record<string, string> = {
  joconde: 'monalisa',
  monalisa: 'monalisa',
  rubicon: 'rubicon',
  cesar: 'caesar',
  caesar: 'caesar',
  islande: 'iceland',
  iceland: 'iceland',
  vienne: 'vienna',
  vienna: 'vienna',
  aurore: 'aurora',
  aurores: 'aurora',
  aurora: 'aurora',
  boussole: 'compass',
  compass: 'compass',
  levure: 'yeast',
  yeast: 'yeast',
  lanterne: 'lantern',
  lantern: 'lantern',
  safran: 'saffron',
  saffron: 'saffron',
  penicilline: 'penicillin',
  penicillin: 'penicillin',
  epice: 'spice',
  epices: 'spice',
  spice: 'spice',
  spices: 'spice',
  eclipse: 'eclipse',
  eclipses: 'eclipse',
  pont: 'bridge',
  bridge: 'bridge',
  aqueduc: 'aqueduct',
  aqueduct: 'aqueduct',
  kintsugi: 'kintsugi',
  shinkansen: 'shinkansen',
  lovelace: 'lovelace',
  lamarr: 'lamarr',
  fleming: 'fleming',
  nakatsu: 'nakatsu',
  brooklyn: 'brooklyn',
  hoian: 'hoian',
  egypte: 'egypt',
  egypt: 'egypt',
  japon: 'japan',
  japan: 'japan',
  maroc: 'morocco',
  morocco: 'morocco',
  italie: 'italy',
  italy: 'italy',
  espagne: 'spain',
  spain: 'spain',
  grece: 'greece',
  greece: 'greece',
  chine: 'china',
  china: 'china',
  coree: 'korea',
  korea: 'korea',
  allemagne: 'germany',
  germany: 'germany',
  norvege: 'norway',
  norway: 'norway',
  suede: 'sweden',
  sweden: 'sweden',
  russie: 'russia',
  russia: 'russia',
  inde: 'india',
  india: 'india',
  bresil: 'brazil',
  brazil: 'brazil',
  mexique: 'mexico',
  mexico: 'mexico',
  perou: 'peru',
  peru: 'peru',
  georgie: 'georgia',
  georgia: 'georgia',
  turquie: 'turkey',
  turkey: 'turkey',
  tunisie: 'tunisia',
  tunisia: 'tunisia',
  algerie: 'algeria',
  algeria: 'algeria',
  portugal: 'portugal',
  chocolat: 'chocolate',
  chocolate: 'chocolate',
  partition: 'sheetmusic',
  sheetmusic: 'sheetmusic',
};

const BROAD_COUNTRY_CANONICALS = new Set([
  'egypt', 'japan', 'morocco', 'italy', 'spain', 'greece', 'china', 'korea',
  'germany', 'norway', 'sweden', 'russia', 'india', 'brazil', 'mexico', 'peru',
  'georgia', 'turkey', 'tunisia', 'algeria', 'portugal', 'iceland', 'france',
  'england', 'vietnam', 'canada', 'usa', 'america', 'africa', 'europe', 'asia',
]);

const GENERIC_TAGLINE_PATTERNS = [
  /^4 minutes/i,
  /^un voyage intellectuel/i,
  /^an intellectual journey/i,
];

function canonicalizeTopicToken(tok: string): string {
  return BILINGUAL_ENTITY_CANONICAL[tok] || tok;
}

function normalizeWikiLabel(raw?: string | null): string {
  return normalizeSignatureText(
    String(raw || '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/_/g, ' ')
      .replace(/^(?:le|la|les|l|un|une|des|the|an|a)\s+/i, '')
  );
}

/**
 * Extrait l'entité Wikipédia canonique depuis une URL d'article (`/wiki/...`).
 * Ignore les URL de simple recherche (`?search=...`).
 */
export function extractWikiEntityFromUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const match = url.match(/wikipedia\.org\/wiki\/([^?#]+)/i);
  if (!match || !match[1]) return undefined;
  try {
    const decoded = decodeURIComponent(match[1]).replace(/_/g, ' ').trim();
    if (!decoded || decoded.includes(':') || decoded.length < 3) return undefined;
    return decoded;
  } catch {
    return undefined;
  }
}

export function extractDistinctiveTopicTokens(raw?: string | null): string[] {
  const norm = normalizeSignatureText(raw);
  if (!norm) return [];
  const compact = norm.replace(/\s+/g, '');
  const tokens = norm
    .split(' ')
    .filter((t) => t.length >= 4 && !GENERIC_TOPIC_TOKENS.has(t))
    .map(canonicalizeTopicToken);
  if (compact.includes('monalisa')) tokens.push('monalisa');
  if (compact.includes('hoian')) tokens.push('hoian');
  if (compact.includes('ibnbattuta')) tokens.push('ibnbattuta');
  return Array.from(new Set(tokens));
}

export function isHardReplayCollision(source?: CapsuleCollisionReport['source']): boolean {
  return (
    source === 'history_target' ||
    source === 'history_rareWord' ||
    source === 'history_storyTitle' ||
    source === 'history_wikiTerm' ||
    source === 'history_tagline' ||
    source === 'history_expression' ||
    source === 'history_specialReference'
  );
}

function normalizeSignatureText(raw?: string | null): string {
  return String(raw || '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSpecialSubjectLabel(ctx?: SpecialCapsuleContext): string | undefined {
  if (!ctx) return undefined;
  if (ctx.kind === 'cine_climax') return ctx.movieTitle;
  if (ctx.kind === 'serie_climax') return ctx.seriesTitle;
  if (ctx.kind === 'user_dish' || ctx.kind === 'general_dish') return ctx.dishName;
  return undefined;
}

/**
 * Vérifie que les capsules spéciales Film / Série / Plat ne se contentent pas d'un titre en vitrine,
 * mais ancrent véritablement au moins 2 étapes de jeu (Cerveau / Réflexe / Histoire / Expression) dans le sujet.
 */
export function checkSpecialSubjectRelevance(
  capsule: DailyCapsule,
  specialContext?: SpecialCapsuleContext
): { isRelevant: boolean; reason?: string; subject?: string } {
  if (!specialContext) return { isRelevant: true };
  if (specialContext.kind === 'visited_country') return { isRelevant: true };

  if (specialContext.kind === 'movie_dish') {
    const brainText = normalizeSignatureText(
      [capsule.brainGym?.title, capsule.brainGym?.prompt, ...(capsule.brainGym?.options || []), capsule.brainGym?.explanation].join(' ')
    );
    const quizText = normalizeSignatureText(
      [
        capsule.flashQuiz?.question,
        ...(capsule.flashQuiz?.options || []),
        ...((capsule.flashQuiz?.swipeCards || []).flatMap((c) => [c.statement, c.feedback])),
      ].join(' ')
    );
    const culinaryOrFilmRx = /\b(film|cinema|movie|scene|director|realisateur|plat|dish|cuisine|recette|recipe|table|gastronomie|chef|saveur|flavor|cooking|epice|spice)\b/;
    const hits = (culinaryOrFilmRx.test(brainText) ? 1 : 0) + (culinaryOrFilmRx.test(quizText) ? 1 : 0);
    if (hits === 0) {
      return {
        isRelevant: false,
        subject: 'movie_dish',
        reason: 'Neither BrainGym (Step 3) nor FlashQuiz (Step 4) connects to cuisine or cinema for this Plate & Film capsule.',
      };
    }
    return { isRelevant: true };
  }

  const subject = getSpecialSubjectLabel(specialContext);
  if (!subject) return { isRelevant: true };

  const normSubject = normalizeSignatureText(subject);
  const subjectTokens = normSubject
    .split(' ')
    .filter((t) => t.length >= 4 && !new Set(['dans', 'avec', 'pour', 'from', 'with', 'that', 'this']).has(t));
  const needles = subjectTokens.length > 0 ? subjectTokens : normSubject.length >= 3 ? [normSubject] : [];
  if (needles.length === 0) return { isRelevant: true };

  const textMatchesSubject = (rawText: string): boolean => {
    const norm = normalizeSignatureText(rawText);
    if (!norm) return false;
    if (norm.includes(normSubject)) return true;
    return needles.some((tok) => norm.includes(tok));
  };

  const stepTexts = [
    [capsule.expression?.howToUse?.context, capsule.expression?.howToUse?.tip, capsule.expression?.howToUse?.dialogue?.speakerA?.text, capsule.expression?.howToUse?.dialogue?.speakerB?.text].join(' '),
    [capsule.brainGym?.title, capsule.brainGym?.prompt, ...(capsule.brainGym?.options || []), capsule.brainGym?.explanation].join(' '),
    [capsule.flashQuiz?.question, ...(capsule.flashQuiz?.options || []), ...((capsule.flashQuiz?.swipeCards || []).flatMap((c) => [c.statement, c.feedback]))].join(' '),
    [capsule.climax?.storyTitle, capsule.climax?.storyContext, capsule.climax?.storyText, capsule.climax?.storyResolution].join(' '),
  ];

  const matchedSteps = stepTexts.filter(textMatchesSubject).length;
  const isDish = specialContext.kind === 'user_dish' || specialContext.kind === 'general_dish';
  const gameStepMatched =
    textMatchesSubject(stepTexts[1]) || textMatchesSubject(stepTexts[2]);

  if (isDish && (!gameStepMatched || matchedSteps < 2)) {
    return {
      isRelevant: false,
      subject,
      reason: `Dish "${subject}" must actively appear in BrainGym (Step 3) or FlashQuiz (Step 4) AND in the story/context.`,
    };
  }

  if (!isDish && matchedSteps === 0) {
    // Tolérer une traduction EN d'un titre FR uniquement si les étapes parlent au moins de cinéma/série
    const combinedGames = normalizeSignatureText(`${stepTexts[1]} ${stepTexts[2]} ${stepTexts[3]}`);
    const hasMediaContext = /\b(film|cinema|movie|scene|serie|series|episode|director|realisateur|actor|acteur|actress|camera|script|scenario|soundtrack|music|tournage|filming)\b/.test(
      combinedGames
    );
    if (!hasMediaContext) {
      return {
        isRelevant: false,
        subject,
        reason: `Games (Steps 3-5) must genuinely relate to "${subject}" and its cinema/series universe.`,
      };
    }
  }

  return { isRelevant: true };
}

export function areStoryTitlesTooSimilar(rawA?: string | null, rawB?: string | null): boolean {
  const a = normalizeSignatureText(rawA);
  const b = normalizeSignatureText(rawB);
  if (!a || !b) return false;
  if (a === b) return true;

  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  if (shorter.length >= 12 && longer.includes(shorter)) return true;

  const tokensA = new Set(extractDistinctiveTopicTokens(rawA));
  const tokensB = new Set(extractDistinctiveTopicTokens(rawB));
  if (tokensA.size === 0 || tokensB.size === 0) return false;

  let overlap = 0;
  let sharedStrongEntity = false;
  for (const tokA of tokensA) {
    for (const tokB of tokensB) {
      if (tokA === tokB || (tokA.length >= 6 && tokB.length >= 6 && areWordsRelated(tokA, tokB))) {
        overlap++;
        if (tokA.length >= 6 && !BROAD_COUNTRY_CANONICALS.has(tokA)) {
          sharedStrongEntity = true;
        }
        break;
      }
    }
  }

  if (sharedStrongEntity) return true;
  const minSize = Math.min(tokensA.size, tokensB.size);
  return overlap >= 2 && overlap / minSize >= 0.5;
}

export function areWikiTermsTooSimilar(rawA?: string | null, rawB?: string | null): boolean {
  const a = normalizeWikiLabel(rawA);
  const b = normalizeWikiLabel(rawB);
  if (!a || !b) return false;
  if (a === b) return true;

  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  if (shorter.length >= 6 && longer.includes(shorter)) {
    const tokensShort = extractDistinctiveTopicTokens(shorter);
    if (tokensShort.some((t) => !BROAD_COUNTRY_CANONICALS.has(t))) return true;
  }

  const tokensA = extractDistinctiveTopicTokens(a);
  const tokensB = extractDistinctiveTopicTokens(b);
  if (tokensA.length === 0 || tokensB.length === 0) return false;

  // Entités Wikipédia bilingues équivalentes (ex: "La Joconde" / "Mona Lisa", "Passage du Rubicon" / "Crossing the Rubicon")
  if (tokensA.length === 1 && tokensB.length === 1 && tokensA[0] === tokensB[0]) {
    return true;
  }

  const nonBroadA = tokensA.filter((t) => !BROAD_COUNTRY_CANONICALS.has(t));
  const nonBroadB = tokensB.filter((t) => !BROAD_COUNTRY_CANONICALS.has(t));
  for (const tokA of nonBroadA) {
    for (const tokB of nonBroadB) {
      if (tokA === tokB && tokA.length >= 5) return true;
      if (tokA.length >= 6 && tokB.length >= 6 && areWordsRelated(tokA, tokB)) return true;
    }
  }

  let overlap = 0;
  for (const tokA of tokensA) {
    if (tokensB.includes(tokA)) overlap++;
  }
  const minSize = Math.min(tokensA.length, tokensB.length);
  return overlap >= 2 && overlap / minSize >= 0.65;
}

export function areTaglinesTooSimilar(rawA?: string | null, rawB?: string | null): boolean {
  const cleanA = String(rawA || '').trim();
  const cleanB = String(rawB || '').trim();
  if (!cleanA || !cleanB) return false;
  if (
    GENERIC_TAGLINE_PATTERNS.some((rx) => rx.test(cleanA)) ||
    GENERIC_TAGLINE_PATTERNS.some((rx) => rx.test(cleanB))
  ) {
    return false;
  }
  return areStoryTitlesTooSimilar(cleanA, cleanB);
}

/**
 * Clé canonique d'une expression qui ignore la casse, les accents, la ponctuation
 * et les articles/particules d'attaque ("a piece of cake" == "piece of cake",
 * "to break the ice" == "break the ice", "un coup de main" == "coup de main").
 */
export function canonicalizeExpressionPhraseKey(raw?: string | null): string {
  const base = String(raw || '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, "'")
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return '';
  const stripped = base
    .replace(/^(?:a|an|the|to|un|une|des|du|de la|de l'|le|la|les|l')\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped || base;
}

/**
 * Évite les doublons d'articles/déterminants à la frontière d'un trou
 * (ex: "just another " + "a piece of cake" -> "just another " + "piece of cake",
 *  "was a " + "a piece of cake" -> "was a " + "piece of cake").
 */
export function sanitizeBlankArticleOverlap(
  textBefore: string,
  insertedPhrase: string
): { textBefore: string; insertedPhrase: string } {
  const before = String(textBefore || '');
  const phrase = String(insertedPhrase || '').trim();
  if (!before || !phrase) return { textBefore: before, insertedPhrase: phrase };

  const enPrevDetRx = /\b(?:a|an|the|another|this|that|some|any|one|my|your|his|her|our|their)\s+$/i;
  const enLeadArtRx = /^(?:a|an|the)\s+/i;
  if (enPrevDetRx.test(before) && enLeadArtRx.test(phrase)) {
    const cleaned = phrase.replace(enLeadArtRx, '').trim();
    if (cleaned.length >= 2) {
      return { textBefore: before, insertedPhrase: cleaned };
    }
  }

  const frPrevDetRx = /\b(?:un|une|le|la|les|des|du|au|aux|ce|cet|cette|ces|mon|ma|mes|ton|ta|tes|son|sa|ses|autre|encore\s+un|encore\s+une)\s+$/i;
  const frLeadArtRx = /^(?:un|une|le|la|les|des)\s+/i;
  if (frPrevDetRx.test(before) && frLeadArtRx.test(phrase)) {
    const cleaned = phrase.replace(frLeadArtRx, '').trim();
    if (cleaned.length >= 2) {
      return { textBefore: before, insertedPhrase: cleaned };
    }
  }

  return { textBefore: before, insertedPhrase: phrase };
}

export function areExpressionsTooSimilar(rawA?: string | null, rawB?: string | null): boolean {
  const canonA = canonicalizeExpressionPhraseKey(rawA);
  const canonB = canonicalizeExpressionPhraseKey(rawB);
  if (!canonA || !canonB) return false;
  if (canonA === canonB) return true;
  const a = normalizeSignatureText(rawA);
  const b = normalizeSignatureText(rawB);
  if (!a || !b) return false;
  if (a === b) return true;
  const tokensA = new Set(a.split(' ').filter((t) => t.length >= 4 && !GENERIC_TOPIC_TOKENS.has(t)));
  const tokensB = new Set(b.split(' ').filter((t) => t.length >= 4 && !GENERIC_TOPIC_TOKENS.has(t)));
  if (tokensA.size < 2 || tokensB.size < 2) return false;
  let overlap = 0;
  for (const tok of tokensA) {
    if (tokensB.has(tok)) overlap++;
  }
  const minSize = Math.min(tokensA.size, tokensB.size);
  return overlap >= 2 && overlap / minSize >= 0.7;
}

export function areSpecialReferencesTooSimilar(rawA?: string | null, rawB?: string | null): boolean {
  const a = normalizeSignatureText(rawA);
  const b = normalizeSignatureText(rawB);
  if (!a || !b) return false;
  if (a === b) return true;
  const segsA = String(rawA || '').split(/\s+[—–-]\s+/).map(normalizeSignatureText).filter((s) => s.length >= 4);
  const segsB = String(rawB || '').split(/\s+[—–-]\s+/).map(normalizeSignatureText).filter((s) => s.length >= 4);
  return segsA.some((sa) => segsB.some((sb) => sa === sb));
}

/**
 * Vérifie qu'un mot du Puzzle Scrabble (Étape 5 Climax) ne coïncide JAMAIS avec :
 * 1) le mot rare de l'Étape 2,
 * 2) aucun mot/réponse présent dans les jeux antérieurs de la capsule (Étapes 1 à 4 + Rappel mots),
 * 3) les textes/indices affichés avant résolution dans le Climax lui-même,
 * 4) l'historique des mots et capsules déjà joués dans cette langue,
 * 5) l'ancrage réel dans le film/série/plat pour les capsules spéciales.
 */
export function findCapsuleWordCollisions(
  capsule: DailyCapsule,
  excludeWords: string[] = [],
  options: ExcludeCapsuleSignatureSet = {}
): CapsuleCollisionReport {
  const targetRaw = capsule?.climax?.targetWord || '';
  const targetClean = normalizeWordASCII(targetRaw);
  const rareRaw = capsule?.rareWord?.word || '';

  if (areWordsRelated(targetClean, rareRaw)) {
    return {
      hasCollision: true,
      source: 'rareWord',
      collidedWith: rareRaw,
      reason: `Climax targetWord "${targetClean}" matches Step 2 rareWord "${rareRaw}".`,
    };
  }

  // Rassembler tous les textes visibles/jouables des étapes antérieures au Climax
  const priorStepTexts: Array<string | undefined> = [
    capsule.expression?.expression,
    capsule.expression?.dialogueTarget,
    ...(capsule.expression?.distractorExpressions || []),
    capsule.expression?.howToUse?.context,
    capsule.expression?.howToUse?.dialogue?.speakerA?.text,
    capsule.expression?.howToUse?.dialogue?.speakerB?.text,
    ...(capsule.expression?.meaningDistractors || []),
    ...(capsule.expressionReview
      ? [
          capsule.expressionReview.storyTitle,
          capsule.expressionReview.storyContext,
          capsule.expressionReview.endingText,
          ...capsule.expressionReview.targetPhrases,
          ...capsule.expressionReview.distractorPhrases,
          ...capsule.expressionReview.segments.flatMap((s) => [
            s.textBefore,
            s.expectedPhrase,
            s.insertedForm,
          ]),
        ]
      : []),
    ...(capsule.wordRecall
      ? [
          capsule.wordRecall.title,
          capsule.wordRecall.intro,
          capsule.wordRecall.endingText,
          capsule.wordRecall.focusWord,
          capsule.wordRecall.focusDefinition,
          capsule.wordRecall.prompt,
          ...(capsule.wordRecall.targetWords || []),
          ...(capsule.wordRecall.distractorWords || []),
          ...(capsule.wordRecall.choices || []),
          ...((capsule.wordRecall.segments || []).flatMap((s) => [
            s.textBefore,
            s.expectedWord,
            s.insertedForm,
          ])),
        ]
      : []),
    capsule.rareWord?.word,
    capsule.rareWord?.definition,
    capsule.rareWord?.usageExample,
    ...(capsule.rareWord?.distractorWords || []),
    capsule.rareWord?.nuanceQuestion?.prompt,
    ...(capsule.rareWord?.nuanceQuestion?.choices || []),
    capsule.brainGym?.title,
    capsule.brainGym?.prompt,
    ...(capsule.brainGym?.options || []),
    capsule.flashQuiz?.question,
    ...(capsule.flashQuiz?.options || []),
    ...((capsule.flashQuiz?.swipeCards || []).map((c) => c.statement)),
  ];

  for (const text of priorStepTexts) {
    for (const token of extractAlphaTokens(text, 4)) {
      if (areWordsRelated(targetClean, token)) {
        return {
          hasCollision: true,
          source: 'prior_step',
          collidedWith: token,
          reason: `Climax targetWord "${targetClean}" appeared in an earlier game of the capsule ("${token}").`,
        };
      }
    }
  }

  // Vérifier aussi les fuites directes dans l'énoncé du puzzle Climax lui-même
  const climaxPromptTexts: Array<string | undefined> = [
    capsule.climax?.storyTitle,
    capsule.climax?.storyContext,
    capsule.climax?.storyText,
    capsule.climax?.mysteryClue,
    capsule.climax?.secondaryClue,
  ];
  for (const text of climaxPromptTexts) {
    for (const token of extractAlphaTokens(text, 4)) {
      if (areWordsRelated(targetClean, token)) {
        return {
          hasCollision: true,
          source: 'climax_leak',
          collidedWith: token,
          reason: `Climax targetWord "${targetClean}" leaked in Step 5 prompt/clue ("${token}").`,
        };
      }
    }
  }

  // Vérifier l'historique des capsules antérieures dans cette langue (rareWord et scrabbleWord)
  for (const prev of excludeWords) {
    if (areWordsRelated(targetClean, prev)) {
      return {
        hasCollision: true,
        source: 'history_target',
        collidedWith: prev,
        reason: `Climax targetWord "${targetClean}" already played in previous capsule ("${prev}").`,
      };
    }
    if (areWordsRelated(rareRaw, prev)) {
      return {
        hasCollision: true,
        source: 'history_rareWord',
        collidedWith: prev,
        reason: `Step 2 rareWord "${rareRaw}" already played in previous capsule ("${prev}").`,
      };
    }
  }

  // Vérifier qu'une histoire déjà jouée ne réapparaît pas (exacte ou sujet proche, FR/EN confondus)
  if (Array.isArray(options.storyTitles)) {
    for (const oldTitle of options.storyTitles) {
      if (areStoryTitlesTooSimilar(capsule.climax?.storyTitle, oldTitle)) {
        return {
          hasCollision: true,
          source: 'history_storyTitle',
          collidedWith: oldTitle,
          reason: `Story "${capsule.climax?.storyTitle}" repeats or closely resembles an already played capsule ("${oldTitle}").`,
        };
      }
    }
  }

  // Vérifier les entités Wikipédia / sujets principaux (attrape aussi "La Joconde" vs "Mona Lisa", etc.)
  if (Array.isArray(options.wikiTerms) && options.wikiTerms.length > 0) {
    const candidateEntities = [
      capsule.climax?.wikiSearchTerm,
      capsule.heroSearchTerm,
      extractWikiEntityFromUrl(capsule.climax?.storyUrl),
    ].filter((v): v is string => Boolean(v && v.trim()));

    for (const candidateEntity of candidateEntities) {
      for (const oldEntity of options.wikiTerms) {
        if (areWikiTermsTooSimilar(candidateEntity, oldEntity)) {
          return {
            hasCollision: true,
            source: 'history_wikiTerm',
            collidedWith: oldEntity,
            reason: `Topic/entity "${candidateEntity}" repeats or is too close to an already played subject ("${oldEntity}").`,
          };
        }
      }
    }
  }

  // Vérifier les sous-titres / citations déjà joués
  if (Array.isArray(options.taglines) && capsule.tagline?.trim()) {
    for (const oldTagline of options.taglines) {
      if (areTaglinesTooSimilar(capsule.tagline, oldTagline)) {
        return {
          hasCollision: true,
          source: 'history_tagline',
          collidedWith: oldTagline,
          reason: `Tagline "${capsule.tagline}" closely resembles an already played capsule ("${oldTagline}").`,
        };
      }
    }
  }

  // Vérifier qu'une référence spéciale (film, série, plat, pays) déjà jouée ne réapparaît pas
  if (Array.isArray(options.specialReferences) && capsule.specialBadge?.highlight) {
    for (const oldRef of options.specialReferences) {
      if (areSpecialReferencesTooSimilar(capsule.specialBadge.highlight, oldRef)) {
        return {
          hasCollision: true,
          source: 'history_specialReference',
          collidedWith: oldRef,
          reason: `Special subject "${capsule.specialBadge.highlight}" was already featured in a completed capsule ("${oldRef}").`,
        };
      }
    }
  }

  if (!capsule.expressionReview && Array.isArray(options.expressions)) {
    const exprText = capsule.expression?.expression;
    if (exprText) {
      for (const oldExpr of options.expressions) {
        if (areExpressionsTooSimilar(exprText, oldExpr)) {
          return {
            hasCollision: true,
            source: 'history_expression',
            collidedWith: oldExpr,
            reason: `Expression "${exprText}" was already played or too close to a completed capsule ("${oldExpr}").`,
          };
        }
      }
    }
  }

  if (options.requireStrictSpecialSubject !== false && options.specialContext) {
    const rel = checkSpecialSubjectRelevance(capsule, options.specialContext);
    if (!rel.isRelevant) {
      return {
        hasCollision: true,
        source: 'special_relevance',
        collidedWith: rel.subject,
        reason: rel.reason,
      };
    }
  }

  return { hasCollision: false };
}

/**
 * Vérification canonique anti-rejeu utilisée côté client et avant lancement d'un tunnel :
 * détecte si une capsule candidate reprend exactement ou de façon trop proche
 * une capsule déjà complétée par l'utilisateur (local + Firestore).
 */
export function isCapsuleAlreadyPlayed(
  capsule: DailyCapsule,
  completedCapsules: CompletedCapsuleRecord[] = []
): CapsuleCollisionReport {
  if (!capsule || !Array.isArray(completedCapsules) || completedCapsules.length === 0) {
    return { hasCollision: false };
  }

  const lang = capsule.language || capsule.expression?.language || 'fr';
  const sameLangWords = new Set<string>();
  const sameLangExpressions: string[] = [];
  const allStoryTitles: string[] = [];
  const allWikiTerms: string[] = [];
  const allTaglines: string[] = [];
  const allSpecialRefs: string[] = [];

  for (const rec of completedCapsules) {
    if (!rec) continue;
    const recLang = rec.language || rec.expression?.lang || 'fr';
    if (rec.storyTitle?.trim()) allStoryTitles.push(rec.storyTitle.trim());
    if (rec.tagline?.trim()) allTaglines.push(rec.tagline.trim());
    if (rec.specialReference?.trim()) allSpecialRefs.push(rec.specialReference.trim());
    if (rec.wikiSearchTerm?.trim()) allWikiTerms.push(rec.wikiSearchTerm.trim());
    if (rec.heroSearchTerm?.trim()) allWikiTerms.push(rec.heroSearchTerm.trim());
    const urlEntity = extractWikiEntityFromUrl(rec.storyUrl);
    if (urlEntity) allWikiTerms.push(urlEntity);

    if (recLang === lang) {
      if (rec.scrabbleWord?.trim()) sameLangWords.add(rec.scrabbleWord.trim());
      if (rec.rareWord?.word?.trim()) sameLangWords.add(rec.rareWord.word.trim());
      if (!rec.isExpressionReview && rec.expression?.phrase?.trim()) {
        sameLangExpressions.push(rec.expression.phrase.trim());
      }
    }
  }

  // Vérifier uniquement les collisions historiques (pas les règles internes prior_step/special_relevance)
  const targetClean = normalizeWordASCII(capsule.climax?.targetWord || '');
  const rareRaw = capsule.rareWord?.word || '';

  for (const prev of sameLangWords) {
    if (areWordsRelated(targetClean, prev)) {
      return {
        hasCollision: true,
        source: 'history_target',
        collidedWith: prev,
        reason: `Climax targetWord "${targetClean}" already played in previous capsule ("${prev}").`,
      };
    }
    if (areWordsRelated(rareRaw, prev)) {
      return {
        hasCollision: true,
        source: 'history_rareWord',
        collidedWith: prev,
        reason: `Step 2 rareWord "${rareRaw}" already played in previous capsule ("${prev}").`,
      };
    }
  }

  for (const oldTitle of allStoryTitles) {
    if (areStoryTitlesTooSimilar(capsule.climax?.storyTitle, oldTitle)) {
      return {
        hasCollision: true,
        source: 'history_storyTitle',
        collidedWith: oldTitle,
        reason: `Story "${capsule.climax?.storyTitle}" repeats or closely resembles an already played capsule ("${oldTitle}").`,
      };
    }
  }

  const candidateEntities = [
    capsule.climax?.wikiSearchTerm,
    capsule.heroSearchTerm,
    extractWikiEntityFromUrl(capsule.climax?.storyUrl),
  ].filter((v): v is string => Boolean(v && v.trim()));

  for (const candidateEntity of candidateEntities) {
    for (const oldEntity of allWikiTerms) {
      if (areWikiTermsTooSimilar(candidateEntity, oldEntity)) {
        return {
          hasCollision: true,
          source: 'history_wikiTerm',
          collidedWith: oldEntity,
          reason: `Topic/entity "${candidateEntity}" repeats or is too close to an already played subject ("${oldEntity}").`,
        };
      }
    }
  }

  if (capsule.tagline?.trim()) {
    for (const oldTagline of allTaglines) {
      if (areTaglinesTooSimilar(capsule.tagline, oldTagline)) {
        return {
          hasCollision: true,
          source: 'history_tagline',
          collidedWith: oldTagline,
          reason: `Tagline "${capsule.tagline}" closely resembles an already played capsule ("${oldTagline}").`,
        };
      }
    }
  }

  if (capsule.specialBadge?.highlight) {
    for (const oldRef of allSpecialRefs) {
      if (areSpecialReferencesTooSimilar(capsule.specialBadge.highlight, oldRef)) {
        return {
          hasCollision: true,
          source: 'history_specialReference',
          collidedWith: oldRef,
          reason: `Special subject "${capsule.specialBadge.highlight}" was already featured ("${oldRef}").`,
        };
      }
    }
  }

  if (!capsule.expressionReview && capsule.expression?.expression) {
    for (const oldExpr of sameLangExpressions) {
      if (areExpressionsTooSimilar(capsule.expression.expression, oldExpr)) {
        return {
          hasCollision: true,
          source: 'history_expression',
          collidedWith: oldExpr,
          reason: `Expression "${capsule.expression.expression}" was already played or too close ("${oldExpr}").`,
        };
      }
    }
  }

  return { hasCollision: false };
}

const LETTER_GIVEAWAY_PATTERNS = [
  /\b(?:commence|d[eé]bute|finit|se termine)\s+par\s+(?:la\s+lettre\s+)?[«"']?[a-z]/i,
  /\b(?:premi[eè]re|derni[eè]re)\s+lettre\b/i,
  /\b(?:starts|begins|ends)\s+with\s+(?:the\s+letter\s+)?["'«]?[a-z]/i,
  /\b(?:first|last)\s+letter\b/i,
  /\bwith\s+(?:two|three|four|\d+)\s+[a-z]['’]?s\b/i,
];

/**
 * Détecte un indice trop facile qui révèle la première/dernière lettre du mot cible.
 */
export function isLetterGiveawayClue(text?: string | null): boolean {
  if (!text || typeof text !== 'string') return false;
  return LETTER_GIVEAWAY_PATTERNS.some((rx) => rx.test(text));
}

/**
 * Nettoie ou remplace tout indice révélant les lettres de début/fin du mot
 * par une reformulation expressive/contextuelle (sans fuite du mot cible).
 */
export function sanitizeClueNoLetterGiveaway(params: {
  clue?: string | null;
  fallbackExpression?: string | null;
  fallbackExpressions?: Array<string | null | undefined>;
  targetWord?: string | null;
  language?: 'fr' | 'en';
}): string | undefined {
  const { clue, fallbackExpression, fallbackExpressions, targetWord, language = 'fr' } = params;
  const trimmed = typeof clue === 'string' ? clue.trim() : '';
  const targetClean = normalizeWordASCII(targetWord || '');

  const leaksTarget = (candidate: string): boolean => {
    if (!targetClean || targetClean.length < 4) return false;
    return extractAlphaTokens(candidate, 4).some((tok) => areWordsRelated(tok, targetClean));
  };

  if (trimmed && !isLetterGiveawayClue(trimmed)) {
    return trimmed;
  }

  const candidates = [fallbackExpression, ...(fallbackExpressions || [])];
  for (const rawCandidate of candidates) {
    const fallbackTrimmed = typeof rawCandidate === 'string' ? rawCandidate.trim() : '';
    if (
      fallbackTrimmed &&
      !isLetterGiveawayClue(fallbackTrimmed) &&
      !leaksTarget(fallbackTrimmed)
    ) {
      return fallbackTrimmed;
    }
  }

  return language === 'en'
    ? 'Think of the vivid expression that captures this exact idea in the story above.'
    : 'Relisez le récit ci-dessus : ce mot résume exactement cette idée ou attitude en une expression.';
}

const FR_MARKERS_RX = /\b(?:le|la|les|un|une|des|du|au|aux|est|sont|qui|que|pour|dans|avec|sans|sur|par|être|avoir|ce|cette|ces|dont|mais|ou|très|plus|moins|quand|comme|leur|leurs|vers|chez|toujours|jamais)\b/gi;
const EN_MARKERS_RX = /\b(?:the|and|of|with|from|that|this|these|those|when|which|what|who|where|while|your|you|they|them|their|there|here|into|onto|upon|about|around|used|something|someone|without|within|between|through|under|over|before|after|is|are|was|were|been|being|have|has|had|does|did|will|would|could|should|can|not|its|it|make|makes|means|keep|keeps|very|only|more|most|because|than|then|always|never|often|every|each|other|another)\b/gi;
const FR_DIACRITICS_RX = /[àâäéèêëîïôöùûüÿçœæ]/i;

/**
 * Retourne la langue stricte d'un enregistrement de capsule complétée,
 * ou `null` si `language` et `expression.lang` se contredisent.
 */
export function resolveStrictRecordLanguage(
  record: CompletedCapsuleRecord
): 'fr' | 'en' | null {
  const declared = record?.language;
  const exprLang = record?.expression?.lang;
  if (declared && exprLang && declared !== exprLang) {
    return null;
  }
  const resolved = declared || exprLang;
  if (resolved === 'fr' || resolved === 'en') return resolved;
  return 'fr';
}

/**
 * Détecte de façon prudente si un mot ou une définition appartient manifestement à l'autre langue.
 */
export function looksLikeWrongLanguage(
  text: string | undefined | null,
  expectedLanguage: 'fr' | 'en'
): boolean {
  if (!text || typeof text !== 'string') return false;
  const sample = text.trim();
  if (sample.length < 3) return false;

  const hasFrDiacritics = FR_DIACRITICS_RX.test(sample);
  const frHits = (sample.match(FR_MARKERS_RX) || []).length;
  const enHits = (sample.match(EN_MARKERS_RX) || []).length;
  const hasFrApostrophe = /\b(?:l|d|qu|n|m|t|s|c|j)['’][a-zàâäéèêëîïôöùûüÿçœæ]/i.test(sample);

  if (expectedLanguage === 'en') {
    if (hasFrDiacritics) return true;
    if (hasFrApostrophe && enHits === 0) return true;
    if (frHits >= 2 && frHits > enHits) return true;
    return false;
  }

  // expectedLanguage === 'fr'
  if (enHits >= 2 && !hasFrDiacritics && !hasFrApostrophe && enHits > frHits) {
    return true;
  }
  return false;
}

const PLACEHOLDER_WORD_KEYS = new Set([
  'rareword',
  'rarewords',
  'motrare',
  'motsrares',
  'targetword',
  'motcible',
  'keyword',
  'motcle',
  'placeholder',
  'exampleword',
  'sampleword',
  'unknown',
  'inconnu',
  'word',
  'mot',
  'none',
  'aucun',
  'null',
  'undefined',
  'test',
]);

/**
 * Détecte tout libellé technique/placeholder (ex: "rare-word", "mot-rare", "targetWord")
 * qui ne doit JAMAIS être affiché ou accepté comme vrai mot à deviner.
 */
export function isPlaceholderWord(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return true;
  const trimmed = raw.trim();
  if (trimmed.length < 2) return true;
  if (/^\?+$/.test(trimmed) || /^\[.*\]$/.test(trimmed)) return true;
  const key = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (!key || key.length < 2) return true;
  if (PLACEHOLDER_WORD_KEYS.has(key)) return true;
  if (/^(?:rare[-_\s]*word|mot[-_\s]*rare|target[-_\s]*word|placeholder)/i.test(trimmed)) {
    return true;
  }
  return false;
}

const FOREIGN_TARGET_CLUE_PATTERNS = [
  /\b(?:en|in)\s+(?:langue\s+)?(?:nahuatl|azt[eè]que|aztec|maya|mayan|quechua)\b/i,
  /\bmot\s+(?:azt[eè]que|nahuatl|maya|quechua|japonais|chinois|cor[eé]en|finnois|islandais|espagnol|italien|allemand|anglais|russe|arabe|grec|latin|étranger|etranger)\s+(?:qui|pour|signifi|d[eé]sign)/i,
  /\b(?:aztec|nahuatl|mayan|quechua|japanese|chinese|korean|finnish|icelandic|spanish|italian|german|french|russian|arabic|greek|latin|foreign)\s+word\s+(?:for|meaning|that\s+means|referring)/i,
  /\b(?:appel[eé]|nomm[eé]|called|known)\s+(?:en|in)\s+(?:nahuatl|azt[eè]que|aztec|maya|quechua|japonais|japanese|chinois|chinese|finnois|finnish|islandais|icelandic)\b/i,
];

const KNOWN_NON_FR_EN_LOAN_TARGETS = new Set([
  'AHUACATL',
  'XOCOLATL',
  'TOMATL',
  'TSUNDERE',
  'KOMOREBI',
  'TSUNDOKU',
  'SCHADENFREUDE',
  'FERNWEH',
  'WANDERLUST',
  'SAUDADE',
  'HYGGE',
  'IKIGAI',
  'KINTSUGI',
  'WABISABI',
  'SISU',
  'LAGOM',
  'MAMIHLA',
  'PETRICHOR',
  'MERAKI',
  'HIRAETH',
  'SOBREMESA',
  'KALSARIKANNIT',
  'SHIBUI',
  'MONOAWARE',
  'UKIYOE',
  'CARPEDIEM',
  'ZEITGEIST',
  'WELTSCHMERZ',
  'GEMUTLICHKEIT',
  'LITOST',
]);

/**
 * Détecte si le mot cible du puzzle Scrabble risque d'être un mot étranger
 * (ex: mot aztèque/nahuatl comme AHUACATL ou mot intraduit) au lieu d'un vrai mot FR ou EN.
 */
export function looksLikeForeignTargetWord(params: {
  targetWord: string;
  mysteryClue?: string;
  secondaryClue?: string;
  wordExplanation?: string;
  language: 'fr' | 'en';
}): boolean {
  const { targetWord, mysteryClue, secondaryClue, wordExplanation, language } = params;
  const clean = normalizeWordASCII(targetWord);
  if (!clean) return true;

  if (KNOWN_NON_FR_EN_LOAN_TARGETS.has(clean)) {
    return true;
  }

  // Vérifier si l'indice ou l'explication définit explicitement le mot cible comme étant dans une autre langue
  const clueCombined = [mysteryClue || '', secondaryClue || ''].join(' ');
  if (FOREIGN_TARGET_CLUE_PATTERNS.some((rx) => rx.test(clueCombined))) {
    return true;
  }

  // Vérifier dans wordExplanation si la définition introduit directement le mot comme un mot étranger
  if (wordExplanation && typeof wordExplanation === 'string') {
    const expNorm = wordExplanation.toLowerCase();
    const targetLower = clean.toLowerCase();
    if (
      (expNorm.includes(targetLower) &&
        /\b(?:est\s+un\s+mot\s+(?:azt[eè]que|nahuatl|maya|japonais|chinois|cor[eé]en|allemand|finnois|islandais|portugais|espagnol|italien|grec|latin|arabe|russe|anglais|étranger|etranger)|is\s+a(?:n)?\s+(?:aztec|nahuatl|mayan|japanese|chinese|korean|german|finnish|icelandic|portuguese|spanish|italian|greek|latin|arabic|russian|french|foreign)\s+word)\b/i.test(
          wordExplanation
        ))
    ) {
      return true;
    }
  }

  // Vérifier si l'indice est écrit dans l'autre langue (FR vs EN)
  if (mysteryClue && looksLikeWrongLanguage(mysteryClue, language)) {
    return true;
  }

  return false;
}

/**
 * Vérifie de façon prudente qu'un texte cible est utilisable comme vrai mot (non-placeholder, non-vide).
 */
export function resolveSafeDisplayWord(
  primary?: string | null,
  fallback?: string | null
): string {
  if (primary && !isPlaceholderWord(primary)) return primary.trim();
  if (fallback && !isPlaceholderWord(fallback)) return fallback.trim();
  return '';
}

const GENERIC_FILLER_TARGET_WORDS = new Set([
  // Français
  'QUOTIDIEN', 'QUOTIDIENNE', 'TOUJOURS', 'JAMAIS', 'SOUVENT', 'CHOSE', 'CHOSES',
  'MOMENT', 'MOMENTS', 'MONDE', 'TEMPS', 'GRAND', 'GRANDE', 'PETIT', 'PETITE',
  'AUTRE', 'AUTRES', 'AUSSI', 'ENCORE', 'APRES', 'AVANT', 'COMME', 'PARCE',
  'FAIRE', 'ETRE', 'AVOIR', 'BONJOUR', 'MERCI', 'TRES', 'BIEN', 'MALGRE',
  'VRAIMENT', 'SIMPLEMENT', 'SEULEMENT', 'EXEMPLE', 'NORMAL', 'NORMALE', 'SIMPLE',
  'GENERAL', 'GENERALE', 'DIFFERENT', 'NOUVEAU', 'NOUVELLE', 'ANCIEN', 'ANCIENNE',
  'PREMIER', 'PREMIERE', 'DERNIER', 'DERNIERE', 'GENS', 'HOMME', 'FEMME', 'VIE',
  // Anglais
  'EVERYDAY', 'ALWAYS', 'NEVER', 'OFTEN', 'THING', 'THINGS', 'WORLD', 'PEOPLE',
  'TIME', 'TIMES', 'GREAT', 'SMALL', 'OTHER', 'ALSO', 'STILL', 'AFTER', 'BEFORE',
  'BECAUSE', 'ABOUT', 'REALLY', 'SIMPLY', 'ONLY', 'EXAMPLE', 'NORMAL', 'GENERAL',
  'DIFFERENT', 'FIRST', 'LAST', 'STUFF', 'PLACE', 'VERY', 'GOOD', 'MAKE', 'MADE',
  'LIFE', 'DAILY',
]);

/**
 * Détecte un mot cible générique/fourre-tout (ex: "QUOTIDIEN", "EVERYDAY", "MONDE")
 * impropre à un climax de capsule culturelle.
 */
export function isGenericFillerTargetWord(raw?: string | null): boolean {
  const clean = normalizeWordASCII(raw || '');
  if (!clean) return true;
  return GENERIC_FILLER_TARGET_WORDS.has(clean);
}

const QUOTED_SPAN_RX = /«[^»]{1,90}»|"[^"]{1,90}"|“[^”]{1,90}”|'[^']{2,60}'/g;
const FR_DIACRITIC_WORD_RX = /\b[a-zàâäéèêëîïôöùûüÿçœæ]*[àâäéèêëîïôöùûüÿçœæ][a-zàâäéèêëîïôöùûüÿçœæ]*\b/gi;
const FR_ELISION_RX = /(?:^|[\s(])(?:l|d|qu|n|m|t|s|c|j)['’][a-zàâäéèêëîïôöùûüÿçœæ]{2,}/i;

/**
 * Détecte de manière plus fine un mélange FR/EN dans une question, une option ou un récit,
 * en ignorant les titres/expressions entre guillemets pour éviter les faux positifs.
 */
export function hasMixedLanguageLeak(
  text: string | undefined | null,
  expectedLanguage: 'fr' | 'en'
): boolean {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (trimmed.length < 6) return false;

  const unquoted = trimmed.replace(QUOTED_SPAN_RX, ' ').replace(/\s+/g, ' ').trim();
  if (unquoted.length < 5) return false;

  const frHits = (unquoted.match(FR_MARKERS_RX) || []).length;
  const enHits = (unquoted.match(EN_MARKERS_RX) || []).length;

  if (expectedLanguage === 'en') {
    if (FR_ELISION_RX.test(unquoted)) return true;
    const diacriticWords = new Set(
      (unquoted.match(FR_DIACRITIC_WORD_RX) || []).map((w) => w.toLowerCase())
    );
    if (diacriticWords.size >= 2) return true;
    if (frHits >= 2 && frHits > enHits) return true;
    return false;
  }

  // expectedLanguage === 'fr'
  // Attrape même si un seul accent français est présent (ex: "Choose the best réponse")
  if (enHits >= 2 && enHits >= frHits) return true;
  if (enHits >= 3) return true;
  return false;
}

export interface ClimaxCoherenceResult {
  ok: boolean;
  reason?: string;
}

/**
 * Vérifie qu'une étiquette de date de la Frise Swap représente un vrai repère chronologique
 * (année, siècle, décennie, av./ap. J.-C., période datée) et non un libellé générique
 * comme "Étape 2", "Step 2", "Tournant", "Twist" ou "Final".
 */
const GENERIC_TIMELINE_LABELS_RX =
  /^(?:[eé]tape\s*\d+|step\s*\d+|tournant|twist|final(?:e)?|origine?|origin|d[eé]but|early\s*era|suite|next|end|fin|moment\s*\d+|phase\s*\d+)$/i;

export function hasRealChronologicalDate(raw?: string | null): boolean {
  const clean = String(raw || '').trim();
  if (clean.length < 2 || clean.length > 28) return false;
  if (GENERIC_TIMELINE_LABELS_RX.test(clean)) return false;
  // Doit comporter un repère chiffré (année ex. 1941, 2023, -44, 49 av. J.-C., décennie 1990s)
  // ou un siècle en chiffres romains (ex. XIXe s., IVe siècle, 19th c.)
  if (/\d/.test(clean)) return true;
  if (/\b[ivxlcdm]{1,5}(?:e|ème|er)?\s*(?:s\.|si[eè]cle|c\.|century)(?=$|[\s,;.)])/i.test(clean)) return true;
  if (/\b(?:antiquit[eé]|moyen\s*[aâ]ge|renaissance|pr[eé]histoire|antiquity|medieval|ancient|today|aujourd['’]hui)\b/i.test(clean)) {
    return true;
  }
  return false;
}

const PHENOMENON_WORDS_RX = /\b(?:ph[eé]nom[eè]ne|effets?\s+optique|phenomenon)\b/i;
const OBJECT_DEVICE_WORDS_RX = /\b(?:appareil|instrument|machine|objet|jouet|dispositif|outil|pr[eé]curseur\s+du\s+cin[eé]ma|device|apparatus|gadget|toy|tool|contraption)\b/i;

/**
 * Vérifie la cohérence interne du puzzle Climax :
 * - mot cible non générique et de longueur adaptée (bloque les mots de 15 lettres hors palier),
 * - storyText se terminant par "..." / "…" pour appeler le mot cible,
 * - indices présent(s), non révélateurs du mot cible et sans contradiction de catégorie (ex: phénomène vs appareil),
 * - wordExplanation mentionnant le mot cible (ou sa racine) pour bloquer les dérives type QUOTIDIEN / rivière.
 */
export function checkClimaxCoherence(params: {
  targetWord: string;
  storyText?: string | null;
  mysteryClue?: string | null;
  secondaryClue?: string | null;
  wordExplanation?: string | null;
  language: 'fr' | 'en';
  maxTargetLength?: number;
}): ClimaxCoherenceResult {
  const {
    targetWord,
    storyText,
    mysteryClue,
    secondaryClue,
    wordExplanation,
    language,
    maxTargetLength = 12,
  } = params;
  const cleanTarget = normalizeWordASCII(targetWord || '');

  if (!cleanTarget || cleanTarget.length < 4) {
    return { ok: false, reason: 'targetWord missing or shorter than 4 letters.' };
  }
  if (cleanTarget.length > maxTargetLength) {
    return {
      ok: false,
      reason: `targetWord "${cleanTarget}" has ${cleanTarget.length} letters (max ${maxTargetLength}). Choose a shorter, crisp, evocative word tied directly to the story.`,
    };
  }
  if (isGenericFillerTargetWord(cleanTarget)) {
    return {
      ok: false,
      reason: `targetWord "${cleanTarget}" is too generic/filler. Pick a concrete, evocative word directly demanded by the story ending and clues.`,
    };
  }

  const storyTrimmed = String(storyText || '').trim();
  if (storyTrimmed.length < 30 || !/(?:\.{3}|…)\s*[»"”']?$/.test(storyTrimmed)) {
    return {
      ok: false,
      reason: `storyText MUST end with "..." right where "${cleanTarget}" fits grammatically — never end with a closed sentence period.`,
    };
  }

  const clue1 = String(mysteryClue || '').trim();
  const clue2 = String(secondaryClue || '').trim();
  if (clue1.length < 8) {
    return { ok: false, reason: 'mysteryClue must be at least 8 characters.' };
  }
  if (clue2.length < 8) {
    return { ok: false, reason: 'secondaryClue must be at least 8 characters and describe the exact same targetWord.' };
  }

  // Bloque les contradictions de nature entre l'indice par défaut et l'indice secondaire / explication
  // (ex: "phénomène optique" dans mysteryClue alors que secondaryClue décrit un "appareil")
  const explTrimmed = String(wordExplanation || '').trim();
  const clue1IsPhenomenon = PHENOMENON_WORDS_RX.test(clue1);
  const clue1IsDevice = OBJECT_DEVICE_WORDS_RX.test(clue1);
  const restIsDevice = OBJECT_DEVICE_WORDS_RX.test(`${clue2} ${explTrimmed}`);
  const restIsPhenomenon = PHENOMENON_WORDS_RX.test(`${clue2} ${explTrimmed}`);
  if ((clue1IsPhenomenon && restIsDevice && !clue1IsDevice) || (clue1IsDevice && restIsPhenomenon && !restIsDevice)) {
    return {
      ok: false,
      reason: `mysteryClue contradicts secondaryClue/wordExplanation (e.g. calling an object/device a "phenomenon" or vice versa). Rewrite both clues to describe the EXACT same nature of "${cleanTarget}".`,
    };
  }

  const targetInText = (txt: string): boolean => {
    if (!txt) return false;
    return extractAlphaTokens(txt, 4).some((tok) => areWordsRelated(tok, cleanTarget));
  };

  if (targetInText(storyTrimmed)) {
    return { ok: false, reason: `storyText must NOT reveal targetWord "${cleanTarget}".` };
  }
  if (targetInText(clue1) || targetInText(clue2)) {
    return { ok: false, reason: `mysteryClue/secondaryClue must NOT contain targetWord "${cleanTarget}" or its root.` };
  }

  if (explTrimmed.length < 15) {
    return {
      ok: false,
      reason: `wordExplanation must be at least 15 characters and explicitly define "${cleanTarget}".`,
    };
  }
  const stem4 = cleanTarget.slice(0, Math.min(cleanTarget.length, 5));
  const explNorm = normalizeWordASCII(explTrimmed);
  const explTokens = extractAlphaTokens(explTrimmed, 4);
  const explMentionsTarget =
    explNorm.includes(cleanTarget) ||
    explTokens.some((tok) => areWordsRelated(tok, cleanTarget)) ||
    (stem4.length >= 4 && explNorm.includes(stem4));

  if (!explMentionsTarget) {
    return {
      ok: false,
      reason: `wordExplanation MUST explicitly define and match targetWord "${cleanTarget}" (same concept as mysteryClue & secondaryClue).`,
    };
  }

  if (
    hasMixedLanguageLeak(storyTrimmed, language) ||
    hasMixedLanguageLeak(clue1, language) ||
    hasMixedLanguageLeak(clue2, language) ||
    hasMixedLanguageLeak(explTrimmed, language)
  ) {
    return {
      ok: false,
      reason: `All climax text fields (storyText, mysteryClue, secondaryClue, wordExplanation) must be strictly in ${language === 'en' ? 'English' : 'French'}.`,
    };
  }

  return { ok: true };
}
