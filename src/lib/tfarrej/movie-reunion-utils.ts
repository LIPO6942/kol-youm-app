import type { MovieCollectionInfo, SeenMovie } from '@/lib/firebase/firestore';

export type MovieMediaType = 'movie' | 'tv';

export interface CompactPersonRef {
  id: number;
  name: string;
  order?: number;
}

export interface CompactMovieCredits {
  tmdbId?: number;
  type: MovieMediaType;
  title: string;
  originalTitle?: string;
  year?: number | null;
  countryCode?: string;
  director?: CompactPersonRef;
  topCast: CompactPersonRef[];
  writer?: CompactPersonRef;
  composer?: CompactPersonRef;
  notFound?: boolean;
  updatedAt?: number;
}

export type MovieReunionRole =
  | 'director'
  | 'actor'
  | 'writer'
  | 'composer'
  | 'saga'
  | 'country';

export interface MovieReunionMatch {
  role: MovieReunionRole;
  label: string;
  personName: string;
  personId?: number;
  previousTitle: string;
  previousViewedAt?: number;
  previousDateLabel: string;
  isEarlierThanTarget: boolean;
}

export interface MovieReunionResult {
  addedTitle: string;
  mediaType: MovieMediaType;
  matches: MovieReunionMatch[];
  checkedAt: number;
  indexedHistoryCount: number;
  totalHistoryCount: number;
  missingHistoryCount: number;
}

/**
 * Normalise un titre de film/série pour le matching tolérant aux accents,
 * années entre parenthèses et suffixes [VF]/[VOSTFR].
 */
