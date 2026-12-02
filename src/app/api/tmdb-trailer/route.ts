import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';

interface TmdbVideo {
  key: string;
  name?: string;
  site?: string;
  type?: string;
  official?: boolean;
  published_at?: string;
  iso_639_1?: string;
}

function pickBestTrailer(videos: TmdbVideo[]): TmdbVideo | null {
  const youtubeVideos = videos.filter(
    (v) => v && v.site?.toLowerCase() === 'youtube' && typeof v.key === 'string' && v.key.trim().length > 0
  );
  if (youtubeVideos.length === 0) return null;

  const scoreVideo = (v: TmdbVideo) => {
    let score = 0;
    const type = (v.type || '').toLowerCase();
    if (type === 'trailer') score += 50;
    else if (type === 'teaser') score += 30;
    else if (type === 'clip') score += 10;

    if (v.official) score += 20;
    if (v.iso_639_1 === 'fr') score += 15;
    else if (v.iso_639_1 === 'en') score += 8;

    return score;
  };

  return [...youtubeVideos].sort((a, b) => scoreVideo(b) - scoreVideo(a))[0] || null;
}

async function resolveTrailer(params: {
  id?: string | number | null;
  title?: string | null;
  year?: number | string | null;
  type?: 'movie' | 'tv';
}) {
  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  const bearer =
    process.env.TMDB_BEARER ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    process.env.NEXT_PUBLIC_TMDB_BEARER;

  const mediaType: 'movie' | 'tv' = params.type === 'tv' ? 'tv' : 'movie';
  const rawTitle = (params.title || '').trim();
  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${rawTitle} ${mediaType === 'tv' ? 'série' : 'film'} bande annonce trailer`
  )}`;

  if (!apiKey && !bearer) {
    return {
      success: true,
      videoKey: null,
      youtubeSearchUrl,
      message: 'Clé TMDb absente, ouverture via recherche YouTube.',
    };
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (bearer) {
    headers['Authorization'] = `Bearer ${bearer}`;
  }

  const buildUrl = (path: string, queryParams: Record<string, string> = {}) => {
    const url = new URL(`${TMDB_API_BASE}${path}`);
    Object.entries(queryParams).forEach(([k, v]) => {
      if (v) url.searchParams.set(k, v);
    });
    if (apiKey) url.searchParams.set('api_key', apiKey);
    return url.toString();
  };

  let tmdbId: number | null = null;
  if (params.id && /^\d+$/.test(String(params.id).trim())) {
    tmdbId = Number(String(params.id).trim());
  }

  // Si on n'a pas d'ID numérique TMDB, on recherche par titre (et année optionnelle)
  if (!tmdbId && rawTitle) {
    const cleanTitle =
      rawTitle
        .replace(/\s*[\(\[]\s*\d{4}\s*[\)\]]\s*$/, '')
        .trim() || rawTitle;

    const searchQueryParams: Record<string, string> = {
      query: cleanTitle,
      language: 'fr-FR',
      include_adult: 'false',
    };
    if (params.year && Number(params.year) > 1900) {
      searchQueryParams[mediaType === 'movie' ? 'year' : 'first_air_date_year'] = String(params.year);
    }

    const searchRes = await fetch(buildUrl(`/search/${mediaType}`, searchQueryParams), {
      headers,
      cache: 'no-store',
    });

    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (Array.isArray(searchData?.results) && searchData.results.length > 0) {
        tmdbId = searchData.results[0].id;
      }
    }
  }

  if (!tmdbId) {
    return {
      success: true,
      videoKey: null,
      youtubeSearchUrl,
      message: 'Aucun identifiant TMDb trouvé, recherche YouTube disponible.',
    };
  }

  // Récupérer les vidéos en FR et EN en parallèle pour maximiser les chances de trouver le trailer
  const [frRes, enRes] = await Promise.all([
    fetch(buildUrl(`/${mediaType}/${tmdbId}/videos`, { language: 'fr-FR' }), {
      headers,
      cache: 'no-store',
    }),
    fetch(buildUrl(`/${mediaType}/${tmdbId}/videos`, { language: 'en-US' }), {
      headers,
      cache: 'no-store',
    }),
  ]);

  const allVideos: TmdbVideo[] = [];
  if (frRes.ok) {
    const frData = await frRes.json();
    if (Array.isArray(frData?.results)) {
      allVideos.push(...frData.results.map((v: any) => ({ ...v, iso_639_1: v.iso_639_1 || 'fr' })));
    }
  }
  if (enRes.ok) {
    const enData = await enRes.json();
    if (Array.isArray(enData?.results)) {
      allVideos.push(...enData.results.map((v: any) => ({ ...v, iso_639_1: v.iso_639_1 || 'en' })));
    }
  }

  const best = pickBestTrailer(allVideos);
  if (!best) {
    return {
      success: true,
      tmdbId,
      videoKey: null,
      youtubeSearchUrl,
    };
  }

  return {
    success: true,
    tmdbId,
    videoKey: best.key,
    videoName: best.name || 'Bande-annonce',
    language: best.iso_639_1 || 'fr',
    youtubeEmbedUrl: `https://www.youtube-nocookie.com/embed/${best.key}?autoplay=1&rel=0`,
    youtubeWatchUrl: `https://www.youtube.com/watch?v=${best.key}`,
    youtubeSearchUrl,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const title = searchParams.get('title');
    const year = searchParams.get('year');
    const type = searchParams.get('type') === 'tv' ? 'tv' : 'movie';

    if (!id && !title) {
      return NextResponse.json({ success: false, error: 'Paramètre id ou title requis.' }, { status: 400 });
    }

    const data = await resolveTrailer({ id, title, year, type });
    return NextResponse.json(data);
  } catch (err: any) {
    console.error('[TMDb Trailer GET] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erreur lors de la recherche de bande-annonce' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, title, year, type } = body || {};

    if (!id && !title) {
      return NextResponse.json({ success: false, error: 'Paramètre id ou title requis.' }, { status: 400 });
    }

    const data = await resolveTrailer({
      id,
      title,
      year,
      type: type === 'tv' ? 'tv' : 'movie',
    });
    return NextResponse.json(data);
  } catch (err: any) {
    console.error('[TMDb Trailer POST] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Erreur lors de la recherche de bande-annonce' },
      { status: 500 }
    );
  }
}
