import type { UserProfile } from '@/lib/firebase/firestore';
import type {
  CapsuleSpecialKind,
  SpecialCapsuleContext,
  CompletedCapsuleRecord,
} from '@/lib/5amem/capsule-types';
import { WORLD_DISH_CATALOG } from '@/lib/5amem/world-dishes';
import { findWatchedWorkMemory } from '@/lib/5amem/tfarrej-memory';

/** Cadences configurées : 1 fois toutes les 6 capsules (Ciné) et toutes les 11 capsules (Culinaire) */
export const CINE_CADENCE = 6;
export const DISH_CADENCE = 11;

const EXACT_GENERIC_ITEMS = new Set([
  'eau',
  'eau minerale',
  'water',
  'cafe',
  'coffee',
  'cappuccino',
  'capucin',
  'espresso',
  'expresso',
  'latte',
  'macchiato',
  'direct',
  'allonge',
  'noisette',
  'the',
  'tea',
  'tisane',
  'jus',
  'juice',
  'citronnade',
  'limonade',
  'soda',
  'coca',
  'coca cola',
  'pepsi',
  'sprite',
  'fanta',
  'boga',
  'schweppes',
  'boisson',
  'drink',
  'ice tea',
  'milkshake',
  'smoothie',
  'cocktail',
  'mojito',
  'frites',
  'fries',
  'pain',
  'bread',
  'salade',
  'salad',
  'decouverte gourmande',
  'rien',
  'aucun',
  'none',
  'n/a',
  'na',
  'test',
  'autre',
  'divers',
  'menu',
  'formule',
  'plat',
  'plat du jour',
  'specialite',
  'dessert',
  'gateau',
  'glace',
  'crepe',
  'gaufre',
  'waffle',
  'chicha',
  'hookah',
  'narguile',
]);

const GENERIC_DRINK_PREFIXES = [
  'eau ',
  'cafe ',
  'coffee ',
  'cappuccino ',
  'espresso ',
  'expresso ',
  'latte ',
  'the ',
  'tea ',
  'jus ',
  'juice ',
  'citronnade ',
  'limonade ',
  'mojito ',
  'cocktail ',
  'milkshake ',
  'smoothie ',
  'ice tea ',
  'chicha ',
];

const TEST_MOVIE_PATTERNS = [
  /^test\s*\d*$/i,
  /^demo$/i,
  /^essai$/i,
  /^sample$/i,
  /^fake$/i,
  /^fixture$/i,
  /^aaaa+$/i,
];

function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isIgnorableMovieTitle(title: string): boolean {
  const cleaned = normalizeKey(title);
  if (cleaned.length < 2) return true;
  return TEST_MOVIE_PATTERNS.some((rx) => rx.test(cleaned)) || /\btest\b/.test(cleaned);
}

function isGenericOrDrinkDish(dish: string): boolean {
  const norm = normalizeKey(dish);
  if (norm.length < 3 || norm.length > 65) return true;
  if (!/[\p{L}]{3}/u.test(norm)) return true;
  if (EXACT_GENERIC_ITEMS.has(norm)) return true;
  if (GENERIC_DRINK_PREFIXES.some((prefix) => norm.startsWith(prefix))) return true;
  if (/^\d+$/.test(norm)) return true;
  return false;
}

function pickFromList<T>(items: T[], randomFn: () => number): T | undefined {
  if (items.length === 0) return undefined;
  const idx = Math.floor(randomFn() * items.length);
  return items[Math.min(Math.max(idx, 0), items.length - 1)];
}

/** Extrait la liste dédupliquée des films déjà vus dans Tfarrej (lecture seule). */
export function extractSeenMovieTitles(userProfile?: UserProfile | null): string[] {
  if (!userProfile) return [];
  const seenMap = new Map<string, string>();

  if (Array.isArray(userProfile.seenMoviesData)) {
    for (const item of userProfile.seenMoviesData) {
      const title = typeof item?.title === 'string' ? item.title.trim() : '';
      if (!title || isIgnorableMovieTitle(title)) continue;
      const key = normalizeKey(title);
      if (!seenMap.has(key)) seenMap.set(key, title);
    }
  }

  if (Array.isArray(userProfile.seenMovieTitles)) {
    for (const rawTitle of userProfile.seenMovieTitles) {
      const title = typeof rawTitle === 'string' ? rawTitle.trim() : '';
      if (!title || isIgnorableMovieTitle(title)) continue;
      const key = normalizeKey(title);
      if (!seenMap.has(key)) seenMap.set(key, title);
    }
  }

  return Array.from(seenMap.values());
}

