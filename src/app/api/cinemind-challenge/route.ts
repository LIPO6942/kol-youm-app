import { NextRequest, NextResponse } from 'next/server';
import type {
  CineMindChallenge,
  CineMindChallengeOption,
  CineMindDifficulty,
  CineMindMediaType,
} from '@/lib/5amem/capsule-types';
import {
  CINEMIND_POINTS_BY_DIFFICULTY,
  buildLocalMetadataFallbackChallenge,
  normalizeCineMindHash,
  type TfarrejWorkCandidate,
} from '@/lib/5amem/cinemind-challenge';
import {
  extractShortVerifiedQuotesFromWikitext,
  type VerifiedWikiquoteCandidate,
} from '@/lib/5amem/cinemind-wikiquote';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';
const USER_AGENT = 'KolYoumApp/1.0 (https://kol-youm.vercel.app; contact@kolyoum.app)';

interface ResolvedTmdbWork {
  tmdbId: number;
  mediaType: CineMindMediaType;
  titleFr: string;
  originalTitle: string;
  year: number | null;
  posterUrl: string | null;
  genres: string[];
  genreIds: number[];
  overview: string;
  countries: string[];
  directorOrCreator: string | null;
  castCharacters: string[];
  castActors: string[];
  keywords: string[];
  wikidataId: string | null;
  popularity: number;
  voteAverage: number;
  recommendations: Array<{
    tmdbId: number;
    title: string;
    mediaType: CineMindMediaType;
    year: number | null;
    posterUrl: string | null;
  }>;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function containsAnyTitleToken(text: string, titles: string[]): boolean {
  const normText = normalizeCineMindHash(text);
  if (!normText) return false;
  for (const rawTitle of titles) {
    const normTitle = normalizeCineMindHash(rawTitle);
    if (!normTitle || normTitle.length < 3) continue;
    if (normText.includes(normTitle)) return true;
  }
  return false;
}

function maskTitlesInText(text: string, titles: string[]): string {
  let out = text;
  for (const title of titles) {
    const trimmed = String(title || '').trim();
    if (trimmed.length < 3) continue;
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), 'cette œuvre');
  }
  return out;
}

