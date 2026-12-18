import { NextRequest, NextResponse } from 'next/server';
import type { SimilarUnseenSuggestion } from '@/lib/5amem/capsule-types';
import {
  CURATED_RESERVE_MOVIES,
  CURATED_RESERVE_SERIES,
} from '@/lib/5amem/letter-reserve';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';

const COUNTRY_NAME_BY_CODE: Record<string, string> = {
  US: 'États-Unis',
  GB: 'Royaume-Uni',
  UK: 'Royaume-Uni',
  FR: 'France',
  IT: 'Italie',
  ES: 'Espagne',
  DE: 'Allemagne',
  KR: 'Corée du Sud',
  JP: 'Japon',
  CA: 'Canada',
  BE: 'Belgique',
  CH: 'Suisse',
  TN: 'Tunisie',
  MA: 'Maroc',
  DZ: 'Algérie',
  EG: 'Égypte',
  IN: 'Inde',
  MX: 'Mexique',
  BR: 'Brésil',
  AR: 'Argentine',
  DK: 'Danemark',
  SE: 'Suède',
  NO: 'Norvège',
  IE: 'Irlande',
  AU: 'Australie',
  NZ: 'Nouvelle-Zélande',
  PT: 'Portugal',
  NL: 'Pays-Bas',
  GR: 'Grèce',
  TR: 'Turquie',
  IR: 'Iran',
  PL: 'Pologne',
  CN: 'Chine',
  HK: 'Hong Kong',
  TW: 'Taïwan',
};

function normalizeTitleKey(raw?: string | null): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveCountryName(code?: string | null): string | undefined {
  if (!code || typeof code !== 'string') return undefined;
  const upper = code.trim().toUpperCase();
  if (!upper) return undefined;
  if (COUNTRY_NAME_BY_CODE[upper]) return COUNTRY_NAME_BY_CODE[upper];
  try {
    const dn = new Intl.DisplayNames(['fr'], { type: 'region' });
    const val = dn.of(upper);
    if (val && val !== upper) return val;
  } catch {}
  return undefined;
}

