import { NextRequest, NextResponse } from 'next/server';
import { getAdminFirestore } from '@/lib/firebase/admin';
import {
  buildCreditsDocId,
  buildLocalSeedDocId,
  buildTitleAliasDocId,
  normalizeMovieTitleKey,
  type CompactMovieCredits,
  type CompactPersonRef,
  type MovieMediaType,
} from '@/lib/tfarrej/movie-reunion-utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CREDITS_COLLECTION = 'movieCredits';
const ALIASES_COLLECTION = 'movieCreditsAliases';
const NOT_FOUND_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BACKFILL_BATCH = 12;
const MAX_SEED_BATCH = 250;
const MAX_BATCH_GET = 500;

function extractCountryCode(details: any): string | undefined {
  if (Array.isArray(details?.production_countries) && details.production_countries[0]?.iso_3166_1) {
    return String(details.production_countries[0].iso_3166_1).toUpperCase();
  }
  if (Array.isArray(details?.origin_country) && details.origin_country[0]) {
    return String(details.origin_country[0]).toUpperCase();
  }
  if (details?.original_language) {
    const langMap: Record<string, string> = {
      en: 'US',
      fr: 'FR',
      ko: 'KR',
      ja: 'JP',
      es: 'ES',
      it: 'IT',
      de: 'DE',
      ar: 'TN',
      hi: 'IN',
      tr: 'TR',
      pt: 'BR',
      da: 'DK',
      sv: 'SE',
      no: 'NO',
      zh: 'CN',
      cn: 'HK',
      ru: 'RU',
      pl: 'PL',
    };
    return langMap[details.original_language] || undefined;
  }
  return undefined;
}

function toCompactFromTmdbDetails(details: any, type: MovieMediaType): CompactMovieCredits {
  const crew: any[] = Array.isArray(details?.credits?.crew) ? details.credits.crew : [];
  const cast: any[] = Array.isArray(details?.credits?.cast) ? details.credits.cast : [];

  const directorRaw =
    type === 'tv' && Array.isArray(details?.created_by) && details.created_by[0]
      ? details.created_by[0]
      : crew.find((c) => c?.job === 'Director' || c?.job === 'Creator');

  const writerRaw = crew.find(
    (c) => c?.job === 'Screenplay' || c?.job === 'Writer' || c?.job === 'Story'
  );
  const composerRaw = crew.find(
    (c) => c?.job === 'Original Music Composer' || c?.job === 'Music'
  );

  const toRef = (raw: any): CompactPersonRef | undefined =>
    raw && raw.id && raw.name ? { id: Number(raw.id), name: String(raw.name).trim() } : undefined;

  const topCast: CompactPersonRef[] = cast
    .filter((m) => m && m.id && m.name)
    .slice(0, 5)
    .map((m, idx) => ({
      id: Number(m.id),
      name: String(m.name).trim(),
      order: typeof m.order === 'number' ? m.order : idx,
    }));

  const dateStr = details?.release_date || details?.first_air_date;
  const year = dateStr ? Number(String(dateStr).slice(0, 4)) || null : null;

  return {
    tmdbId: Number(details.id),
    type,
    title: String(details.title || details.name || '').trim(),
    originalTitle:
      typeof (details.original_title || details.original_name) === 'string'
        ? String(details.original_title || details.original_name).trim()
        : undefined,
    year,
    countryCode: extractCountryCode(details),
    director: toRef(directorRaw),
    topCast,
    writer: toRef(writerRaw),
    composer: toRef(composerRaw),
    updatedAt: Date.now(),
  };
}

function stripUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

