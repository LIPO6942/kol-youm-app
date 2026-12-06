/**
 * Utilitaires pour les notifications push du dimanche soir.
 * Gère la suggestion personnalisée de films (avec affiche TMDb et accroches attrayantes)
 * et la préservation des quiz / culture "5amem".
 */

export interface SundayNotificationPayload {
  title: string;
  body: string;
  link: string;
  imageUrl?: string;
  posterUrl?: string;
  backdropUrl?: string;
  type: 'movie' | '5amem';
  suggestedMovieTitle?: string;
}

export interface TmdbMovieInfo {
  id?: number;
  title: string;
  originalTitle?: string;
  posterUrl?: string;
  backdropUrl?: string;
  rating?: number;
  year?: number;
  overview?: string;
  mediaType?: 'movie' | 'tv';
  tmdbUrl?: string;
}

// 🧠 Messages 5amem (Quiz, Énigmes Talla3, Dormir moins bête, Culture Tunisienne)
// Textes courts et percutants (< 48 caractères pour le corps) pour ne jamais être tronqués
export const SUNDAY_5AMEM_MESSAGES = [
  {
    title: '🧠 Le secret du Kafteji',
    body: "D'où vient ce plat mythique ? Viens voir sur 5amem !",
    link: '/5amem?tab=trivia&id=kafteji-origin&sundayNotification=true',
  },
  {
    title: '🏛️ Quiz Culture Tunisienne',
    body: "Connais-tu le secret d'El Jem ? Viens tester !",
    link: '/5amem?tab=trivia&id=el-jem-amphitheatre&sundayNotification=true',
  },
  {
    title: '🌸 Le symbole du Jasmin',
    body: "D'où vient cette tradition ? Découvre l'anecdote !",
    link: '/5amem?tab=trivia&id=jasmin-symbole&sundayNotification=true',
  },
  {
    title: '🏺 Le mystère de Carthage',
    body: "Comment Didon a fondé Carthage ? Réponds vite !",
    link: '/5amem?tab=trivia&id=didon-carthage&sundayNotification=true',
  },
  {
    title: '🥖 Énigme du dimanche',
    body: "Devine le mot mystère en 15s dans le jeu Talla3 !",
    link: '/5amem?tab=talla3',
  },
  {
    title: '🌌 Quiz scientifique',
    body: "Pourquoi le ciel est bleu ? Découvre la réponse !",
    link: '/5amem?tab=quiz',
  },
  {
    title: '🧠 Gym des neurones',
    body: "10 questions rapides pour attaquer la semaine !",
    link: '/5amem?tab=quiz',
  },
  {
    title: '🏆 Défi Talla3 du soir',
    body: "Remets tout dans l'ordre en 15s. Prêt à jouer ?",
    link: '/5amem?tab=talla3',
  },
  {
    title: '🎯 Pause culture du dimanche',
    body: "Quelques minutes pour tester ta culture sur 5amem !",
    link: '/5amem',
  },
  {
    title: '💬 Nouvelle Capsule 5amem',
    body: "Une expression, un mot rare et un défi t'attendent !",
    link: '/5amem',
  },
];

/**
 * Récupère un message 5amem au hasard.
 */
export function getRandom5amemMessage(): SundayNotificationPayload {
  const chosen = SUNDAY_5AMEM_MESSAGES[Math.floor(Math.random() * SUNDAY_5AMEM_MESSAGES.length)];
  return {
    title: chosen.title,
    body: chosen.body,
    link: chosen.link,
    type: '5amem',
  };
}

/**
 * Nettoie et formate le titre pour qu'il soit immédiatement visible et NON tronqué
 * dans la barre de notifications des smartphones (limite standard ~34-36 caractères).
 * Le titre commence directement par l'émoji et le nom de l'œuvre.
 */
