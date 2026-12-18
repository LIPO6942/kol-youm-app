import type {
  CineMindChallenge,
  CineMindChallengeOption,
  CineMindDifficulty,
  CineMindHistoryEntry,
  CineMindMediaType,
  CineMindPendingTrigger,
  CineMindState,
  CompletedCapsuleRecord,
  ExpressionLanguage,
  SimilarUnseenSuggestion,
  WatchedWorkMemory,
} from '@/lib/5amem/capsule-types';
import type { UserProfile, SeenMovie } from '@/lib/firebase/firestore';
import { findWatchedWorkMemory } from '@/lib/5amem/tfarrej-memory';

export const CINEMIND_CYCLE_SIZE = 3;
export const CINEMIND_STORAGE_KEY = 'kolyoum_5amem_cinemind_v1';

export const CINEMIND_POINTS_BY_DIFFICULTY: Record<CineMindDifficulty, number> = {
  easy: 15,
  medium: 25,
  hard: 40,
};

export interface TfarrejWorkCandidate {
  title: string;
  mediaType: CineMindMediaType;
  isWatched: boolean;
  year?: number | null;
  rating?: number;
  posterUrl?: string | null;
  genres?: string[];
  country?: string;
  viewedAt?: number;
  addedAt?: number;
  watchedInCinema?: boolean;
  cinemaPlace?: string;
}

const TEST_TITLE_PATTERNS = [
  /^test\s*\d*$/i,
  /^demo$/i,
  /^essai$/i,
  /^sample$/i,
  /^fake$/i,
  /^fixture$/i,
  /^aaaa+$/i,
];