export function normalizeMovieTitleKey(title?: string | null): string {
  return String(title || '')
    .toLowerCase()
    .trim()
    .replace(/\s*\(\d{4}\)\s*$/, '')
    .replace(/\s*[\[\(][A-Z]{2,6}[\]\)]\s*$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function normalizePersonNameKey(name?: string | null): string {
  return String(name || '')
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function buildCreditsDocId(type: MovieMediaType, tmdbId: number): string {
  return `${type}_${tmdbId}`;
}

export function buildTitleAliasDocId(type: MovieMediaType, title: string): string {
  return `${type}_${normalizeMovieTitleKey(title)}`;
}

export function buildLocalSeedDocId(type: MovieMediaType, title: string): string {
  return `${type}_title_${normalizeMovieTitleKey(title)}`;
}

/**
 * Détecte les dates synthétiques créées par Tfarrej lorsqu'on ne renseigne que l'année
 * (ex. 1er juin minuit ou 1er juillet midi pile).
 */
export function isApproximateViewingDate(ts?: number): boolean {
  if (!ts || !Number.isFinite(ts)) return false;
  const d = new Date(ts);
  const month = d.getMonth(); // 0-indexed: 0 = janv., 5 = juin, 6 = juil.
  const day = d.getDate();
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const seconds = d.getSeconds();
  const isRoundHour = (hours === 0 || hours === 12) && minutes === 0 && seconds === 0;
  return isRoundHour && day === 1 && (month === 0 || month === 5 || month === 6);
}

export function formatReunionViewingDate(ts?: number): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return 'date non précisée';
  const d = new Date(ts);
  if (isApproximateViewingDate(ts)) {
    return `vers ${d.getFullYear()}`;
  }
  return `le ${d.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`;
}

/**
 * Convertit une entrée existante du cache localStorage ADN Cinéphile (`kolyoum_tmdb_cast_*`)
 * vers le format compact partagé (sans photos ni personnages), avec 0 appel TMDB.
 */
export function convertLegacyCastEntryToCompact(
  entry: any,
  title: string,
  type: MovieMediaType
): CompactMovieCredits | null {
  if (!entry || typeof entry !== 'object') return null;
  const norm = normalizeMovieTitleKey(title || entry.title);
  if (!norm) return null;

  const director =
    entry.director && entry.director.id && entry.director.name
      ? {
          id: Number(entry.director.id),
          name: String(entry.director.name).trim(),
        }
      : undefined;

  const topCast: CompactPersonRef[] = Array.isArray(entry.cast)
    ? entry.cast
        .filter((c: any) => c && c.id && c.name)
        .slice(0, 5)
        .map((c: any, idx: number) => ({
          id: Number(c.id),
          name: String(c.name).trim(),
          order: typeof c.order === 'number' ? c.order : idx,
        }))
    : [];

  if (!director && topCast.length === 0) return null;

  return {
    type,
    title: String(entry.title || title).trim(),
    countryCode: typeof entry.countryCode === 'string' ? entry.countryCode.toUpperCase() : undefined,
    director,
    topCast,
    updatedAt: Date.now(),
  };
}

function peopleMatch(a?: CompactPersonRef, b?: CompactPersonRef): boolean {
  if (!a || !b) return false;
  if (a.id && b.id && a.id === b.id) return true;
  const na = normalizePersonNameKey(a.name);
  const nb = normalizePersonNameKey(b.name);
  return Boolean(na && nb && na === nb);
}

function personKey(p: CompactPersonRef): string {
  return p.id ? `id:${p.id}` : `n:${normalizePersonNameKey(p.name)}`;
}

function resolveCountryLabel(codeOrName?: string | null): string | null {
  if (!codeOrName || typeof codeOrName !== 'string') return null;
  const clean = codeOrName.trim();
  if (!clean || clean.toLowerCase() === 'inconnu') return null;
  if (clean.length === 2 && /^[a-zA-Z]{2}$/.test(clean)) {
    try {
      const display = new Intl.DisplayNames(['fr'], { type: 'region' });
      const label = display.of(clean.toUpperCase());
      if (label) return label;
    } catch {}
  }
  return clean;
}

/**
 * Calcule en lecture seule les dernières « retrouvailles » cinéma/séries lors de l'ajout d'une œuvre vue.
 * Ne modifie jamais `seenItems`, les dates de visionnage ni la watchlist.
 */
export function findMovieReunions(params: {
  targetTitle: string;
  targetType: MovieMediaType;
  targetTmdbId?: number;
  targetCountry?: string | null;
  targetCollection?: MovieCollectionInfo | null;
  targetViewedAt?: number;
  targetCredits?: CompactMovieCredits | null;
  seenItems: SeenMovie[];
  creditsByTitle: Record<string, CompactMovieCredits>;
  creditsByTmdbId?: Record<number, CompactMovieCredits>;
}): MovieReunionResult {
  const {
    targetTitle,
    targetType,
    targetTmdbId,
    targetCountry,
    targetCollection,
    targetViewedAt,
    targetCredits,
    seenItems,
    creditsByTitle,
    creditsByTmdbId = {},
  } = params;

  const targetNorm = normalizeMovieTitleKey(targetTitle);
  const effectiveTargetTmdbId = targetTmdbId || targetCredits?.tmdbId;
  const effectiveTargetCountry = targetCountry || targetCredits?.countryCode || null;
  const refTs = targetViewedAt && Number.isFinite(targetViewedAt) ? targetViewedAt : Date.now();

  // Filtrer en lecture seule en excluant uniquement l'œuvre que l'on vient d'ajouter
  const others = (Array.isArray(seenItems) ? seenItems : []).filter((item) => {
    if (!item?.title) return false;
    const itemNorm = normalizeMovieTitleKey(item.title);
    if (!itemNorm) return false;
    if (itemNorm === targetNorm) return false;
    return true;
  });

  // Lookup helper (indexé par titre normalisé ou tmdbId éventuel)
  const getCreditsForItem = (item: SeenMovie): CompactMovieCredits | null => {
    const key = normalizeMovieTitleKey(item.title);
    const byTitle = creditsByTitle[key];
    if (byTitle && !byTitle.notFound) return byTitle;
    const possibleId = (item as any)?.tmdbId;
    if (typeof possibleId === 'number' && creditsByTmdbId[possibleId] && !creditsByTmdbId[possibleId].notFound) {
      return creditsByTmdbId[possibleId];
    }
    return null;
  };

  let indexedHistoryCount = 0;
  for (const item of others) {
    if (getCreditsForItem(item)) indexedHistoryCount++;
  }

  // Trier les autres œuvres : d'abord celles vues <= refTs (les plus récentes en premier),
  // puis si aucune antérieure, celles vues après refTs (les plus récentes en premier).
  const getItemSortTs = (item: SeenMovie): number =>
    typeof item.viewedAt === 'number' && item.viewedAt > 0 ? item.viewedAt : 0;

  const earlierItems = others
    .filter((i) => getItemSortTs(i) > 0 && getItemSortTs(i) <= refTs)
    .sort((a, b) => getItemSortTs(b) - getItemSortTs(a));

  const laterItems = others
    .filter((i) => getItemSortTs(i) > refTs)
    .sort((a, b) => getItemSortTs(b) - getItemSortTs(a));

  const undatedItems = others.filter((i) => getItemSortTs(i) === 0);

  const findMostRecentMatching = (
    predicate: (item: SeenMovie, credits: CompactMovieCredits | null) => boolean
  ): { item: SeenMovie; isEarlier: boolean } | null => {
    for (const item of earlierItems) {
      if (effectiveTargetTmdbId && getCreditsForItem(item)?.tmdbId === effectiveTargetTmdbId) continue;
      if (predicate(item, getCreditsForItem(item))) {
        return { item, isEarlier: true };
      }
    }
    for (const item of laterItems) {
      if (effectiveTargetTmdbId && getCreditsForItem(item)?.tmdbId === effectiveTargetTmdbId) continue;
      if (predicate(item, getCreditsForItem(item))) {
        return { item, isEarlier: false };
      }
    }
    for (const item of undatedItems) {
      if (effectiveTargetTmdbId && getCreditsForItem(item)?.tmdbId === effectiveTargetTmdbId) continue;
      if (predicate(item, getCreditsForItem(item))) {
        return { item, isEarlier: false };
      }
    }
    return null;
  };

  const matches: MovieReunionMatch[] = [];
  const usedPeopleKeys = new Set<string>();

  const pushMatch = (
    role: MovieReunionRole,
    label: string,
    personName: string,
    found: { item: SeenMovie; isEarlier: boolean },
    personId?: number
  ) => {
    matches.push({
      role,
      label,
      personName,
      personId,
      previousTitle: found.item.title,
      previousViewedAt: found.item.viewedAt,
      previousDateLabel: formatReunionViewingDate(found.item.viewedAt),
      isEarlierThanTarget: found.isEarlier,
    });
  };

  // 1. Réalisateur / Créateur
  if (targetCredits?.director) {
    const dir = targetCredits.director;
    const found = findMostRecentMatching((_, c) => {
      if (!c) return false;
      return peopleMatch(dir, c.director);
    });
    if (found) {
      usedPeopleKeys.add(personKey(dir));
      pushMatch(
        'director',
        targetType === 'tv' ? 'Créateur / Réal.' : 'Réalisateur',
        dir.name,
        found,
        dir.id
      );
    }
  }

  // 2. Acteurs principaux (top 5, max 2 retrouvailles affichées)
  if (Array.isArray(targetCredits?.topCast)) {
    const sortedCast = [...targetCredits.topCast]
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
      .slice(0, 5);
    let actorMatchesCount = 0;

    for (const actor of sortedCast) {
      if (actorMatchesCount >= 2) break;
      const pKey = personKey(actor);
      if (usedPeopleKeys.has(pKey)) continue;
      const found = findMostRecentMatching((_, c) => {
        if (!c || !Array.isArray(c.topCast)) return false;
        return c.topCast.some((otherActor) => peopleMatch(actor, otherActor));
      });
      if (found) {
        usedPeopleKeys.add(pKey);
        actorMatchesCount++;
        pushMatch(
          'actor',
          actorMatchesCount === 1 ? 'Acteur principal' : 'Au casting',
          actor.name,
          found,
          actor.id
        );
      }
    }
  }

  // 3. Scénariste (si présent et pas déjà affiché)
  if (targetCredits?.writer && matches.length < 4) {
    const writer = targetCredits.writer;
    const wKey = personKey(writer);
    if (!usedPeopleKeys.has(wKey)) {
      const found = findMostRecentMatching((_, c) =>
        Boolean(c && (peopleMatch(writer, c.writer) || peopleMatch(writer, c.director)))
      );
      if (found) {
        usedPeopleKeys.add(wKey);
        pushMatch('writer', 'Scénario', writer.name, found, writer.id);
      }
    }
  }

  // 4. Compositeur (si présent et pas déjà affiché)
  if (targetCredits?.composer && matches.length < 4) {
    const composer = targetCredits.composer;
    const cKey = personKey(composer);
    if (!usedPeopleKeys.has(cKey)) {
      const found = findMostRecentMatching((_, c) => Boolean(c && peopleMatch(composer, c.composer)));
      if (found) {
        usedPeopleKeys.add(cKey);
        pushMatch('composer', 'Musique', composer.name, found, composer.id);
      }
    }
  }

  // 5. Saga / Collection (0 appel TMDB — depuis seenItems uniquement)
  if (targetCollection && (targetCollection.id || targetCollection.name)) {
    const found = findMostRecentMatching((item) => {
      if (!item.collection) return false;
      if (targetCollection.id && item.collection.id && String(item.collection.id) === String(targetCollection.id)) {
        return true;
      }
      return Boolean(
        targetCollection.name &&
          item.collection.name &&
          normalizeMovieTitleKey(item.collection.name) === normalizeMovieTitleKey(targetCollection.name)
      );
    });
    if (found) {
      pushMatch('saga', 'Même saga', targetCollection.name || found.item.collection?.name || 'Saga', found);
    }
  }

  // 6. Pays (0 appel TMDB — bonus discret si on a de la place)
  if (effectiveTargetCountry && matches.length < 5) {
    const targetCountryNorm = normalizePersonNameKey(effectiveTargetCountry);
    const targetCode =
      effectiveTargetCountry.length === 2 ? effectiveTargetCountry.toUpperCase() : null;
    if (targetCountryNorm) {
      const found = findMostRecentMatching((item, c) => {
        const itemCode = (item.countryCode || c?.countryCode || '').toUpperCase();
        if (targetCode && itemCode && itemCode === targetCode) return true;
        const itemCountry = normalizePersonNameKey(item.country || '');
        if (itemCountry && itemCountry === targetCountryNorm) return true;
        return false;
      });
      if (found) {
        const label = resolveCountryLabel(effectiveTargetCountry) || effectiveTargetCountry;
        pushMatch('country', 'Même pays', label, found);
      }
    }
  }

  return {
    addedTitle: targetTitle,
    mediaType: targetType,
    matches: matches.slice(0, 5),
    checkedAt: Date.now(),
    indexedHistoryCount,
    totalHistoryCount: others.length,
    missingHistoryCount: Math.max(0, others.length - indexedHistoryCount),
  };
}