async function resolveTmdbWork(
  candidate: TfarrejWorkCandidate,
  apiKey: string
): Promise<ResolvedTmdbWork | null> {
  const endpoint = candidate.mediaType === 'tv' ? 'tv' : 'movie';
  const yearParam =
    candidate.year && endpoint === 'movie'
      ? `&year=${candidate.year}`
      : candidate.year && endpoint === 'tv'
        ? `&first_air_date_year=${candidate.year}`
        : '';

  let searchData = await fetchJsonWithTimeout(
    `${TMDB_API_BASE}/search/${endpoint}?api_key=${apiKey}&query=${encodeURIComponent(
      candidate.title
    )}&language=fr-FR${yearParam}`
  );

  if (!searchData?.results?.length && yearParam) {
    searchData = await fetchJsonWithTimeout(
      `${TMDB_API_BASE}/search/${endpoint}?api_key=${apiKey}&query=${encodeURIComponent(
        candidate.title
      )}&language=fr-FR`
    );
  }

  const first = searchData?.results?.[0];
  if (!first?.id) return null;

  const [frDetails, enDetails] = await Promise.all([
    fetchJsonWithTimeout(
      `${TMDB_API_BASE}/${endpoint}/${first.id}?api_key=${apiKey}&language=fr-FR&append_to_response=credits,keywords,external_ids,recommendations`
    ),
    fetchJsonWithTimeout(
      `${TMDB_API_BASE}/${endpoint}/${first.id}?api_key=${apiKey}&language=en-US`
    ),
  ]);

  const details = frDetails || enDetails;
  if (!details) return null;

  const titleFr = String(details.title || details.name || candidate.title).trim();
  const originalTitle = String(
    details.original_title || details.original_name || enDetails?.title || enDetails?.name || titleFr
  ).trim();

  const dateStr = details.release_date || details.first_air_date;
  const year = dateStr ? Number.parseInt(String(dateStr).slice(0, 4), 10) || candidate.year || null : candidate.year || null;

  const posterPath = details.poster_path || first.poster_path || null;
  const posterUrl = posterPath
    ? `https://image.tmdb.org/t/p/w500${posterPath}`
    : candidate.posterUrl || null;

  const genres = Array.isArray(details.genres)
    ? details.genres.map((g: any) => String(g?.name || '').trim()).filter(Boolean)
    : candidate.genres || [];
  const genreIds = Array.isArray(details.genres)
    ? details.genres.map((g: any) => Number(g?.id)).filter(Number.isFinite)
    : [];

  const overview = String(details.overview || enDetails?.overview || '').trim();
  const countries = Array.isArray(details.production_countries)
    ? details.production_countries.map((c: any) => String(c?.name || '').trim()).filter(Boolean)
    : Array.isArray(details.origin_country)
      ? details.origin_country.map((c: any) => String(c || '').trim()).filter(Boolean)
      : candidate.country
        ? [candidate.country]
        : [];

  let directorOrCreator: string | null = null;
  if (endpoint === 'movie' && Array.isArray(details.credits?.crew)) {
    const dir = details.credits.crew.find((c: any) => c?.job === 'Director');
    if (dir?.name) directorOrCreator = String(dir.name).trim();
  } else if (endpoint === 'tv' && Array.isArray(details.created_by) && details.created_by[0]?.name) {
    directorOrCreator = String(details.created_by[0].name).trim();
  }

  const castList = Array.isArray(details.credits?.cast) ? details.credits.cast.slice(0, 10) : [];
  const castCharacters = castList
    .map((c: any) => String(c?.character || '').trim())
    .filter(Boolean);
  const castActors = castList
    .map((c: any) => String(c?.name || '').trim())
    .filter(Boolean);

  const rawKeywords = details.keywords?.keywords || details.keywords?.results || [];
  const keywords = Array.isArray(rawKeywords)
    ? rawKeywords
        .slice(0, 8)
        .map((k: any) => String(k?.name || '').trim())
        .filter(Boolean)
    : [];

  const recommendations = Array.isArray(details.recommendations?.results)
    ? details.recommendations.results.slice(0, 8).map((r: any) => {
        const rDate = r.release_date || r.first_air_date;
        return {
          tmdbId: Number(r.id),
          title: String(r.title || r.name || '').trim(),
          mediaType: endpoint as CineMindMediaType,
          year: rDate ? Number.parseInt(String(rDate).slice(0, 4), 10) || null : null,
          posterUrl: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : null,
        };
      }).filter((r: any) => Boolean(r.title))
    : [];

  return {
    tmdbId: Number(details.id),
    mediaType: endpoint,
    titleFr,
    originalTitle,
    year,
    posterUrl,
    genres,
    genreIds,
    overview,
    countries,
    directorOrCreator,
    castCharacters,
    castActors,
    keywords,
    wikidataId: details.external_ids?.wikidata_id ? String(details.external_ids.wikidata_id) : null,
    popularity: Number(details.popularity || 0),
    voteAverage: Number(details.vote_average || candidate.rating || 0),
    recommendations,
  };
}

async function fetchVerifiedWikiquoteExpression(
  work: ResolvedTmdbWork,
  usedExpressionHashes: string[]
): Promise<{
  candidate: VerifiedWikiquoteCandidate;
  sourceLabel: string;
  sourceUrl: string;
} | null> {
  if (!work.wikidataId) return null;

  const wdData = await fetchJsonWithTimeout(
    `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      work.wikidataId
    )}&props=sitelinks&sitefilter=frwikiquote|enwikiquote&format=json`,
    5500
  );

  const entity = wdData?.entities?.[work.wikidataId];
  const sitelinks = entity?.sitelinks || {};
  const titleVariants = [work.titleFr, work.originalTitle].filter(Boolean);

  // Priorité FR puis EN
  const sources: Array<{ lang: 'fr' | 'en'; host: string; pageTitle: string }> = [];
  if (sitelinks.frwikiquote?.title) {
    sources.push({
      lang: 'fr',
      host: 'fr.wikiquote.org',
      pageTitle: String(sitelinks.frwikiquote.title),
    });
  }
  if (sitelinks.enwikiquote?.title) {
    sources.push({
      lang: 'en',
      host: 'en.wikiquote.org',
      pageTitle: String(sitelinks.enwikiquote.title),
    });
  }

  for (const src of sources) {
    const parseData = await fetchJsonWithTimeout(
      `https://${src.host}/w/api.php?action=parse&page=${encodeURIComponent(
        src.pageTitle
      )}&prop=wikitext&redirects=1&format=json`,
      6000
    );

    const wikitext: string | undefined = parseData?.parse?.wikitext?.['*'];
    if (!wikitext) continue;

    const extracted = extractShortVerifiedQuotesFromWikitext({
      wikitext,
      language: src.lang,
      titles: titleVariants,
      tmdbCharacters: work.castCharacters,
      usedExpressionHashes,
    });

    if (extracted.length > 0) {
      const chosen = extracted[0];
      const pageSlug = encodeURIComponent(src.pageTitle.replace(/\s+/g, '_'));
      return {
        candidate: chosen,
        sourceLabel: src.lang === 'fr' ? 'Wikiquote (FR)' : 'Wikiquote (EN)',
        sourceUrl: `https://${src.host}/wiki/${pageSlug}`,
      };
    }
  }

  return null;
}