export function normalizeCineMindHash(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function isIgnorableTfarrejTitle(title?: unknown): boolean {
  if (typeof title !== 'string') return true;
  const trimmed = title.trim();
  if (trimmed.length < 2) return true;
  const norm = normalizeCineMindHash(trimmed);
  if (norm.length < 2) return true;
  return TEST_TITLE_PATTERNS.some((rx) => rx.test(norm)) || /\btest\b/i.test(norm);
}

export function getCanonicalCapsuleCompletionId(
  record: Pick<CompletedCapsuleRecord, 'date' | 'language' | 'isBonus'> & {
    expression?: CompletedCapsuleRecord['expression'];
  }
): string {
  const lang: ExpressionLanguage = record.language || record.expression?.lang || 'fr';
  return `${record.date}__${lang}__${record.isBonus ? 'bonus' : 'main'}`;
}

export function getCanonicalPairCompletionId(date: string): string {
  return `${date}__pair`;
}

export function createEmptyCineMindState(): CineMindState {
  return {
    capsulesInCycle: 0,
    cyclesCompletedCount: 0,
    totalPoints: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    currentStreak: 0,
    recentResults: [],
    processedCapsuleIds: [],
    usedExpressionHashes: [],
    usedWorkKeys: [],
    pendingTrigger: null,
    activeChallenge: null,
    history: [],
    updatedAt: 0,
  };
}

export function computeAdaptiveDifficulty(state: Pick<CineMindState, 'recentResults' | 'currentStreak' | 'totalAnswered'>): CineMindDifficulty {
  const recent = Array.isArray(state.recentResults) ? state.recentResults.slice(-5) : [];
  if (state.currentStreak >= 2) return 'hard';
  if (recent.length >= 3) {
    const correctCount = recent.filter(Boolean).length;
    const accuracy = correctCount / recent.length;
    if (accuracy >= 0.8) return 'hard';
    if (accuracy < 0.5) return 'easy';
  }
  if (recent.length >= 2 && !recent[recent.length - 1] && !recent[recent.length - 2]) {
    return 'easy';
  }
  if (recent.length === 1 && !recent[0]) {
    return 'easy';
  }
  return 'medium';
}

export function getDifficultyMeta(difficulty: CineMindDifficulty): {
  label: string;
  points: number;
  badgeClass: string;
} {
  if (difficulty === 'hard') {
    return {
      label: 'Difficile',
      points: CINEMIND_POINTS_BY_DIFFICULTY.hard,
      badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    };
  }
  if (difficulty === 'easy') {
    return {
      label: 'Facile',
      points: CINEMIND_POINTS_BY_DIFFICULTY.easy,
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    };
  }
  return {
    label: 'Intermédiaire',
    points: CINEMIND_POINTS_BY_DIFFICULTY.medium,
    badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  };
}

/**
 * Enregistre la validation finale d'une capsule complétée.
 * Idempotent via `processedCapsuleIds`. Ne doit être appelé qu'à la validation réelle
 * de la capsule (jamais à l'ouverture ou la consultation).
 */
export function recordCapsuleCompletionForCineMind(params: {
  state: CineMindState;
  capsuleId: string;
}): { state: CineMindState; triggered: boolean } {
  const { state, capsuleId } = params;
  if (!capsuleId) return { state, triggered: false };

  const processed = Array.isArray(state.processedCapsuleIds) ? state.processedCapsuleIds : [];
  if (processed.includes(capsuleId)) {
    return { state, triggered: false };
  }

  const nextProcessed = [...processed.slice(-149), capsuleId];
  const rawCount = Math.max(0, state.capsulesInCycle || 0) + 1;
  const canTriggerNow = !state.activeChallenge && !state.pendingTrigger && rawCount >= CINEMIND_CYCLE_SIZE;

  if (canTriggerNow) {
    const nextCycleNumber = (state.cyclesCompletedCount || 0) + 1;
    const pendingTrigger: CineMindPendingTrigger = {
      cycleNumber: nextCycleNumber,
      triggerCapsuleId: capsuleId,
      triggeredAt: Date.now(),
    };
    return {
      triggered: true,
      state: {
        ...state,
        capsulesInCycle: rawCount - CINEMIND_CYCLE_SIZE,
        cyclesCompletedCount: nextCycleNumber,
        processedCapsuleIds: nextProcessed,
        pendingTrigger,
        updatedAt: Date.now(),
      },
    };
  }

  return {
    triggered: false,
    state: {
      ...state,
      capsulesInCycle: rawCount,
      processedCapsuleIds: nextProcessed,
      updatedAt: Date.now(),
    },
  };
}

export function attachGeneratedCineMindChallenge(
  state: CineMindState,
  challenge: CineMindChallenge
): CineMindState {
  if (state.activeChallenge && state.activeChallenge.id === challenge.id) {
    return state;
  }
  const alreadyInHistory = (state.history || []).some(
    (h) => h.id === challenge.id || h.cycleNumber === challenge.cycleNumber
  );
  if (alreadyInHistory) {
    return {
      ...state,
      pendingTrigger: null,
      updatedAt: Math.max(state.updatedAt || 0, Date.now()),
    };
  }

  return {
    ...state,
    pendingTrigger: null,
    activeChallenge: challenge,
    updatedAt: Date.now(),
  };
}

export function submitCineMindAnswer(
  state: CineMindState,
  selectedOptionId: string
): CineMindState {
  const challenge = state.activeChallenge;
  if (!challenge || challenge.answeredAt) {
    return state;
  }

  const isCorrect = selectedOptionId === challenge.correctOptionId;
  const pointsEarned = isCorrect ? challenge.pointsValue : 0;
  const answeredAt = Date.now();

  const updatedChallenge: CineMindChallenge = {
    ...challenge,
    selectedOptionId,
    isCorrect,
    pointsEarned,
    answeredAt,
  };

  const historyEntry: CineMindHistoryEntry = {
    id: challenge.id,
    cycleNumber: challenge.cycleNumber,
    mode: challenge.mode,
    promptText: challenge.promptText,
    answerTitle: challenge.answerTitle,
    answerMediaType: challenge.answerMediaType,
    answerYear: challenge.answerYear ?? null,
    posterUrl: challenge.posterUrl ?? null,
    character: challenge.character ?? null,
    context: challenge.context,
    sourceLabel: challenge.sourceLabel,
    sourceUrl: challenge.sourceUrl ?? null,
    difficulty: challenge.difficulty,
    isCorrect,
    pointsEarned,
    answeredAt,
    workKey: challenge.workKey,
    expressionHash: challenge.expressionHash,
  };

  const nextUsedHashes = Array.from(
    new Set([...(state.usedExpressionHashes || []), challenge.expressionHash].filter(Boolean))
  ).slice(-250);

  const nextUsedWorks = Array.from(
    new Set([...(state.usedWorkKeys || []), challenge.workKey].filter(Boolean))
  ).slice(-250);

  const nextRecent = [...(state.recentResults || []), isCorrect].slice(-12);
  const nextHistory = [
    historyEntry,
    ...(state.history || []).filter((h) => h.id !== historyEntry.id && h.cycleNumber !== historyEntry.cycleNumber),
  ].slice(0, 80);

  return {
    ...state,
    totalPoints: (state.totalPoints || 0) + pointsEarned,
    totalAnswered: (state.totalAnswered || 0) + 1,
    totalCorrect: (state.totalCorrect || 0) + (isCorrect ? 1 : 0),
    currentStreak: isCorrect ? (state.currentStreak || 0) + 1 : 0,
    recentResults: nextRecent,
    usedExpressionHashes: nextUsedHashes,
    usedWorkKeys: nextUsedWorks,
    activeChallenge: updatedChallenge,
    history: nextHistory,
    updatedAt: answeredAt,
  };
}

export function dismissAnsweredCineMindChallenge(state: CineMindState): {
  state: CineMindState;
  triggeredNext: boolean;
} {
  if (!state.activeChallenge?.answeredAt) {
    return { state, triggeredNext: false };
  }

  const remainingQueued = Math.max(0, state.capsulesInCycle || 0);
  if (remainingQueued >= CINEMIND_CYCLE_SIZE && !state.pendingTrigger) {
    const nextCycleNumber = (state.cyclesCompletedCount || 0) + 1;
    return {
      triggeredNext: true,
      state: {
        ...state,
        capsulesInCycle: remainingQueued - CINEMIND_CYCLE_SIZE,
        cyclesCompletedCount: nextCycleNumber,
        activeChallenge: null,
        pendingTrigger: {
          cycleNumber: nextCycleNumber,
          triggerCapsuleId: `queued_cycle_${nextCycleNumber}`,
          triggeredAt: Date.now(),
        },
        updatedAt: Date.now(),
      },
    };
  }

  return {
    triggeredNext: false,
    state: {
      ...state,
      activeChallenge: null,
      updatedAt: Date.now(),
    },
  };
}

/**
 * Extrait en lecture seule les films et séries depuis Tfarrej (`userProfile`).
 * Privilégie toujours les œuvres réellement regardées avant la watchlist.
 */
export function extractTfarrejCineMindWorks(userProfile?: UserProfile | null): {
  watched: TfarrejWorkCandidate[];
  watchlist: TfarrejWorkCandidate[];
} {
  if (!userProfile) return { watched: [], watchlist: [] };

  const watchedMap = new Map<string, TfarrejWorkCandidate>();
  const watchlistMap = new Map<string, TfarrejWorkCandidate>();

  const registerWatchedData = (list: SeenMovie[] | undefined, mediaType: CineMindMediaType) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || isIgnorableTfarrejTitle(item.title)) continue;
      const title = item.title.trim();
      const key = `${mediaType}:${normalizeCineMindHash(title)}`;
      if (!watchedMap.has(key)) {
        watchedMap.set(key, {
          title,
          mediaType,
          isWatched: true,
          year: item.year ?? null,
          rating: typeof item.rating === 'number' ? item.rating : undefined,
          posterUrl: item.posterUrl ?? null,
          genres: Array.isArray(item.genres) ? item.genres : undefined,
          country: item.country,
          viewedAt: typeof item.viewedAt === 'number' && item.viewedAt > 0 ? item.viewedAt : undefined,
          addedAt: typeof item.addedAt === 'number' && item.addedAt > 0 ? item.addedAt : undefined,
          watchedInCinema: Boolean(item.watchedInCinema),
          cinemaPlace: typeof item.cinemaPlace === 'string' && item.cinemaPlace.trim() ? item.cinemaPlace.trim() : undefined,
        });
      }
    }
  };

  const registerWatchedTitles = (list: string[] | undefined, mediaType: CineMindMediaType) => {
    if (!Array.isArray(list)) return;
    for (const rawTitle of list) {
      if (isIgnorableTfarrejTitle(rawTitle)) continue;
      const title = rawTitle.trim();
      const key = `${mediaType}:${normalizeCineMindHash(title)}`;
      if (!watchedMap.has(key)) {
        watchedMap.set(key, {
          title,
          mediaType,
          isWatched: true,
        });
      }
    }
  };

  registerWatchedData(userProfile.seenMoviesData, 'movie');
  registerWatchedData(userProfile.seenSeriesData, 'tv');
  registerWatchedTitles(userProfile.seenMovieTitles, 'movie');
  registerWatchedTitles(userProfile.seenSeriesTitles, 'tv');

  const registerWatchlist = (list: string[] | undefined, mediaType: CineMindMediaType) => {
    if (!Array.isArray(list)) return;
    for (const rawTitle of list) {
      if (isIgnorableTfarrejTitle(rawTitle)) continue;
      const title = rawTitle.trim();
      const key = `${mediaType}:${normalizeCineMindHash(title)}`;
      if (!watchedMap.has(key) && !watchlistMap.has(key)) {
        watchlistMap.set(key, {
          title,
          mediaType,
          isWatched: false,
        });
      }
    }
  };

  registerWatchlist(userProfile.moviesToWatch, 'movie');
  registerWatchlist(userProfile.seriesToWatch, 'tv');

  return {
    watched: Array.from(watchedMap.values()),
    watchlist: Array.from(watchlistMap.values()),
  };
}

