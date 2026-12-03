import type { UserProfile } from '@/lib/firebase/firestore';
import type {
  SpecialCapsuleContext,
  CompletedCapsuleRecord,
} from '@/lib/5amem/capsule-types';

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
  /^test$/i,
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

  // Priorité au slot culinaire toutes les 11 capsules (évite collision à 66)
  if (isDishSlot) {
    const pastCulinarySpecials = sortedCapsules.filter(
      (c) => c.specialKind === 'user_dish' || c.specialKind === 'movie_dish'
    );
    const lastCulinaryKind = pastCulinarySpecials[0]?.specialKind;
    const allDishes = extractInterestingDishes(userProfile);
    const unusedDishes = allDishes.filter((d) => !usedReferenceKeys.has(normalizeKey(d.dishName)));

    // Alternance entre plat réel de l'utilisateur et plat lié à un film à découvrir
    const shouldTryUserDish =
      unusedDishes.length > 0 &&
      (lastCulinaryKind !== 'user_dish');

    if (shouldTryUserDish) {
      // Prendre dans le tiers des plats les moins fréquents pour maximiser le côté insolite
      const minCount = unusedDishes[0].count;
      const rarestPool = unusedDishes.filter((d) => d.count <= minCount + 1);
      const chosenDish = pickFromList(rarestPool, randomFn) || unusedDishes[0];

      return {
        kind: 'user_dish',
        capsuleNumber,
        dishName: chosenDish.dishName,
        placeName: chosenDish.placeName,
        usedItemsToExclude: sortedCapsules
          .map((c) => c.specialReference)
          .filter((v): v is string => Boolean(v))
          .slice(0, 40),
      };
    }

    return {
      kind: 'movie_dish',
      capsuleNumber,
      seenMoviesToExclude: seenMovies.slice(0, 120),
      usedItemsToExclude: sortedCapsules
        .map((c) => c.specialReference)
        .filter((v): v is string => Boolean(v))
        .slice(0, 40),
    };
  }

  // Slot Ciné-Climax toutes les 6 capsules
  if (seenMovies.length === 0) {
    return undefined;
  }

  const unusedMovies = seenMovies.filter((title) => !usedReferenceKeys.has(normalizeKey(title)));
  const pool =
    unusedMovies.length > 0
      ? unusedMovies
      : seenMovies.filter((title) => normalizeKey(title) !== lastReferenceKey);

  const chosenMovie = pickFromList(pool.length > 0 ? pool : seenMovies, randomFn);
  if (!chosenMovie) return undefined;

  return {
    kind: 'cine_climax',
    capsuleNumber,
    movieTitle: chosenMovie,
  };
}