async function fetchJsonSafe(url: string) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function pickFallbackSuggestion(params: {
  mediaType: 'movie' | 'tv';
  sourceTitle: string;
  country?: string;
  genres?: string[];
  excludedSet: Set<string>;
}): SimilarUnseenSuggestion | null {
  const { mediaType, sourceTitle, country, genres = [], excludedSet } = params;
  const sourceKey = normalizeTitleKey(sourceTitle);
  const normCountry = normalizeTitleKey(country);
  const normGenres = new Set(genres.map((g) => normalizeTitleKey(g)).filter(Boolean));

  const pool =
    mediaType === 'tv'
      ? CURATED_RESERVE_SERIES.map((s) => ({
          title: s.title,
          mediaType: 'tv' as const,
          year: s.year,
          rating: s.rating,
          country: s.country,
          genres: [s.genre],
          overview: s.description,
        }))
      : CURATED_RESERVE_MOVIES.map((m) => ({
          title: m.title,
          mediaType: 'movie' as const,
          year: m.year,
          rating: m.rating,
          country: m.country,
          genres: [m.genre],
          overview: m.description,
        }));

  const eligible = pool.filter((item) => {
    const k = normalizeTitleKey(item.title);
    return k && k !== sourceKey && !excludedSet.has(k);
  });

  if (eligible.length === 0) return null;

  const scored = eligible.map((item) => {
    let score = item.rating || 0;
    if (normCountry && normalizeTitleKey(item.country) === normCountry) score += 3;
    const itemGenreKey = normalizeTitleKey(item.genres[0]);
    if (itemGenreKey && normGenres.has(itemGenreKey)) score += 2.5;
    return { item, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return {
    ...scored[0].item,
    posterUrl: null,
  };
}

/**
 * POST /api/tmdb-similar
 * Trouve un film ou une série similaire 100 % NON VU à partir d'un titre déjà vu dans Tfarrej.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const sourceTitle = typeof body?.title === 'string' ? body.title.trim() : '';
    if (!sourceTitle) {
      return NextResponse.json({ success: false, suggestion: null }, { status: 400 });
    }

    const mediaType: 'movie' | 'tv' = body?.mediaType === 'tv' ? 'tv' : 'movie';
    const year = typeof body?.year === 'number' && Number.isFinite(body.year) ? body.year : undefined;
    const preferredCountry = typeof body?.country === 'string' ? body.country.trim() : undefined;
    const preferredGenres: string[] = Array.isArray(body?.genres)
      ? body.genres.map((g: unknown) => String(g || '').trim()).filter(Boolean)
      : [];
    const excludedRaw: string[] = Array.isArray(body?.excludedTitles) ? body.excludedTitles : [];
    const excludedSet = new Set(excludedRaw.map(normalizeTitleKey).filter(Boolean));
    excludedSet.add(normalizeTitleKey(sourceTitle));

    const apiKey = process.env.TMDB_API_KEY?.trim();
    if (!apiKey) {
      const fb = pickFallbackSuggestion({
        mediaType,
        sourceTitle,
        country: preferredCountry,
        genres: preferredGenres,
        excludedSet,
      });
      return NextResponse.json({ success: Boolean(fb), suggestion: fb });
    }

    // 1. Localiser l'œuvre source sur TMDB
    const searchUrl = new URL(`${TMDB_API_BASE}/search/${mediaType}`);
    searchUrl.searchParams.set('api_key', apiKey);
    searchUrl.searchParams.set('language', 'fr-FR');
    searchUrl.searchParams.set('query', sourceTitle);
    if (year) {
      searchUrl.searchParams.set(
        mediaType === 'movie' ? 'year' : 'first_air_date_year',
        String(year)
      );
    }

    let searchData = await fetchJsonSafe(searchUrl.toString());
    let sourceHit = searchData?.results?.[0];
    if (!sourceHit && year) {
      searchUrl.searchParams.delete('year');
      searchUrl.searchParams.delete('first_air_date_year');
      searchData = await fetchJsonSafe(searchUrl.toString());
      sourceHit = searchData?.results?.[0];
    }

    if (!sourceHit?.id) {
      const fb = pickFallbackSuggestion({
        mediaType,
        sourceTitle,
        country: preferredCountry,
        genres: preferredGenres,
        excludedSet,
      });
      return NextResponse.json({ success: Boolean(fb), suggestion: fb });
    }

    const detail = await fetchJsonSafe(
      `${TMDB_API_BASE}/${mediaType}/${sourceHit.id}?api_key=${apiKey}&language=fr-FR`
    );

    const originCode =
      detail?.production_countries?.[0]?.iso_3166_1 ||
      detail?.origin_country?.[0] ||
      sourceHit?.origin_country?.[0];
    const genreIds: number[] = Array.isArray(detail?.genres)
      ? detail.genres.map((g: any) => Number(g?.id)).filter((n: number) => Number.isFinite(n))
      : Array.isArray(sourceHit?.genre_ids)
        ? sourceHit.genre_ids
        : [];

    // 2. Collecter recommendations + similar + discover (même genre/pays)
    const [recData, simData] = await Promise.all([
      fetchJsonSafe(
        `${TMDB_API_BASE}/${mediaType}/${sourceHit.id}/recommendations?api_key=${apiKey}&language=fr-FR&page=1`
      ),
      fetchJsonSafe(
        `${TMDB_API_BASE}/${mediaType}/${sourceHit.id}/similar?api_key=${apiKey}&language=fr-FR&page=1`
      ),
    ]);

    const rawCandidates: any[] = [
      ...(Array.isArray(recData?.results) ? recData.results : []),
      ...(Array.isArray(simData?.results) ? simData.results : []),
    ];

    if (rawCandidates.length < 6 && genreIds.length > 0) {
      const discoverUrl = new URL(`${TMDB_API_BASE}/discover/${mediaType}`);
      discoverUrl.searchParams.set('api_key', apiKey);
      discoverUrl.searchParams.set('language', 'fr-FR');
      discoverUrl.searchParams.set('sort_by', 'vote_average.desc');
      discoverUrl.searchParams.set('vote_count.gte', mediaType === 'tv' ? '300' : '500');
      discoverUrl.searchParams.set('vote_average.gte', '7.2');
      discoverUrl.searchParams.set('with_genres', genreIds.slice(0, 2).join(','));
      if (originCode) {
        discoverUrl.searchParams.set('with_origin_country', String(originCode));
      }
      const discoverData = await fetchJsonSafe(discoverUrl.toString());
      if (Array.isArray(discoverData?.results)) {
        rawCandidates.push(...discoverData.results);
      }
    }

    const seenIds = new Set<number>([Number(sourceHit.id)]);
    const filtered: Array<{ item: any; score: number }> = [];

    for (const item of rawCandidates) {
      if (!item?.id || seenIds.has(Number(item.id))) continue;
      seenIds.add(Number(item.id));

      const title = String(mediaType === 'tv' ? item.name || '' : item.title || '').trim();
      const origTitle = String(
        mediaType === 'tv' ? item.original_name || '' : item.original_title || ''
      ).trim();
      const k = normalizeTitleKey(title);
      const ko = normalizeTitleKey(origTitle);
      if (!k || excludedSet.has(k) || (ko && excludedSet.has(ko))) continue;

      const voteAvg = Number(item.vote_average || 0);
      const voteCount = Number(item.vote_count || 0);
      if (voteAvg < 6.6 || voteCount < 120) continue;

      const itemGenres: number[] = Array.isArray(item.genre_ids) ? item.genre_ids : [];
      const sharedGenreCount = itemGenres.filter((g) => genreIds.includes(g)).length;
      const sameCountry =
        originCode &&
        Array.isArray(item.origin_country) &&
        item.origin_country.includes(originCode);

      const score =
        voteAvg +
        sharedGenreCount * 1.4 +
        (sameCountry ? 1.5 : 0) +
        (voteCount >= 1000 ? 0.5 : 0);
      filtered.push({ item, score });
    }

    if (filtered.length === 0) {
      const fb = pickFallbackSuggestion({
        mediaType,
        sourceTitle,
        country: preferredCountry || resolveCountryName(originCode),
        genres: preferredGenres,
        excludedSet,
      });
      return NextResponse.json({ success: Boolean(fb), suggestion: fb });
    }

    filtered.sort((a, b) => b.score - a.score);
    const chosen = filtered[0].item;
    const chosenDetail = await fetchJsonSafe(
      `${TMDB_API_BASE}/${mediaType}/${chosen.id}?api_key=${apiKey}&language=fr-FR`
    );

    const chosenTitle = String(
      mediaType === 'tv' ? chosen.name || '' : chosen.title || ''
    ).trim();
    const rawDate = mediaType === 'tv' ? chosen.first_air_date : chosen.release_date;
    const parsedYear = rawDate ? new Date(rawDate).getFullYear() : null;
    const chosenOriginCode =
      chosenDetail?.production_countries?.[0]?.iso_3166_1 ||
      chosenDetail?.origin_country?.[0] ||
      chosen.origin_country?.[0];
    const chosenCountry = resolveCountryName(chosenOriginCode) || preferredCountry;
    const chosenGenres: string[] = Array.isArray(chosenDetail?.genres)
      ? chosenDetail.genres
          .slice(0, 3)
          .map((g: any) => String(g?.name || '').trim())
          .filter(Boolean)
      : preferredGenres.slice(0, 2);
    const rawOverview = String(chosenDetail?.overview || chosen.overview || '').trim();
    const overview =
      rawOverview.length > 175 ? `${rawOverview.slice(0, 172).trim()}…` : rawOverview;

    const suggestion: SimilarUnseenSuggestion = {
      id: chosen.id,
      title: chosenTitle,
      mediaType,
      year: Number.isFinite(parsedYear) ? parsedYear : null,
      rating: chosen.vote_average ? Math.round(chosen.vote_average * 10) / 10 : undefined,
      posterUrl: chosen.poster_path
        ? `https://image.tmdb.org/t/p/w342${chosen.poster_path}`
        : null,
      country: chosenCountry,
      genres: chosenGenres,
      overview: overview || undefined,
    };

    return NextResponse.json({ success: true, suggestion });
  } catch (err) {
    console.warn('[tmdb-similar] error:', err);
    return NextResponse.json({ success: false, suggestion: null });
  }
}