const VERIFIED_FALLBACK_WORKS: TfarrejWorkCandidate[] = [
  { title: 'Inception', mediaType: 'movie', isWatched: false, year: 2010, genres: ['Science-Fiction', 'Action'] },
  { title: 'Interstellar', mediaType: 'movie', isWatched: false, year: 2014, genres: ['Science-Fiction', 'Drame'] },
  { title: 'Parasite', mediaType: 'movie', isWatched: false, year: 2019, genres: ['Comédie noire', 'Thriller'] },
  { title: 'The Dark Knight', mediaType: 'movie', isWatched: false, year: 2008, genres: ['Action', 'Crime'] },
  { title: 'Breaking Bad', mediaType: 'tv', isWatched: false, year: 2008, genres: ['Drame', 'Crime'] },
  { title: 'Dark', mediaType: 'tv', isWatched: false, year: 2017, genres: ['Mystère', 'Science-Fiction'] },
  { title: 'Severance', mediaType: 'tv', isWatched: false, year: 2022, genres: ['Thriller', 'Science-Fiction'] },
  { title: 'Gladiator', mediaType: 'movie', isWatched: false, year: 2000, genres: ['Histoire', 'Drame'] },
];

/**
 * Fallback hors-ligne strictement basé sur les métadonnées vérifiées déjà enregistrées
 * dans Tfarrej (n'invente jamais de citation ni de dialogue).
 */
