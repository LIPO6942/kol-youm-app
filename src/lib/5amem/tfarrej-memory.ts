import type { SeenMovie, UserProfile } from '@/lib/firebase/firestore';
import type { ExpressionLanguage, WatchedWorkMemory } from '@/lib/5amem/capsule-types';

export function normalizeTfarrejTitleKey(raw?: string | null): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toMemory(item: SeenMovie, mediaType: 'movie' | 'tv'): WatchedWorkMemory {
  return {
    title: item.title.trim(),
    mediaType,
    viewedAt: typeof item.viewedAt === 'number' && item.viewedAt > 0 ? item.viewedAt : undefined,
    addedAt: typeof item.addedAt === 'number' && item.addedAt > 0 ? item.addedAt : undefined,
    watchedInCinema: Boolean(item.watchedInCinema),
    cinemaPlace:
      typeof item.cinemaPlace === 'string' && item.cinemaPlace.trim()
        ? item.cinemaPlace.trim()
        : undefined,
    year: typeof item.year === 'number' && item.year > 0 ? item.year : undefined,
    rating: typeof item.rating === 'number' && item.rating > 0 ? item.rating : undefined,
    country:
      typeof item.country === 'string' && item.country.trim()
        ? item.country.trim()
        : undefined,
    genres: Array.isArray(item.genres) ? item.genres.filter(Boolean) : undefined,
  };
}

/**
 * Retrouve les métadonnées de visionnage Tfarrej (date de visionnage, salle, note, pays, genres)
 * pour un film ou une série déjà « vu ».
 */
export function findWatchedWorkMemory(
  userProfile?: UserProfile | null,
  title?: string | null,
  preferredType?: 'movie' | 'tv'
): WatchedWorkMemory | undefined {
  if (!userProfile || !title) return undefined;
  const targetKey = normalizeTfarrejTitleKey(title);
  if (!targetKey) return undefined;

  const searchList = (
    list: SeenMovie[] | undefined,
    mediaType: 'movie' | 'tv'
  ): WatchedWorkMemory | undefined => {
    if (!Array.isArray(list)) return undefined;
    for (const item of list) {
      if (!item?.title) continue;
      if (normalizeTfarrejTitleKey(item.title) === targetKey) {
        return toMemory(item, mediaType);
      }
    }
    return undefined;
  };

  if (preferredType === 'movie') {
    return searchList(userProfile.seenMoviesData, 'movie') || searchList(userProfile.seenSeriesData, 'tv');
  }
  if (preferredType === 'tv') {
    return searchList(userProfile.seenSeriesData, 'tv') || searchList(userProfile.seenMoviesData, 'movie');
  }
  return searchList(userProfile.seenMoviesData, 'movie') || searchList(userProfile.seenSeriesData, 'tv');
}

/**
 * Formate proprement la date de visionnage (ou date d'ajout aux vus en repli).
 */
export function formatWatchedDateText(
  memory?: WatchedWorkMemory | null,
  language: ExpressionLanguage = 'fr'
): { label: string; isExactViewDate: boolean } | null {
  if (!memory) return null;
  const ts = memory.viewedAt || memory.addedAt;
  if (!ts || !Number.isFinite(ts)) return null;

  try {
    const formatted = new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(ts));

    if (memory.viewedAt) {
      return {
        label: language === 'en' ? `Watched on ${formatted}` : `Vu le ${formatted}`,
        isExactViewDate: true,
      };
    }
    return {
      label: language === 'en' ? `Logged on ${formatted}` : `Ajouté aux vus le ${formatted}`,
      isExactViewDate: false,
    };
  } catch {
    return null;
  }
}

/**
 * Rassemble tous les titres déjà vus, refusés ou déjà dans « À voir » sur Tfarrej
 * afin de garantir que la suggestion similaire proposée soit 100 % inédite.
 */
export function collectTfarrejExcludedTitles(userProfile?: UserProfile | null): string[] {
  if (!userProfile) return [];
  const seen = new Set<string>();
  const titles: string[] = [];

  const push = (raw?: string | null) => {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed) return;
    const k = normalizeTfarrejTitleKey(trimmed);
    if (!k || seen.has(k)) return;
    seen.add(k);
    titles.push(trimmed);
  };

  (userProfile.seenMovieTitles || []).forEach(push);
  (userProfile.seenMoviesData || []).forEach((m) => push(m?.title));
  (userProfile.rejectedMovieTitles || []).forEach(push);
  (userProfile.moviesToWatch || []).forEach(push);
  (userProfile.seenSeriesTitles || []).forEach(push);
  (userProfile.seenSeriesData || []).forEach((s) => push(s?.title));
  (userProfile.rejectedSeriesTitles || []).forEach(push);
  (userProfile.seriesToWatch || []).forEach(push);

  return titles;
}
