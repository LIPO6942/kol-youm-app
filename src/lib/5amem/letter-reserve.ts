import type { UserProfile } from '@/lib/firebase/firestore';
import type {
  LetterReserveState,
  ReserveChallengeItem,
  ReserveChallengeKind,
  UnlockedReserveReward,
} from '@/lib/5amem/capsule-types';

const LETTER_RESERVE_STORAGE_KEY = 'kolyoum_5amem_letter_reserve_v1';

interface CuratedMovieSeed {
  title: string;
  rating: number;
  year: number;
  country: string;
  description: string;
}

interface CuratedDishSeed {
  title: string;
  origin: string;
  description: string;
}

export const CURATED_RESERVE_MOVIES: CuratedMovieSeed[] = [
  // 6 capsules (6-7 lettres)
  {
    title: 'Arrival',
    rating: 7.9,
    year: 2016,
    country: 'Science-Fiction',
    description: 'Une linguiste tente de décoder le langage fascinant de visiteurs venus d’ailleurs.',
  },
  {
    title: 'Memento',
    rating: 8.2,
    year: 2000,
    country: 'Thriller',
    description: 'Un polar à rebours vertigineux où chaque souvenir s’efface au bout de quelques minutes.',
  },
  {
    title: 'Oldboy',
    rating: 8.3,
    year: 2003,
    country: 'Corée du Sud',
    description: 'Un thriller coréen culte sur la vengeance et le mystère d’un enfermement de quinze ans.',
  },
  {
    title: 'Amadeus',
    rating: 8.0,
    year: 1984,
    country: 'Drame',
    description: 'La rivalité électrique et géniale entre Salieri et le jeune Mozart à la cour de Vienne.',
  },
  // 7 capsules (8-9 lettres)
  {
    title: 'Whiplash',
    rating: 8.4,
    year: 2014,
    country: 'Drame musical',
    description: 'Un duel électrique entre un jeune batteur ambitieux et un chef d’orchestre impitoyable.',
  },
  {
    title: 'Parasite',
    rating: 8.5,
    year: 2019,
    country: 'Corée du Sud',
    description: 'Une comédie noire imprévisible et Palme d’or absolue sur deux familles opposées.',
  },
  {
    title: 'Gladiator',
    rating: 8.2,
    year: 2000,
    country: 'Péplum',
    description: 'La fresque épique d’un général romain trahi qui reconquiert son honneur dans l’arène.',
  },
  {
    title: 'Inception',
    rating: 8.4,
    year: 2010,
    country: 'Science-Fiction',
    description: 'Un braquage cérébral vertigineux à travers les strates imbriquées du rêve.',
  },
  {
    title: 'Prisoners',
    rating: 8.1,
    year: 2013,
    country: 'Thriller',
    description: 'Un suspense haletant et glacial de Denis Villeneuve sur la disparition de deux enfants.',
  },
  {
    title: 'Green Book',
    rating: 8.2,
    year: 2018,
    country: 'Comédie dramatique',
    description: 'Un road-trip humain et touchant à travers l’Amérique des années 60 entre deux mondes.',
  },
  {
    title: 'Chinatown',
    rating: 7.9,
    year: 1974,
    country: 'Film noir',
    description: 'Le chef-d’œuvre incontournable du film noir entre secrets d’État et enquête trouble.',
  },
  {
    title: 'Knives Out',
    rating: 7.9,
    year: 2019,
    country: 'Enquête',
    description: 'Un cluedo moderne malicieux et rythmé dans un manoir rempli d’héritiers suspects.',
  },
  {
    title: 'Past Lives',
    rating: 7.8,
    year: 2023,
    country: 'Romance',
    description: 'Deux âmes d’enfance séparées entre Séoul et New York se retrouvent vingt ans plus tard.',
  },
  {
    title: 'La La Land',
    rating: 7.9,
    year: 2016,
    country: 'Musical',
    description: 'Une parenthèse enchantée et lumineuse entre passion artistique et choix de vie.',
  },
  // 8 capsules (10-12 lettres)
  {
    title: 'Goodfellas',
    rating: 8.5,
    year: 1990,
    country: 'Crime',
    description: 'L’ascension et la chute fulgurante d’un affranchi sous la caméra fiévreuse de Scorsese.',
  },
  {
    title: 'Gran Torino',
    rating: 8.0,
    year: 2008,
    country: 'Drame',
    description: 'La rédemption inattendue d’un vétéran solitaire face à ses jeunes voisins.',
  },
  {
    title: 'Interstellar',
    rating: 8.4,
    year: 2014,
    country: 'Science-Fiction',
    description: 'Une odyssée spatiale bouleversante mêlant relativité, survie et lien père-fille.',
  },
  {
    title: 'The Prestige',
    rating: 8.2,
    year: 2006,
    country: 'Mystère',
    description: 'Deux illusionnistes rivaux du Londres victorien prêts à tout pour l’ultime tour.',
  },
];