export function buildLocalMetadataFallbackChallenge(params: {
  cycleNumber: number;
  triggerCapsuleId: string;
  difficulty: CineMindDifficulty;
  userProfile?: UserProfile | null;
  usedWorkKeys?: string[];
}): CineMindChallenge {
  const { cycleNumber, triggerCapsuleId, difficulty, userProfile, usedWorkKeys = [] } = params;
  const { watched, watchlist } = extractTfarrejCineMindWorks(userProfile);
  const usedSet = new Set(usedWorkKeys);

  const unseenWatched = watched.filter(
    (w) => !usedSet.has(`${w.mediaType}:${normalizeCineMindHash(w.title)}`)
  );
  const candidatePool =
    unseenWatched.length > 0
      ? unseenWatched
      : watched.length > 0
        ? watched
        : watchlist.length > 0
          ? watchlist
          : VERIFIED_FALLBACK_WORKS;

  const target = candidatePool[cycleNumber % candidatePool.length] || VERIFIED_FALLBACK_WORKS[0];
  const distractorsPool = [...watched, ...watchlist, ...VERIFIED_FALLBACK_WORKS].filter(
    (item) => normalizeCineMindHash(item.title) !== normalizeCineMindHash(target.title)
  );

  const uniqueDistractors: TfarrejWorkCandidate[] = [];
  const seenDistractor = new Set<string>([normalizeCineMindHash(target.title)]);
  // Privilégier le même mediaType pour conserver l'équilibre des choix
  const sortedDistractors = [
    ...distractorsPool.filter((d) => d.mediaType === target.mediaType),
    ...distractorsPool.filter((d) => d.mediaType !== target.mediaType),
  ];

  for (const d of sortedDistractors) {
    const key = normalizeCineMindHash(d.title);
    if (seenDistractor.has(key)) continue;
    seenDistractor.add(key);
    uniqueDistractors.push(d);
    if (uniqueDistractors.length >= 3) break;
  }

  const allCandidates = [target, ...uniqueDistractors.slice(0, 3)];
  for (let i = allCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allCandidates[i], allCandidates[j]] = [allCandidates[j], allCandidates[i]];
  }

  const options: CineMindChallengeOption[] = allCandidates.map((item, idx) => ({
    id: `opt_${cycleNumber}_${idx}`,
    title: item.title,
    mediaType: item.mediaType,
    year: item.year ?? null,
    posterUrl: item.posterUrl ?? null,
  }));

  const correctOption =
    options.find((o) => normalizeCineMindHash(o.title) === normalizeCineMindHash(target.title)) ||
    options[0];
  const allSameType = options.every((o) => o.mediaType === target.mediaType);

  const genreText =
    target.genres && target.genres.length > 0 ? target.genres.slice(0, 2).join(' / ') : 'œuvre marquante';
  const yearText = target.year ? `sortie en ${target.year}` : "d'une année récente ou culte";
  const countryText = target.country ? ` (${target.country})` : '';
  const ratingText =
    typeof target.rating === 'number' && target.rating > 0
      ? ` notée ${target.rating.toFixed(1)}/10`
      : '';

  const promptText = `Œuvre de genre ${genreText}${countryText}, ${yearText}${ratingText}, issue de ${
    target.isWatched ? 'ton historique personnel Tfarrej' : 'ta sélection ciné'
  }. Quelle œuvre correspond à ces repères vérifiés ?`;

  const workKey = `${target.mediaType}:${normalizeCineMindHash(target.title)}`;
  const expressionHash = `meta:${workKey}:${cycleNumber}`;
  const watchedMemory: WatchedWorkMemory | undefined = target.isWatched
    ? findWatchedWorkMemory(userProfile, target.title, target.mediaType) || {
        title: target.title,
        mediaType: target.mediaType,
        year: target.year ?? undefined,
        rating: target.rating,
        country: target.country,
        genres: target.genres,
      }
    : undefined;

  return {
    id: `cinemind_cycle_${cycleNumber}_${Date.now()}`,
    cycleNumber,
    triggerCapsuleId,
    createdAt: Date.now(),
    mode: 'metadata_clue',
    promptText,
    answerTitle: target.title,
    answerMediaType: target.mediaType,
    answerYear: target.year ?? null,
    posterUrl: target.posterUrl ?? null,
    character: null,
    context: `Défi alternatif généré à partir des métadonnées vérifiées de « ${target.title} »${
      target.year ? ` (${target.year})` : ''
    }${target.genres?.length ? ` • ${target.genres.slice(0, 2).join(', ')}` : ''}.`,
    sourceLabel: 'Métadonnées Tfarrej vérifiées',
    sourceUrl: null,
    options,
    correctOptionId: correctOption.id,
    showMediaTypeHint: allSameType,
    difficulty,
    pointsValue: CINEMIND_POINTS_BY_DIFFICULTY[difficulty],
    isFromWatchedHistory: target.isWatched,
    watchedMemory,
    workKey,
    expressionHash,
  };
}

