'use client';

import type { MovieCollectionInfo, SeenMovie } from '@/lib/firebase/firestore';
import {
  convertLegacyCastEntryToCompact,
  findMovieReunions,
  normalizeMovieTitleKey,
  type CompactMovieCredits,
  type MovieMediaType,
  type MovieReunionResult,
} from '@/lib/tfarrej/movie-reunion-utils';

const COMPACT_CACHE_KEY_PREFIX = 'kolyoum_movie_credits_v2_';
const LEGACY_CACHE_KEY_PREFIX = 'kolyoum_tmdb_cast_';
const SEEDED_FLAG_PREFIX = 'kolyoum_movie_credits_seeded_v1_';

function readCompactCache(type: MovieMediaType): Record<string, CompactMovieCredits> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`${COMPACT_CACHE_KEY_PREFIX}${type}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCompactCache(type: MovieMediaType, map: Record<string, CompactMovieCredits>): void {
  if (typeof window === 'undefined') return;
  try {
    const keys = Object.keys(map);
    // Format ultra-léger (~120 octets/film) -> 1000 titres ≈ 120 Ko max
    if (keys.length > 1000) {
      const pruned: Record<string, CompactMovieCredits> = {};
      keys.slice(-1000).forEach((k) => {
        pruned[k] = map[k];
      });
      localStorage.setItem(`${COMPACT_CACHE_KEY_PREFIX}${type}`, JSON.stringify(pruned));
    } else {
      localStorage.setItem(`${COMPACT_CACHE_KEY_PREFIX}${type}`, JSON.stringify(map));
    }
  } catch {}
}

function readLegacyAsCompact(type: MovieMediaType): Record<string, CompactMovieCredits> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`${LEGACY_CACHE_KEY_PREFIX}${type}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const out: Record<string, CompactMovieCredits> = {};
    for (const [title, entry] of Object.entries(parsed || {})) {
      const compact = convertLegacyCastEntryToCompact(entry, title, type);
      if (compact) {
        out[normalizeMovieTitleKey(title)] = compact;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Verse une seule fois les crédits déjà présents dans le localStorage ADN Cinéphile
 * vers le cache partagé Firestore `movieCredits` (0 appel TMDB).
 */
export async function seedSharedCreditsFromLocalOnce(type: MovieMediaType): Promise<number> {
  if (typeof window === 'undefined') return 0;
  const flagKey = `${SEEDED_FLAG_PREFIX}${type}`;
  if (localStorage.getItem(flagKey) === '1') return 0;

  const legacyMap = readLegacyAsCompact(type);
  const entries = Object.values(legacyMap);
  if (entries.length === 0) {
    localStorage.setItem(flagKey, '1');
    return 0;
  }

  // Fusionner aussi immédiatement dans le cache compact local
  const compactCache = readCompactCache(type);
  writeCompactCache(type, { ...legacyMap, ...compactCache });

  try {
    const res = await fetch('/api/movie-credits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'seed_from_local', type, entries: entries.slice(0, 250) }),
    });
    if (res.ok) {
      const data = await res.json();
      localStorage.setItem(flagKey, '1');
      return Number(data?.seeded) || 0;
    }
  } catch {}
  return 0;
}

/**
 * Charge en lecture seule les crédits compacts déjà indexés pour une liste d'œuvres vues
 * (cache local -> cache Firestore partagé, 0 appel TMDB).
 */
export async function loadIndexedCreditsForSeenItems(
  type: MovieMediaType,
  seenItems: SeenMovie[]
): Promise<{
  creditsByTitle: Record<string, CompactMovieCredits>;
  creditsByTmdbId: Record<number, CompactMovieCredits>;
  missingItems: SeenMovie[];
}> {
  const legacy = readLegacyAsCompact(type);
  const localCompact = readCompactCache(type);
  const creditsByTitle: Record<string, CompactMovieCredits> = { ...legacy, ...localCompact };
  const creditsByTmdbId: Record<number, CompactMovieCredits> = {};

  for (const c of Object.values(creditsByTitle)) {
    if (c?.tmdbId) creditsByTmdbId[c.tmdbId] = c;
  }

  const missingLocally: Array<{ title: string }> = [];
  const seenMissingNorms = new Set<string>();
  for (const item of seenItems || []) {
    if (!item?.title) continue;
    const norm = normalizeMovieTitleKey(item.title);
    if (!norm || creditsByTitle[norm] || seenMissingNorms.has(norm)) continue;
    seenMissingNorms.add(norm);
    missingLocally.push({ title: item.title });
  }

  if (missingLocally.length > 0) {
    try {
      const res = await fetch('/api/movie-credits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'batch_get',
          type,
          items: missingLocally.slice(0, 500),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const remoteByTitle: Record<string, CompactMovieCredits> = data?.creditsByTitle || {};
        if (Object.keys(remoteByTitle).length > 0) {
          Object.assign(creditsByTitle, remoteByTitle);
          Object.assign(creditsByTmdbId, data?.creditsByTmdbId || {});
          writeCompactCache(type, { ...localCompact, ...remoteByTitle });
        }
      }
    } catch {}
  }

  const missingItems = (seenItems || []).filter((item) => {
    const norm = normalizeMovieTitleKey(item?.title);
    return Boolean(norm && !creditsByTitle[norm]);
  });

  return { creditsByTitle, creditsByTmdbId, missingItems };
}

/**
 * Indexe un petit lot d'anciens films non encore présents dans `movieCredits`
 * (strictement plafonné à 12 titres par appel, sans jamais modifier `users/{uid}`).
 */
export async function backfillMissingCreditsBatch(
  type: MovieMediaType,
  items: SeenMovie[],
  limit = 10
): Promise<{ fetched: number; skipped: number; failed: number }> {
  const safeLimit = Math.max(1, Math.min(12, limit));
  const payload = items
    .filter((i) => i?.title)
    .slice(0, safeLimit)
    .map((i) => ({
      title: i.title,
      year: i.year ?? null,
    }));

  if (payload.length === 0) {
    return { fetched: 0, skipped: 0, failed: 0 };
  }

  try {
    const res = await fetch('/api/movie-credits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'backfill', type, items: payload }),
    });
    if (!res.ok) return { fetched: 0, skipped: 0, failed: payload.length };
    const data = await res.json();
    const added: Record<string, CompactMovieCredits> = data?.creditsByTitle || {};
    if (Object.keys(added).length > 0) {
      const current = readCompactCache(type);
      writeCompactCache(type, { ...current, ...added });
    }
    return {
      fetched: Number(data?.fetched) || 0,
      skipped: Number(data?.skipped) || 0,
      failed: Number(data?.failed) || 0,
    };
  } catch {
    return { fetched: 0, skipped: 0, failed: payload.length };
  }
}