export const CURATED_RESERVE_DISHES: CuratedDishSeed[] = [
  // 6 capsules (6-7 lettres)
  {
    title: 'Tajine',
    origin: 'Cuisine Maghrébine',
    description: 'Un mijoté parfumé aux épices douces, olives et citron confit cuit en plat de terre.',
  },
  {
    title: 'Ceviche',
    origin: 'Cuisine Péruvienne',
    description: 'Poisson frais mariné à vif dans le citron vert, piment doux, coriandre et oignon rouge.',
  },
  {
    title: 'Biryani',
    origin: 'Cuisine Indienne',
    description: 'Riz basmati royal infusé au safran, cardamome, oignons frits et herbes fraîches.',
  },
  {
    title: 'Paella',
    origin: 'Cuisine Espagnole',
    description: 'Riz doré au safran et socarrat croustillant préparé à la poêle large traditionnelle.',
  },
  {
    title: 'Gnocchi',
    origin: 'Cuisine Italienne',
    description: 'Coussins fondants de pomme de terre sautés au beurre de sauge ou sauce tomate rôtie.',
  },
  {
    title: 'Risotto',
    origin: 'Cuisine Italienne',
    description: 'Riz crémeux cuit louche après louche au bouillon chaud et parmigiano affiné.',
  },
  {
    title: 'Churros',
    origin: 'Douceur Ibérique',
    description: 'Bâtonnets dorés et croustillants à tremper dans un chocolat chaud épais.',
  },
  // 7 capsules (8-9 lettres)
  {
    title: 'Tiramisu',
    origin: 'Dessert Italien',
    description: 'Biscuits imbibés d’espresso corsé, crème mascarpone aérienne et voile de cacao pur.',
  },
  {
    title: 'Focaccia',
    origin: 'Boulangerie Italienne',
    description: 'Pain alvéolé à l’huile d’olive vierge, romarin frais et fleur de sel croquante.',
  },
  {
    title: 'Bibimbap',
    origin: 'Cuisine Coréenne',
    description: 'Bol chaud de riz croquant garni de légumes sautés, œuf coulant et sauce gochujang.',
  },
  {
    title: 'Shakshuka',
    origin: 'Cuisine Tunisienne & Orientale',
    description: 'Poêlée vibrante de tomates, poivrons grillés, cumin et œufs pochés à saucer au pain chaud.',
  },
  {
    title: 'Carpaccio',
    origin: 'Cuisine Italienne',
    description: 'Tranches fines nacrées relevées d’huile d’olive, câpres, roquette et copeaux de parmesan.',
  },
  {
    title: 'Mloukhia',
    origin: 'Spécialité Tunisienne',
    description: 'Ragoût noir velouté aux feuilles de corète longuement confites, un monument de patience.',
  },
  {
    title: 'Kammounia',
    origin: 'Spécialité Tunisienne',
    description: 'Plat emblématique richement parfumé au cumin torréfié et à l’ail fondant.',
  },
  {
    title: 'Pokebowl',
    origin: 'Cuisine Hawaïenne',
    description: 'Bol frais coloré mêlant poisson mariné au sésame, avocat, edamame et riz vinaigré.',
  },
  // 8 capsules (10-12 lettres)
  {
    title: 'Khachapuri',
    origin: 'Cuisine Géorgienne',
    description: 'Barque de pain doré fourrée au fromage filant, surmontée d’un jaune d’œuf fondant.',
  },
  {
    title: 'Bruschetta',
    origin: 'Antipasti Italien',
    description: 'Tartine de pain grillé frottée à l’ail avec tomates mûres, basilic et huile fruitée.',
  },
  {
    title: 'Quesadilla',
    origin: 'Cuisine Mexicaine',
    description: 'Tortilla toastée garnie de fromage fondu, épices fumées et avocat frais.',
  },
  {
    title: 'Ratatouille',
    origin: 'Cuisine Provençale',
    description: 'Mijoté solaire de légumes d’été confits doucement au thym et à l’huile d’olive.',
  },
  {
    title: 'Tagliatelle',
    origin: 'Cuisine Italienne',
    description: 'Rubans de pâtes fraîches aux œufs enrobés d’une sauce généreuse longuement mijotée.',
  },
];