export function attachCineMindSimilarSuggestion(
  state: CineMindState,
  challengeId: string,
  suggestion: SimilarUnseenSuggestion
): CineMindState {
  if (!state.activeChallenge || state.activeChallenge.id !== challengeId) {
    return state;
  }
  return {
    ...state,
    activeChallenge: {
      ...state.activeChallenge,
      similarSuggestion: suggestion,
    },
    updatedAt: Date.now(),
  };
}

export function loadLocalCineMindState(): CineMindState {
  if (typeof window === 'undefined') return createEmptyCineMindState();
  try {
    const raw = localStorage.getItem(CINEMIND_STORAGE_KEY);
    if (!raw) return createEmptyCineMindState();
    const parsed = JSON.parse(raw);
    return {
      ...createEmptyCineMindState(),
      ...parsed,
      recentResults: Array.isArray(parsed?.recentResults) ? parsed.recentResults : [],
      processedCapsuleIds: Array.isArray(parsed?.processedCapsuleIds) ? parsed.processedCapsuleIds : [],
      usedExpressionHashes: Array.isArray(parsed?.usedExpressionHashes) ? parsed.usedExpressionHashes : [],
      usedWorkKeys: Array.isArray(parsed?.usedWorkKeys) ? parsed.usedWorkKeys : [],
      history: Array.isArray(parsed?.history) ? parsed.history : [],
    };
  } catch {
    return createEmptyCineMindState();
  }
}