/**
 * Déclenché en arrière-plan APRÈS l'enregistrement d'un film/série vu (100% lecture seule sur Tfarrej).
 * - Fait 0 appel TMDB si déjà en cache local/Firestore, sinon 1 appel (2 max si tmdbId absent).
 * - Émet `kolyoum_movie_reunion` si au moins une retrouvaille est trouvée.
 */
export async function checkMovieReunionsAfterSeen(params: {
  title: string;
  type: MovieMediaType;
  tmdbId?: number | string | null;
  year?: number | null;
  country?: string | null;
  collection?: MovieCollectionInfo | null;
  viewedAt?: number;
  seenItems: SeenMovie[];
}): Promise<MovieReunionResult | null> {
  if (typeof window === 'undefined' || !params.title?.trim()) return null;

  const { title, type, year, country, collection, viewedAt, seenItems } = params;
  const numericTmdbId =
    typeof params.tmdbId === 'number' && Number.isFinite(params.tmdbId)
      ? params.tmdbId
      : typeof params.tmdbId === 'string' && /^\d+$/.test(params.tmdbId)
        ? Number(params.tmdbId)
        : undefined;

  const normTitle = normalizeMovieTitleKey(title);
  // 1. Seed silencieux des crédits déjà présents localement (0 appel TMDB)
  seedSharedCreditsFromLocalOnce(type).catch(() => {});

  // 2. Crédits du film ajouté (local -> Firestore -> TMDB 1 appel max si tmdbId connu)
  const localCompact = readCompactCache(type);
  const legacyMap = readLegacyAsCompact(type);
  let targetCredits: CompactMovieCredits | null = localCompact[normTitle] || legacyMap[normTitle] || null;

  if (!targetCredits) {
    try {
      const res = await fetch('/api/movie-credits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'lookup',
          type,
          title,
          tmdbId: numericTmdbId,
          year: year ?? null,
          allowTmdbFetch: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.credits && !data.credits.notFound) {
          targetCredits = data.credits as CompactMovieCredits;
          writeCompactCache(type, { ...localCompact, [normTitle]: targetCredits });
        }
      }
    } catch {}
  }

  // 3. Crédits de l'historique existant (0 appel TMDB — lecture pure cache local + Firestore)
  const { creditsByTitle, creditsByTmdbId } = await loadIndexedCreditsForSeenItems(
    type,
    seenItems
  );

  // 4. Calcul pur en lecture seule des retrouvailles
  const result = findMovieReunions({
    targetTitle: title,
    targetType: type,
    targetTmdbId: numericTmdbId,
    targetCountry: country,
    targetCollection: collection,
    targetViewedAt: viewedAt,
    targetCredits,
    seenItems,
    creditsByTitle,
    creditsByTmdbId,
  });

  if (result.matches.length > 0) {
    window.dispatchEvent(new CustomEvent('kolyoum_movie_reunion', { detail: result }));
  }

  return result;
}