function cleanAndParseJson(rawText: string): any | null {
  try {
    return JSON.parse(rawText);
  } catch {
    const cleaned = rawText
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first !== -1 && last > first) {
      try {
        return JSON.parse(cleaned.slice(first, last + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function generateWithQwenSafe(params: {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
}): Promise<any | null> {
  const { apiKey, systemPrompt, userPrompt } = params;
  const model = 'qwen/qwen3.8-27b';
  const { isGroqModelAvailable, recordGroqModelStatus } = await import('@/lib/5amem/groq-guard');
  if (!isGroqModelAvailable(model)) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    let res: Response;
    try {
      res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.55,
          max_tokens: 700,
          reasoning_effort: 'none',
          response_format: { type: 'json_object' },
        }),
        signal: controller.signal,
        cache: 'no-store',
      });
    } finally {
      clearTimeout(timer);
    }

    recordGroqModelStatus(model, res.status, res.headers.get('retry-after'));
    if (!res.ok) return null;

    const data = await res.json();
    const rawContent = data?.choices?.[0]?.message?.content;
    if (typeof rawContent === 'string') {
      const parsed = cleanAndParseJson(rawContent);
      if (parsed) return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

async function buildSpoilerFreeQuoteContext(params: {
  work: ResolvedTmdbWork;
  quote: VerifiedWikiquoteCandidate;
  groqApiKey?: string;
}): Promise<string> {
  const { work, quote, groqApiKey } = params;
  const fallback = `Réplique authentique issue de « ${work.titleFr} »${
    work.year ? ` (${work.year})` : ''
  }${work.genres.length > 0 ? ` — ${work.genres.slice(0, 2).join(', ')}` : ''}.${
    work.overview ? ` Ambiance : ${maskTitlesInText(work.overview, [work.titleFr, work.originalTitle]).slice(0, 145)}…` : ''
  }`;

  if (!groqApiKey) return fallback;

  const parsed = await generateWithQwenSafe({
    apiKey: groqApiKey,
    systemPrompt: `Tu es rédacteur cinéma pour l'app Kol Youm.
RÈGLES STRICTES :
1. N'invente AUCUNE citation et ne modifie jamais la citation vérifiée fournie.
2. Rédige UNIQUEMENT un court contexte en français (1 à 2 phrases max, <= 180 caractères) qui aide à situer le ton/univers de cette réplique vérifiée SANS révéler de spoiler majeur ni la fin.
3. Si la réplique est en anglais, intègre brièvement son sens en français dans le contexte.
Réponds uniquement en JSON : { "context": "..." }`,
    userPrompt: JSON.stringify({
      title: work.titleFr,
      year: work.year,
      genres: work.genres.slice(0, 3),
      verifiedQuote: quote.expression,
      quoteLanguage: quote.language,
      verifiedCharacter: quote.character,
      overviewSnippet: work.overview.slice(0, 280),
    }),
  });

  const ctx = typeof parsed?.context === 'string' ? parsed.context.trim() : '';
  return ctx.length >= 20 && ctx.length <= 240 ? ctx : fallback;
}

async function buildVerifiedMetadataClue(params: {
  work: ResolvedTmdbWork;
  difficulty: CineMindDifficulty;
  distractorTitles: string[];
  groqApiKey?: string;
  usedExpressionHashes: string[];
}): Promise<{ clue: string; context: string; hash: string }> {
  const { work, difficulty, distractorTitles, groqApiKey, usedExpressionHashes } = params;
  const forbiddenTitles = [work.titleFr, work.originalTitle, ...distractorTitles].filter(Boolean);
  const maskedOverview = maskTitlesInText(work.overview, forbiddenTitles);

  const deterministicClue = (() => {
    const genreLabel = work.genres.slice(0, 2).join(' & ') || 'Œuvre marquante';
    const yearInfo = work.year ? ` (${work.year})` : '';
    const originInfo = work.countries[0] ? ` • Origine : ${work.countries[0]}` : '';
    const creatorInfo =
      difficulty !== 'hard' && work.directorOrCreator
        ? `, signée ${work.directorOrCreator}`
        : '';
    const snippet = maskedOverview
      ? ` Indice : « ${maskedOverview.slice(0, 115).trim().replace(/[,;:.!?]+$/, '')}… »`
      : '';
    return `${genreLabel}${yearInfo}${originInfo}${creatorInfo}.${snippet}`.trim();
  })();

  const deterministicContext = `Métadonnées vérifiées TMDB pour « ${work.titleFr} »${
    work.year ? ` (${work.year})` : ''
  }${work.directorOrCreator ? ` • ${work.directorOrCreator}` : ''}${
    work.genres.length > 0 ? ` • ${work.genres.slice(0, 2).join(', ')}` : ''
  }.`;

  if (!groqApiKey) {
    return {
      clue: deterministicClue,
      context: deterministicContext,
      hash: normalizeCineMindHash(deterministicClue) || `meta:${work.mediaType}:${work.tmdbId}`,
    };
  }

  const difficultyGuide =
    difficulty === 'hard'
      ? 'Niveau Difficile : indice subtil axé sur l’atmosphère et les enjeux sans donner d’année exacte ni de nom propre.'
      : difficulty === 'easy'
        ? 'Niveau Facile : indice clair mentionnant volontiers le thème principal, le genre et l’époque.'
        : 'Niveau Intermédiaire : indice équilibré et évocateur sans révéler le titre.';

  const parsed = await generateWithQwenSafe({
    apiKey: groqApiKey,
    systemPrompt: `Tu es animateur du défi CinéMind sur Kol Youm.
RÈGLES ABSOLUES :
1. INTERDICTION TOTALE d'inventer ou d'attribuer une citation, réplique ou dialogue.
2. Rédige UNIQUEMENT un indice descriptif original en français (1 à 2 phrases, max 175 caractères) strictement basé sur les métadonnées TMDB vérifiées fournies.
3. N'écris JAMAIS le titre (ni français, ni original), ni les titres distracteurs, ni de spoiler majeur de la fin.
4. ${difficultyGuide}
Réponds uniquement en JSON : { "clue": "...", "context": "..." }`,
    userPrompt: JSON.stringify({
      genres: work.genres.slice(0, 3),
      year: difficulty === 'hard' ? undefined : work.year,
      countries: work.countries.slice(0, 2),
      directorOrCreator: difficulty === 'easy' ? work.directorOrCreator : undefined,
      keywords: work.keywords.slice(0, 5),
      maskedSynopsis: maskedOverview.slice(0, 320),
    }),
  });

  const candidateClue = typeof parsed?.clue === 'string' ? parsed.clue.trim() : '';
  const candidateContext = typeof parsed?.context === 'string' ? parsed.context.trim() : '';

  const isSafeClue =
    candidateClue.length >= 24 &&
    candidateClue.length <= 210 &&
    !containsAnyTitleToken(candidateClue, forbiddenTitles) &&
    !candidateClue.includes('«') && // éviter qu'une IA ne déguise une fausse réplique entre guillemets
    !usedExpressionHashes.includes(normalizeCineMindHash(candidateClue));

  const finalClue = isSafeClue ? candidateClue : deterministicClue;
  const finalContext =
    candidateContext.length >= 20 && candidateContext.length <= 240
      ? candidateContext
      : deterministicContext;

  return {
    clue: finalClue,
    context: finalContext,
    hash: normalizeCineMindHash(finalClue) || `meta:${work.mediaType}:${work.tmdbId}`,
  };
}

function selectOrderedCandidates(params: {
  watchedWorks: TfarrejWorkCandidate[];
  watchlistWorks: TfarrejWorkCandidate[];
  usedWorkKeys: string[];
  lastMediaType: CineMindMediaType | null;
  difficulty: CineMindDifficulty;
}): TfarrejWorkCandidate[] {
  const { watchedWorks, watchlistWorks, usedWorkKeys, lastMediaType, difficulty } = params;
  const usedSet = new Set(usedWorkKeys);

  const scoreAndSort = (list: TfarrejWorkCandidate[]) => {
    const copy = [...list];
    if (difficulty === 'easy') {
      copy.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      const topHalf = shuffleArray(copy.slice(0, Math.max(4, Math.ceil(copy.length / 2))));
      return [...topHalf, ...shuffleArray(copy.slice(topHalf.length))];
    }
    return shuffleArray(copy);
  };

  const interleaveByPreferredMedia = (list: TfarrejWorkCandidate[]) => {
    const preferred: CineMindMediaType = lastMediaType === 'movie' ? 'tv' : 'movie';
    const first = list.filter((item) => item.mediaType === preferred);
    const second = list.filter((item) => item.mediaType !== preferred);
    const merged: TfarrejWorkCandidate[] = [];
    const maxLen = Math.max(first.length, second.length);
    for (let i = 0; i < maxLen; i++) {
      if (first[i]) merged.push(first[i]);
      if (second[i]) merged.push(second[i]);
    }
    return merged;
  };

  const unseenWatched = watchedWorks.filter(
    (w) => !usedSet.has(`${w.mediaType}:${normalizeCineMindHash(w.title)}`)
  );
  const seenBeforeWatched = watchedWorks.filter((w) =>
    usedSet.has(`${w.mediaType}:${normalizeCineMindHash(w.title)}`)
  );
  const unseenWatchlist = watchlistWorks.filter(
    (w) => !usedSet.has(`${w.mediaType}:${normalizeCineMindHash(w.title)}`)
  );

  return [
    ...interleaveByPreferredMedia(scoreAndSort(unseenWatched)),
    ...interleaveByPreferredMedia(scoreAndSort(seenBeforeWatched)),
    ...interleaveByPreferredMedia(scoreAndSort(unseenWatchlist)),
  ];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const cycleNumber = Number(body?.cycleNumber) || 1;
    const triggerCapsuleId = String(body?.triggerCapsuleId || `cycle_${cycleNumber}`);
    const difficulty: CineMindDifficulty =
      body?.difficulty === 'easy' || body?.difficulty === 'hard' ? body.difficulty : 'medium';
    const watchedWorks: TfarrejWorkCandidate[] = Array.isArray(body?.watchedWorks)
      ? body.watchedWorks
      : [];
    const watchlistWorks: TfarrejWorkCandidate[] = Array.isArray(body?.watchlistWorks)
      ? body.watchlistWorks
      : [];
    const usedExpressionHashes: string[] = Array.isArray(body?.usedExpressionHashes)
      ? body.usedExpressionHashes
      : [];
    const usedWorkKeys: string[] = Array.isArray(body?.usedWorkKeys) ? body.usedWorkKeys : [];
    const lastMediaType: CineMindMediaType | null =
      body?.lastMediaType === 'movie' || body?.lastMediaType === 'tv' ? body.lastMediaType : null;

    const groqApiKey =
      process.env.GROQ_API_KEY?.trim() ||
      (typeof body?.clientGroqKey === 'string' ? body.clientGroqKey.trim() : '') ||
      undefined;
    const tmdbApiKey = process.env.TMDB_API_KEY?.trim();

    if (!tmdbApiKey) {
      const localFallback = buildLocalMetadataFallbackChallenge({
        cycleNumber,
        triggerCapsuleId,
        difficulty,
        usedWorkKeys,
      });
      return NextResponse.json({ success: true, challenge: localFallback });
    }

    const orderedCandidates = selectOrderedCandidates({
      watchedWorks,
      watchlistWorks,
      usedWorkKeys,
      lastMediaType,
      difficulty,
    });

    const fallbackSeeds: TfarrejWorkCandidate[] = [
      { title: 'Inception', mediaType: 'movie', isWatched: false, year: 2010 },
      { title: 'Breaking Bad', mediaType: 'tv', isWatched: false, year: 2008 },
      { title: 'Parasite', mediaType: 'movie', isWatched: false, year: 2019 },
      { title: 'Dark', mediaType: 'tv', isWatched: false, year: 2017 },
      { title: 'Interstellar', mediaType: 'movie', isWatched: false, year: 2014 },
      { title: 'Severance', mediaType: 'tv', isWatched: false, year: 2022 },
    ];

    const usedWorkSet = new Set(usedWorkKeys);
    const sortedFallbackSeeds = shuffleArray(fallbackSeeds).sort((a, b) => {
      const aUsed = usedWorkSet.has(`${a.mediaType}:${normalizeCineMindHash(a.title)}`) ? 1 : 0;
      const bUsed = usedWorkSet.has(`${b.mediaType}:${normalizeCineMindHash(b.title)}`) ? 1 : 0;
      return aUsed - bUsed;
    });

    const poolToTry = [...orderedCandidates.slice(0, 6), ...sortedFallbackSeeds];

    let resolvedBest: {
      candidate: TfarrejWorkCandidate;
      tmdb: ResolvedTmdbWork;
      wikiquote: { candidate: VerifiedWikiquoteCandidate; sourceLabel: string; sourceUrl: string } | null;
    } | null = null;

    for (const candidate of poolToTry) {
      const tmdb = await resolveTmdbWork(candidate, tmdbApiKey);
      if (!tmdb) continue;

      const wikiquote = await fetchVerifiedWikiquoteExpression(tmdb, usedExpressionHashes);
      if (wikiquote) {
        resolvedBest = { candidate, tmdb, wikiquote };
        break;
      }

      if (!resolvedBest) {
        resolvedBest = { candidate, tmdb, wikiquote: null };
      }

      // Chercher jusqu'à 4 œuvres pour maximiser les chances d'une vraie expression Wikiquote
      if (poolToTry.indexOf(candidate) >= 3) break;
    }

    if (!resolvedBest) {
      const localFallback = buildLocalMetadataFallbackChallenge({
        cycleNumber,
        triggerCapsuleId,
        difficulty,
        usedWorkKeys,
      });
      return NextResponse.json({ success: true, challenge: localFallback });
    }

    const { candidate: chosenCandidate, tmdb: targetTmdb, wikiquote } = resolvedBest;

    // Sélectionner 3 distracteurs plausibles (historique Tfarrej -> recommandations TMDB)
    const distractorList: Array<{
      title: string;
      mediaType: CineMindMediaType;
      year?: number | null;
      posterUrl?: string | null;
    }> = [];
    const usedOptionTitles = new Set<string>([
      normalizeCineMindHash(targetTmdb.titleFr),
      normalizeCineMindHash(targetTmdb.originalTitle),
    ]);

    const pushDistractor = (item: {
      title: string;
      mediaType: CineMindMediaType;
      year?: number | null;
      posterUrl?: string | null;
    }) => {
      const norm = normalizeCineMindHash(item.title);
      if (!norm || usedOptionTitles.has(norm)) return;
      usedOptionTitles.add(norm);
      distractorList.push(item);
    };

    const userSameType = shuffleArray(
      [...watchedWorks, ...watchlistWorks].filter((w) => w.mediaType === targetTmdb.mediaType)
    );
    const userOtherType = shuffleArray(
      [...watchedWorks, ...watchlistWorks].filter((w) => w.mediaType !== targetTmdb.mediaType)
    );

    for (const item of userSameType) {
      if (distractorList.length >= 3) break;
      pushDistractor({
        title: item.title,
        mediaType: item.mediaType,
        year: item.year ?? null,
        posterUrl: item.posterUrl ?? null,
      });
    }
    for (const rec of targetTmdb.recommendations) {
      if (distractorList.length >= 3) break;
      pushDistractor(rec);
    }
    for (const item of userOtherType) {
      if (distractorList.length >= 3) break;
      pushDistractor({
        title: item.title,
        mediaType: item.mediaType,
        year: item.year ?? null,
        posterUrl: item.posterUrl ?? null,
      });
    }
    for (const fb of fallbackSeeds) {
      if (distractorList.length >= 3) break;
      pushDistractor({
        title: fb.title,
        mediaType: fb.mediaType,
        year: fb.year ?? null,
        posterUrl: null,
      });
    }

    const rawOptions = shuffleArray([
      {
        title: targetTmdb.titleFr,
        mediaType: targetTmdb.mediaType,
        year: targetTmdb.year,
        posterUrl: targetTmdb.posterUrl,
        isTarget: true,
      },
      ...distractorList.slice(0, 3).map((d) => ({ ...d, isTarget: false })),
    ]);

    const options: CineMindChallengeOption[] = rawOptions.map((opt, idx) => ({
      id: `opt_${cycleNumber}_${idx}`,
      title: opt.title,
      mediaType: opt.mediaType,
      year: opt.year ?? null,
      posterUrl: opt.posterUrl ?? null,
    }));

    const targetIndex = rawOptions.findIndex((o) => o.isTarget);
    const correctOptionId = options[targetIndex >= 0 ? targetIndex : 0].id;
    // N'afficher Film ou Série que si toutes les propositions partagent le même type (ne révèle jamais la réponse)
    const showMediaTypeHint = options.every((o) => o.mediaType === targetTmdb.mediaType);

    const workKey = `${targetTmdb.mediaType}:${targetTmdb.tmdbId || normalizeCineMindHash(targetTmdb.titleFr)}`;
    const watchedMemory = chosenCandidate.isWatched
      ? {
          title: chosenCandidate.title || targetTmdb.titleFr,
          mediaType: targetTmdb.mediaType,
          viewedAt: chosenCandidate.viewedAt,
          addedAt: chosenCandidate.addedAt,
          watchedInCinema: chosenCandidate.watchedInCinema,
          cinemaPlace: chosenCandidate.cinemaPlace,
          year: chosenCandidate.year ?? targetTmdb.year ?? undefined,
          rating: chosenCandidate.rating ?? targetTmdb.rating,
          country: chosenCandidate.country ?? targetTmdb.country,
          genres: chosenCandidate.genres?.length ? chosenCandidate.genres : targetTmdb.genres,
        }
      : undefined;

    if (wikiquote) {
      const context = await buildSpoilerFreeQuoteContext({
        work: targetTmdb,
        quote: wikiquote.candidate,
        groqApiKey,
      });

      const challenge: CineMindChallenge = {
        id: `cinemind_${cycleNumber}_${Date.now()}`,
        cycleNumber,
        triggerCapsuleId,
        createdAt: Date.now(),
        mode: 'quote',
        promptText: wikiquote.candidate.expression,
        answerTitle: targetTmdb.titleFr,
        answerMediaType: targetTmdb.mediaType,
        answerYear: targetTmdb.year,
        posterUrl: targetTmdb.posterUrl,
        character: wikiquote.candidate.character,
        context,
        sourceLabel: wikiquote.sourceLabel,
        sourceUrl: wikiquote.sourceUrl,
        options,
        correctOptionId,
        showMediaTypeHint,
        difficulty,
        pointsValue: CINEMIND_POINTS_BY_DIFFICULTY[difficulty],
        isFromWatchedHistory: chosenCandidate.isWatched,
        watchedMemory,
        workKey,
        expressionHash: wikiquote.candidate.expressionHash,
      };

      return NextResponse.json({ success: true, challenge });
    }

    const metadataClue = await buildVerifiedMetadataClue({
      work: targetTmdb,
      difficulty,
      distractorTitles: distractorList.map((d) => d.title),
      groqApiKey,
      usedExpressionHashes,
    });

    const challenge: CineMindChallenge = {
      id: `cinemind_${cycleNumber}_${Date.now()}`,
      cycleNumber,
      triggerCapsuleId,
      createdAt: Date.now(),
      mode: 'metadata_clue',
      promptText: metadataClue.clue,
      answerTitle: targetTmdb.titleFr,
      answerMediaType: targetTmdb.mediaType,
      answerYear: targetTmdb.year,
      posterUrl: targetTmdb.posterUrl,
      character: null,
      context: metadataClue.context,
      sourceLabel: 'TMDB (métadonnées vérifiées)',
      sourceUrl: `https://www.themoviedb.org/${targetTmdb.mediaType}/${targetTmdb.tmdbId}`,
      options,
      correctOptionId,
      showMediaTypeHint,
      difficulty,
      pointsValue: CINEMIND_POINTS_BY_DIFFICULTY[difficulty],
      isFromWatchedHistory: chosenCandidate.isWatched,
      workKey,
      expressionHash: metadataClue.hash,
    };

    return NextResponse.json({ success: true, challenge });
  } catch (err) {
    console.error('[CinéMind Challenge API] Erreur:', err);
    return NextResponse.json({ success: false, error: 'Impossible de générer le défi CinéMind' }, { status: 500 });
  }
}