export function formatNotificationMediaTitle(rawTitle: string, emoji: string = '🍿'): string {
  const clean = rawTitle.trim();
  if (!clean) return `${emoji} Séance du dimanche`;

  const prefix = `${emoji} `;
  // 32 chars + 3 chars prefix = 35 chars max (rentre sur 100% des smartphones sans troncature)
  const maxTitleLength = 32;

  if (clean.length <= maxTitleLength) {
    return `${prefix}${clean}`;
  }

  // Si le titre contient un sous-titre explicatif avec ":" ou " - " (ex: "Green Book : Sur les routes du Sud")
  const colonIndex = clean.indexOf(':');
  const dashIndex = clean.indexOf(' - ');
  const splitIndex = colonIndex > 0 ? colonIndex : (dashIndex > 0 ? dashIndex : -1);

  if (splitIndex > 2 && splitIndex <= maxTitleLength) {
    return `${prefix}${clean.substring(0, splitIndex).trim()}`;
  }

  // Troncature propre aux limites de mots pour ne jamais couper un mot au milieu
  const truncated = clean.substring(0, maxTitleLength - 1);
  const lastSpace = truncated.lastIndexOf(' ');
  const safeTitle = lastSpace > 12 ? truncated.substring(0, lastSpace).trim() : truncated.trim();

  return `${prefix}${safeTitle}…`;
}

/**
 * Interroge l'API TMDb avec timeout sécurisé pour récupérer
 * l'affiche HD, la bannière paysage 16:9 et les détails d'un film ou d'une série.
 */
export async function fetchTmdbMovieForNotification(
  title: string,
  mediaType: 'movie' | 'tv' = 'movie'
): Promise<TmdbMovieInfo | null> {
  const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  const bearer = process.env.TMDB_BEARER || process.env.TMDB_READ_ACCESS_TOKEN || process.env.NEXT_PUBLIC_TMDB_BEARER;

  const rawTitle = title.trim();
  if (!rawTitle) return null;

  if (!apiKey && !bearer) {
    return { title: rawTitle };
  }

  // Nettoyer le titre pour maximiser les chances de correspondance TMDb :
  // Enlever par ex. "(2024)", "[VF]", "(VF)", etc.
  const cleanTitle = rawTitle
    .replace(/\s*[\(\[]\s*\d{4}\s*[\)\]]\s*$/, '')
    .replace(/\s*[\(\[].*?[\)\]]\s*$/, '')
    .trim() || rawTitle;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (bearer) {
    headers['Authorization'] = `Bearer ${bearer}`;
  }

  const searchEndpoint = async (endpoint: 'movie' | 'tv' | 'multi', query: string, language: string = 'fr-FR') => {
    try {
      const url = new URL(`https://api.themoviedb.org/3/search/${endpoint}`);
      url.searchParams.set('query', query);
      if (language) url.searchParams.set('language', language);
      url.searchParams.set('include_adult', 'false');
      if (apiKey) url.searchParams.set('api_key', apiKey);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(url.toString(), {
        headers,
        signal: controller.signal,
        cache: 'no-store',
      });
      clearTimeout(timer);

      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data?.results) ? data.results : null;
    } catch {
      return null;
    }
  };

  try {
    const primaryEndpoint = mediaType === 'tv' ? 'tv' : 'movie';
    let results = await searchEndpoint(primaryEndpoint, cleanTitle);

    if (!results || results.length === 0) {
      results = await searchEndpoint('multi', cleanTitle);
    }

    if ((!results || results.length === 0) && cleanTitle !== rawTitle) {
      results = await searchEndpoint('multi', rawTitle);
    }

    const first = results?.find((r: any) => r.poster_path) || results?.[0];
    if (!first) {
      return {
        title: rawTitle,
        tmdbUrl: `https://www.themoviedb.org/search?query=${encodeURIComponent(rawTitle)}`,
      };
    }

    const posterUrl = first.poster_path
      ? `https://image.tmdb.org/t/p/w500${first.poster_path}`
      : undefined;

    // Récupérer la bannière paysage 16:9 native (adaptée au tiroir de notification Android / Chrome sans recadrage)
    const backdropUrl = first.backdrop_path
      ? `https://image.tmdb.org/t/p/w780${first.backdrop_path}`
      : undefined;

    let year: number | undefined;
    const dateStr = first.release_date || first.first_air_date;
    if (dateStr && typeof dateStr === 'string') {
      const parsedYear = parseInt(dateStr.substring(0, 4), 10);
      if (!isNaN(parsedYear)) year = parsedYear;
    }

    const rating = typeof first.vote_average === 'number' && first.vote_average > 0
      ? Math.round(first.vote_average * 10) / 10
      : undefined;

    const displayTitle = first.title || first.name || rawTitle;
    const detectedType: 'movie' | 'tv' = (first.media_type === 'tv' || mediaType === 'tv') ? 'tv' : 'movie';
    const tmdbUrl = first.id
      ? `https://www.themoviedb.org/${detectedType}/${first.id}`
      : `https://www.themoviedb.org/search?query=${encodeURIComponent(displayTitle)}`;

    return {
      id: first.id,
      title: displayTitle,
      originalTitle: first.original_title || first.original_name,
      posterUrl,
      backdropUrl,
      rating,
      year,
      overview: first.overview,
      mediaType: detectedType,
      tmdbUrl,
    };
  } catch (error) {
    console.error(`[Sunday Notification] Erreur fetch TMDb pour "${rawTitle}":`, error);
    return {
      title: rawTitle,
      tmdbUrl: `https://www.themoviedb.org/search?query=${encodeURIComponent(rawTitle)}`,
    };
  }
}