/** Extrait la liste dédupliquée des séries déjà vues dans Tfarrej (lecture seule). */
export function extractSeenSeriesTitles(userProfile?: UserProfile | null): string[] {
  if (!userProfile) return [];
  const seenMap = new Map<string, string>();

  if (Array.isArray(userProfile.seenSeriesData)) {
    for (const item of userProfile.seenSeriesData) {
      const title = typeof item?.title === 'string' ? item.title.trim() : '';
      if (!title || isIgnorableMovieTitle(title)) continue;
      const key = normalizeKey(title);
      if (!seenMap.has(key)) seenMap.set(key, title);
    }
  }

  if (Array.isArray(userProfile.seenSeriesTitles)) {
    for (const rawTitle of userProfile.seenSeriesTitles) {
      const title = typeof rawTitle === 'string' ? rawTitle.trim() : '';
      if (!title || isIgnorableMovieTitle(title)) continue;
      const key = normalizeKey(title);
      if (!seenMap.has(key)) seenMap.set(key, title);
    }
  }

  return Array.from(seenMap.values());
}

const HOME_COUNTRY_TUNISIA_KEYS = new Set([
  'tunisie',
  'tunisia',
  'tn',
  'tounes',
  'tunis',
  'tunisian',
  'tunisien',
  'tunisienne',
  'republic of tunisia',
  'republique tunisienne',
]);

function isHomeCountryTunisia(raw: string): boolean {
  const norm = normalizeKey(raw);
  if (!norm) return false;
  if (HOME_COUNTRY_TUNISIA_KEYS.has(norm)) return true;
  if (raw.includes('تونس')) return true;
  return /\btunisi(?:e|a|an|en|enne)\b/.test(norm);
}

/**
 * Extrait les pays visités synchronisés depuis « Passeport Momenty »
 * (momentyPassportCountries, visitedCountries ou visit.country en lecture seule).
 * Exclut systématiquement la Tunisie (pays de résidence des utilisateurs).
 */
export function extractVisitedCountries(userProfile?: UserProfile | null): string[] {
  if (!userProfile) return [];
  const countryMap = new Map<string, string>();

  const registerCountry = (raw: unknown) => {
    const val =
      typeof raw === 'string'
        ? raw.trim()
        : raw && typeof raw === 'object'
          ? String((raw as any).name || (raw as any).country || '').trim()
          : '';
    if (val.length < 2 || val.length > 50) return;
    if (isIgnorableMovieTitle(val)) return;
    if (isHomeCountryTunisia(val)) return;
    const key = normalizeKey(val);
    if (key && !countryMap.has(key)) countryMap.set(key, val);
  };

  if (Array.isArray(userProfile.momentyPassportCountries)) {
    userProfile.momentyPassportCountries.forEach(registerCountry);
  }
  if (Array.isArray(userProfile.visitedCountries)) {
    userProfile.visitedCountries.forEach(registerCountry);
  }
  if (Array.isArray(userProfile.visits)) {
    for (const visit of userProfile.visits) {
      if (visit?.country) registerCountry(visit.country);
    }
  }

  return Array.from(countryMap.values());
}

export interface ExtractedDishCandidate {
  dishName: string;
  placeName?: string;
  count: number;
}

/** Extrait les plats/spécialités distincts des visites Khrouj en filtrant boissons et génériques (lecture seule). */
export function extractInterestingDishes(
  userProfile?: UserProfile | null
): ExtractedDishCandidate[] {
  if (!userProfile || !Array.isArray(userProfile.visits)) return [];

  const counts = new Map<string, ExtractedDishCandidate>();

  for (const visit of userProfile.visits) {
    const rawValues = [visit?.orderedItem, visit?.dishName];
    for (const raw of rawValues) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      const parts = raw
        .split(/[,;\n+/&]+/)
        .map((p) => p.trim())
        .filter(Boolean);

      for (const part of parts) {
        if (isGenericOrDrinkDish(part)) continue;
        const key = normalizeKey(part);
        const existing = counts.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          counts.set(key, {
            dishName: part,
            placeName: typeof visit?.placeName === 'string' ? visit.placeName.trim() : undefined,
            count: 1,
          });
        }
      }
    }
  }

  // Privilégier les plats rares / insolites (moins fréquents en premier)
  return Array.from(counts.values()).sort((a, b) => a.count - b.count);
}

