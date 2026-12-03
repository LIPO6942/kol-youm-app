import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';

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

/**
 * POST /api/tmdb-reserve-movie
 * Sélectionne un film très bien noté (TMDB >= 7.7) non encore vu / non rejeté,
 * avec un titre propre de 6 à 12 lettres adapté au défi Réserve 5amem (6/7/8 capsules).
 */
export async function POST(req: NextRequest) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ movie: null, reason: 'TMDB_API_KEY missing' });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const excludedRaw: string[] = Array.isArray(body?.excludedTitles) ? body.excludedTitles : [];
    const excludedSet = new Set(excludedRaw.map(normalizeComparableTitle).filter(Boolean));
    const optionalLetterBank: string[] = Array.isArray(body?.letterBank) ? body.letterBank : [];

    // Construire un décompte rapide si l'appelant cherche en priorité un film formable avec la réserve
    const bankCounts: Record<string, number> = {};
    for (const ch of optionalLetterBank) {
      const up = String(ch || '').toUpperCase();
      if (/^[A-Z]$/.test(up)) {
        bankCounts[up] = (bankCounts[up] || 0) + 1;
      }
    }
    const checkCanForm = optionalLetterBank.length > 0;

    const candidates: Array<{
      id: number;
      title: string;
      normalizedWord: string;
      rating: number;
      year: number | null;
      posterUrl: string | null;
      description: string;
    }> = [];

    // Interroger 3 pages aléatoires parmi les mieux notés sur TMDB (vote_count >= 1500, note >= 7.7)
    const startPage = Math.floor(Math.random() * 4) + 1;
    for (const page of [startPage, ((startPage % 5) + 1)]) {
      const url = new URL(`${TMDB_API_BASE}/discover/movie`);
      url.searchParams.set('api_key', apiKey);
      url.searchParams.set('language', 'fr-FR');
      url.searchParams.set('sort_by', 'vote_average.desc');
      url.searchParams.set('vote_count.gte', '1500');
      url.searchParams.set('vote_average.gte', '7.7');
      url.searchParams.set('include_adult', 'false');
      url.searchParams.set('page', String(page));

      const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
      if (!res.ok) continue;

      const data = await res.json();
      for (const item of data?.results || []) {
        const title = typeof item?.title === 'string' ? item.title.trim() : '';
        if (!title || /\d/.test(title)) continue; // éviter titres avec chiffres (suites, etc.)

        const normCompare = normalizeComparableTitle(title);
        if (!normCompare || excludedSet.has(normCompare)) continue;

        if (typeof item?.original_title === 'string') {
          const origCompare = normalizeComparableTitle(item.original_title);
          if (origCompare && excludedSet.has(origCompare)) continue;
        }

        const lettersOnly = normalizeLettersOnly(title);
        if (lettersOnly.length < 6 || lettersOnly.length > 12) continue;
        // Éviter titres avec trop de lettres rares (X, K, Z, Q, W > 2) pour rester ludiques
        const rareCount = (lettersOnly.match(/[XKZQW]/g) || []).length;
        if (rareCount > 2) continue;

        if (checkCanForm) {
          const tempCounts = { ...bankCounts };
          let ok = true;
          for (const letter of lettersOnly) {
            if (!tempCounts[letter]) {
              ok = false;
              break;
            }
            tempCounts[letter] -= 1;
          }
          if (!ok) continue;
        }

        const rating = item.vote_average ? Math.round(item.vote_average * 10) / 10 : 7.8;
        const year = item.release_date ? new Date(item.release_date).getFullYear() : null;
        const posterUrl = item.poster_path
          ? `https://image.tmdb.org/t/p/w342${item.poster_path}`
          : null;
        const overview =
          typeof item.overview === 'string' && item.overview.trim()
            ? item.overview.trim()
            : 'Un classique acclamé qui mérite une place dans votre liste Tfarrej.';

        candidates.push({
          id: item.id,
          title,
          normalizedWord: lettersOnly,
          rating,
          year: Number.isFinite(year) ? year : null,
          posterUrl,
          description: overview.length > 180 ? `${overview.slice(0, 177).trim()}...` : overview,
        });
      }
    }

    if (candidates.length === 0) {
      return NextResponse.json({ movie: null });
    }

    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    return NextResponse.json({ movie: picked });
  } catch (err) {
    console.warn('[tmdb-reserve-movie] error:', err);
    return NextResponse.json({ movie: null });
  }
}