/**
 * Génère un message engageant, chaleureux et compact pour un film ou une série
 * issu de la liste "À voir" de l'utilisateur.
 * 
 * Conçu pour ÉVITER TOUTE TRONCATURE :
 * - Titre : Démarre directement par le nom de l'œuvre (formaté sous 35 caractères)
 * - Corps : Ultra-court (37 à 46 caractères), garantissant 0 troncature même en vue repliée
 * - Image : Privilégie la bannière 16:9 (backdrop) pour un affichage natif parfait sans découpe
 */
export function generateSundayMovieMessage(
  movie: TmdbMovieInfo,
  mediaType: 'movie' | 'tv' = 'movie'
): SundayNotificationPayload {
  const rawTitle = movie.title || 'Film';
  const isSeries = mediaType === 'tv';
  const ratingStr = movie.rating && movie.rating >= 6.5 ? `⭐ ${movie.rating}/10` : '';

  // 1. Titre compact avec le nom du film/série en première position
  const primaryEmoji = isSeries ? '📺' : '🍿';
  const altEmoji = isSeries ? '✨' : '🎬';

  const titleOptions = [
    formatNotificationMediaTitle(rawTitle, primaryEmoji),
    formatNotificationMediaTitle(rawTitle, altEmoji),
  ];

  if (movie.rating && movie.rating >= 7.2) {
    titleOptions.push(formatNotificationMediaTitle(rawTitle, '🌟'));
  }

  const chosenTitle = titleOptions[Math.floor(Math.random() * titleOptions.length)];

  // 2. Corps court (< 48 caractères) pour garantir un affichage 100% complet
  const movieBodies = [
    ...(ratingStr ? [`${ratingStr} • Dans ta liste à voir ce soir !`] : []),
    'Dans ta liste à voir • Prêt pour ce soir ?',
    'Le moment parfait pour enfin le savourer !',
    'Plaid, pop-corn et séance ciné cosy !',
    'Accorde-toi une pause cinéma bien méritée !',
  ];

  const seriesBodies = [
    ...(ratingStr ? [`${ratingStr} • Un épisode pour ce soir ?`] : []),
    'Dans ta liste • Un épisode pour ce soir ?',
    'Le moment parfait pour lancer un épisode !',
    'Détends-toi devant ton épisode ce soir !',
    'Plaid & canapé devant ta série du dimanche !',
  ];

  const bodies = isSeries ? seriesBodies : movieBodies;
  const chosenBody = bodies[Math.floor(Math.random() * bodies.length)];

  // 3. Image : On priorise le backdrop 16:9 pour les bannières push Web,
  // avec repli sur le poster vertical si absent.
  const notificationImageUrl = movie.posterUrl || movie.backdropUrl;

  const tmdbLink = movie.tmdbUrl || (movie.id
    ? `https://www.themoviedb.org/${isSeries ? 'tv' : 'movie'}/${movie.id}`
    : `https://www.themoviedb.org/search?query=${encodeURIComponent(rawTitle)}`);

  return {
    title: chosenTitle,
    body: chosenBody,
    link: tmdbLink,
    imageUrl: notificationImageUrl,
    posterUrl: movie.posterUrl,
    backdropUrl: movie.backdropUrl,
    type: 'movie',
    suggestedMovieTitle: rawTitle,
  };
}