export function normalizeReserveWord(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

function normalizeComparable(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** Détermine dynamiquement la cadence (6, 7 ou 8 capsules) selon la longueur du film ou plat proposé. */
export function computeRequiredCapsules(normalizedWord: string): 6 | 7 | 8 {
  const len = normalizedWord.length;
  if (len <= 7) return 6;
  if (len <= 9) return 7;
  return 8;
}

export function getLetterFrequencyMap(letters: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ch of letters) {
    const clean = normalizeReserveWord(ch).charAt(0);
    if (!clean) continue;
    counts[clean] = (counts[clean] || 0) + 1;
  }
  return counts;
}

export function getMissingLettersForTarget(normalizedWord: string, letterBank: string[]): string[] {
  const counts = getLetterFrequencyMap(letterBank);
  const missing: string[] = [];
  for (const ch of normalizeReserveWord(normalizedWord)) {
    if (counts[ch] && counts[ch] > 0) {
      counts[ch] -= 1;
    } else {
      missing.push(ch);
    }
  }
  return missing;
}

export function canFormTargetFromBank(normalizedWord: string, letterBank: string[]): boolean {
  const clean = normalizeReserveWord(normalizedWord);
  if (!clean) return false;
  return getMissingLettersForTarget(clean, letterBank).length === 0;
}

/** Consomme exactement les lettres nécessaires pour constituer le mot, en gardant le surplus pour la suite. */
export function consumeWordLettersFromBank(normalizedWord: string, letterBank: string[]): string[] {
  const toConsume = getLetterFrequencyMap(normalizeReserveWord(normalizedWord).split(''));
  const remaining: string[] = [];

  for (const rawCh of letterBank) {
    const ch = normalizeReserveWord(rawCh).charAt(0);
    if (!ch) continue;
    if (toConsume[ch] && toConsume[ch] > 0) {
      toConsume[ch] -= 1;
    } else {
      remaining.push(ch);
    }
  }
  return remaining;
}

export function createEmptyLetterReserveState(): LetterReserveState {
  return {
    letterBank: [],
    capsulesInCycle: 0,
    currentTarget: null,
    pendingReward: null,
    completedHistory: [],
    processedCapsuleIds: [],
    updatedAt: 0,
  };
}

export function buildExcludedMovieSet(
  userProfile?: UserProfile | null,
  completedHistory: UnlockedReserveReward[] = []
): Set<string> {
  const excluded = new Set<string>();
  const add = (val?: string | null) => {
    if (typeof val !== 'string' || !val.trim()) return;
    const key = normalizeComparable(val);
    if (key) excluded.add(key);
  };

  if (Array.isArray(userProfile?.seenMoviesData)) {
    for (const m of userProfile.seenMoviesData) add(m?.title);
  }
  if (Array.isArray(userProfile?.seenMovieTitles)) {
    for (const t of userProfile.seenMovieTitles) add(t);
  }
  if (Array.isArray(userProfile?.rejectedMovieTitles)) {
    for (const t of userProfile.rejectedMovieTitles) add(t);
  }
  if (Array.isArray(userProfile?.completedCapsules)) {
    for (const c of userProfile.completedCapsules) {
      add(c?.specialReference);
    }
  }
  for (const h of completedHistory) {
    add(h.title);
  }
  return excluded;
}

export interface ExternalTmdbReserveMovie {
  id: number;
  title: string;
  normalizedWord: string;
  rating: number;
  year: number | null;
  posterUrl: string | null;
  description: string;
}

export function buildReserveItemFromMovie(movie: CuratedMovieSeed | ExternalTmdbReserveMovie): ReserveChallengeItem {
  const normalizedWord =
    'normalizedWord' in movie ? movie.normalizedWord : normalizeReserveWord(movie.title);
  const requiredCapsules = computeRequiredCapsules(normalizedWord);
  const yearLabel = movie.year ? ` (${movie.year})` : '';

  return {
    id: `reserve-movie-${normalizeComparable(movie.title)}`,
    kind: 'movie',
    title: movie.title,
    normalizedWord,
    requiredCapsules,
    subtitle: `Film bien noté • ⭐ ${movie.rating}/10${yearLabel}`,
    description: movie.description,
    actionPrompt: `Vos lettres assemblent « ${movie.title} » (⭐ ${movie.rating}/10, pas encore vu dans Tfarrej) ! Jouez le jeu et regardez-le bientôt.`,
    rating: movie.rating,
    year: movie.year ?? null,
    posterUrl: 'posterUrl' in movie ? movie.posterUrl : null,
    countryOrOrigin: 'country' in movie ? movie.country : undefined,
  };
}

export function buildReserveItemFromDish(dish: CuratedDishSeed): ReserveChallengeItem {
  const normalizedWord = normalizeReserveWord(dish.title);
  const requiredCapsules = computeRequiredCapsules(normalizedWord);

  return {
    id: `reserve-dish-${normalizeComparable(dish.title)}`,
    kind: 'dish',
    title: dish.title,
    normalizedWord,
    requiredCapsules,
    subtitle: `${dish.origin} • Spécialité à savourer`,
    description: dish.description,
    actionPrompt: `Vos lettres révèlent une envie de « ${dish.title} » ! Jouez le jeu lors de votre prochaine sortie Khrouj et allez goûter ce plat.`,
    countryOrOrigin: dish.origin,
  };
}

export function selectNextReserveTarget(params: {
  userProfile?: UserProfile | null;
  completedHistory?: UnlockedReserveReward[];
  preferredKind?: ReserveChallengeKind;
  tmdbCandidate?: ExternalTmdbReserveMovie | null;
  randomFn?: () => number;
}): ReserveChallengeItem {
  const {
    userProfile,
    completedHistory = [],
    preferredKind,
    tmdbCandidate,
    randomFn = Math.random,
  } = params;

  const sortedHistory = [...completedHistory].sort((a, b) => (b.unlockedAt || 0) - (a.unlockedAt || 0));
  const lastKind = sortedHistory[0]?.kind;
  const kind: ReserveChallengeKind = preferredKind || (lastKind === 'movie' ? 'dish' : 'movie');

  const excludedMovies = buildExcludedMovieSet(userProfile, sortedHistory);
  const watchlistSet = new Set(
    (userProfile?.moviesToWatch || []).map((t) => normalizeComparable(t)).filter(Boolean)
  );
  const historyDishSet = new Set(
    sortedHistory.filter((h) => h.kind === 'dish').map((h) => normalizeComparable(h.title))
  );
  const eatenDishSet = new Set<string>();
  for (const v of userProfile?.visits || []) {
    if (typeof v?.orderedItem === 'string') {
      for (const part of v.orderedItem.split(/[,;\n+/&]+/)) {
        const k = normalizeComparable(part);
        if (k) eatenDishSet.add(k);
      }
    }
    if (typeof v?.dishName === 'string') {
      const k = normalizeComparable(v.dishName);
      if (k) eatenDishSet.add(k);
    }
  }

  if (kind === 'movie') {
    if (
      tmdbCandidate &&
      tmdbCandidate.rating >= 7.5 &&
      !excludedMovies.has(normalizeComparable(tmdbCandidate.title)) &&
      tmdbCandidate.normalizedWord.length >= 6 &&
      tmdbCandidate.normalizedWord.length <= 13
    ) {
      return buildReserveItemFromMovie(tmdbCandidate);
    }

    const notWatched = CURATED_RESERVE_MOVIES.filter(
      (m) => !excludedMovies.has(normalizeComparable(m.title))
    );
    const notInWatchlistEither = notWatched.filter(
      (m) => !watchlistSet.has(normalizeComparable(m.title))
    );
    const pool =
      notInWatchlistEither.length > 0
        ? notInWatchlistEither
        : notWatched.length > 0
          ? notWatched
          : CURATED_RESERVE_MOVIES;

    const chosen = pool[Math.floor(randomFn() * pool.length)] || CURATED_RESERVE_MOVIES[0];
    return buildReserveItemFromMovie(chosen);
  }

  // Plat : privilégier ceux pas encore proposés ni récemment goûtés dans Khrouj
  const freshDishes = CURATED_RESERVE_DISHES.filter(
    (d) => !historyDishSet.has(normalizeComparable(d.title))
  );
  const untriedDishes = freshDishes.filter((d) => !eatenDishSet.has(normalizeComparable(d.title)));
  const pool =
    untriedDishes.length > 0
      ? untriedDishes
      : freshDishes.length > 0
        ? freshDishes
        : CURATED_RESERVE_DISHES;

  const chosen = pool[Math.floor(randomFn() * pool.length)] || CURATED_RESERVE_DISHES[0];
  return buildReserveItemFromDish(chosen);
}

/** Retourne 1 à 3 lettres nécessaires à glisser discrètement dans la prochaine capsule. */
export function computeReserveHintLetters(state?: LetterReserveState | null): string[] {
  if (!state || state.pendingReward || !state.currentTarget) return [];
  const missing = getMissingLettersForTarget(state.currentTarget.normalizedWord, state.letterBank);
  if (missing.length === 0) return [];

  const remainingSteps = Math.max(1, state.currentTarget.requiredCapsules - state.capsulesInCycle);
  const quota = Math.min(3, Math.max(1, Math.ceil(missing.length / remainingSteps)));
  return missing.slice(0, quota);
}

/**
 * Trouve s'il existe déjà un film bien noté non vu ou un plat formable immédiatement depuis `letterBank`.
 */
function findFormableFallbackTarget(params: {
  letterBank: string[];
  kind: ReserveChallengeKind;
  userProfile?: UserProfile | null;
  completedHistory: UnlockedReserveReward[];
}): ReserveChallengeItem | null {
  const { letterBank, kind, userProfile, completedHistory } = params;
  const excludedMovies = buildExcludedMovieSet(userProfile, completedHistory);
  const historyDishSet = new Set(
    completedHistory.filter((h) => h.kind === 'dish').map((h) => normalizeComparable(h.title))
  );

  if (kind === 'movie') {
    const candidates = CURATED_RESERVE_MOVIES.filter(
      (m) =>
        !excludedMovies.has(normalizeComparable(m.title)) &&
        canFormTargetFromBank(normalizeReserveWord(m.title), letterBank)
    );
    return candidates.length > 0 ? buildReserveItemFromMovie(candidates[0]) : null;
  }

  const dishCandidates = CURATED_RESERVE_DISHES.filter(
    (d) =>
      !historyDishSet.has(normalizeComparable(d.title)) &&
      canFormTargetFromBank(normalizeReserveWord(d.title), letterBank)
  );
  return dishCandidates.length > 0 ? buildReserveItemFromDish(dishCandidates[0]) : null;
}

/**
 * Accumule les lettres restantes après résolution du mot Scrabble d'une capsule
 * et déclenche la récompense dès le palier 6/7/8 capsules lorsque les lettres forment la cible.
 */
export function accumulateLettersOnCapsuleFinish(params: {
  state: LetterReserveState;
  extraLetters: string[];
  capsuleId?: string;
  userProfile?: UserProfile | null;
  tmdbCandidate?: ExternalTmdbReserveMovie | null;
}): LetterReserveState {
  const { state, extraLetters, capsuleId, userProfile, tmdbCandidate } = params;

  const processedIds = Array.isArray(state.processedCapsuleIds) ? state.processedCapsuleIds : [];
  if (capsuleId && processedIds.includes(capsuleId)) {
    return state;
  }

  const addedLetters = extraLetters
    .map((l) => normalizeReserveWord(l).charAt(0))
    .filter((ch) => ch.length === 1);

  const updatedBank = [...state.letterBank, ...addedLetters];
  const updatedCapsulesCount = state.capsulesInCycle + 1;
  const updatedProcessedIds = capsuleId
    ? [...processedIds.slice(-49), capsuleId]
    : processedIds;

  const target =
    state.currentTarget ||
    selectNextReserveTarget({
      userProfile,
      completedHistory: state.completedHistory,
      tmdbCandidate,
    });

  let pendingReward = state.pendingReward;
  if (!pendingReward && updatedCapsulesCount >= target.requiredCapsules) {
    if (canFormTargetFromBank(target.normalizedWord, updatedBank)) {
      pendingReward = {
        ...target,
        unlockedAt: Date.now(),
        capsulesSpent: updatedCapsulesCount,
      };
    } else {
      // Filet de sécurité : chercher si un autre film/plat éligible est déjà constructible avec les lettres en banque
      const formableAlt =
        findFormableFallbackTarget({
          letterBank: updatedBank,
          kind: target.kind,
          userProfile,
          completedHistory: state.completedHistory,
        }) ||
        findFormableFallbackTarget({
          letterBank: updatedBank,
          kind: target.kind === 'movie' ? 'dish' : 'movie',
          userProfile,
          completedHistory: state.completedHistory,
        });

      if (formableAlt) {
        pendingReward = {
          ...formableAlt,
          unlockedAt: Date.now(),
          capsulesSpent: updatedCapsulesCount,
        };
      }
    }
  }

  return {
    ...state,
    letterBank: updatedBank,
    capsulesInCycle: updatedCapsulesCount,
    currentTarget: target,
    pendingReward,
    processedCapsuleIds: updatedProcessedIds,
    updatedAt: Date.now(),
  };
}

/**
 * Clôture la récompense une fois le défi découvert/accepté, consomme les lettres du titre/plat
 * et initialise la cible du cycle suivant (6/7/8 capsules).
 */
export function completePendingReserveReward(params: {
  state: LetterReserveState;
  userProfile?: UserProfile | null;
  assembledByUser?: boolean;
  addedToWatchlist?: boolean;
  tmdbCandidate?: ExternalTmdbReserveMovie | null;
}): LetterReserveState {
  const { state, userProfile, assembledByUser, addedToWatchlist, tmdbCandidate } = params;
  if (!state.pendingReward) return state;

  const finishedReward: UnlockedReserveReward = {
    ...state.pendingReward,
    assembledByUser: Boolean(assembledByUser),
    addedToWatchlist: Boolean(addedToWatchlist),
  };

  const remainingBank = consumeWordLettersFromBank(
    finishedReward.normalizedWord,
    state.letterBank
  );
  const nextHistory = [finishedReward, ...state.completedHistory].slice(0, 60);
  const nextTarget = selectNextReserveTarget({
    userProfile,
    completedHistory: nextHistory,
    tmdbCandidate,
  });

  return {
    letterBank: remainingBank,
    capsulesInCycle: 0,
    currentTarget: nextTarget,
    pendingReward: null,
    completedHistory: nextHistory,
    processedCapsuleIds: state.processedCapsuleIds || [],
    updatedAt: Date.now(),
  };
}

export function loadLocalLetterReserveState(): LetterReserveState {
  if (typeof window === 'undefined') return createEmptyLetterReserveState();
  try {
    const raw = localStorage.getItem(LETTER_RESERVE_STORAGE_KEY);
    if (!raw) return createEmptyLetterReserveState();
    const parsed = JSON.parse(raw);
    return {
      ...createEmptyLetterReserveState(),
      ...parsed,
      letterBank: Array.isArray(parsed?.letterBank) ? parsed.letterBank : [],
      completedHistory: Array.isArray(parsed?.completedHistory) ? parsed.completedHistory : [],
      processedCapsuleIds: Array.isArray(parsed?.processedCapsuleIds) ? parsed.processedCapsuleIds : [],
    };
  } catch {
    return createEmptyLetterReserveState();
  }
}

export function saveLocalLetterReserveState(state: LetterReserveState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LETTER_RESERVE_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function mergeLetterReserveStates(
  local?: LetterReserveState | null,
  remote?: LetterReserveState | null
): LetterReserveState {
  if (!local && !remote) return createEmptyLetterReserveState();
  if (!local) return { ...createEmptyLetterReserveState(), ...remote };
  if (!remote) return { ...createEmptyLetterReserveState(), ...local };

  const primary = (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local;

  const historyMap = new Map<string, UnlockedReserveReward>();
  for (const h of [...(remote.completedHistory || []), ...(local.completedHistory || [])]) {
    if (h?.id) {
      const existing = historyMap.get(h.id);
      if (!existing || (h.unlockedAt || 0) > (existing.unlockedAt || 0)) {
        historyMap.set(h.id, h);
      }
    }
  }
  const mergedHistory = Array.from(historyMap.values()).sort(
    (a, b) => (b.unlockedAt || 0) - (a.unlockedAt || 0)
  );

  const mergedProcessedIds = Array.from(
    new Set([...(remote.processedCapsuleIds || []), ...(local.processedCapsuleIds || [])])
  ).slice(-50);

  return {
    ...createEmptyLetterReserveState(),
    ...primary,
    completedHistory: mergedHistory,
    processedCapsuleIds: mergedProcessedIds,
  };
}