export function saveLocalCineMindState(state: CineMindState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CINEMIND_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function mergeCineMindStates(
  local?: CineMindState | null,
  remote?: CineMindState | null
): CineMindState {
  if (!local && !remote) return createEmptyCineMindState();
  if (!local) return { ...createEmptyCineMindState(), ...remote };
  if (!remote) return { ...createEmptyCineMindState(), ...local };

  const primary = (remote.updatedAt || 0) >= (local.updatedAt || 0) ? remote : local;
  const secondary = primary === remote ? local : remote;

  const historyMap = new Map<number, CineMindHistoryEntry>();
  for (const h of [...(secondary.history || []), ...(primary.history || [])]) {
    if (!h?.id) continue;
    const existing = historyMap.get(h.cycleNumber);
    if (!existing || (h.answeredAt || 0) >= (existing.answeredAt || 0)) {
      historyMap.set(h.cycleNumber, h);
    }
  }
  const mergedHistory = Array.from(historyMap.values())
    .sort((a, b) => (b.answeredAt || 0) - (a.answeredAt || 0))
    .slice(0, 80);

  const mergedProcessedIds = Array.from(
    new Set([...(secondary.processedCapsuleIds || []), ...(primary.processedCapsuleIds || [])])
  ).slice(-150);

  const mergedUsedHashes = Array.from(
    new Set([
      ...(secondary.usedExpressionHashes || []),
      ...(primary.usedExpressionHashes || []),
      ...mergedHistory.map((h) => h.expressionHash).filter(Boolean),
    ])
  ).slice(-250);

  const mergedUsedWorks = Array.from(
    new Set([
      ...(secondary.usedWorkKeys || []),
      ...(primary.usedWorkKeys || []),
      ...mergedHistory.map((h) => h.workKey).filter(Boolean),
    ])
  ).slice(-250);

  const answeredFromHistory = mergedHistory.length;
  const correctFromHistory = mergedHistory.filter((h) => h.isCorrect).length;
  const pointsFromHistory = mergedHistory.reduce((acc, h) => acc + (h.pointsEarned || 0), 0);

  const totalAnswered = Math.max(primary.totalAnswered || 0, secondary.totalAnswered || 0, answeredFromHistory);
  const totalCorrect = Math.max(primary.totalCorrect || 0, secondary.totalCorrect || 0, correctFromHistory);
  const totalPoints = Math.max(primary.totalPoints || 0, secondary.totalPoints || 0, pointsFromHistory);
  const cyclesCompletedCount = Math.max(
    primary.cyclesCompletedCount || 0,
    secondary.cyclesCompletedCount || 0,
    mergedHistory.reduce((maxC, h) => Math.max(maxC, h.cycleNumber || 0), 0)
  );

  // Résoudre activeChallenge / pendingTrigger sans réouvrir un défi déjà archivé
  let activeChallenge = primary.activeChallenge || null;
  if (!activeChallenge && secondary.activeChallenge) {
    const secCh = secondary.activeChallenge;
    const alreadyArchived = mergedHistory.some(
      (h) => h.id === secCh.id || h.cycleNumber === secCh.cycleNumber
    );
    if (!alreadyArchived) {
      activeChallenge = secCh;
    }
  } else if (primary.activeChallenge && secondary.activeChallenge && primary.activeChallenge.id === secondary.activeChallenge.id) {
    activeChallenge = secondary.activeChallenge.answeredAt && !primary.activeChallenge.answeredAt
      ? secondary.activeChallenge
      : primary.activeChallenge;
  }

  let pendingTrigger = primary.pendingTrigger || null;
  if (!pendingTrigger && !activeChallenge && secondary.pendingTrigger) {
    const secTrig = secondary.pendingTrigger;
    const alreadyDone = mergedHistory.some((h) => h.cycleNumber === secTrig.cycleNumber);
    if (!alreadyDone) {
      pendingTrigger = secTrig;
    }
  }
  if (activeChallenge && pendingTrigger && pendingTrigger.cycleNumber <= activeChallenge.cycleNumber) {
    pendingTrigger = null;
  }

  const recentResults =
    mergedHistory.length > 0
      ? [...mergedHistory]
          .sort((a, b) => (a.answeredAt || 0) - (b.answeredAt || 0))
          .slice(-12)
          .map((h) => Boolean(h.isCorrect))
      : primary.recentResults || [];

  return {
    ...createEmptyCineMindState(),
    ...primary,
    cyclesCompletedCount,
    totalPoints,
    totalAnswered,
    totalCorrect,
    recentResults,
    processedCapsuleIds: mergedProcessedIds,
    usedExpressionHashes: mergedUsedHashes,
    usedWorkKeys: mergedUsedWorks,
    pendingTrigger,
    activeChallenge,
    history: mergedHistory,
    updatedAt: Math.max(primary.updatedAt || 0, secondary.updatedAt || 0),
  };
}