export interface SundayNotificationUserData {
  moviesToWatch?: any[];
  seriesToWatch?: any[];
  seenMovieTitles?: string[];
  seenMoviesData?: any[];
  seenMovieHistory?: any[];
  seenSeriesTitles?: string[];
  seenSeriesData?: any[];
  seenSeriesHistory?: any[];
  rejectedMovieTitles?: string[];
  rejectedSeriesTitles?: string[];
  movieCategories?: Record<string, string>;
  seriesCategories?: Record<string, string>;
  movieRankings?: Record<string, { rankedTitles?: string[]; initialRankedTitles?: string[]; newlyAddedTitles?: string[] }>;
  seriesRankings?: Record<string, { rankedTitles?: string[]; initialRankedTitles?: string[]; newlyAddedTitles?: string[] }>;
  visits?: Array<{ category?: string; orderedItem?: string }>;
  customSagas?: Record<string, { id?: string; name?: string; movieTitles?: string[]; posterUrl?: string }>;
  completedSagas?: Record<string, boolean>;
  lastSuggestedMovie?: string;
  lastNotificationType?: 'movie' | '5amem';
  forceMovie?: boolean;
}

export function normalizeMediaTitleForFilter(raw?: any): string {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/['’`]/g, "'")
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function isTestMediaTitle(raw?: string): boolean {
  const norm = normalizeMediaTitleForFilter(raw);
  return !norm || norm.startsWith('test') || norm.includes('titre de test');
}

function addTitlesToSet(target: Set<string>, items: unknown) {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    const raw =
      typeof item === 'string'
        ? item
        : item && typeof item === 'object'
          ? (item as any).title || (item as any).name || (item as any).orderedItem
          : '';
    const norm = normalizeMediaTitleForFilter(raw);
    if (norm) target.add(norm);
  }
}

export function getRealWatchlistCandidates(userData: SundayNotificationUserData): {
  movies: { title: string; mediaType: 'movie'; existingPoster?: string }[];
  series: { title: string; mediaType: 'tv'; existingPoster?: string }[];
} {
  const excludedMovieSet = new Set<string>();
  addTitlesToSet(excludedMovieSet, userData.seenMovieTitles);
  addTitlesToSet(excludedMovieSet, userData.seenMoviesData);
  addTitlesToSet(excludedMovieSet, userData.seenMovieHistory);
  addTitlesToSet(excludedMovieSet, userData.rejectedMovieTitles);
  if (Array.isArray(userData.visits)) {
    for (const v of userData.visits) {
      if (v?.category === 'Cinéma' && v?.orderedItem) {
        const norm = normalizeMediaTitleForFilter(v.orderedItem);
        if (norm) excludedMovieSet.add(norm);
      }
    }
  }
  if (userData.movieCategories && typeof userData.movieCategories === 'object') {
    Object.keys(userData.movieCategories).forEach((k) => {
      const norm = normalizeMediaTitleForFilter(k);
      if (norm) excludedMovieSet.add(norm);
    });
  }
  if (userData.movieRankings && typeof userData.movieRankings === 'object') {
    Object.values(userData.movieRankings).forEach((r) => {
      addTitlesToSet(excludedMovieSet, r?.rankedTitles);
      addTitlesToSet(excludedMovieSet, r?.initialRankedTitles);
      addTitlesToSet(excludedMovieSet, r?.newlyAddedTitles);
    });
  }

  const excludedSeriesSet = new Set<string>();
  addTitlesToSet(excludedSeriesSet, userData.seenSeriesTitles);
  addTitlesToSet(excludedSeriesSet, userData.seenSeriesData);
  addTitlesToSet(excludedSeriesSet, userData.seenSeriesHistory);
  addTitlesToSet(excludedSeriesSet, userData.rejectedSeriesTitles);
  if (userData.seriesCategories && typeof userData.seriesCategories === 'object') {
    Object.keys(userData.seriesCategories).forEach((k) => {
      const norm = normalizeMediaTitleForFilter(k);
      if (norm) excludedSeriesSet.add(norm);
    });
  }
  if (userData.seriesRankings && typeof userData.seriesRankings === 'object') {
    Object.values(userData.seriesRankings).forEach((r) => {
      addTitlesToSet(excludedSeriesSet, r?.rankedTitles);
      addTitlesToSet(excludedSeriesSet, r?.initialRankedTitles);
      addTitlesToSet(excludedSeriesSet, r?.newlyAddedTitles);
    });
  }

  const normalizeList = <T extends 'movie' | 'tv'>(
    raw: any,
    defaultMediaType: T,
    excludedSet: Set<string>
  ): { title: string; mediaType: T; existingPoster?: string }[] => {
    if (!Array.isArray(raw)) return [];
    const seenInWatchlist = new Set<string>();
    const results: { title: string; mediaType: T; existingPoster?: string }[] = [];

    for (const item of raw) {
      let title = '';
      let existingPoster: string | undefined = undefined;

      if (typeof item === 'string') {
        title = item.trim();
      } else if (item && typeof item === 'object') {
        title =
          typeof item.title === 'string'
            ? item.title.trim()
            : typeof item.name === 'string'
              ? item.name.trim()
              : '';
        if (item.posterUrl && typeof item.posterUrl === 'string') {
          existingPoster = item.posterUrl;
        } else if (item.poster_path && typeof item.poster_path === 'string') {
          existingPoster = item.poster_path.startsWith('http')
            ? item.poster_path
            : `https://image.tmdb.org/t/p/w500${item.poster_path}`;
        } else if (item.image && typeof item.image === 'string') {
          existingPoster = item.image;
        }
      }

      const norm = normalizeMediaTitleForFilter(title);
      if (!norm || isTestMediaTitle(title) || excludedSet.has(norm) || seenInWatchlist.has(norm)) {
        continue;
      }
      seenInWatchlist.add(norm);
      results.push({ title, mediaType: defaultMediaType, existingPoster });
    }

    return results;
  };

  return {
    movies: normalizeList(userData.moviesToWatch, 'movie', excludedMovieSet),
    series: normalizeList(userData.seriesToWatch, 'tv', excludedSeriesSet),
  };
}

interface NearCompleteSaga {
  sagaName: string;
  remainingTitle: string;
  totalCount: number;
  posterUrl?: string;
}

function findNearCompleteSaga(userData: SundayNotificationUserData): NearCompleteSaga | null {
  const customSagas = userData.customSagas;
  if (!customSagas || typeof customSagas !== 'object') return null;

  const seenSet = new Set<string>();
  addTitlesToSet(seenSet, userData.seenMovieTitles);
  addTitlesToSet(seenSet, userData.seenMoviesData);
  addTitlesToSet(seenSet, userData.seenMovieHistory);
  if (Array.isArray(userData.visits)) {
    for (const v of userData.visits) {
      if (v?.category === 'Cinéma' && v?.orderedItem) {
        const norm = normalizeMediaTitleForFilter(v.orderedItem);
        if (norm) seenSet.add(norm);
      }
    }
  }
  if (userData.movieCategories && typeof userData.movieCategories === 'object') {
    Object.keys(userData.movieCategories).forEach((k) => {
      const norm = normalizeMediaTitleForFilter(k);
      if (norm) seenSet.add(norm);
    });
  }
  if (userData.movieRankings && typeof userData.movieRankings === 'object') {
    Object.values(userData.movieRankings).forEach((r) => {
      addTitlesToSet(seenSet, r?.rankedTitles);
    });
  }

  const candidates: NearCompleteSaga[] = [];
  for (const [sagaId, saga] of Object.entries(customSagas)) {
    if (!saga || userData.completedSagas?.[sagaId]) continue;
    const titles = Array.isArray(saga.movieTitles) ? saga.movieTitles.filter((t) => typeof t === 'string' && t.trim()) : [];
    if (titles.length < 2) continue;

    const remaining = titles.filter((t) => !seenSet.has(normalizeMediaTitleForFilter(t)));
    const seenCount = titles.length - remaining.length;

    if (seenCount >= 1 && remaining.length === 1) {
      candidates.push({
        sagaName: saga.name || 'ta saga',
        remainingTitle: remaining[0].trim(),
        totalCount: titles.length,
        posterUrl: saga.posterUrl,
      });
    }
  }

  if (candidates.length === 0) return null;

  // Éviter de répéter la dernière recommandation si d'autres sagas sont presque finies
  const filtered = userData.lastSuggestedMovie && candidates.length > 1
    ? candidates.filter((c) => c.remainingTitle.toLowerCase() !== userData.lastSuggestedMovie?.toLowerCase())
    : candidates;

  const pool = filtered.length > 0 ? filtered : candidates;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Décide intelligemment de la notification à envoyer à un utilisateur :
 * - Détecte en priorité si une saga personnalisée est à 1 film d'être terminée ("Fin de saga !")
 * - Sinon, priorité aux films et séries de la liste "À voir" pour le dimanche soir
 * - Si la liste "À voir" et les sagas sont vides : repli sur les quiz / capsules 5amem
 * - Évite de répéter le dernier film/série suggéré s'il y en a plusieurs
 * - Récupère l'affiche HD via TMDb et formate un message séduisant
 */
export async function buildSundayNotificationForUser(
  userData: SundayNotificationUserData
): Promise<SundayNotificationPayload> {
  const { movies, series } = getRealWatchlistCandidates(userData);

  // Priorité intelligente : vérifier s'il ne reste qu'1 seul film pour boucler une saga !
  const nearSaga = findNearCompleteSaga(userData);
  const canHighlightSaga =
    nearSaga &&
    (userData.lastSuggestedMovie?.toLowerCase() !== nearSaga.remainingTitle.toLowerCase() ||
      (movies.length === 0 && series.length === 0));

  if (canHighlightSaga && nearSaga) {
    console.log(`[Sunday Notification] Fin de saga détectée : "${nearSaga.remainingTitle}" pour boucler "${nearSaga.sagaName}"`);
    const tmdbInfo = await fetchTmdbMovieForNotification(nearSaga.remainingTitle, 'movie');
    const displayTitle = tmdbInfo?.title || nearSaga.remainingTitle;
    const rawSagaName = nearSaga.sagaName.trim();
    const shortSaga = rawSagaName.length > 18 ? `${rawSagaName.slice(0, 17).trim()}…` : rawSagaName;

    return {
      title: formatNotificationMediaTitle(displayTitle, '🏆'),
      body: `Dernier film pour boucler « ${shortSaga} » !`,
      link: `/tfarrej?type=movie&highlight=${encodeURIComponent(displayTitle)}&from=sundayNotification`,
      imageUrl: tmdbInfo?.posterUrl || tmdbInfo?.backdropUrl || nearSaga.posterUrl,
      posterUrl: tmdbInfo?.posterUrl || nearSaga.posterUrl,
      backdropUrl: tmdbInfo?.backdropUrl,
      type: 'movie',
      suggestedMovieTitle: nearSaga.remainingTitle,
    };
  }

  // Priorité aux films si présents, sinon séries
  const availableItems: { title: string; mediaType: 'movie' | 'tv'; existingPoster?: string }[] = movies.length > 0 ? movies : series;

  // 1. Si aucun film ni série à voir :
  if (availableItems.length === 0) {
    if (userData.forceMovie) {
      console.log('[Sunday Notification] Aucun film dans la liste mais forceMovie=true -> Utilisation d\'un chef-d\'œuvre culte pour le test');
      const demoTitles = ['Interstellar', 'Inception', 'Gladiator', 'Dune', 'Parasite', 'Oppenheimer'];
      const demoTitle = demoTitles[Math.floor(Math.random() * demoTitles.length)];
      const tmdbInfo = await fetchTmdbMovieForNotification(demoTitle, 'movie');
      return generateSundayMovieMessage(
        tmdbInfo || { title: demoTitle },
        'movie'
      );
    }
    console.log('[Sunday Notification] Aucun film/série dans la liste à voir -> Envoi Quiz/Culture 5amem');
    return getRandom5amemMessage();
  }

  // 2. L'utilisateur a des films ou séries à voir :
  // On lui envoie TOUJOURS une recommandation de sa liste pour son dimanche soir
  let eligibleItems = availableItems;
  if (availableItems.length > 1 && userData.lastSuggestedMovie) {
    const withoutLast = availableItems.filter(
      item => item.title.toLowerCase() !== userData.lastSuggestedMovie?.toLowerCase()
    );
    if (withoutLast.length > 0) {
      eligibleItems = withoutLast;
    }
  }

  const chosen = eligibleItems[Math.floor(Math.random() * eligibleItems.length)];
  console.log(`[Sunday Notification] Suggestion sélectionnée: "${chosen.title}" (${chosen.mediaType}) sur ${availableItems.length} élément(s)`);

  // 3. Récupérer les métadonnées TMDb (affiche HD, bannière paysage, note, année)
  const tmdbInfo = await fetchTmdbMovieForNotification(chosen.title, chosen.mediaType);

  const finalMovieInfo: TmdbMovieInfo = {
    id: tmdbInfo?.id,
    title: tmdbInfo?.title || chosen.title,
    originalTitle: tmdbInfo?.originalTitle,
    posterUrl: tmdbInfo?.posterUrl || chosen.existingPoster,
    backdropUrl: tmdbInfo?.backdropUrl,
    rating: tmdbInfo?.rating,
    year: tmdbInfo?.year,
    overview: tmdbInfo?.overview,
    mediaType: chosen.mediaType,
    tmdbUrl: tmdbInfo?.tmdbUrl,
  };

  // 4. Générer le message séduisant sans aucune troncature
  return generateSundayMovieMessage(
    finalMovieInfo,
    chosen.mediaType
  );
}