/**
 * Détermine si la prochaine capsule à générer doit activer un thème spécial
 * (1x / 6 capsules pour Tfarrej Ciné-Climax, 1x / 11 capsules pour Plat insolite Khrouj ou Plat + Film à découvrir).
 */
export function selectSpecialCapsuleContext(params: {
  completedCapsules: CompletedCapsuleRecord[];
  userProfile?: UserProfile | null;
  randomFn?: () => number;
}): SpecialCapsuleContext | undefined {
  const { completedCapsules, userProfile, randomFn = Math.random } = params;
  const sortedCapsules = [...completedCapsules].sort(
    (a, b) => (b.completedAt || 0) - (a.completedAt || 0)
  );
  const capsuleNumber = sortedCapsules.length + 1;

  const isDishSlot = capsuleNumber % DISH_CADENCE === 0;
  const isCineSlot = capsuleNumber % CINE_CADENCE === 0;

  if (!isDishSlot && !isCineSlot) {
    return undefined;
  }

  const usedReferenceKeys = new Set<string>();
  const lastReferenceKey = sortedCapsules[0]?.specialReference
    ? normalizeKey(sortedCapsules[0].specialReference)
    : undefined;

  for (const cap of sortedCapsules) {
    if (cap.specialReference) {
      usedReferenceKeys.add(normalizeKey(cap.specialReference));
      for (const segment of cap.specialReference.split(/\s+[—–-]\s+/)) {
        const segNorm = normalizeKey(segment);
        if (segNorm.length >= 2) {
          usedReferenceKeys.add(segNorm);
        }
      }
    }
  }

  const seenMovies = extractSeenMovieTitles(userProfile);
  const seenSeries = extractSeenSeriesTitles(userProfile);
  const visitedCountries = extractVisitedCountries(userProfile);
  const allDishes = extractInterestingDishes(userProfile);

  // Priorité au slot culinaire toutes les 11 capsules (alterne plats du monde en général, plats Khrouj et Ciné-Plat)
  if (isDishSlot) {
    const pastCulinarySpecials = sortedCapsules.filter(
      (c) =>
        c.specialKind === 'user_dish' ||
        c.specialKind === 'general_dish' ||
        c.specialKind === 'movie_dish'
    );
    const lastCulinaryKind = pastCulinarySpecials[0]?.specialKind;
    const unusedDishes = allDishes.filter((d) => !usedReferenceKeys.has(normalizeKey(d.dishName)));
    const unusedWorldDishes = WORLD_DISH_CATALOG.filter(
      (d) => !usedReferenceKeys.has(normalizeKey(d.title))
    );
    const usedArray = sortedCapsules
      .map((c) => c.specialReference)
      .filter((v): v is string => Boolean(v))
      .slice(0, 50);

    // Permettre de parler de plats en général même hors Khrouj
    if (
      unusedWorldDishes.length > 0 &&
      (lastCulinaryKind === 'user_dish' || unusedDishes.length === 0 || lastCulinaryKind === 'movie_dish')
    ) {
      const chosenWorld =
        pickFromList(unusedWorldDishes, randomFn) || unusedWorldDishes[0];
      return {
        kind: 'general_dish',
        capsuleNumber,
        dishName: chosenWorld.title,
        countryName: chosenWorld.country,
        usedItemsToExclude: usedArray,
      };
    }

    if (unusedDishes.length > 0 && lastCulinaryKind !== 'user_dish') {
      const minCount = unusedDishes[0].count;
      const rarestPool = unusedDishes.filter((d) => d.count <= minCount + 1);
      const chosenDish = pickFromList(rarestPool, randomFn) || unusedDishes[0];

      return {
        kind: 'user_dish',
        capsuleNumber,
        dishName: chosenDish.dishName,
        placeName: chosenDish.placeName,
        usedItemsToExclude: usedArray,
      };
    }

    if (unusedWorldDishes.length > 0) {
      const chosenWorld =
        pickFromList(unusedWorldDishes, randomFn) || unusedWorldDishes[0];
      return {
        kind: 'general_dish',
        capsuleNumber,
        dishName: chosenWorld.title,
        countryName: chosenWorld.country,
        usedItemsToExclude: usedArray,
      };
    }

    return {
      kind: 'movie_dish',
      capsuleNumber,
      seenMoviesToExclude: seenMovies.slice(0, 120),
      usedItemsToExclude: usedArray,
    };
  }

  // Slot personnel & découvertes toutes les 6 capsules : Films, Séries, Pays visités, Plats du monde en général & Plats Khrouj
  const pickLeastRecentPoolItem = (items: string[]): string | undefined => {
    if (items.length === 0) return undefined;
    const unused = items.filter((t) => !usedReferenceKeys.has(normalizeKey(t)));
    if (unused.length === 0) return undefined;
    return pickFromList(unused, randomFn);
  };

  const unusedWorldDishes = WORLD_DISH_CATALOG.filter(
    (d) => !usedReferenceKeys.has(normalizeKey(d.title))
  );
  const unusedUserDishes = allDishes.filter(
    (d) => !usedReferenceKeys.has(normalizeKey(d.dishName))
  );
  const unusedMovies = seenMovies.filter((m) => !usedReferenceKeys.has(normalizeKey(m)));
  const unusedSeries = seenSeries.filter((s) => !usedReferenceKeys.has(normalizeKey(s)));
  const unusedCountries = visitedCountries.filter(
    (c) => !usedReferenceKeys.has(normalizeKey(c))
  );

  const rotationKinds: CapsuleSpecialKind[] = [
    'cine_climax',
    'general_dish',
    'serie_climax',
    'visited_country',
    'user_dish',
  ];

  const availableKinds = rotationKinds.filter((k) => {
    if (k === 'cine_climax') return unusedMovies.length > 0;
    if (k === 'serie_climax') return unusedSeries.length > 0;
    if (k === 'visited_country') return unusedCountries.length > 0;
    if (k === 'general_dish') return unusedWorldDishes.length > 0;
    if (k === 'user_dish') return unusedUserDishes.length > 0;
    return false;
  });

  if (availableKinds.length === 0) {
    return undefined;
  }

  // Trier par ancienneté (jamais joué en premier, puis joué il y a le plus longtemps)
  const sortedByRecency = [...availableKinds].sort((a, b) => {
    const idxA = sortedCapsules.findIndex((c) => c.specialKind === a);
    const idxB = sortedCapsules.findIndex((c) => c.specialKind === b);
    const scoreA = idxA === -1 ? Number.MAX_SAFE_INTEGER : idxA;
    const scoreB = idxB === -1 ? Number.MAX_SAFE_INTEGER : idxB;
    if (scoreA !== scoreB) return scoreB - scoreA;
    return rotationKinds.indexOf(a) - rotationKinds.indexOf(b);
  });

  const chosenKind = sortedByRecency[0];

  if (chosenKind === 'general_dish') {
    const chosenWorld =
      pickFromList(unusedWorldDishes, randomFn) || unusedWorldDishes[0];
    if (chosenWorld) {
      return {
        kind: 'general_dish',
        capsuleNumber,
        dishName: chosenWorld.title,
        countryName: chosenWorld.country,
      };
    }
  }

  if (chosenKind === 'serie_climax') {
    const chosenSeries = pickLeastRecentPoolItem(unusedSeries);
    if (chosenSeries) {
      return {
        kind: 'serie_climax',
        capsuleNumber,
        seriesTitle: chosenSeries,
        watchedMemory: findWatchedWorkMemory(userProfile, chosenSeries, 'tv'),
      };
    }
  }

  if (chosenKind === 'visited_country') {
    const chosenCountry = pickLeastRecentPoolItem(unusedCountries);
    if (chosenCountry) {
      return {
        kind: 'visited_country',
        capsuleNumber,
        countryName: chosenCountry,
      };
    }
  }

  if (chosenKind === 'user_dish') {
    const minCount = unusedUserDishes[0].count;
    const rarestPool = unusedUserDishes.filter((d) => d.count <= minCount + 1);
    const chosenDish = pickFromList(rarestPool, randomFn) || unusedUserDishes[0];
    if (chosenDish) {
      return {
        kind: 'user_dish',
        capsuleNumber,
        dishName: chosenDish.dishName,
        placeName: chosenDish.placeName,
      };
    }
  }

  // Fallback / cine_climax
  const chosenMovie = pickLeastRecentPoolItem(unusedMovies);
  if (!chosenMovie) return undefined;

  return {
    kind: 'cine_climax',
    capsuleNumber,
    movieTitle: chosenMovie,
    watchedMemory: findWatchedWorkMemory(userProfile, chosenMovie, 'movie'),
  };
}
