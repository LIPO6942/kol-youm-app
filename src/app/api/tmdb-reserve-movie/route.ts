import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';

type TmdbReserveKind = 'movie' | 'series' | 'documentary' | 'actor';

export interface ExternalTmdbReserveCandidate {
  id: number;
  kind: TmdbReserveKind;
  title: string;
  normalizedWord: string;
  rating?: number;
  year: number | null;
  posterUrl: string | null;
  description: string;
  country?: string;
  hints: string[];
  recommendedWorkTitle?: string;
  recommendedWorkKind?: 'movie' | 'series';
  recommendedWorkSubtitle?: string;
}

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

const LANGUAGE_COUNTRY_FALLBACK: Record<string, string> = {
  en: 'États-Unis',
  fr: 'France',
  ko: 'Corée du Sud',
  ja: 'Japon',
  it: 'Italie',
  es: 'Espagne',
  de: 'Allemagne',
  ar: 'Tunisie',
  hi: 'Inde',
  pt: 'Brésil',
  da: 'Danemark',
  sv: 'Suède',
  no: 'Norvège',
  tr: 'Turquie',
  fa: 'Iran',
};

function normalizeComparableTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function normalizeLettersOnly(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

function resolveCountryNameFromCode(code?: string | null): string | undefined {
  if (!code || typeof code !== 'string') return undefined;
  const upper = code.trim().toUpperCase();
  if (!upper) return undefined;
  if (COUNTRY_NAME_BY_CODE[upper]) return COUNTRY_NAME_BY_CODE[upper];
  try {
    const display = new Intl.DisplayNames(['fr'], { type: 'region' });
    const resolved = display.of(upper);
    if (resolved && resolved !== upper) return resolved;
  } catch {}
  return undefined;
}

function extractCountryFromPlaceOfBirth(place?: string | null): string | undefined {
  if (!place || typeof place !== 'string') return undefined;
  const parts = place
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return undefined;
  const rawLast = parts[parts.length - 1];
  const lower = rawLast.toLowerCase();
  if (lower === 'usa' || lower === 'u.s.' || lower === 'united states' || lower === 'united states of america') {
    return 'États-Unis';
  }
  if (lower === 'uk' || lower === 'united kingdom' || lower === 'england' || lower === 'scotland') {
    return 'Royaume-Uni';
  }
  if (lower === 'south korea' || lower === 'republic of korea') return 'Corée du Sud';
  if (lower === 'italy') return 'Italie';
  if (lower === 'spain') return 'Espagne';
  if (lower === 'germany') return 'Allemagne';
  if (lower === 'japan') return 'Japon';
  if (lower === 'india') return 'Inde';
  if (lower === 'tunisia') return 'Tunisie';
  if (lower === 'morocco') return 'Maroc';
  if (lower === 'algeria') return 'Algérie';
  if (lower === 'egypt') return 'Égypte';
  return rawLast;
}

function maskTitleInsideText(text: string, title: string): string {
  if (!text) return '';
  let masked = text;
  const words = title
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((w) => w.length >= 3);
  for (const w of words) {
    const rx = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    masked = masked.replace(rx, '••••');
  }
  return masked;
}

function buildFirstLettersHint(title: string): string {
  const words = title.split(/\s+/).filter(Boolean);
  const pattern = words
    .map((w) => {
      const clean = normalizeLettersOnly(w);
      if (!clean) return '';
      return `${clean.charAt(0)}${' _'.repeat(Math.max(0, clean.length - 1))}`;
    })
    .filter(Boolean)
    .join('  •  ');
  return `Initiale${words.length > 1 ? 's' : ''} et silhouette : ${pattern}`;
}

function canFormWithBank(lettersOnly: string, bankCounts: Record<string, number>): boolean {
  const tempCounts = { ...bankCounts };
  for (const letter of lettersOnly) {
    if (!tempCounts[letter]) return false;
    tempCounts[letter] -= 1;
  }
  return true;
}

async function fetchJsonSafe(url: string) {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * POST /api/tmdb-reserve-movie
 * Sélectionne un défi surprise bien noté hors déjà vus : film, série, documentaire ou acteur/actrice
 * (avec pays associé, 3 indices progressifs et œuvre recommandée pour les acteurs).
 */
export async function POST(req: NextRequest) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ movie: null, target: null, reason: 'TMDB_API_KEY missing' });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const rawKind = String(body?.kind || 'movie');
    const kind: TmdbReserveKind =
      rawKind === 'series' || rawKind === 'documentary' || rawKind === 'actor'
        ? rawKind
        : 'movie';

    const excludedRaw: string[] = Array.isArray(body?.excludedTitles) ? body.excludedTitles : [];
    const excludedSet = new Set(excludedRaw.map(normalizeComparableTitle).filter(Boolean));
    const visitedCountries: string[] = Array.isArray(body?.visitedCountries)
      ? body.visitedCountries.map((c: unknown) => String(c || '').trim()).filter(Boolean)
      : [];
    const visitedCountrySet = new Set(visitedCountries.map(normalizeComparableTitle));

    const optionalLetterBank: string[] = Array.isArray(body?.letterBank) ? body.letterBank : [];
    const bankCounts: Record<string, number> = {};
    for (const ch of optionalLetterBank) {
      const up = String(ch || '').toUpperCase();
      if (/^[A-Z]$/.test(up)) {
        bankCounts[up] = (bankCounts[up] || 0) + 1;
      }
    }
    const checkCanForm = optionalLetterBank.length > 0;

    if (kind === 'actor') {
      const startPage = Math.floor(Math.random() * 4) + 1;
      const peopleCandidates: any[] = [];

      for (const page of [startPage, (startPage % 5) + 1]) {
        const data = await fetchJsonSafe(
          `${TMDB_API_BASE}/person/popular?api_key=${apiKey}&language=fr-FR&page=${page}`
        );
        for (const person of data?.results || []) {
          const name = typeof person?.name === 'string' ? person.name.trim() : '';
          if (!name || /\d/.test(name)) continue;
          const normName = normalizeComparableTitle(name);
          if (!normName || excludedSet.has(normName)) continue;

          const lettersOnly = normalizeLettersOnly(name);
          if (lettersOnly.length < 6 || lettersOnly.length > 12) continue;
          const rareCount = (lettersOnly.match(/[XKZQW]/g) || []).length;
          if (rareCount > 2) continue;
          if (checkCanForm && !canFormWithBank(lettersOnly, bankCounts)) continue;

          peopleCandidates.push({ person, name, lettersOnly });
        }
      }

      if (peopleCandidates.length === 0) {
        return NextResponse.json({ movie: null, target: null });
      }

      // Inspecter jusqu'à 4 candidats aléatoires pour obtenir pays + œuvre non vue bien notée
      const shuffledPeople = [...peopleCandidates].sort(() => Math.random() - 0.5).slice(0, 5);
      const enrichedActors: ExternalTmdbReserveCandidate[] = [];

      for (const entry of shuffledPeople) {
        const detail = await fetchJsonSafe(
          `${TMDB_API_BASE}/person/${entry.person.id}?api_key=${apiKey}&language=fr-FR&append_to_response=combined_credits`
        );
        if (!detail) continue;

        const country = extractCountryFromPlaceOfBirth(detail.place_of_birth);
        const castCredits: any[] = Array.isArray(detail.combined_credits?.cast)
          ? detail.combined_credits.cast
          : [];

        const topUnseenCredit = castCredits
          .filter((c) => {
            const cTitle = (c.title || c.name || '').trim();
            if (!cTitle) return false;
            const norm = normalizeComparableTitle(cTitle);
            if (!norm || excludedSet.has(norm)) return false;
            return (c.vote_average || 0) >= 7.0 && (c.vote_count || 0) >= 350;
          })
          .sort((a, b) => (b.vote_average || 0) * Math.log10((b.vote_count || 10) + 1) - (a.vote_average || 0) * Math.log10((a.vote_count || 10) + 1))[0];

        if (!topUnseenCredit) continue;

        const recTitle = (topUnseenCredit.title || topUnseenCredit.name || '').trim();
        const recKind: 'movie' | 'series' = topUnseenCredit.media_type === 'tv' ? 'series' : 'movie';
        const recRating = topUnseenCredit.vote_average
          ? Math.round(topUnseenCredit.vote_average * 10) / 10
          : 7.5;
        const recDate = topUnseenCredit.release_date || topUnseenCredit.first_air_date;
        const recYear = recDate ? new Date(recDate).getFullYear() : null;
        const posterUrl = detail.profile_path
          ? `https://image.tmdb.org/t/p/w342${detail.profile_path}`
          : null;

        const bioSnippetRaw = typeof detail.biography === 'string' ? detail.biography.trim() : '';
        const bioSnippet = maskTitleInsideText(bioSnippetRaw, entry.name)
          .split(/(?<=[.!?])\s+/)
          .slice(0, 2)
          .join(' ')
          .slice(0, 175);

        const hint1 = `Interprète reconnu${country ? ` originaire de : ${country}` : ''}${detail.birthday ? ` (né·e en ${String(detail.birthday).slice(0, 4)})` : ''}.`;
        const hint2 = recTitle
          ? `A notamment marqué les esprits dans « ${recTitle} »${recYear ? ` (${recYear})` : ''} (${recKind === 'series' ? 'série' : 'film'}).`
          : bioSnippet || 'Figure marquante du cinéma et des séries contemporaines.';
        const hint3 = buildFirstLettersHint(entry.name);

        enrichedActors.push({
          id: entry.person.id,
          kind: 'actor',
          title: entry.name,
          normalizedWord: entry.lettersOnly,
          rating: recRating,
          year: Number.isFinite(recYear) ? recYear : null,
          posterUrl,
          description:
            bioSnippet ||
            `Interprète acclamé·e à redécouvrir avec « ${recTitle} » (${recRating}/10).`,
          country,
          hints: [hint1, hint2, hint3],
          recommendedWorkTitle: recTitle,
          recommendedWorkKind: recKind,
          recommendedWorkSubtitle: `${recKind === 'series' ? 'Série' : 'Film'} • ⭐ ${recRating}/10${recYear ? ` (${recYear})` : ''}`,
        });
      }

      if (enrichedActors.length === 0) {
        return NextResponse.json({ movie: null, target: null });
      }

      const countryMatch = enrichedActors.find(
        (a) => a.country && visitedCountrySet.has(normalizeComparableTitle(a.country))
      );
      const picked =
        countryMatch || enrichedActors[Math.floor(Math.random() * enrichedActors.length)];

      return NextResponse.json({ movie: null, target: picked });
    }

    // Films, Séries & Documentaires
    const isTv = kind === 'series';
    const isDoc = kind === 'documentary';
    const endpoint = isTv ? 'discover/tv' : 'discover/movie';
    const startPage = Math.floor(Math.random() * 4) + 1;
    const rawPool: Array<{
      item: any;
      title: string;
      lettersOnly: string;
    }> = [];

    for (const page of [startPage, (startPage % 5) + 1]) {
      const url = new URL(`${TMDB_API_BASE}/${endpoint}`);
      url.searchParams.set('api_key', apiKey);
      url.searchParams.set('language', 'fr-FR');
      url.searchParams.set('sort_by', 'vote_average.desc');
      url.searchParams.set('vote_count.gte', isDoc ? '300' : isTv ? '1000' : '1500');
      url.searchParams.set('vote_average.gte', isDoc ? '7.4' : '7.7');
      url.searchParams.set('include_adult', 'false');
      if (isDoc) {
        url.searchParams.set('with_genres', '99');
      }
      url.searchParams.set('page', String(page));

      const data = await fetchJsonSafe(url.toString());
      for (const item of data?.results || []) {
        const title = String(isTv ? item?.name || '' : item?.title || '').trim();
        if (!title || /\d/.test(title)) continue;

        const normCompare = normalizeComparableTitle(title);
        if (!normCompare || excludedSet.has(normCompare)) continue;

        const rawOrig = isTv ? item?.original_name : item?.original_title;
        if (typeof rawOrig === 'string') {
          const origCompare = normalizeComparableTitle(rawOrig);
          if (origCompare && excludedSet.has(origCompare)) continue;
        }

        const lettersOnly = normalizeLettersOnly(title);
        if (lettersOnly.length < 6 || lettersOnly.length > 12) continue;
        const rareCount = (lettersOnly.match(/[XKZQW]/g) || []).length;
        if (rareCount > 2) continue;
        if (checkCanForm && !canFormWithBank(lettersOnly, bankCounts)) continue;

        rawPool.push({ item, title, lettersOnly });
      }
    }

    if (rawPool.length === 0) {
      return NextResponse.json({ movie: null, target: null });
    }

    const pickedBase = rawPool[Math.floor(Math.random() * rawPool.length)];
    const detailEndpoint = isTv ? `tv/${pickedBase.item.id}` : `movie/${pickedBase.item.id}`;
    const detail = await fetchJsonSafe(
      `${TMDB_API_BASE}/${detailEndpoint}?api_key=${apiKey}&language=fr-FR&append_to_response=credits`
    );

    const prodCode =
      detail?.production_countries?.[0]?.iso_3166_1 ||
      detail?.origin_country?.[0] ||
      pickedBase.item?.origin_country?.[0];
    const country =
      resolveCountryNameFromCode(prodCode) ||
      LANGUAGE_COUNTRY_FALLBACK[String(pickedBase.item?.original_language || '')] ||
      undefined;

    const genreNames = Array.isArray(detail?.genres)
      ? detail.genres
          .slice(0, 2)
          .map((g: any) => g?.name)
          .filter(Boolean)
          .join(' • ')
      : isDoc
        ? 'Documentaire'
        : isTv
          ? 'Série'
          : 'Cinéma';

    const rating = pickedBase.item.vote_average
      ? Math.round(pickedBase.item.vote_average * 10) / 10
      : 7.8;
    const rawDate = isTv ? pickedBase.item.first_air_date : pickedBase.item.release_date;
    const yearParsed = rawDate ? new Date(rawDate).getFullYear() : null;
    const year = Number.isFinite(yearParsed) ? yearParsed : null;

    const directorOrCreator = isTv
      ? detail?.created_by?.[0]?.name
      : detail?.credits?.crew?.find((c: any) => c.job === 'Director')?.name;
    const leadActor = detail?.credits?.cast?.[0]?.name;

    const overviewRaw =
      typeof pickedBase.item.overview === 'string' && pickedBase.item.overview.trim()
        ? pickedBase.item.overview.trim()
        : 'Une œuvre saluée par la critique qui mérite une place dans votre liste Tfarrej.';
    const cleanOverview = overviewRaw.length > 180 ? `${overviewRaw.slice(0, 177).trim()}...` : overviewRaw;
    const maskedSynopsis = maskTitleInsideText(cleanOverview, pickedBase.title);

    const hint1Parts = [
      genreNames,
      country ? `Pays : ${country}` : null,
      year ? `Sortie ${year}` : null,
      `⭐ ${rating}/10`,
    ].filter(Boolean);

    const hint2Parts = [
      maskedSynopsis,
      directorOrCreator ? `${isTv ? 'Création' : 'Réalisation'} : ${directorOrCreator}` : null,
      leadActor ? `Avec ${leadActor}` : null,
    ].filter(Boolean);

    const picked: ExternalTmdbReserveCandidate = {
      id: pickedBase.item.id,
      kind,
      title: pickedBase.title,
      normalizedWord: pickedBase.lettersOnly,
      rating,
      year,
      posterUrl: pickedBase.item.poster_path
        ? `https://image.tmdb.org/t/p/w342${pickedBase.item.poster_path}`
        : null,
      description: cleanOverview,
      country,
      hints: [
        hint1Parts.join(' • '),
        hint2Parts.join(' — '),
        buildFirstLettersHint(pickedBase.title),
      ],
    };

    return NextResponse.json({
      movie: kind === 'movie' ? picked : null,
      target: picked,
    });
  } catch (err) {
    console.warn('[tmdb-reserve-movie] error:', err);
    return NextResponse.json({ movie: null, target: null });
  }
}