function pickBestSearchMatch(results: any[], queryTitle: string, year?: number | null): any | null {
  if (!Array.isArray(results) || results.length === 0) return null;
  const normQuery = normalizeMovieTitleKey(queryTitle);

  const scored = results.slice(0, 8).map((r) => {
    let score = 0;
    const t = normalizeMovieTitleKey(r.title || r.name);
    const ot = normalizeMovieTitleKey(r.original_title || r.original_name);
    if (t === normQuery || ot === normQuery) score += 10;
    else if (t.includes(normQuery) || ot.includes(normQuery)) score += 4;
    const dateStr = r.release_date || r.first_air_date;
    const rYear = dateStr ? Number(String(dateStr).slice(0, 4)) : null;
    if (year && rYear) {
      if (rYear === year) score += 8;
      else if (Math.abs(rYear - year) <= 1) score += 4;
    }
    score += Math.min(2, (r.popularity || 0) / 100);
    return { r, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.r || results[0];
}

/**
 * Un seul appel TMDB pour details + credits si tmdbId est connu ;
 * sinon search (1 appel) + details+credits (1 appel).
 */
async function fetchCompactFromTmdb(params: {
  type: MovieMediaType;
  title: string;
  tmdbId?: number;
  year?: number | null;
  apiKey: string;
}): Promise<CompactMovieCredits | null> {
  const { type, title, tmdbId, year, apiKey } = params;
  let resolvedId = tmdbId && Number.isFinite(tmdbId) ? Number(tmdbId) : 0;

  if (!resolvedId) {
    const searchUrl = new URL(`https://api.themoviedb.org/3/search/${type}`);
    searchUrl.searchParams.set('api_key', apiKey);
    searchUrl.searchParams.set('query', title);
    searchUrl.searchParams.set('language', 'fr-FR');
    if (year) {
      searchUrl.searchParams.set(type === 'tv' ? 'first_air_date_year' : 'year', String(year));
    }
    const searchRes = await fetch(searchUrl.toString(), { headers: { Accept: 'application/json' } });
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    let best = pickBestSearchMatch(searchData?.results || [], title, year);

    // Second essai sans année uniquement si la recherche filtrée par année est vide
    if (!best && year) {
      searchUrl.searchParams.delete('year');
      searchUrl.searchParams.delete('first_air_date_year');
      const retryRes = await fetch(searchUrl.toString(), { headers: { Accept: 'application/json' } });
      if (retryRes.ok) {
        const retryData = await retryRes.json();
        best = pickBestSearchMatch(retryData?.results || [], title, year);
      }
    }
    if (!best?.id) return null;
    resolvedId = Number(best.id);
  }

  const detailsUrl = `https://api.themoviedb.org/3/${type}/${resolvedId}?api_key=${apiKey}&language=fr-FR&append_to_response=credits`;
  const detailsRes = await fetch(detailsUrl, { headers: { Accept: 'application/json' } });
  if (!detailsRes.ok) return null;
  const detailsData = await detailsRes.json();
  if (!detailsData?.id) return null;

  return toCompactFromTmdbDetails(detailsData, type);
}

async function persistCompactCredits(
  db: FirebaseFirestore.Firestore,
  credits: CompactMovieCredits,
  requestedTitle?: string
) {
  const docId = credits.tmdbId
    ? buildCreditsDocId(credits.type, credits.tmdbId)
    : buildLocalSeedDocId(credits.type, credits.title || requestedTitle || '');
  const sanitized = stripUndefined(credits);
  const batch = db.batch();

  batch.set(db.collection(CREDITS_COLLECTION).doc(docId), sanitized, { merge: true });

  const aliasTitles = new Set<string>();
  if (requestedTitle) aliasTitles.add(requestedTitle);
  if (credits.title) aliasTitles.add(credits.title);
  if (credits.originalTitle) aliasTitles.add(credits.originalTitle);

  for (const t of aliasTitles) {
    const norm = normalizeMovieTitleKey(t);
    if (!norm) continue;
    batch.set(
      db.collection(ALIASES_COLLECTION).doc(buildTitleAliasDocId(credits.type, t)),
      stripUndefined({
        docId,
        tmdbId: credits.tmdbId,
        type: credits.type,
        title: t,
        updatedAt: Date.now(),
      }),
      { merge: true }
    );
  }

  await batch.commit();
}

async function readCreditsFromFirestore(
  db: FirebaseFirestore.Firestore,
  type: MovieMediaType,
  title: string,
  tmdbId?: number
): Promise<CompactMovieCredits | null> {
  if (tmdbId && Number.isFinite(tmdbId)) {
    const snap = await db.collection(CREDITS_COLLECTION).doc(buildCreditsDocId(type, tmdbId)).get();
    if (snap.exists) {
      return snap.data() as CompactMovieCredits;
    }
  }

  const norm = normalizeMovieTitleKey(title);
  if (!norm) return null;

  const aliasSnap = await db.collection(ALIASES_COLLECTION).doc(buildTitleAliasDocId(type, title)).get();
  if (aliasSnap.exists) {
    const aliasData = aliasSnap.data();
    if (aliasData?.notFound) {
      const age = Date.now() - (Number(aliasData.updatedAt) || 0);
      if (age < NOT_FOUND_TTL_MS) {
        return { type, title, topCast: [], notFound: true, updatedAt: aliasData.updatedAt };
      }
    } else if (aliasData?.docId) {
      const docSnap = await db.collection(CREDITS_COLLECTION).doc(String(aliasData.docId)).get();
      if (docSnap.exists) {
        return docSnap.data() as CompactMovieCredits;
      }
    }
  }

  // Repli seed local direct sans alias
  const seedSnap = await db.collection(CREDITS_COLLECTION).doc(buildLocalSeedDocId(type, title)).get();
  if (seedSnap.exists) {
    return seedSnap.data() as CompactMovieCredits;
  }

  return null;
}

/**
 * POST /api/movie-credits
 * Actions:
 *  - 'lookup'          : lit le cache partagé Firestore, sinon 1 appel TMDB (2 max sans tmdbId).
 *  - 'batch_get'       : lecture pure du cache Firestore pour un historique (0 appel TMDB).
 *  - 'seed_from_local' : importe en une fois les crédits déjà présents en localStorage (0 appel TMDB).
 *  - 'backfill'        : rattrapage doux plafonné à 12 titres max par requête.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || 'lookup');
    const type: MovieMediaType = body?.type === 'tv' ? 'tv' : 'movie';

    let db: FirebaseFirestore.Firestore;
    try {
      db = getAdminFirestore();
    } catch (err) {
      console.error('[movie-credits] Firebase Admin init error:', err);
      return NextResponse.json({ success: false, error: 'Firestore Admin indisponible' }, { status: 500 });
    }

    // ── 1. SEED FROM LOCAL (0 appel TMDB) ────────────────────────────────────
    if (action === 'seed_from_local') {
      const rawEntries: CompactMovieCredits[] = Array.isArray(body?.entries)
        ? body.entries.slice(0, MAX_SEED_BATCH)
        : [];
      if (rawEntries.length === 0) {
        return NextResponse.json({ success: true, seeded: 0 });
      }

      const aliasRefs = rawEntries
        .map((e) => normalizeMovieTitleKey(e?.title))
        .filter(Boolean)
        .map((norm) => db.collection(ALIASES_COLLECTION).doc(`${type}_${norm}`));

      const existingSnaps = new Map<string, FirebaseFirestore.DocumentSnapshot>();
      for (let i = 0; i < aliasRefs.length; i += 100) {
        const snaps = await db.getAll(...aliasRefs.slice(i, i + 100));
        snaps.forEach((s) => existingSnaps.set(s.id, s));
      }

      let seeded = 0;
      const batch = db.batch();
      for (const entry of rawEntries) {
        if (!entry?.title) continue;
        const norm = normalizeMovieTitleKey(entry.title);
        if (!norm) continue;
        const aliasId = `${type}_${norm}`;
        const existing = existingSnaps.get(aliasId);
        // Ne jamais écraser un crédit complet TMDB (avec tmdbId) par un seed local sans tmdbId
        if (existing?.exists && existing.data()?.tmdbId) continue;
        if (existing?.exists && existing.data()?.docId) continue;

        const docId = entry.tmdbId
          ? buildCreditsDocId(type, entry.tmdbId)
          : buildLocalSeedDocId(type, entry.title);
        const sanitized = stripUndefined({
          ...entry,
          type,
          updatedAt: Date.now(),
        });
        batch.set(db.collection(CREDITS_COLLECTION).doc(docId), sanitized, { merge: true });
        batch.set(
          db.collection(ALIASES_COLLECTION).doc(aliasId),
          stripUndefined({
            docId,
            tmdbId: entry.tmdbId,
            type,
            title: entry.title,
            updatedAt: Date.now(),
          }),
          { merge: true }
        );
        seeded++;
      }

      if (seeded > 0) {
        await batch.commit();
      }
      return NextResponse.json({ success: true, seeded });
    }

    // ── 2. BATCH GET (lecture pure Firestore, 0 appel TMDB) ──────────────────
    if (action === 'batch_get') {
      const items: Array<{ title: string; tmdbId?: number }> = Array.isArray(body?.items)
        ? body.items.slice(0, MAX_BATCH_GET)
        : [];
      const creditsByTitle: Record<string, CompactMovieCredits> = {};
      const creditsByTmdbId: Record<number, CompactMovieCredits> = {};
      const missingTitles: string[] = [];

      const uniqueNorms = new Map<string, string>();
      for (const item of items) {
        if (!item?.title) continue;
        const norm = normalizeMovieTitleKey(item.title);
        if (norm && !uniqueNorms.has(norm)) {
          uniqueNorms.set(norm, item.title);
        }
      }

      const aliasEntries = Array.from(uniqueNorms.entries());
      const docIdsToFetch = new Set<string>();
      const aliasToDocId = new Map<string, string>();
      const notFoundNorms = new Set<string>();

      for (let i = 0; i < aliasEntries.length; i += 100) {
        const chunk = aliasEntries.slice(i, i + 100);
        const refs = chunk.map(([norm]) => db.collection(ALIASES_COLLECTION).doc(`${type}_${norm}`));
        const snaps = await db.getAll(...refs);
        snaps.forEach((snap, idx) => {
          const [norm] = chunk[idx];
          if (!snap.exists) return;
          const data = snap.data();
          if (data?.notFound) {
            const age = Date.now() - (Number(data.updatedAt) || 0);
            if (age < NOT_FOUND_TTL_MS) {
              notFoundNorms.add(norm);
            }
          } else if (data?.docId) {
            const docId = String(data.docId);
            aliasToDocId.set(norm, docId);
            docIdsToFetch.add(docId);
          }
        });
      }

      const fetchedDocs = new Map<string, CompactMovieCredits>();
      const docIdList = Array.from(docIdsToFetch);
      for (let i = 0; i < docIdList.length; i += 100) {
        const chunk = docIdList.slice(i, i + 100);
        const refs = chunk.map((id) => db.collection(CREDITS_COLLECTION).doc(id));
        const snaps = await db.getAll(...refs);
        snaps.forEach((snap) => {
          if (snap.exists) {
            fetchedDocs.set(snap.id, snap.data() as CompactMovieCredits);
          }
        });
      }

      for (const [norm, originalTitle] of aliasEntries) {
        const docId = aliasToDocId.get(norm);
        const docData = docId ? fetchedDocs.get(docId) : undefined;
        if (docData) {
          creditsByTitle[norm] = docData;
          if (docData.tmdbId) creditsByTmdbId[docData.tmdbId] = docData;
        } else if (!notFoundNorms.has(norm)) {
          missingTitles.push(originalTitle);
        }
      }

      return NextResponse.json({
        success: true,
        creditsByTitle,
        creditsByTmdbId,
        missingTitles,
      });
    }

    // ── 3. LOOKUP (1 film : cache Firestore puis 1 appel TMDB max si ID connu) ─
    if (action === 'lookup') {
      const title = String(body?.title || '').trim();
      const tmdbId =
        typeof body?.tmdbId === 'number' && Number.isFinite(body.tmdbId)
          ? Number(body.tmdbId)
          : typeof body?.tmdbId === 'string' && /^\d+$/.test(body.tmdbId)
            ? Number(body.tmdbId)
            : undefined;
      const year =
        typeof body?.year === 'number' && Number.isFinite(body.year) ? Number(body.year) : null;
      const allowTmdbFetch = body?.allowTmdbFetch !== false;

      if (!title && !tmdbId) {
        return NextResponse.json({ success: false, error: 'Titre ou tmdbId requis' }, { status: 400 });
      }

      const cached = await readCreditsFromFirestore(db, type, title, tmdbId);
      if (cached && !cached.notFound) {
        // Si on possède un tmdbId précis mais le cache venait juste d'un seed local sans writer/composer,
        // on réutilise tel quel pour éviter des appels TMDB superflus.
        return NextResponse.json({ success: true, credits: cached, source: 'cache' });
      }
      if (cached?.notFound || !allowTmdbFetch) {
        return NextResponse.json({ success: true, credits: null, source: 'miss' });
      }

      const apiKey = process.env.TMDB_API_KEY;
      if (!apiKey) {
        return NextResponse.json({ success: true, credits: null, source: 'no_api_key' });
      }

      const fetched = await fetchCompactFromTmdb({ type, title, tmdbId, year, apiKey });
      if (!fetched) {
        if (title) {
          await db
            .collection(ALIASES_COLLECTION)
            .doc(buildTitleAliasDocId(type, title))
            .set({ notFound: true, type, title, updatedAt: Date.now() }, { merge: true });
        }
        return NextResponse.json({ success: true, credits: null, source: 'miss' });
      }

      await persistCompactCredits(db, fetched, title);
      return NextResponse.json({ success: true, credits: fetched, source: 'tmdb' });
    }

    // ── 4. BACKFILL DOUX (strictement plafonné à 12 titres par requête) ──────
    if (action === 'backfill') {
      const apiKey = process.env.TMDB_API_KEY;
      if (!apiKey) {
        return NextResponse.json({ success: false, error: 'TMDB_API_KEY manquante' }, { status: 500 });
      }
      const rawItems: Array<{ title: string; year?: number | null; tmdbId?: number }> = Array.isArray(body?.items)
        ? body.items.slice(0, MAX_BACKFILL_BATCH)
        : [];

      const creditsByTitle: Record<string, CompactMovieCredits> = {};
      let fetchedCount = 0;
      let skippedCount = 0;
      let failedCount = 0;

      // Petite concurrence de 4 pour ne jamais saturer TMDB
      const CONCURRENCY = 4;
      for (let i = 0; i < rawItems.length; i += CONCURRENCY) {
        const chunk = rawItems.slice(i, i + CONCURRENCY);
        await Promise.all(
          chunk.map(async (item) => {
            const title = String(item?.title || '').trim();
            if (!title) return;
            const norm = normalizeMovieTitleKey(title);
            if (!norm) return;

            try {
              const cached = await readCreditsFromFirestore(db, type, title, item.tmdbId);
              if (cached) {
                if (!cached.notFound) {
                  creditsByTitle[norm] = cached;
                }
                skippedCount++;
                return;
              }

              const fetched = await fetchCompactFromTmdb({
                type,
                title,
                tmdbId: item.tmdbId,
                year: item.year ?? null,
                apiKey,
              });
              if (!fetched) {
                await db
                  .collection(ALIASES_COLLECTION)
                  .doc(buildTitleAliasDocId(type, title))
                  .set({ notFound: true, type, title, updatedAt: Date.now() }, { merge: true });
                failedCount++;
                return;
              }
              await persistCompactCredits(db, fetched, title);
              creditsByTitle[norm] = fetched;
              fetchedCount++;
            } catch {
              failedCount++;
            }
          })
        );
      }

      return NextResponse.json({
        success: true,
        fetched: fetchedCount,
        skipped: skippedCount,
        failed: failedCount,
        creditsByTitle,
      });
    }

    return NextResponse.json({ success: false, error: 'Action inconnue' }, { status: 400 });
  } catch (err) {
    console.error('[movie-credits] error:', err);
    return NextResponse.json({ success: false, error: 'Erreur serveur' }, { status: 500 });
  }
}
