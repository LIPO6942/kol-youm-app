
import { doc, setDoc, getDoc, serverTimestamp, arrayUnion, arrayRemove, writeBatch, updateDoc, deleteField } from "firebase/firestore";
import { db as firestoreDb } from "./client";
import { getUserFromDb, storeUserInDb } from "@/lib/indexeddb";
import { mergeVisits, validateVisitsMutation } from "@/lib/khrouj-visits-manager";
import { withOfflineFallback } from "@/lib/offline-sync-queue";
import type { CompletedCapsuleRecord, LetterReserveState, CineMindState } from "@/lib/5amem/capsule-types";
import type { WardrobeProductTransform } from "@/lib/stylek/product-image-transform";
import { mergeCompletedCapsules, mergeFavoritesSavoir, type SavedSavoirItem } from "@/lib/5amem/capsule-storage";
import { mergeCineMindStates, saveLocalCineMindState } from "@/lib/5amem/cinemind-challenge";
import { mergeLetterReserveStates, saveLocalLetterReserveState } from "@/lib/5amem/letter-reserve";

// ── Déclaré ici en premier pour éviter tout problème de TDZ ou de bundling ──
export const isTestMovieTitle = (title?: any): boolean => {
    if (!title || typeof title !== 'string') return false;
    const t = title.trim().toLowerCase();
    return t === 'test00' || t === 'test000' || t === 'test0' || /^test\s*0+$/i.test(t);
};

/** Clé sûre pour Firestore (sans points/slashs) identifiant l'origine d'un film/série « À voir ». */
export function normalizeWatchlistSourceKey(title?: string | null): string {
    return String(title || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

export type WardrobeItem = {
    id: string; // Unique ID, e.g., timestamp + random string
    type: 'haut' | 'bas' | 'chaussures' | 'accessoires';
    style: 'Professionnel' | 'Décontracté' | 'Chic' | 'Sportif';
    photoDataUri: string; // This will now store the Cloudinary URL
    createdAt: number; // Timestamp for sorting
    matchingColors?: {
        name: string;
        hex: string;
    }[];
    /** Métadonnées expérimentales AI Product Image Transformation (photoDataUri original JAMAIS écrasé). */
    productImageTransform?: WardrobeProductTransform;
};

export type PlaceItem = {
    id: string;
    name: string;
    category: 'café' | 'restaurant' | 'fast-food' | 'bar' | 'parc' | 'musée' | 'cinéma' | 'théâtre' | 'autre';
    address?: string;
    description?: string;
    predefinedArea?: string;
    createdAt: any;
};

export type VisitLog = {
    id: string;
    placeName: string;
    category: string;
    date: number; // timestamp
    orderedItem?: string;
    note?: string; // free-text note (used for Kharjet outings)
    zone?: string; // Zone géographique enregistrée (ex: Lac 2, La Marsa, etc.)
    country?: string; // Pays visité (ex: envoyé par Momenty / Passeport Momenty)
    source?: 'momenty' | 'app';
    isPending?: boolean;
    awaitingOrderFollowup?: boolean;
    orderFollowupNotified?: boolean;
    possibleCategories?: string[];
    momentyUrl?: string;
    momentyImageUrl?: string;
    dishName?: string;
    description?: string;
    instantId?: string;
};

export type BrainAttempt = {
    id: string;
    type: 'quiz' | 'talla3';
    category?: string; // category of the quiz
    score: number;
    totalQuestions: number;
    date: number; // timestamp
};

export type TriviaFeedback = {
    triviaId: string;
    rating: 'interessant' | 'pas_interessant' | 'mi_interessant';
    timestamp: number;
    category?: string;
};

export const MOVIE_CATEGORIES = [
  'Drame',
  'Comédie',
  'Histoire/Guerre',
  'Sci-Fi',
  'Action',
  'Autobiographie/Histoire réelle',
  'Romance',
  'Horreur/Thriller psy',
  'Animation',
  'Crime/Policier',
  'Fantaisie',
  'Documentaire',
] as const;


export type MovieCategory = typeof MOVIE_CATEGORIES[number];

export const MOVIE_CATEGORY_CONFIG: Record<MovieCategory, {
  label: string;
  shortLabel?: string;
  emoji: string;
  color: string;
  badgeBg: string;
  border: string;
  glow?: string;
  gradient?: string;
}> = {
  'Drame': {
    label: 'Drame',
    shortLabel: 'Drame',
    emoji: '🎭',
    color: 'text-rose-400',
    badgeBg: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    border: 'border-rose-500/40',
    glow: 'shadow-[0_0_12px_rgba(244,63,94,0.25)]',
    gradient: 'from-rose-500/20 to-pink-500/10',
  },
  'Comédie': {
    label: 'Comédie',
    shortLabel: 'Comédie',
    emoji: '😂',
    color: 'text-amber-400',
    badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    border: 'border-amber-500/40',
    glow: 'shadow-[0_0_12px_rgba(245,158,11,0.25)]',
    gradient: 'from-amber-500/20 to-yellow-500/10',
  },
  'Histoire/Guerre': {
    label: 'Histoire/Guerre',
    shortLabel: 'Histoire/Guerre',
    emoji: '⚔️',
    color: 'text-orange-400',
    badgeBg: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    border: 'border-orange-500/40',
    glow: 'shadow-[0_0_12px_rgba(249,115,22,0.25)]',
    gradient: 'from-orange-500/20 to-amber-600/10',
  },
  'Sci-Fi': {
    label: 'Sci-Fi/Tech',
    shortLabel: 'Sci-Fi/Tech',
    emoji: '🚀',
    color: 'text-cyan-400',
    badgeBg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    border: 'border-cyan-500/40',
    glow: 'shadow-[0_0_12px_rgba(6,182,212,0.25)]',
    gradient: 'from-cyan-500/20 to-blue-500/10',
  },
  'Action': {
    label: 'Action',
    shortLabel: 'Action',
    emoji: '💥',
    color: 'text-red-400',
    badgeBg: 'bg-red-500/15 text-red-300 border-red-500/30',
    border: 'border-red-500/40',
    glow: 'shadow-[0_0_12px_rgba(239,68,68,0.25)]',
    gradient: 'from-red-500/20 to-rose-600/10',
  },
  'Autobiographie/Histoire réelle': {
    label: 'Autobiographie/Histoire réelle',
    shortLabel: 'Autobio / Réel',
    emoji: '📖',
    color: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    border: 'border-emerald-500/40',
    glow: 'shadow-[0_0_12px_rgba(16,185,129,0.25)]',
    gradient: 'from-emerald-500/20 to-teal-500/10',
  },
  'Romance': {
    label: 'Romance',
    shortLabel: 'Romance',
    emoji: '💖',
    color: 'text-pink-400',
    badgeBg: 'bg-pink-500/20 text-pink-300 border-pink-500/35',
    border: 'border-pink-500/40',
    glow: 'shadow-[0_0_12px_rgba(236,72,153,0.3)]',
    gradient: 'from-pink-500/25 to-rose-500/15',
  },
  'Horreur/Thriller psy': {
    label: 'Horreur/Thriller psy',
    shortLabel: 'Horreur / Thriller',
    emoji: '👻',
    color: 'text-violet-400',
    badgeBg: 'bg-violet-950/40 text-violet-300 border-violet-500/40',
    border: 'border-violet-500/50',
    glow: 'shadow-[0_0_12px_rgba(139,92,246,0.3)]',
    gradient: 'from-violet-900/30 to-purple-950/40',
  },
  'Animation': {
    label: 'Animation',
    shortLabel: 'Animation',
    emoji: '🎨',
    color: 'text-sky-400',
    badgeBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    border: 'border-sky-500/50',
    glow: 'shadow-[0_0_12px_rgba(14,165,233,0.3)]',
    gradient: 'from-sky-500/25 to-blue-600/15',
  },
  'Crime/Policier': {
    label: 'Crime/Policier',
    shortLabel: 'Crime / Polar',
    emoji: '🕵️‍♂️',
    color: 'text-blue-400',
    badgeBg: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    border: 'border-blue-500/40',
    glow: 'shadow-[0_0_12px_rgba(59,130,246,0.25)]',
    gradient: 'from-blue-500/20 to-indigo-600/10',
  },
  'Fantaisie': {
    label: 'Fantaisie',
    shortLabel: 'Fantaisie',
    emoji: '🧙‍♂️',
    color: 'text-fuchsia-400',
    badgeBg: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    border: 'border-fuchsia-500/40',
    glow: 'shadow-[0_0_12px_rgba(217,70,239,0.25)]',
    gradient: 'from-fuchsia-500/20 to-purple-600/10',
  },
  'Documentaire': {
    label: 'Documentaire',
    shortLabel: 'Docu',
    emoji: '🎙️',
    color: 'text-teal-400',
    badgeBg: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    border: 'border-teal-500/40',
    glow: 'shadow-[0_0_12px_rgba(20,184,166,0.25)]',
    gradient: 'from-teal-500/20 to-cyan-600/10',
  },
};


export type MonthlyMovieRanking = {
    monthKey: string;             // e.g. "2026-09"
    rankedTitles: string[];       // Ordered list of titles [1st, 2nd, 3rd, ...]
    publishedAt: number;          // Timestamp when first published
    updatedAt?: number;           // Timestamp when last updated
    initialRankedTitles: string[];// Snapshot of original ranking at publish time
    newlyAddedTitles?: string[];  // Titles inserted in duels after publish time
    hasUpdatesSincePublish: boolean; // Flag indicating incremental duels were performed
};

export type MovieCollectionInfo = {
    id: number | string;
    name: string;
    posterUrl?: string;
    backdropUrl?: string;
    isCustom?: boolean;
};

export type CustomSaga = {
    id: string;
    name: string;
    movieTitles: string[];
    posterUrl?: string;
    createdAt?: number;
};

export type SagaRanking = {
    sagaId: string;
    sagaName: string;
    rankedTitles: string[];
    updatedAt: number;
};

export type SeenMovie = {
    title: string;
    viewedAt?: number; // timestamp of when the movie was watched
    addedAt: number; // timestamp of when it was added to the list
    posterUrl?: string;
    year?: number;
    rating?: number;
    watchedInCinema?: boolean;
    cinemaPlace?: string;
    genres?: string[];
    category?: MovieCategory;
    collection?: MovieCollectionInfo;
    country?: string;
    countryCode?: string;
};

export type UserProfile = {
    uid: string;
    email: string | null;
    gender?: 'Homme' | 'Femme';
    age?: number; // Deprecated: use birthdate instead
    birthdate?: string; // Format: YYYY-MM-DD
    heightCm?: number | null; // Taille en cm (adaptation silhouette Stylek)
    weightKg?: number | null; // Poids en kg (adaptation silhouette Stylek)
    personalizationComplete: boolean;
    createdAt: any;
    // These lists are synced via Firestore
    seenMovieTitles?: string[];
    seenMoviesData?: SeenMovie[]; // New: detailed seen movies with dates
    movieCategories?: Record<string, MovieCategory>; // Map: normalized title -> Category
    rejectedMovieTitles?: string[];
    moviesToWatch?: string[];
    // Series lists
    seenSeriesTitles?: string[];
    seenSeriesData?: SeenMovie[];
    rejectedSeriesTitles?: string[];
    seriesToWatch?: string[];
    /** Origine des titres ajoutés dans « À voir » (clé normalisée sans point -> '5amem') */
    watchlistSources?: Record<string, string>;
    seenKhroujSuggestions?: string[];
    momentyPassportCountries?: string[]; // Pays visités synchronisés depuis Passeport Momenty
    visitedCountries?: string[]; // Alias optionnel de pays visités
    wardrobe?: WardrobeItem[];
    places?: PlaceItem[];
    visits?: VisitLog[];
    brainAttempts?: BrainAttempt[];
    seenQuestions?: string[];
    seenTalla3Challenges?: string[];
    triviaFeedback?: TriviaFeedback[];
    completedCapsules?: CompletedCapsuleRecord[];
    favoritesSavoir?: SavedSavoirItem[];
    letterReserveState?: LetterReserveState;
    cineMindState?: CineMindState;
    // Tfarrej preferences
    preferredCountries?: string[];
    preferredMinRating?: number;
    // Atlas des Saveurs
    specialtyImages?: Record<string, string>; // Map of specialty name to image URL, emoji, or Lucide icon string
    specialtyColors?: Record<string, string>; // Map of specialty name to custom hex color
    // Passeport Culinaire — Règles personnalisées & checklist goûtée dehors
    customDishRules?: Record<string, string>; // Map: normalized dish keyword → cuisine label (e.g. { 'osban': 'Tunisien' })
    outsideChecklistTastings?: Record<string, { label?: string; place?: string; date: number }>; // Map: `${cuisine}::${dishId}` → tasting dehors
    // Push Notifications
    notificationsEnabled?: boolean;
    notificationsEnabledAt?: string;
    fcmToken?: string;
    // Mes Salles de Cinéma (indépendant des zones)
    cinemaTheaters?: string[];
    // Classements mensuels de films vus (Jeux de duels)
    movieRankings?: Record<string, MonthlyMovieRanking>;
    // Classements et catégories de séries vus (Jeux de duels)
    seriesRankings?: Record<string, MonthlyMovieRanking>;
    seriesCategories?: Record<string, MovieCategory>;
    // Sagas / Trilogies
    customSagas?: Record<string, CustomSaga>; // sagaId -> CustomSaga
    sagaRankings?: Record<string, SagaRanking>; // sagaId -> SagaRanking
    movieSagaLinks?: Record<string, string>; // normalized movie title -> sagaId
    completedSagas?: Record<string, boolean>; // sagaId -> true si terminée

    // These are stored ONLY in IndexedDB for privacy
    fullBodyPhotoUrl?: string; // This will also be a Cloudinary URL
    closeupPhotoUrl?: string; // This will also be a Cloudinary URL
};

export async function createUserProfile(uid: string, data: { email: string | null }) {
    const userProfile: UserProfile = {
        uid,
        email: data.email,
        personalizationComplete: false,
        createdAt: serverTimestamp(),
        seenMovieTitles: [],
        rejectedMovieTitles: [],
        moviesToWatch: [],
        seenSeriesTitles: [],
        rejectedSeriesTitles: [],
        seriesToWatch: [],
        seenKhroujSuggestions: [],
        wardrobe: [],
        places: [],
        preferredCountries: [],
        preferredMinRating: 6,
        fullBodyPhotoUrl: '',
        closeupPhotoUrl: '',
        specialtyImages: {},
        specialtyColors: {},
        customDishRules: {},
        outsideChecklistTastings: {},
        cinemaTheaters: [],
        brainAttempts: [],
        seenQuestions: [],
        seenTalla3Challenges: [],
        triviaFeedback: [],
        completedCapsules: [],
        favoritesSavoir: [],
    };
    const { fullBodyPhotoUrl, closeupPhotoUrl, ...firestoreProfile } = userProfile;
    await setDoc(doc(firestoreDb, "users", uid), firestoreProfile);
    await storeUserInDb(uid, userProfile);
    return userProfile;
}

export async function updateUserProfile(uid: string, data: Partial<Omit<UserProfile, 'uid' | 'email' | 'createdAt'>>, localOnly: boolean = false) {
    const firestoreData: { [key: string]: any } = {};
    const localData: { [key: string]: any } = {};

    for (const key in data) {
        if (key === 'fullBodyPhotoUrl' || key === 'closeupPhotoUrl') {
            localData[key] = (data as any)[key];
        } else {
            if (key === 'seenMovieTitles' || key === 'rejectedMovieTitles' || key === 'moviesToWatch' || key === 'seenSeriesTitles' || key === 'rejectedSeriesTitles' || key === 'seriesToWatch' || key === 'seenKhroujSuggestions' || key === 'wardrobe' || key === 'places' || key === 'cinemaTheaters' || key === 'brainAttempts' || key === 'seenQuestions' || key === 'seenTalla3Challenges' || key === 'triviaFeedback') {
                firestoreData[key] = arrayUnion(...(data as any)[key]);
            } else {
                firestoreData[key] = (data as any)[key];
            }
            localData[key] = (data as any)[key];
        }
    }

    if (!localOnly && Object.keys(firestoreData).length > 0) {
        const userRef = doc(firestoreDb, 'users', uid);
        await setDoc(userRef, firestoreData, { merge: true });
    }

    const localProfile = await getUserFromDb(uid);
    const hasLocalPhotos = 'fullBodyPhotoUrl' in data || 'closeupPhotoUrl' in data;
    if (localProfile || hasLocalPhotos) {
        const baseProfile: UserProfile = localProfile ?? {
            uid,
            email: null,
            personalizationComplete: false,
            createdAt: null,
        };
        const updatedProfile: UserProfile = { ...baseProfile, ...data };

        if (data.seenMovieTitles) {
            updatedProfile.seenMovieTitles = Array.from(new Set([...(baseProfile.seenMovieTitles || []), ...data.seenMovieTitles]));
        }
        if (data.rejectedMovieTitles) {
            updatedProfile.rejectedMovieTitles = Array.from(new Set([...(baseProfile.rejectedMovieTitles || []), ...data.rejectedMovieTitles]));
        }
        if (data.moviesToWatch) {
            updatedProfile.moviesToWatch = Array.from(new Set([...(baseProfile.moviesToWatch || []), ...data.moviesToWatch]));
        }
        if (data.seenSeriesTitles) {
            updatedProfile.seenSeriesTitles = Array.from(new Set([...(baseProfile.seenSeriesTitles || []), ...data.seenSeriesTitles]));
        }
        if (data.rejectedSeriesTitles) {
            updatedProfile.rejectedSeriesTitles = Array.from(new Set([...(baseProfile.rejectedSeriesTitles || []), ...data.rejectedSeriesTitles]));
        }
        if (data.seriesToWatch) {
            updatedProfile.seriesToWatch = Array.from(new Set([...(baseProfile.seriesToWatch || []), ...data.seriesToWatch]));
        }
        if (data.watchlistSources) {
            updatedProfile.watchlistSources = {
                ...(baseProfile.watchlistSources || {}),
                ...data.watchlistSources,
            };
        }
        if (data.seenKhroujSuggestions) {
            updatedProfile.seenKhroujSuggestions = Array.from(new Set([...(baseProfile.seenKhroujSuggestions || []), ...data.seenKhroujSuggestions]));
        }
        if (data.wardrobe) {
            const allItems = [...(baseProfile.wardrobe || []), ...data.wardrobe];
            const uniqueItems = Array.from(new Map(allItems.map(item => [item.id, item])).values());
            updatedProfile.wardrobe = uniqueItems;
        }
        if (data.places) {
            const allPlaces = [...(baseProfile.places || []), ...data.places];
            const uniquePlaces = Array.from(new Map(allPlaces.map(place => [place.id, place])).values());
            updatedProfile.places = uniquePlaces;
        }
        if (data.cinemaTheaters) {
            updatedProfile.cinemaTheaters = Array.from(new Set([...(baseProfile.cinemaTheaters || []), ...data.cinemaTheaters]));
        }
        if (data.brainAttempts) {
            const allItems = [...(baseProfile.brainAttempts || []), ...data.brainAttempts];
            const uniqueItems = Array.from(new Map(allItems.map(item => [item.id, item])).values());
            updatedProfile.brainAttempts = uniqueItems;
        }
        if (data.seenQuestions) {
            updatedProfile.seenQuestions = Array.from(new Set([...(baseProfile.seenQuestions || []), ...data.seenQuestions]));
        }
        if (data.seenTalla3Challenges) {
            updatedProfile.seenTalla3Challenges = Array.from(new Set([...(baseProfile.seenTalla3Challenges || []), ...data.seenTalla3Challenges]));
        }
        if (data.triviaFeedback) {
            const allItems = [...(baseProfile.triviaFeedback || []), ...data.triviaFeedback];
            const uniqueItems = Array.from(new Map(allItems.map(item => [item.triviaId, item])).values());
            updatedProfile.triviaFeedback = uniqueItems;
        }

        await storeUserInDb(uid, updatedProfile);

        if (typeof window !== 'undefined' && hasLocalPhotos) {
            window.dispatchEvent(
                new CustomEvent('kolyoum_local_photos_updated', {
                    detail: {
                        ...(data.fullBodyPhotoUrl !== undefined ? { fullBodyPhotoUrl: data.fullBodyPhotoUrl } : {}),
                        ...(data.closeupPhotoUrl !== undefined ? { closeupPhotoUrl: data.closeupPhotoUrl } : {}),
                    },
                })
            );
        }
    }
}

export async function removeMovieFromList(
    uid: string,
    listName: 'moviesToWatch' | 'seenMovieTitles' | 'seriesToWatch' | 'seenSeriesTitles' | 'rejectedMovieTitles' | 'rejectedSeriesTitles',
    movieTitle: string
) {
    const cleanStr = (s?: string) => (s || '').toLowerCase().trim().replace(/['’`]/g, "'");
    const norm = cleanStr(movieTitle);
    const isMatch = (s?: string) => cleanStr(s) === norm;
    const effectiveUid = uid && uid !== 'guest' ? uid : 'guest';
    const isSeenMovies = listName === 'seenMovieTitles';
    const isSeenSeries = listName === 'seenSeriesTitles';
    const now = Date.now();

    // ── 1. Nettoyage synchrone immédiat dans localStorage (Rankings & Cache) ──
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            if (isSeenMovies) {
                // A. Nettoyage de la map globale de tous les classements 'kolyoum_movie_rankings'
                const allRankingsRaw = localStorage.getItem('kolyoum_movie_rankings');
                if (allRankingsRaw) {
                    const allRankings = JSON.parse(allRankingsRaw);
                    let changed = false;
                    Object.keys(allRankings).forEach(monthKey => {
                        const r = allRankings[monthKey];
                        if (r) {
                            const origLen = (r.rankedTitles || []).length;
                            r.rankedTitles = (r.rankedTitles || []).filter((t: string) => !isMatch(t));
                            r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => !isMatch(t));
                            r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => !isMatch(t));
                            if (r.movieCatalog) {
                                Object.keys(r.movieCatalog).forEach(catKey => {
                                    if (isMatch(catKey)) {
                                        delete r.movieCatalog[catKey];
                                    }
                                });
                            }
                            if (origLen !== (r.rankedTitles || []).length) {
                                r.updatedAt = now;
                                changed = true;
                            }
                        }
                    });
                    if (changed) {
                        localStorage.setItem('kolyoum_movie_rankings', JSON.stringify(allRankings));
                    }
                }

                // B. Nettoyage de toutes les clés individuelles kolyoum_movie_ranking_*
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (k && k.startsWith('kolyoum_movie_ranking_')) {
                        const item = localStorage.getItem(k);
                        if (item) {
                            try {
                                const parsed = JSON.parse(item);
                                if (parsed && Array.isArray(parsed.rankedTitles)) {
                                    const origLen = parsed.rankedTitles.length;
                                    parsed.rankedTitles = parsed.rankedTitles.filter((t: string) => !isMatch(t));
                                    parsed.initialRankedTitles = (parsed.initialRankedTitles || []).filter((t: string) => !isMatch(t));
                                    parsed.newlyAddedTitles = (parsed.newlyAddedTitles || []).filter((t: string) => !isMatch(t));
                                    if (parsed.movieCatalog) {
                                        Object.keys(parsed.movieCatalog).forEach(catKey => {
                                            if (isMatch(catKey)) {
                                                delete parsed.movieCatalog[catKey];
                                            }
                                        });
                                    }
                                    if (origLen !== parsed.rankedTitles.length) {
                                        parsed.updatedAt = now;
                                        localStorage.setItem(k, JSON.stringify(parsed));
                                    }
                                }
                            } catch {}
                        }
                    }
                }
            } else if (isSeenSeries) {
                // Nettoyage séries
                const allSeriesRaw = localStorage.getItem('kolyoum_series_rankings');
                if (allSeriesRaw) {
                    const allSeries = JSON.parse(allSeriesRaw);
                    let changed = false;
                    Object.keys(allSeries).forEach(monthKey => {
                        const r = allSeries[monthKey];
                        if (r) {
                            const origLen = (r.rankedTitles || []).length;
                            r.rankedTitles = (r.rankedTitles || []).filter((t: string) => !isMatch(t));
                            r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => !isMatch(t));
                            r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => !isMatch(t));
                            if (r.movieCatalog) {
                                Object.keys(r.movieCatalog).forEach(catKey => {
                                    if (isMatch(catKey)) {
                                        delete r.movieCatalog[catKey];
                                    }
                                });
                            }
                            if (origLen !== (r.rankedTitles || []).length) {
                                r.updatedAt = now;
                                changed = true;
                            }
                        }
                    });
                    if (changed) {
                        localStorage.setItem('kolyoum_series_rankings', JSON.stringify(allSeries));
                    }
                }

                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (k && k.startsWith('kolyoum_series_ranking_')) {
                        const item = localStorage.getItem(k);
                        if (item) {
                            try {
                                const parsed = JSON.parse(item);
                                if (parsed && Array.isArray(parsed.rankedTitles)) {
                                    const origLen = parsed.rankedTitles.length;
                                    parsed.rankedTitles = parsed.rankedTitles.filter((t: string) => !isMatch(t));
                                    parsed.initialRankedTitles = (parsed.initialRankedTitles || []).filter((t: string) => !isMatch(t));
                                    parsed.newlyAddedTitles = (parsed.newlyAddedTitles || []).filter((t: string) => !isMatch(t));
                                    if (parsed.movieCatalog) {
                                        Object.keys(parsed.movieCatalog).forEach(catKey => {
                                            if (isMatch(catKey)) {
                                                delete parsed.movieCatalog[catKey];
                                            }
                                        });
                                    }
                                    if (origLen !== parsed.rankedTitles.length) {
                                        parsed.updatedAt = now;
                                        localStorage.setItem(k, JSON.stringify(parsed));
                                    }
                                }
                            } catch {}
                        }
                    }
                }
            }
        } catch (e) {
            console.warn("Erreur nettoyage localStorage rankings:", e);
        }
    }

    // ── 2. Nettoyage persistant dans IndexedDB ──
    const localProfile = await getUserFromDb(effectiveUid);
    if (localProfile) {
        const updatedProfile = { ...localProfile } as any;
        const current: string[] = Array.isArray(updatedProfile[listName]) ? updatedProfile[listName] : [];
        updatedProfile[listName] = current.filter((t: string) => !isMatch(t));
        const sourceKey = (listName === 'moviesToWatch' || listName === 'seriesToWatch')
            ? normalizeWatchlistSourceKey(movieTitle)
            : '';
        if (sourceKey && updatedProfile.watchlistSources?.[sourceKey]) {
            const copy = { ...updatedProfile.watchlistSources };
            delete copy[sourceKey];
            updatedProfile.watchlistSources = copy;
        }

        if (isSeenMovies) {
            if (updatedProfile.seenMoviesData) {
                updatedProfile.seenMoviesData = updatedProfile.seenMoviesData.filter((m: any) => !isMatch(m?.title));
            }
            if (updatedProfile.seenMovieHistory) {
                updatedProfile.seenMovieHistory = updatedProfile.seenMovieHistory.filter((m: any) => !isMatch(m?.title));
            }
            if (updatedProfile.movieRankings) {
                const updatedRankings = { ...updatedProfile.movieRankings };
                Object.keys(updatedRankings).forEach(key => {
                    const r = updatedRankings[key];
                    if (r) {
                        r.rankedTitles = (r.rankedTitles || []).filter((t: string) => !isMatch(t));
                        r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => !isMatch(t));
                        r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => !isMatch(t));
                        if (r.movieCatalog) {
                            Object.keys(r.movieCatalog).forEach(catKey => {
                                if (isMatch(catKey)) {
                                    delete r.movieCatalog[catKey];
                                }
                            });
                        }
                        r.updatedAt = now;
                    }
                });
                updatedProfile.movieRankings = updatedRankings;
            }
            if (updatedProfile.movieCategories) {
                const copy = { ...updatedProfile.movieCategories };
                Object.keys(copy).forEach(k => {
                    if (isMatch(k)) delete copy[k];
                });
                updatedProfile.movieCategories = copy;
            }
            if (updatedProfile.movieSagaLinks) {
                const copy = { ...updatedProfile.movieSagaLinks };
                Object.keys(copy).forEach(k => {
                    if (isMatch(k)) delete copy[k];
                });
                updatedProfile.movieSagaLinks = copy;
            }
            // Khrouj visits are immutable past logs and are never mutated or synced by Tfarrej movie deletions
            // Strictement ajouter à rejectedMovieTitles pour bloquer toute réapparition
            const rejected = Array.isArray(updatedProfile.rejectedMovieTitles) ? updatedProfile.rejectedMovieTitles : [];
            if (!rejected.some((t: string) => isMatch(t))) {
                updatedProfile.rejectedMovieTitles = [...rejected, movieTitle];
            }
        } else if (isSeenSeries) {
            if (updatedProfile.seenSeriesData) {
                updatedProfile.seenSeriesData = updatedProfile.seenSeriesData.filter((m: any) => !isMatch(m?.title));
            }
            if (updatedProfile.seriesRankings) {
                const updatedRankings = { ...updatedProfile.seriesRankings };
                Object.keys(updatedRankings).forEach(key => {
                    const r = updatedRankings[key];
                    if (r) {
                        r.rankedTitles = (r.rankedTitles || []).filter((t: string) => !isMatch(t));
                        r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => !isMatch(t));
                        r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => !isMatch(t));
                        if (r.movieCatalog) {
                            Object.keys(r.movieCatalog).forEach(catKey => {
                                if (isMatch(catKey)) {
                                    delete r.movieCatalog[catKey];
                                }
                            });
                        }
                        r.updatedAt = now;
                    }
                });
                updatedProfile.seriesRankings = updatedRankings;
            }
            if (updatedProfile.seriesCategories) {
                const copy = { ...updatedProfile.seriesCategories };
                Object.keys(copy).forEach(k => {
                    if (isMatch(k)) delete copy[k];
                });
                updatedProfile.seriesCategories = copy;
            }
            const rejectedSeries = Array.isArray(updatedProfile.rejectedSeriesTitles) ? updatedProfile.rejectedSeriesTitles : [];
            if (!rejectedSeries.some((t: string) => isMatch(t))) {
                updatedProfile.rejectedSeriesTitles = [...rejectedSeries, movieTitle];
            }
        }

        // Sauvegarde instantanée dans IndexedDB
        await storeUserInDb(effectiveUid, updatedProfile);

        // ── 3. Notification synchrone des composants de l'application ──
        if (typeof window !== 'undefined') {
            const detail = {
                mediaType: isSeenSeries ? 'tv' : 'movie',
                deletedTitle: movieTitle,
                updatedProfile,
            };
            window.dispatchEvent(new CustomEvent('kolyoum_ranking_updated', { detail }));
            if (isSeenSeries) {
                window.dispatchEvent(new CustomEvent('kolyoum_series_ranking_updated', { detail }));
            }
            window.dispatchEvent(new CustomEvent('kolyoum_movie_deleted', { detail }));
            window.dispatchEvent(new CustomEvent('storage'));
        }

        // ── 4. Synchronisation Cloud Firestore en tâche de fond (Non bloquante !) ──
        if (uid && uid !== 'guest') {
            try {
                const userRef = doc(firestoreDb, 'users', uid);
                const syncPayload: Record<string, any> = {
                    [listName]: updatedProfile[listName] || [],
                };
                if (sourceKey) {
                    syncPayload.watchlistSources = { [sourceKey]: deleteField() };
                }
                if (isSeenMovies) {
                    syncPayload.seenMoviesData = updatedProfile.seenMoviesData || [];
                    if (updatedProfile.movieRankings) syncPayload.movieRankings = updatedProfile.movieRankings;
                    if (updatedProfile.rejectedMovieTitles) syncPayload.rejectedMovieTitles = updatedProfile.rejectedMovieTitles;
                    if (updatedProfile.movieCategories) syncPayload.movieCategories = updatedProfile.movieCategories;
                } else if (isSeenSeries) {
                    syncPayload.seenSeriesData = updatedProfile.seenSeriesData || [];
                    if (updatedProfile.seriesRankings) syncPayload.seriesRankings = updatedProfile.seriesRankings;
                    if (updatedProfile.rejectedSeriesTitles) syncPayload.rejectedSeriesTitles = updatedProfile.rejectedSeriesTitles;
                    if (updatedProfile.seriesCategories) syncPayload.seriesCategories = updatedProfile.seriesCategories;
                }
                // Exécution en tâche de fond : aucune attente bloquante pour l'utilisateur
                setDoc(userRef, syncPayload, { merge: true }).catch((err) => {
                    console.warn('Firestore sync failed in background removeMovieFromList:', err);
                });
            } catch (err) {
                console.warn('Firestore background dispatch failed in removeMovieFromList:', err);
            }
        }
    }
}


export async function addWardrobeItem(uid: string, item: Omit<WardrobeItem, 'id' | 'createdAt'>) {
    const newItem: WardrobeItem = {
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        createdAt: Date.now(),
    };

    // ONLY update Firestore. The onSnapshot listener in useAuth will handle updating the local state and IndexedDB.
    const userRef = doc(firestoreDb, 'users', uid);
    await setDoc(userRef, {
        wardrobe: arrayUnion(newItem)
    }, { merge: true });
}

export async function deleteWardrobeItem(uid: string, itemToDelete: WardrobeItem) {
    // First, try to delete the original image from Cloudinary
    try {
        const response = await fetch('/api/delete-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageUrl: itemToDelete.photoDataUri }),
        });
        const result = await response.json();
        if (!response.ok) {
            // Log the error but proceed with Firestore deletion anyway,
            // as the image might already be deleted or the URL is invalid.
            console.warn(`Could not delete image from Cloudinary: ${result.error}`);
        }
    } catch (error) {
        console.error("Error calling delete-image API route:", error);
    }

    // Nettoyer aussi l'éventuelle version studio transformée distincte (sans bloquer la suppression)
    const transformed = itemToDelete.productImageTransform;
    if (transformed?.transformedImageUrl && transformed.transformedImageUrl !== itemToDelete.photoDataUri) {
        try {
            await fetch('/api/wardrobe/delete-transformed-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    transformedImageUrl: transformed.transformedImageUrl,
                    transformedPublicId: transformed.transformedPublicId,
                    originalImageUrl: itemToDelete.photoDataUri,
                }),
            });
        } catch (err) {
            console.warn('Could not delete transformed studio image:', err);
        }
    }

    // Then, delete the item from Firestore.
    // The onSnapshot listener in useAuth will handle updating the local state and IndexedDB.
    const userRef = doc(firestoreDb, 'users', uid);
    await setDoc(userRef, {
        wardrobe: arrayRemove(itemToDelete)
    }, { merge: true });
}

/**
 * Enregistre de façon non destructive le résultat expérimental `productImageTransform`
 * sur UN article existant, en préservant strictement `photoDataUri` et tous les autres champs.
 */
export async function updateWardrobeItemTransform(
    uid: string,
    itemId: string,
    transform: WardrobeProductTransform | null
): Promise<WardrobeItem | null> {
    if (!uid || uid === 'guest' || !itemId) {
        throw new Error('Utilisateur authentifié et article requis.');
    }

    const userRef = doc(firestoreDb, 'users', uid);
    let currentWardrobe: WardrobeItem[] = [];
    const snap = await getDoc(userRef);
    if (snap.exists()) {
        const data = snap.data() as UserProfile;
        currentWardrobe = Array.isArray(data?.wardrobe) ? data.wardrobe : [];
    } else {
        const localProfile = await getUserFromDb(uid);
        currentWardrobe = Array.isArray(localProfile?.wardrobe) ? localProfile.wardrobe : [];
    }

    const idx = currentWardrobe.findIndex((item) => item.id === itemId);
    if (idx === -1) {
        throw new Error('Article introuvable dans votre garde-robe.');
    }

    const existing = currentWardrobe[idx];
    // Clone pur sans jamais muter photoDataUri, id, type, style, createdAt ou matchingColors
    const updatedItem: WardrobeItem = { ...existing };
    if (transform === null) {
        delete updatedItem.productImageTransform;
    } else {
        updatedItem.productImageTransform = transform;
    }

    const updatedWardrobe = currentWardrobe.map((it, i) => (i === idx ? updatedItem : it));
    await setDoc(userRef, { wardrobe: updatedWardrobe }, { merge: true });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        await storeUserInDb(uid, {
            ...localProfile,
            wardrobe: updatedWardrobe,
        });
    }

    return updatedItem;
}

export async function addPlace(uid: string, place: Omit<PlaceItem, 'id' | 'createdAt'>) {
    const newPlace: PlaceItem = {
        ...place,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        createdAt: serverTimestamp(),
    };

    const userRef = doc(firestoreDb, 'users', uid);
    await setDoc(userRef, {
        places: arrayUnion(newPlace)
    }, { merge: true });

    // Update local state
    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = {
            ...localProfile,
            places: [...(localProfile.places || []), newPlace]
        };
        await storeUserInDb(uid, updatedProfile);
    }
}

export async function deletePlace(uid: string, placeToDelete: PlaceItem) {
    const userRef = doc(firestoreDb, 'users', uid);
    await setDoc(userRef, {
        places: arrayRemove(placeToDelete)
    }, { merge: true });

    // Update local state
    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = {
            ...localProfile,
            places: (localProfile.places || []).filter(p => p.id !== placeToDelete.id)
        };
        await storeUserInDb(uid, updatedProfile);
    }
}

export async function addSeenQuestions(uid: string, questionIds: string[]) {
    const userRef = doc(firestoreDb, 'users', uid);
    await setDoc(userRef, {
        seenQuestions: arrayUnion(...questionIds)
    }, { merge: true });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = {
            ...localProfile,
            seenQuestions: Array.from(new Set([...(localProfile.seenQuestions || []), ...questionIds]))
        };
        await storeUserInDb(uid, updatedProfile);
    }
}

export async function addSeenTalla3Challenges(uid: string, challengeIds: string[]) {
    const userRef = doc(firestoreDb, 'users', uid);
    await setDoc(userRef, {
        seenTalla3Challenges: arrayUnion(...challengeIds)
    }, { merge: true });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = {
            ...localProfile,
            seenTalla3Challenges: Array.from(new Set([...(localProfile.seenTalla3Challenges || []), ...challengeIds]))
        };
        await storeUserInDb(uid, updatedProfile);
    }
}

export async function addTriviaFeedback(uid: string, feedback: TriviaFeedback) {
    const userRef = doc(firestoreDb, 'users', uid);
    await setDoc(userRef, {
        triviaFeedback: arrayUnion(feedback)
    }, { merge: true });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const currentFeedback = localProfile.triviaFeedback || [];
        const filteredFeedback = currentFeedback.filter(f => f.triviaId !== feedback.triviaId);
        const updatedProfile = {
            ...localProfile,
            triviaFeedback: [...filteredFeedback, feedback]
        };
        await storeUserInDb(uid, updatedProfile);
    }
}


export async function moveItemFromWatchlistToSeen(uid: string, title: string, type: 'movie' | 'tv' = 'movie') {
    const userRef = doc(firestoreDb, "users", uid);

    const seenItem: SeenMovie = {
        title: title,
        viewedAt: Date.now(),
        addedAt: Date.now(),
    };

    const watchlistField = type === 'movie' ? 'moviesToWatch' : 'seriesToWatch';
    const seenTitlesField = type === 'movie' ? 'seenMovieTitles' : 'seenSeriesTitles';
    const seenDataField = type === 'movie' ? 'seenMoviesData' : 'seenSeriesData';
    const sourceKey = normalizeWatchlistSourceKey(title);

    const payload: Record<string, any> = {
        [watchlistField]: arrayRemove(title),
        [seenTitlesField]: arrayUnion(title),
        [seenDataField]: arrayUnion(seenItem)
    };
    if (sourceKey) {
        payload.watchlistSources = { [sourceKey]: deleteField() };
    }
    await setDoc(userRef, payload, { merge: true });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = { ...localProfile } as any;
        updatedProfile[watchlistField] = (updatedProfile[watchlistField] || []).filter((t: string) => t !== title);
        updatedProfile[seenTitlesField] = Array.from(new Set([...(updatedProfile[seenTitlesField] || []), title]));
        updatedProfile[seenDataField] = [...(updatedProfile[seenDataField] || []).filter((m: any) => m.title !== title), seenItem];
        if (sourceKey && updatedProfile.watchlistSources?.[sourceKey]) {
            const copy = { ...updatedProfile.watchlistSources };
            delete copy[sourceKey];
            updatedProfile.watchlistSources = copy;
        }
        await storeUserInDb(uid, updatedProfile);
    }
}

export async function moveMovieFromWatchlistToSeen(uid: string, movieTitle: string) {
    return moveItemFromWatchlistToSeen(uid, movieTitle, 'movie');
}

export async function removeMovieFromSeenList(uid: string, movieTitle: string) {
    await removeMovieFromList(uid, 'seenMovieTitles', movieTitle);
}

export async function moveSeriesFromWatchlistToSeen(uid: string, seriesTitle: string) {
    return moveItemFromWatchlistToSeen(uid, seriesTitle, 'tv');
}

export async function removeSeriesFromSeenList(uid: string, seriesTitle: string) {
    await removeMovieFromList(uid, 'seenSeriesTitles', seriesTitle);
}

// Add an item to the watchlist
export async function addItemToWatchlist(uid: string, title: string, type: 'movie' | 'tv' = 'movie') {
    const userRef = doc(firestoreDb, "users", uid);
    const watchlistField = type === 'movie' ? 'moviesToWatch' : 'seriesToWatch';

    // ── Optimistic local update first (instant UI feedback) ──────────────────
    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = { ...localProfile } as any;
        updatedProfile[watchlistField] = Array.from(new Set([...(updatedProfile[watchlistField] || []), title]));
        await storeUserInDb(uid, updatedProfile);
    }

    // ── Firestore sync in background (doesn't block UI) ──────────────────────
    setDoc(userRef, {
        [watchlistField]: arrayUnion(title)
    }, { merge: true }).catch(e => console.warn('Firestore addItemToWatchlist:', e));
}

export async function addMovieToWatchlist(uid: string, movieTitle: string) {
    return addItemToWatchlist(uid, movieTitle, 'movie');
}

export async function addSeriesToWatchlist(uid: string, seriesTitle: string) {
    return addItemToWatchlist(uid, seriesTitle, 'tv');
}

// Add a series to seen list with viewing date (for manual entry)
export async function addSeenSeriesWithDate(
    uid: string,
    series: {
        title: string;
        viewedAt: number;
        posterUrl?: string;
        year?: number;
        rating?: number;
        category?: MovieCategory;
        country?: string;
    }
) {
    const userRef = doc(firestoreDb, "users", uid);
    const cleanStr = (s?: any) => String(s || '').toLowerCase().trim().replace(/['’`]/g, "'");
    const norm = cleanStr(series.title);

    const seenSeries: any = {
        title: series.title,
        viewedAt: series.viewedAt,
        addedAt: Date.now(),
    };

    if (series.posterUrl) seenSeries.posterUrl = series.posterUrl;
    if (series.year !== undefined && series.year !== null) seenSeries.year = series.year;
    if (series.rating !== undefined && series.rating !== null) seenSeries.rating = series.rating;
    if (series.category) seenSeries.category = series.category;
    if (series.country) seenSeries.country = series.country;

    // ── Optimistic local update first (instant UI feedback) ──────────────────
    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedCategories = {
            ...(localProfile.seriesCategories || {}),
            ...(series.category ? { [norm]: series.category } : {}),
        };

        // Scrub re-added series from seriesRankings in the profile
        const updatedRankings = { ...(localProfile.seriesRankings || {}) };
        let rankingsChanged = false;
        Object.keys(updatedRankings).forEach(mKey => {
            const r = updatedRankings[mKey];
            if (r) {
                const b = (r.rankedTitles || []).length;
                const filteredRanked = (r.rankedTitles || []).filter((t: string) => cleanStr(t) !== norm);
                const filteredInit = (r.initialRankedTitles || []).filter((t: string) => cleanStr(t) !== norm);
                const filteredNew = (r.newlyAddedTitles || []).filter((t: string) => cleanStr(t) !== norm);
                if (b !== filteredRanked.length) rankingsChanged = true;
                const updatedR = {
                    ...r,
                    rankedTitles: filteredRanked,
                    initialRankedTitles: filteredInit,
                    newlyAddedTitles: filteredNew,
                    updatedAt: Date.now(),
                };
                if (updatedR.movieCatalog) {
                    Object.keys(updatedR.movieCatalog).forEach(catKey => {
                        if (cleanStr(catKey) === norm) {
                            delete updatedR.movieCatalog[catKey];
                            rankingsChanged = true;
                        }
                    });
                }
                updatedRankings[mKey] = updatedR;
            }
        });

        const seriesSourceKey = normalizeWatchlistSourceKey(series.title);
        const updatedSources = localProfile.watchlistSources ? { ...localProfile.watchlistSources } : undefined;
        if (updatedSources && seriesSourceKey) delete updatedSources[seriesSourceKey];

        const updatedProfile = {
            ...localProfile,
            seriesToWatch: (localProfile.seriesToWatch || []).filter((t: string) => cleanStr(t) !== norm),
            seenSeriesTitles: Array.from(new Set([...(localProfile.seenSeriesTitles || []).filter((t: string) => cleanStr(t) !== norm), series.title])),
            seenSeriesData: [...(localProfile.seenSeriesData || []).filter(m => cleanStr(m.title) !== norm), seenSeries],
            seriesCategories: updatedCategories,
            seriesRankings: updatedRankings,
            ...(updatedSources ? { watchlistSources: updatedSources } : {}),
            // Remove from rejected list so it reappears as a fresh entry
            rejectedSeriesTitles: (localProfile.rejectedSeriesTitles || []).filter((t: string) => cleanStr(t) !== norm),
        };
        await storeUserInDb(uid, updatedProfile);

        // ── Scrub re-added title from all cached series rankings in localStorage
        if (typeof window !== 'undefined') {
            try {
                // 1. Global map: kolyoum_series_rankings
                const allRaw = localStorage.getItem('kolyoum_series_rankings');
                if (allRaw) {
                    const allRankings: Record<string, any> = JSON.parse(allRaw);
                    let changed = false;
                    Object.keys(allRankings).forEach(mKey => {
                        const r = allRankings[mKey];
                        if (r && Array.isArray(r.rankedTitles)) {
                            const before = r.rankedTitles.length;
                            r.rankedTitles = r.rankedTitles.filter(
                                (t: string) => cleanStr(t) !== norm
                            );
                            if (Array.isArray(r.initialRankedTitles)) {
                                r.initialRankedTitles = r.initialRankedTitles.filter(
                                    (t: string) => cleanStr(t) !== norm
                                );
                            }
                            if (Array.isArray(r.newlyAddedTitles)) {
                                r.newlyAddedTitles = r.newlyAddedTitles.filter(
                                    (t: string) => cleanStr(t) !== norm
                                );
                            }
                            if (r.rankedTitles.length !== before) changed = true;
                        }
                    });
                    if (changed) localStorage.setItem('kolyoum_series_rankings', JSON.stringify(allRankings));
                }
                // 2. Individual keys: kolyoum_series_ranking_<monthKey>
                Object.keys(localStorage).forEach(key => {
                    if (!key.startsWith('kolyoum_series_ranking_')) return;
                    try {
                        const r = JSON.parse(localStorage.getItem(key) || 'null');
                        if (r && Array.isArray(r.rankedTitles)) {
                            const before = r.rankedTitles.length;
                            r.rankedTitles = r.rankedTitles.filter(
                                (t: string) => cleanStr(t) !== norm
                            );
                            if (Array.isArray(r.initialRankedTitles)) {
                                r.initialRankedTitles = r.initialRankedTitles.filter(
                                    (t: string) => cleanStr(t) !== norm
                                );
                            }
                            if (Array.isArray(r.newlyAddedTitles)) {
                                r.newlyAddedTitles = r.newlyAddedTitles.filter(
                                    (t: string) => cleanStr(t) !== norm
                                );
                            }
                            if (r.rankedTitles.length !== before) localStorage.setItem(key, JSON.stringify(r));
                        }
                    } catch { /* ignore malformed entries */ }
                });
            } catch (e) {
                console.warn('[addSeenSeriesWithDate] Could not scrub series rankings cache:', e);
            }
            // Notify UI to refresh rankings
            window.dispatchEvent(new CustomEvent('kolyoum_ranking_updated', {
                detail: { uid, title: series.title, action: 'added', mediaType: 'tv', updatedProfile }
            }));
            window.dispatchEvent(new CustomEvent('kolyoum_series_ranking_updated', {
                detail: { uid, title: series.title, action: 'added', mediaType: 'tv', updatedProfile }
            }));
        }
    }

    // ── Firestore sync in background (doesn't block UI) ──────────────────────
    if (uid && uid !== 'guest') {
        const seriesWatchlistVariants = Array.from(
            new Set([
                series.title,
                ...(localProfile?.seriesToWatch || []).filter((t: string) => cleanStr(t) === norm),
            ])
        );
        const seriesRejectedVariants = Array.from(
            new Set([
                series.title,
                ...(localProfile?.rejectedSeriesTitles || []).filter((t: string) => cleanStr(t) === norm),
            ])
        );
        const firestorePayload: Record<string, any> = {
            seriesToWatch: arrayRemove(...seriesWatchlistVariants),
            seenSeriesTitles: arrayUnion(series.title),
            seenSeriesData: arrayUnion(seenSeries),
            rejectedSeriesTitles: arrayRemove(...seriesRejectedVariants),
        };
        const seriesDelKey = normalizeWatchlistSourceKey(series.title);
        if (seriesDelKey) {
            firestorePayload.watchlistSources = { [seriesDelKey]: deleteField() };
        }
        if (series.category) {
            firestorePayload[`seriesCategories.${norm}`] = series.category;
        }
        if (localProfile?.seriesRankings) {
            firestorePayload.seriesRankings = localProfile.seriesRankings;
        }
        setDoc(userRef, firestorePayload, { merge: true })
            .catch(e => console.warn('Firestore addSeenSeriesWithDate:', e));
    }
}

// Add a movie to seen list with viewing date and optional category
export async function addSeenMovieWithDate(
    uid: string,
    movie: {
        title: string;
        viewedAt?: number;
        posterUrl?: string;
        year?: number;
        rating?: number;
        watchedInCinema?: boolean;
        cinemaPlace?: string;
        category?: MovieCategory;
        collection?: MovieCollectionInfo;
        country?: string;
    }
) {
    const userRef = doc(firestoreDb, "users", uid);
    const cleanStr = (s?: any) => String(s || '').toLowerCase().trim().replace(/['’`]/g, "'");
    const norm = cleanStr(movie.title);

    const seenMovie: any = {
        title: movie.title,
        addedAt: Date.now(),
    };
    if (movie.viewedAt !== undefined && movie.viewedAt !== null) {
        seenMovie.viewedAt = movie.viewedAt;
    }
    if (movie.posterUrl) seenMovie.posterUrl = movie.posterUrl;
    if (movie.year !== undefined && movie.year !== null) seenMovie.year = movie.year;
    if (movie.rating !== undefined && movie.rating !== null) seenMovie.rating = movie.rating;
    if (movie.watchedInCinema) seenMovie.watchedInCinema = movie.watchedInCinema;
    if (movie.cinemaPlace) seenMovie.cinemaPlace = movie.cinemaPlace;
    if (movie.category) seenMovie.category = movie.category;
    if (movie.collection) seenMovie.collection = movie.collection;
    if (movie.country) seenMovie.country = movie.country;

    // ── Optimistic local update first (instant UI feedback) ──────────────────
    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedCategories = {
            ...(localProfile.movieCategories || {}),
            ...(movie.category ? { [norm]: movie.category } : {}),
        };
        const updatedSagaLinks = {
            ...(localProfile.movieSagaLinks || {}),
            ...(movie.collection ? { [norm]: String(movie.collection.id) } : {}),
        };

        // Scrub re-added movie from movieRankings in the profile
        const updatedRankings = { ...(localProfile.movieRankings || {}) };
        let rankingsChanged = false;
        Object.keys(updatedRankings).forEach(mKey => {
            const r = updatedRankings[mKey];
            if (r) {
                const b = (r.rankedTitles || []).length;
                const filteredRanked = (r.rankedTitles || []).filter((t: string) => cleanStr(t) !== norm);
                const filteredInit = (r.initialRankedTitles || []).filter((t: string) => cleanStr(t) !== norm);
                const filteredNew = (r.newlyAddedTitles || []).filter((t: string) => cleanStr(t) !== norm);
                if (b !== filteredRanked.length) rankingsChanged = true;
                const updatedR = {
                    ...r,
                    rankedTitles: filteredRanked,
                    initialRankedTitles: filteredInit,
                    newlyAddedTitles: filteredNew,
                    updatedAt: Date.now(),
                };
                if (updatedR.movieCatalog) {
                    Object.keys(updatedR.movieCatalog).forEach(catKey => {
                        if (cleanStr(catKey) === norm) {
                            delete updatedR.movieCatalog[catKey];
                            rankingsChanged = true;
                        }
                    });
                }
                updatedRankings[mKey] = updatedR;
            }
        });

        const movieSourceKey = normalizeWatchlistSourceKey(movie.title);
        const updatedSources = localProfile.watchlistSources ? { ...localProfile.watchlistSources } : undefined;
        if (updatedSources && movieSourceKey) delete updatedSources[movieSourceKey];

        const updatedProfile = {
            ...localProfile,
            moviesToWatch: (localProfile.moviesToWatch || []).filter((t: string) => cleanStr(t) !== norm),
            seenMovieTitles: Array.from(new Set([...(localProfile.seenMovieTitles || []).filter((t: string) => cleanStr(t) !== norm), movie.title])),
            seenMoviesData: [...(localProfile.seenMoviesData || []).filter(m => cleanStr(m.title) !== norm), seenMovie],
            movieCategories: updatedCategories,
            movieSagaLinks: updatedSagaLinks,
            movieRankings: updatedRankings,
            ...(updatedSources ? { watchlistSources: updatedSources } : {}),
            // Remove from rejected list so it reappears as a fresh entry
            rejectedMovieTitles: (localProfile.rejectedMovieTitles || []).filter((t: string) => cleanStr(t) !== norm),
        };
        await storeUserInDb(uid, updatedProfile);

        // ── Scrub re-added title from all cached rankings so it is treated as a
        //    NEW unranked entry (goes through duel again, not restored to old rank)
        if (typeof window !== 'undefined') {
            try {
                // 1. Global map: kolyoum_movie_rankings
                const allRaw = localStorage.getItem('kolyoum_movie_rankings');
                if (allRaw) {
                    const allRankings: Record<string, any> = JSON.parse(allRaw);
                    let changed = false;
                    Object.keys(allRankings).forEach(mKey => {
                        const r = allRankings[mKey];
                        if (r && Array.isArray(r.rankedTitles)) {
                            const before = r.rankedTitles.length;
                            r.rankedTitles = r.rankedTitles.filter(
                                (t: string) => cleanStr(t) !== norm
                            );
                            if (Array.isArray(r.initialRankedTitles)) {
                                r.initialRankedTitles = r.initialRankedTitles.filter(
                                    (t: string) => cleanStr(t) !== norm
                                );
                            }
                            if (Array.isArray(r.newlyAddedTitles)) {
                                r.newlyAddedTitles = r.newlyAddedTitles.filter(
                                    (t: string) => cleanStr(t) !== norm
                                );
                            }
                            if (r.rankedTitles.length !== before) changed = true;
                        }
                    });
                    if (changed) localStorage.setItem('kolyoum_movie_rankings', JSON.stringify(allRankings));
                }
                // 2. Individual keys: kolyoum_movie_ranking_<monthKey>
                Object.keys(localStorage).forEach(key => {
                    if (!key.startsWith('kolyoum_movie_ranking_')) return;
                    try {
                        const r = JSON.parse(localStorage.getItem(key) || 'null');
                        if (r && Array.isArray(r.rankedTitles)) {
                            const before = r.rankedTitles.length;
                            r.rankedTitles = r.rankedTitles.filter(
                                (t: string) => cleanStr(t) !== norm
                            );
                            if (Array.isArray(r.initialRankedTitles)) {
                                r.initialRankedTitles = r.initialRankedTitles.filter(
                                    (t: string) => cleanStr(t) !== norm
                                );
                            }
                            if (Array.isArray(r.newlyAddedTitles)) {
                                r.newlyAddedTitles = r.newlyAddedTitles.filter(
                                    (t: string) => cleanStr(t) !== norm
                                );
                            }
                            if (r.rankedTitles.length !== before) localStorage.setItem(key, JSON.stringify(r));
                        }
                    } catch { /* ignore malformed entries */ }
                });
            } catch (e) {
                console.warn('[addSeenMovieWithDate] Could not scrub rankings cache:', e);
            }
            // Notify UI to refresh rankings/actors
            window.dispatchEvent(new CustomEvent('kolyoum_ranking_updated', {
                detail: { uid, title: movie.title, action: 'added', mediaType: 'movie', updatedProfile }
            }));
        }
    }

    // ── Firestore sync in background (doesn't block UI) ──────────────────────
    if (uid && uid !== 'guest') {
        const movieWatchlistVariants = Array.from(
            new Set([
                movie.title,
                ...(localProfile?.moviesToWatch || []).filter((t: string) => cleanStr(t) === norm),
            ])
        );
        const movieRejectedVariants = Array.from(
            new Set([
                movie.title,
                ...(localProfile?.rejectedMovieTitles || []).filter((t: string) => cleanStr(t) === norm),
            ])
        );
        const firestorePayload: Record<string, any> = {
            moviesToWatch: arrayRemove(...movieWatchlistVariants),
            seenMovieTitles: arrayUnion(movie.title),
            seenMoviesData: arrayUnion(seenMovie),
            // Remove from rejected list on Firestore too
            rejectedMovieTitles: arrayRemove(...movieRejectedVariants),
        };
        const movieDelKey = normalizeWatchlistSourceKey(movie.title);
        if (movieDelKey) {
            firestorePayload.watchlistSources = { [movieDelKey]: deleteField() };
        }
        if (movie.category) {
            firestorePayload[`movieCategories.${norm}`] = movie.category;
        }
        if (movie.collection) {
            firestorePayload[`movieSagaLinks.${norm}`] = String(movie.collection.id);
        }
        if (localProfile?.movieRankings) {
            firestorePayload.movieRankings = localProfile.movieRankings;
        }
        setDoc(userRef, firestorePayload, { merge: true })
            .catch(e => console.warn('Firestore addSeenMovieWithDate:', e));
    }
}

// Update the category of an existing movie or series
export async function updateMovieCategory(uid: string, movieTitle: string, category: MovieCategory, mediaType: 'movie' | 'tv' = 'movie') {
    const norm = movieTitle.toLowerCase().trim();
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile) return;

    const isTv = mediaType === 'tv';
    const dataKey = isTv ? 'seenSeriesData' : 'seenMoviesData';
    const catKey = isTv ? 'seriesCategories' : 'movieCategories';

    const safeCategory = (category as string) === 'Mind blowing' || (category as string) === 'Mind-Blow' ? 'Drame' : category;

    const currentSeenData = [...(localProfile[dataKey] || [])];
    const itemIndex = currentSeenData.findIndex((m: any) => m?.title && m.title.toLowerCase().trim() === norm);
    if (itemIndex >= 0) {
        currentSeenData[itemIndex] = { ...currentSeenData[itemIndex], category: safeCategory };
    }

    const updatedCategories = {
        ...(localProfile[catKey] || {}),
        [norm]: safeCategory,
    };

    const updatedProfile = {
        ...localProfile,
        [dataKey]: currentSeenData,
        [catKey]: updatedCategories,
    };

    await storeUserInDb(effectiveUid, updatedProfile);

    if (uid && uid !== 'guest') {
        const userRef = doc(firestoreDb, 'users', uid);
        await withOfflineFallback(
            'updateMovieCategory',
            uid,
            { norm, category: safeCategory, mediaType },
            () => setDoc(userRef, {
                [dataKey]: currentSeenData,
                [catKey]: updatedCategories,
            }, { merge: true })
        );
    }
}

// Update viewing date of an existing movie or series without modifying other properties
export async function updateMovieViewingDate(
    uid: string,
    movieTitle: string,
    viewedAt: number | null | undefined,
    mediaType: 'movie' | 'tv' = 'movie',
    watchedInCinema?: boolean
) {
    const norm = movieTitle.toLowerCase().trim();
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile) return;

    const isTv = mediaType === 'tv';
    const dataKey = isTv ? 'seenSeriesData' : 'seenMoviesData';

    const currentSeenData = [...(localProfile[dataKey] || [])];
    const itemIndex = currentSeenData.findIndex((m: any) => m?.title && m.title.toLowerCase().trim() === norm);

    if (itemIndex >= 0) {
        const updated = { ...currentSeenData[itemIndex] };
        if (viewedAt !== undefined && viewedAt !== null) {
            updated.viewedAt = viewedAt;
        } else {
            delete updated.viewedAt;
        }
        if (watchedInCinema !== undefined) {
            updated.watchedInCinema = watchedInCinema;
        }
        currentSeenData[itemIndex] = updated;
    } else {
        const newEntry: any = {
            title: movieTitle,
            addedAt: Date.now(),
        };
        if (viewedAt !== undefined && viewedAt !== null) {
            newEntry.viewedAt = viewedAt;
        }
        if (watchedInCinema !== undefined) {
            newEntry.watchedInCinema = watchedInCinema;
        }
        currentSeenData.push(newEntry);
    }

    const updatedProfile = {
        ...localProfile,
        [dataKey]: currentSeenData,
    };

    await storeUserInDb(effectiveUid, updatedProfile);

    if (uid && uid !== 'guest') {
        const userRef = doc(firestoreDb, 'users', uid);
        await withOfflineFallback(
            'updateViewingDate',
            uid,
            { title: movieTitle, viewedAt, watchedInCinema, mediaType },
            () => setDoc(userRef, {
                [dataKey]: currentSeenData,
            }, { merge: true })
        );
    }
}

// Enregistrer ou modifier une saga personnalisée créée par l'utilisateur
export async function saveCustomSaga(uid: string, saga: CustomSaga) {
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile) return;

    const customSagas = { ...(localProfile.customSagas || {}), [saga.id]: saga };
    const movieSagaLinks = { ...(localProfile.movieSagaLinks || {}) };

    saga.movieTitles.forEach(t => {
        const norm = t.toLowerCase().trim();
        movieSagaLinks[norm] = saga.id;
    });

    const updatedProfile = {
        ...localProfile,
        customSagas,
        movieSagaLinks,
    };
    await storeUserInDb(effectiveUid, updatedProfile);

    if (uid && uid !== 'guest') {
        try {
            const userRef = doc(firestoreDb, 'users', uid);
            await setDoc(userRef, {
                [`customSagas.${saga.id}`]: saga,
                movieSagaLinks,
            }, { merge: true });
        } catch (e) {
            console.warn('Erreur saveCustomSaga Firestore:', e);
        }
    }
}

// Supprimer une saga personnalisée
export async function removeCustomSaga(uid: string, sagaId: string) {
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile) return;

    const customSagas = { ...(localProfile.customSagas || {}) };
    delete customSagas[sagaId];

    const movieSagaLinks = { ...(localProfile.movieSagaLinks || {}) };
    Object.keys(movieSagaLinks).forEach(k => {
        if (movieSagaLinks[k] === sagaId) delete movieSagaLinks[k];
    });

    const updatedProfile = {
        ...localProfile,
        customSagas,
        movieSagaLinks,
    };
    await storeUserInDb(effectiveUid, updatedProfile);

    if (uid && uid !== 'guest') {
        try {
            const userRef = doc(firestoreDb, 'users', uid);
            await updateDoc(userRef, {
                [`customSagas.${sagaId}`]: deleteField(),
                movieSagaLinks,
            });
        } catch (e) {
            console.warn('Erreur removeCustomSaga Firestore:', e);
        }
    }
}

// Lier un film à une saga (TMDb ou personnalisée)
export async function linkMovieToSaga(uid: string, movieTitle: string, collection: MovieCollectionInfo) {
    const norm = movieTitle.toLowerCase().trim();
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile) return;

    const sagaId = String(collection.id);
    const movieSagaLinks = {
        ...(localProfile.movieSagaLinks || {}),
        [norm]: sagaId,
    };

    let customSagas = { ...(localProfile.customSagas || {}) };
    if (collection.isCustom) {
        if (!customSagas[sagaId]) {
            customSagas[sagaId] = {
                id: sagaId,
                name: collection.name,
                movieTitles: [movieTitle],
                posterUrl: collection.posterUrl,
                createdAt: Date.now(),
            };
        } else {
            const titles = customSagas[sagaId].movieTitles || [];
            if (!titles.some(t => t.toLowerCase().trim() === norm)) {
                customSagas[sagaId] = {
                    ...customSagas[sagaId],
                    movieTitles: [...titles, movieTitle],
                };
            }
        }
    }

    const seenMoviesData = (localProfile.seenMoviesData || []).map((m: any) => {
        if (m?.title && m.title.toLowerCase().trim() === norm) {
            return { ...m, collection };
        }
        return m;
    });

    const updatedProfile = {
        ...localProfile,
        movieSagaLinks,
        customSagas,
        seenMoviesData,
    };
    await storeUserInDb(effectiveUid, updatedProfile);

    if (uid && uid !== 'guest') {
        try {
            const userRef = doc(firestoreDb, 'users', uid);
            const payload: Record<string, any> = {
                [`movieSagaLinks.${norm}`]: sagaId,
                seenMoviesData,
            };
            if (collection.isCustom && customSagas[sagaId]) {
                payload[`customSagas.${sagaId}`] = customSagas[sagaId];
            }
            await setDoc(userRef, payload, { merge: true });
        } catch (e) {
            console.warn('Erreur linkMovieToSaga Firestore:', e);
        }
    }
}

// Dissocier un film d'une saga
export async function unlinkMovieFromSaga(uid: string, movieTitle: string) {
    const norm = movieTitle.toLowerCase().trim();
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile) return;

    const sagaId = localProfile.movieSagaLinks?.[norm];
    const movieSagaLinks = { ...(localProfile.movieSagaLinks || {}) };
    delete movieSagaLinks[norm];

    let customSagas = { ...(localProfile.customSagas || {}) };
    if (sagaId && customSagas[sagaId]) {
        customSagas[sagaId] = {
            ...customSagas[sagaId],
            movieTitles: (customSagas[sagaId].movieTitles || []).filter(t => t.toLowerCase().trim() !== norm),
        };
    }

    const seenMoviesData = (localProfile.seenMoviesData || []).map((m: any) => {
        if (m?.title && m.title.toLowerCase().trim() === norm) {
            const copy = { ...m };
            delete copy.collection;
            return copy;
        }
        return m;
    });

    const updatedProfile = {
        ...localProfile,
        movieSagaLinks,
        customSagas,
        seenMoviesData,
    };
    await storeUserInDb(effectiveUid, updatedProfile);

    if (uid && uid !== 'guest') {
        try {
            const userRef = doc(firestoreDb, 'users', uid);
            await updateDoc(userRef, {
                [`movieSagaLinks.${norm}`]: deleteField(),
                seenMoviesData,
                ...(sagaId && customSagas[sagaId] ? { [`customSagas.${sagaId}`]: customSagas[sagaId] } : {}),
            });
        } catch (e) {
            console.warn('Erreur unlinkMovieFromSaga Firestore:', e);
        }
    }
}

// Enregistrer le classement officiel d'une saga issu d'un duel
export async function saveSagaRanking(uid: string, ranking: SagaRanking) {
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile) return;

    const sagaRankings = {
        ...(localProfile.sagaRankings || {}),
        [ranking.sagaId]: ranking,
    };

    // Lier automatiquement tous les films classés de cette saga dans movieSagaLinks
    const movieSagaLinks = { ...(localProfile.movieSagaLinks || {}) };
    (ranking.rankedTitles || []).forEach(t => {
        const norm = (t || '').toLowerCase().trim();
        if (norm) movieSagaLinks[norm] = String(ranking.sagaId);
    });

    // Mettre à jour également collection dans seenMoviesData si les films y sont présents
    const seenMoviesData = (localProfile.seenMoviesData || []).map((m: any) => {
        const norm = (m?.title || '').toLowerCase().trim();
        if (ranking.rankedTitles.some(t => (t || '').toLowerCase().trim() === norm)) {
            return {
                ...m,
                collection: {
                    id: ranking.sagaId,
                    name: ranking.sagaName,
                    posterUrl: m.collection?.posterUrl || m.posterUrl,
                    isCustom: String(ranking.sagaId).startsWith('custom_'),
                }
            };
        }
        return m;
    });

    const updatedProfile = {
        ...localProfile,
        sagaRankings,
        movieSagaLinks,
        seenMoviesData,
    };
    await storeUserInDb(effectiveUid, updatedProfile);

    // Synchronisation synchrone via localStorage et notification globale
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem('kolyoum_saga_rankings', JSON.stringify(sagaRankings));
        } catch {}
        window.dispatchEvent(new CustomEvent('kolyoum_ranking_updated', {
            detail: { updatedProfile, sagaRankings }
        }));
        window.dispatchEvent(new CustomEvent('storage'));
    }

    if (uid && uid !== 'guest') {
        try {
            const userRef = doc(firestoreDb, 'users', uid);
            const firestorePayload: Record<string, any> = {
                [`sagaRankings.${ranking.sagaId}`]: ranking,
                seenMoviesData,
            };
            (ranking.rankedTitles || []).forEach(t => {
                const norm = (t || '').toLowerCase().trim();
                if (norm) firestorePayload[`movieSagaLinks.${norm}`] = String(ranking.sagaId);
            });
            await setDoc(userRef, firestorePayload, { merge: true });
        } catch (e) {
            console.warn('Erreur saveSagaRanking Firestore:', e);
        }
    }
}

// Basculer l'état terminé d'une saga (100% vue ou terminée manuellement)
export async function toggleSagaCompleted(uid: string, sagaId: string, isCompleted: boolean) {
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile) return;

    const completedSagas = { ...(localProfile.completedSagas || {}) };
    if (isCompleted) {
        completedSagas[sagaId] = true;
    } else {
        delete completedSagas[sagaId];
    }

    const updatedProfile = { ...localProfile, completedSagas };
    await storeUserInDb(effectiveUid, updatedProfile);

    if (uid && uid !== 'guest') {
        try {
            const userRef = doc(firestoreDb, 'users', uid);
            await setDoc(userRef, {
                [`completedSagas.${sagaId}`]: isCompleted ? true : deleteField()
            }, { merge: true });
        } catch (e) {
            console.warn('Erreur toggleSagaCompleted Firestore:', e);
        }
    }
}


// Synchroniser l'ordre établi lors du duel de saga avec les classements mensuels existants (général et catégorie)
export async function syncSagaRankingWithMonthly(
    uid: string,
    sagaRankedTitles: string[]
): Promise<void> {
    if (!sagaRankedTitles || sagaRankedTitles.length < 2) return;
    const effectiveUid = uid || 'guest';
    const localProfile = await getUserFromDb(effectiveUid);
    if (!localProfile?.movieRankings) return;

    for (const [monthKey, ranking] of Object.entries(localProfile.movieRankings)) {
        if (!ranking || !Array.isArray(ranking.rankedTitles) || ranking.rankedTitles.length < 2) continue;

        let changed = false;
        const currentRanked = [...ranking.rankedTitles];

        // Pour chaque paire (le volet d'indice inférieur est supérieur au volet d'indice supérieur)
        for (let i = 0; i < sagaRankedTitles.length; i++) {
            for (let j = i + 1; j < sagaRankedTitles.length; j++) {
                const titleBetter = sagaRankedTitles[i].toLowerCase().trim();
                const titleWorse = sagaRankedTitles[j].toLowerCase().trim();

                const idxBetter = currentRanked.findIndex(t => t.toLowerCase().trim() === titleBetter);
                const idxWorse = currentRanked.findIndex(t => t.toLowerCase().trim() === titleWorse);

                // Si les deux films sont présents dans le classement général et que le perdant était classé avant le gagnant
                if (idxBetter >= 0 && idxWorse >= 0 && idxBetter > idxWorse) {
                    const [item] = currentRanked.splice(idxBetter, 1);
                    currentRanked.splice(idxWorse, 0, item);
                    changed = true;
                }
            }
        }

        if (changed) {
            const updatedRanking: MonthlyMovieRanking = {
                ...ranking,
                rankedTitles: currentRanked,
                updatedAt: Date.now(),
            };

            // Mettre à jour également dans les classements par catégorie si applicable
            if (ranking.categoryRankings) {
                const updatedCategoryRankings: Record<string, string[]> = {};
                for (const [cat, catTitles] of Object.entries(ranking.categoryRankings)) {
                    if (!Array.isArray(catTitles) || catTitles.length < 2) {
                        updatedCategoryRankings[cat] = catTitles;
                        continue;
                    }
                    const catRanked = [...catTitles];
                    for (let i = 0; i < sagaRankedTitles.length; i++) {
                        for (let j = i + 1; j < sagaRankedTitles.length; j++) {
                            const titleBetter = sagaRankedTitles[i].toLowerCase().trim();
                            const titleWorse = sagaRankedTitles[j].toLowerCase().trim();
                            const idxB = catRanked.findIndex(t => t.toLowerCase().trim() === titleBetter);
                            const idxW = catRanked.findIndex(t => t.toLowerCase().trim() === titleWorse);
                            if (idxB >= 0 && idxW >= 0 && idxB > idxW) {
                                const [it] = catRanked.splice(idxB, 1);
                                catRanked.splice(idxW, 0, it);
                            }
                        }
                    }
                    updatedCategoryRankings[cat] = catRanked;
                }
                updatedRanking.categoryRankings = updatedCategoryRankings;
            }

            await saveMonthlyMovieRanking(effectiveUid, updatedRanking);
        }
    }
}

export async function rejectMovie(uid: string, movieTitle: string, type: 'movie' | 'tv' = 'movie') {
    const userRef = doc(firestoreDb, "users", uid);
    const fieldName = type === 'movie' ? 'rejectedMovieTitles' : 'rejectedSeriesTitles';

    await setDoc(userRef, {
        [fieldName]: arrayUnion(movieTitle)
    }, { merge: true });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = { ...localProfile } as any;
        updatedProfile[fieldName] = Array.from(new Set([...(updatedProfile[fieldName] || []), movieTitle]));
        await storeUserInDb(uid, updatedProfile);
    }
}

export async function rejectSeries(uid: string, seriesTitle: string) {
    const userRef = doc(firestoreDb, "users", uid);

    await setDoc(userRef, {
        rejectedSeriesTitles: arrayUnion(seriesTitle)
    }, { merge: true });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = {
            ...localProfile,
            rejectedSeriesTitles: Array.from(new Set([...(localProfile.rejectedSeriesTitles || []), seriesTitle]))
        };
        await storeUserInDb(uid, updatedProfile);
    }
}

export async function clearUserMovieList(uid: string, listName: 'moviesToWatch' | 'seenMovieTitles' | 'rejectedMovieTitles' | 'seenKhroujSuggestions' | 'wardrobe' | 'seriesToWatch' | 'seenSeriesTitles' | 'rejectedSeriesTitles') {
    const userRef = doc(firestoreDb, 'users', uid);
    const firestoreUpdate: any = {};
    firestoreUpdate[listName] = [];

    if (listName === 'seenMovieTitles') {
        firestoreUpdate.seenMoviesData = [];
    } else if (listName === 'seenSeriesTitles') {
        firestoreUpdate.seenSeriesData = [];
    }

    await setDoc(userRef, firestoreUpdate, { merge: true });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = { ...localProfile };
        (updatedProfile as any)[listName] = [];
        if (listName === 'seenMovieTitles') {
            updatedProfile.seenMoviesData = [];
        } else if (listName === 'seenSeriesTitles') {
            updatedProfile.seenSeriesData = [];
        }
        await storeUserInDb(uid, updatedProfile);
    }
}


export async function getUserProfile(uid: string): Promise<UserProfile | null> {
    let localProfile = await getUserFromDb(uid);

    const userRef = doc(firestoreDb, "users", uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
        const firestoreProfileData = userSnap.data() as UserProfile;

        // Merge Firestore data with local-only data
        const mergedProfile: UserProfile = {
            ...firestoreProfileData, // Base from Firestore
            uid: uid,
            // Keep local-only fields from IndexedDB
            fullBodyPhotoUrl: localProfile?.fullBodyPhotoUrl,
            closeupPhotoUrl: localProfile?.closeupPhotoUrl,
        };

        await storeUserInDb(uid, mergedProfile);
        return mergedProfile;
    }

    if (localProfile) {
        return localProfile;
    }

    return null;
}

export async function addVisitLog(uid: string, visit: Omit<VisitLog, 'id'>) {
    const rawVisit: VisitLog = {
        ...visit,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    };

    // Firestore does not accept undefined values — strip them out
    const newVisit = Object.fromEntries(
        Object.entries(rawVisit).filter(([, v]) => v !== undefined)
    ) as VisitLog;

    if (uid && uid !== 'guest') {
        const userRef = doc(firestoreDb, 'users', uid);
        await updateDoc(userRef, {
            visits: arrayUnion(newVisit)
        }).catch(async () => {
            // Fallback if document doesn't exist yet
            await setDoc(userRef, { visits: [newVisit] }, { merge: true });
        });
    }

    // Update local state losslessly
    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const currentVisits = localProfile.visits || [];
        const updatedVisits = mergeVisits(currentVisits, [newVisit]);
        const updatedProfile = {
            ...localProfile,
            visits: updatedVisits
        };
        await storeUserInDb(uid, updatedProfile);
    }
}

export async function updateVisitLog(
    uid: string, 
    visitId: string, 
    updates: {
        date?: number;
        orderedItem?: string;
        isPending?: boolean;
        awaitingOrderFollowup?: boolean;
        orderFollowupNotified?: boolean;
        category?: string;
        placeName?: string;
    },
    fallback?: { placeName?: string; date?: number }
) {
    if (!uid || uid === 'guest') return;
    try {
        const userRef = doc(firestoreDb, 'users', uid);
        const userSnap = await getDoc(userRef);
        const remoteVisits: VisitLog[] = (userSnap.exists() && Array.isArray(userSnap.data()?.visits))
            ? userSnap.data()!.visits
            : [];

        const localProfile = await getUserFromDb(uid);
        const localVisits = localProfile?.visits || [];

        // Lossless base
        const mergedVisits = mergeVisits(localVisits, remoteVisits);

        let index = mergedVisits.findIndex(v => v.id === visitId);
        if (index === -1 && fallback?.placeName) {
            index = mergedVisits.findIndex(v =>
                (v.placeName || '').trim().toLowerCase() === fallback.placeName!.trim().toLowerCase() &&
                (!fallback.date || Math.abs((Number(v.date) || 0) - Number(fallback.date)) < 12 * 3600 * 1000)
            );
        }
        if (index === -1) {
            console.warn(`[updateVisitLog] Visit ${visitId} not found`);
            return;
        }

        const resolvedId = mergedVisits[index].id;
        const updatedVisit: VisitLog = {
            ...mergedVisits[index],
            ...updates,
        };

        const cleanedVisit = Object.fromEntries(
            Object.entries(updatedVisit).filter(([, val]) => val !== undefined)
        ) as VisitLog;

        const nextVisits = [...mergedVisits];
        nextVisits[index] = cleanedVisit;

        const validated = validateVisitsMutation(mergedVisits, nextVisits, `updateVisitLog(${resolvedId})`);

        await updateDoc(userRef, {
            visits: validated
        });

        if (localProfile) {
            await storeUserInDb(uid, {
                ...localProfile,
                visits: validated
            });
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('kolyoum_visit_updated', {
                detail: { visitId: resolvedId, updates }
            }));
        }
    } catch (err) {
        console.error('[updateVisitLog] Error updating visit log:', err);
    }
}

export async function deleteVisitLog(
    uid: string, 
    visitId: string,
    fallback?: { placeName?: string; date?: number }
) {
    if (!uid || uid === 'guest') return;
    try {
        // Isolation stricte : on supprime uniquement dans le document de l'utilisateur connecté
        const userRef = doc(firestoreDb, 'users', uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            const remoteVisits: VisitLog[] = Array.isArray(userSnap.data()?.visits)
                ? userSnap.data()!.visits
                : [];

            // Critère de suppression : par ID ou par empreinte placeName + date
            const isTargetVisit = (v: VisitLog) => {
                if (visitId && v.id === visitId) return true;
                if (fallback?.placeName) {
                    const pMatch = (v.placeName || '').trim().toLowerCase() === fallback.placeName.trim().toLowerCase();
                    if (pMatch) {
                        if (!fallback.date) return true;
                        const dMatch = Math.abs((Number(v.date) || 0) - Number(fallback.date)) < 12 * 3600 * 1000;
                        if (dMatch) return true;
                    }
                }
                return false;
            };

            let remaining = remoteVisits.filter(v => !isTargetVisit(v));

            // Si pas encore trouvé dans ce doc et qu'on a un profil local avec un refVisit
            if (remaining.length === remoteVisits.length && visitId) {
                const localProfile = await getUserFromDb(uid);
                const refVisit = (localProfile?.visits || []).find((v: VisitLog) => v.id === visitId);
                if (refVisit) {
                    const TWELVE_H = 12 * 60 * 60 * 1000;
                    remaining = remoteVisits.filter(v => !(
                        (v.placeName || '').trim().toLowerCase() === (refVisit.placeName || '').trim().toLowerCase() &&
                        Math.abs((Number(v.date) || 0) - (Number(refVisit.date) || 0)) < TWELVE_H
                    ));
                }
            }

            if (remaining.length < remoteVisits.length) {
                await updateDoc(userRef, { visits: remaining });
                console.log(`[deleteVisitLog] Deleted visit from uid ${uid}. Remaining: ${remaining.length}`);
            }
        }

        // Synchroniser le cache local IndexedDB du user connecté
        const localProfile = await getUserFromDb(uid);
        if (localProfile) {
            const isLocalTarget = (v: VisitLog) => {
                if (visitId && v.id === visitId) return true;
                if (fallback?.placeName) {
                    const pMatch = (v.placeName || '').trim().toLowerCase() === fallback.placeName.trim().toLowerCase();
                    if (pMatch && (!fallback.date || Math.abs((Number(v.date) || 0) - Number(fallback.date)) < 12 * 3600 * 1000)) {
                        return true;
                    }
                }
                return false;
            };
            const localRemaining = (localProfile.visits || []).filter(v => !isLocalTarget(v));
            await storeUserInDb(uid, { ...localProfile, visits: localRemaining });
        }

        // Émettre l'événement pour mettre à jour l'état React useAuth immédiatement
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('kolyoum_visit_deleted', {
                detail: { visitId, placeName: fallback?.placeName, date: fallback?.date }
            }));
        }
    } catch (err) {
        console.error('[deleteVisitLog] Error deleting visit log:', err);
    }
}

export async function addBrainAttempt(uid: string, attempt: Omit<BrainAttempt, 'id' | 'date'>) {
    const newAttempt: BrainAttempt = {
        ...attempt,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        date: Date.now(),
    };

    const userRef = doc(firestoreDb, 'users', uid);
    await updateDoc(userRef, {
        brainAttempts: arrayUnion(newAttempt)
    });

    // Update local state
    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = {
            ...localProfile,
            brainAttempts: [...(localProfile.brainAttempts || []), newAttempt]
        };
        await storeUserInDb(uid, updatedProfile);
    }
    return newAttempt;
}

export async function deleteBrainAttempt(uid: string, attemptId: string) {
    const localProfile = await getUserFromDb(uid);
    if (!localProfile) return;

    const attemptToDelete = localProfile.brainAttempts?.find(a => a.id === attemptId);
    if (!attemptToDelete) return;

    const userRef = doc(firestoreDb, 'users', uid);
    await updateDoc(userRef, {
        brainAttempts: arrayRemove(attemptToDelete)
    });

    const updatedProfile = {
        ...localProfile,
        brainAttempts: (localProfile.brainAttempts || []).filter(a => a.id !== attemptId)
    };
    await storeUserInDb(uid, updatedProfile);
}

export async function clearBrainAttempts(uid: string) {
    const userRef = doc(firestoreDb, 'users', uid);
    await updateDoc(userRef, {
        brainAttempts: []
    });

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = {
            ...localProfile,
            brainAttempts: []
        };
        await storeUserInDb(uid, updatedProfile);
    }
}

/**
 * Supprime récursivement les propriétés undefined (Firestore refuse les valeurs undefined).
 */
function stripUndefinedDeep<T>(value: T): T {
    if (Array.isArray(value)) {
        return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
    }
    if (value !== null && typeof value === 'object') {
        const cleaned: Record<string, any> = {};
        for (const [k, v] of Object.entries(value)) {
            if (v !== undefined) {
                cleaned[k] = stripUndefinedDeep(v);
            }
        }
        return cleaned as T;
    }
    return value;
}

/**
 * Sauvegarde une nouvelle Capsule 5amem complétée dans Firestore de manière additive et sans perte.
 */
export async function saveCompletedCapsuleToFirestore(
    uid: string,
    record: CompletedCapsuleRecord
): Promise<CompletedCapsuleRecord[] | null> {
    if (!uid || uid === 'guest') return null;
    try {
        const userRef = doc(firestoreDb, 'users', uid);
        let remoteCapsules: CompletedCapsuleRecord[] = [];
        try {
            const snap = await getDoc(userRef);
            if (snap.exists() && Array.isArray(snap.data()?.completedCapsules)) {
                remoteCapsules = snap.data()!.completedCapsules;
            }
        } catch {}

        const localProfile = await getUserFromDb(uid);
        const localCapsules = localProfile?.completedCapsules || [];
        const base = mergeCompletedCapsules(localCapsules, remoteCapsules);
        const merged = stripUndefinedDeep(mergeCompletedCapsules([record], base));

        await setDoc(userRef, { completedCapsules: merged }, { merge: true });

        if (localProfile) {
            await storeUserInDb(uid, {
                ...localProfile,
                completedCapsules: merged,
            });
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('kolyoum_5amem_updated', {
                detail: { completedCapsules: merged }
            }));
        }

        return merged;
    } catch (err) {
        console.warn('[5amem Cloud Sync] Erreur sauvegarde capsule:', err);
        return null;
    }
}

/**
 * Synchronise sans perte les capsules locales (et favoris) avec Firestore.
 */
export async function sync5amemCapsulesToFirestore(
    uid: string,
    localCapsules: CompletedCapsuleRecord[],
    localFavorites?: SavedSavoirItem[]
): Promise<{
    completedCapsules: CompletedCapsuleRecord[];
    favoritesSavoir: SavedSavoirItem[];
} | null> {
    if (!uid || uid === 'guest') return null;
    try {
        const userRef = doc(firestoreDb, 'users', uid);
        let remoteCapsules: CompletedCapsuleRecord[] = [];
        let remoteFavorites: SavedSavoirItem[] = [];

        try {
            const snap = await getDoc(userRef);
            if (snap.exists()) {
                const data = snap.data();
                if (Array.isArray(data?.completedCapsules)) {
                    remoteCapsules = data.completedCapsules;
                }
                if (Array.isArray(data?.favoritesSavoir)) {
                    remoteFavorites = data.favoritesSavoir;
                }
            }
        } catch {}

        const localProfile = await getUserFromDb(uid);
        const mergedCapsules = stripUndefinedDeep(
            mergeCompletedCapsules(
                mergeCompletedCapsules(localCapsules, localProfile?.completedCapsules || []),
                remoteCapsules
            )
        );
        const mergedFavorites = stripUndefinedDeep(
            mergeFavoritesSavoir(
                mergeFavoritesSavoir(localFavorites || [], localProfile?.favoritesSavoir || []),
                remoteFavorites
            )
        );

        await setDoc(
            userRef,
            {
                completedCapsules: mergedCapsules,
                favoritesSavoir: mergedFavorites,
            },
            { merge: true }
        );

        if (localProfile) {
            await storeUserInDb(uid, {
                ...localProfile,
                completedCapsules: mergedCapsules,
                favoritesSavoir: mergedFavorites,
            });
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('kolyoum_5amem_updated', {
                detail: { completedCapsules: mergedCapsules, favoritesSavoir: mergedFavorites }
            }));
        }

        return {
            completedCapsules: mergedCapsules,
            favoritesSavoir: mergedFavorites,
        };
    } catch (err) {
        console.warn('[5amem Cloud Sync] Erreur synchronisation globale:', err);
        return null;
    }
}

/**
 * Sauvegarde l'état de la Réserve de Lettres 5amem sur Firestore + IndexedDB (sans perte).
 */
export async function saveLetterReserveToFirestore(
    uid: string,
    reserveState: LetterReserveState
): Promise<boolean> {
    if (!uid || uid === 'guest') return false;
    try {
        const userRef = doc(firestoreDb, 'users', uid);
        let remoteState: LetterReserveState | null = null;
        try {
            const snap = await getDoc(userRef);
            if (snap.exists() && snap.data()?.letterReserveState) {
                remoteState = snap.data()!.letterReserveState as LetterReserveState;
            }
        } catch {}

        const localProfile = await getUserFromDb(uid);
        const merged = stripUndefinedDeep(
            mergeLetterReserveStates(
                mergeLetterReserveStates(reserveState, localProfile?.letterReserveState),
                remoteState
            )
        ) as LetterReserveState;

        await setDoc(userRef, { letterReserveState: merged }, { merge: true });

        saveLocalLetterReserveState(merged);
        if (localProfile) {
            await storeUserInDb(uid, {
                ...localProfile,
                letterReserveState: merged,
            });
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('kolyoum_letter_reserve_updated', {
                detail: { letterReserveState: merged }
            }));
        }
        return true;
    } catch (err) {
        console.warn('[5amem Cloud Sync] Erreur sauvegarde réserve lettres:', err);
        return false;
    }
}

/**
 * Sauvegarde l'état CinéMind (compteur 3 capsules, défis, historique, points) sur Firestore + IndexedDB.
 */
export async function saveCineMindStateToFirestore(
    uid: string,
    cineMindState: CineMindState
): Promise<CineMindState | null> {
    if (!uid || uid === 'guest') return null;
    try {
        const userRef = doc(firestoreDb, 'users', uid);
        let remoteState: CineMindState | null = null;

        try {
            const snap = await getDoc(userRef);
            if (snap.exists() && snap.data()?.cineMindState) {
                remoteState = snap.data()!.cineMindState as CineMindState;
            }
        } catch {}

        const localProfile = await getUserFromDb(uid);
        const merged = stripUndefinedDeep(
            mergeCineMindStates(
                mergeCineMindStates(cineMindState, localProfile?.cineMindState),
                remoteState
            )
        ) as CineMindState;

        await setDoc(userRef, { cineMindState: merged }, { merge: true });

        saveLocalCineMindState(merged);
        if (localProfile) {
            await storeUserInDb(uid, {
                ...localProfile,
                cineMindState: merged,
            });
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('kolyoum_cinemind_updated', {
                detail: { cineMindState: merged },
            }));
        }

        return merged;
    } catch (err) {
        console.warn('[CinéMind Cloud Sync] Erreur sauvegarde:', err);
        return null;
    }
}

export async function updateSpecialtyCustomization(uid: string, specialtyName: string, updates: { imageUrl?: string, color?: string }) {
    const userRef = doc(firestoreDb, 'users', uid);
    const firestoreUpdates: Record<string, any> = {};

    if (updates.imageUrl !== undefined) {
        firestoreUpdates[`specialtyImages.${specialtyName}`] = updates.imageUrl;
    }
    if (updates.color !== undefined) {
        firestoreUpdates[`specialtyColors.${specialtyName}`] = updates.color;
    }

    if (Object.keys(firestoreUpdates).length > 0) {
        await updateDoc(userRef, firestoreUpdates);
    }

    const localProfile = await getUserFromDb(uid);
    if (localProfile) {
        const updatedProfile = {
            ...localProfile,
            specialtyImages: {
                ...(localProfile.specialtyImages || {}),
                ...(updates.imageUrl !== undefined ? { [specialtyName]: updates.imageUrl } : {})
            },
            specialtyColors: {
                ...(localProfile.specialtyColors || {}),
                ...(updates.color !== undefined ? { [specialtyName]: updates.color } : {})
            }
        };
        await storeUserInDb(uid, updatedProfile);
    }
}

/**
 * Add or remove custom dish→cuisine rules for the Culinary Passport.
 * Pass `null` as the cuisine value to delete a rule.
 * The full map is replaced atomically to handle deletions cleanly.
 */
export async function updateCustomDishRules(
    uid: string,
    rules: Record<string, string | null>,
    baseRules?: Record<string, string>
): Promise<Record<string, string>> {
    const localProfile = await getUserFromDb(uid);
    let remoteRules: Record<string, string> = {};

    if (uid && uid !== 'guest') {
        try {
            const userSnap = await getDoc(doc(firestoreDb, 'users', uid));
            if (userSnap.exists() && userSnap.data()?.customDishRules) {
                remoteRules = userSnap.data()!.customDishRules as Record<string, string>;
            }
        } catch {
            // fallback to local rules when offline
        }
    }

    const updatedRules: Record<string, string> = {
        ...remoteRules,
        ...(localProfile?.customDishRules || {}),
        ...(baseRules || {}),
    };

    for (const [dish, cuisine] of Object.entries(rules)) {
        const cleanedKey = dish.trim().toLowerCase();
        if (!cleanedKey) continue;
        if (cuisine === null) {
            delete updatedRules[dish];
            delete updatedRules[cleanedKey];
        } else {
            updatedRules[cleanedKey] = cuisine;
        }
    }

    if (uid && uid !== 'guest') {
        const userRef = doc(firestoreDb, 'users', uid);
        await setDoc(userRef, { customDishRules: updatedRules }, { merge: true });
    }

    if (localProfile) {
        await storeUserInDb(uid, { ...localProfile, customDishRules: updatedRules });
    }

    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kolyoum_custom_dish_rules_updated', {
            detail: { customDishRules: updatedRules },
        }));
    }

    return updatedRules;
}

/**
 * Enregistre ou retire un plat culte du Passeport Culinaire marqué comme « commandé / goûté dehors ».
 * Passer `null` pour retirer la validation manuelle.
 */
export async function updateOutsideChecklistTasting(
    uid: string,
    key: string,
    tasting: { label?: string; place?: string; date: number } | null,
    baseTastings?: Record<string, { label?: string; place?: string; date: number }>
): Promise<Record<string, { label?: string; place?: string; date: number }>> {
    const localProfile = await getUserFromDb(uid);
    let remoteTastings: Record<string, { label?: string; place?: string; date: number }> = {};

    if (uid && uid !== 'guest') {
        try {
            const userSnap = await getDoc(doc(firestoreDb, 'users', uid));
            if (userSnap.exists() && userSnap.data()?.outsideChecklistTastings) {
                remoteTastings = userSnap.data()!.outsideChecklistTastings as Record<string, { label?: string; place?: string; date: number }>;
            }
        } catch {
            // fallback offline
        }
    }

    const updatedTastings: Record<string, { label?: string; place?: string; date: number }> = {
        ...remoteTastings,
        ...(localProfile?.outsideChecklistTastings || {}),
        ...(baseTastings || {}),
    };

    if (tasting === null) {
        delete updatedTastings[key];
    } else {
        const cleanedPlace = tasting.place?.trim();
        const cleanedLabel = tasting.label?.trim();
        const entry: { label?: string; place?: string; date: number } = { date: tasting.date };
        if (cleanedLabel) entry.label = cleanedLabel;
        if (cleanedPlace) entry.place = cleanedPlace;
        updatedTastings[key] = entry;
    }

    if (uid && uid !== 'guest') {
        const userRef = doc(firestoreDb, 'users', uid);
        await setDoc(userRef, { outsideChecklistTastings: updatedTastings }, { merge: true });
    }

    if (localProfile) {
        await storeUserInDb(uid, { ...localProfile, outsideChecklistTastings: updatedTastings });
    }

    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kolyoum_outside_tastings_updated', {
            detail: { outsideChecklistTastings: updatedTastings },
        }));
    }

    return updatedTastings;
}

/**
 * Add or remove cinema theaters for the user.
 * Pass a full list of theaters to replace the current one.
 */
export async function updateCinemaTheaters(
    uid: string,
    theaters: string[]
): Promise<string[]> {
    const localProfile = await getUserFromDb(uid);
    const updatedTheaters = Array.from(new Set(theaters)).sort();

    const userRef = doc(firestoreDb, 'users', uid);
    await setDoc(userRef, { cinemaTheaters: updatedTheaters }, { merge: true });

    if (localProfile) {
        await storeUserInDb(uid, { ...localProfile, cinemaTheaters: updatedTheaters });
    }

    return updatedTheaters;
}

export type CommunityTriviaItem = {
    id: string;
    category: string;
    title: string;
    content: string;
    imageUrl?: string;
    sourceUrl?: string;
    createdAt: number;
};

export async function getCommunityTrivia(): Promise<CommunityTriviaItem[]> {
    try {
        const { collection, getDocs, query, orderBy } = await import("firebase/firestore");
        const q = query(collection(firestoreDb, "trivia_ai_generated"), orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => doc.data() as CommunityTriviaItem);
    } catch (error) {
        console.error("Error fetching community trivia:", error);
        return [];
    }
}

export async function addCommunityTrivia(trivia: Omit<CommunityTriviaItem, 'id' | 'createdAt'>): Promise<CommunityTriviaItem> {
    const { doc, setDoc } = await import("firebase/firestore");
    const id = `ai-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newTrivia: CommunityTriviaItem = {
        ...trivia,
        id,
        createdAt: Date.now(),
    };
    const docRef = doc(firestoreDb, "trivia_ai_generated", id);
    await setDoc(docRef, newTrivia);
    return newTrivia;
}

// isTestMovieTitle est défini en haut du fichier (voir début du module)

export function getStoredMovieRanking(
    monthKey: string,
    userProfile?: UserProfile | null
): MonthlyMovieRanking | null {
    const sanitizeRanking = (ranking: MonthlyMovieRanking): MonthlyMovieRanking => {
        return {
            ...ranking,
            rankedTitles: (ranking.rankedTitles || []).filter(t => !isTestMovieTitle(t)),
            initialRankedTitles: (ranking.initialRankedTitles || []).filter(t => !isTestMovieTitle(t)),
            newlyAddedTitles: (ranking.newlyAddedTitles || []).filter(t => !isTestMovieTitle(t)),
        };
    };

    let userRanking: MonthlyMovieRanking | null = null;
    if (userProfile?.movieRankings?.[monthKey]) {
        userRanking = sanitizeRanking(userProfile.movieRankings[monthKey]);
    }

    let localRanking: MonthlyMovieRanking | null = null;
    if (typeof window !== 'undefined') {
        try {
            const specific = localStorage.getItem(`kolyoum_movie_ranking_${monthKey}`);
            if (specific) {
                const parsed = JSON.parse(specific);
                if (parsed?.rankedTitles?.length) localRanking = sanitizeRanking(parsed);
            }
            if (!localRanking) {
                const all = localStorage.getItem('kolyoum_movie_rankings');
                if (all) {
                    const parsedAll = JSON.parse(all);
                    if (parsedAll?.[monthKey]?.rankedTitles?.length) {
                        localRanking = sanitizeRanking(parsedAll[monthKey]);
                    }
                }
            }
        } catch (e) {
            console.warn("Failed reading movie ranking from localStorage", e);
        }
    }

    // Toujours privilégier la version avec le timestamp le plus récent (bidirectionnel)
    if (userRanking && localRanking) {
        const userTime = userRanking.updatedAt || userRanking.publishedAt || 0;
        const localTime = localRanking.updatedAt || localRanking.publishedAt || 0;
        return localTime >= userTime ? localRanking : userRanking;
    }

    return userRanking || localRanking || null;
}

export async function saveMonthlyMovieRanking(
    uid: string,
    ranking: MonthlyMovieRanking
): Promise<void> {
    // Purge any test movies from the ranking before saving
    const cleanRankedTitles = (ranking.rankedTitles || []).filter(t => !isTestMovieTitle(t));
    const cleanInitialRankedTitles = (ranking.initialRankedTitles || cleanRankedTitles).filter(t => !isTestMovieTitle(t));
    const cleanNewlyAddedTitles = (ranking.newlyAddedTitles || []).filter(t => !isTestMovieTitle(t));
    
    const cleanMovieCatalog = { ...(ranking.movieCatalog || {}) };
    Object.keys(cleanMovieCatalog).forEach(k => {
        if (isTestMovieTitle(k)) delete cleanMovieCatalog[k];
    });

    const safeRanking: MonthlyMovieRanking = {
        ...ranking,
        rankedTitles: cleanRankedTitles,
        initialRankedTitles: cleanInitialRankedTitles,
        newlyAddedTitles: cleanNewlyAddedTitles,
        movieCatalog: cleanMovieCatalog,
    };

    // 1. Sauvegarde synchrone et immédiate dans localStorage (Résilience hors-ligne / actualisation)
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(`kolyoum_movie_ranking_${safeRanking.monthKey}`, JSON.stringify(safeRanking));
            const existingAll = JSON.parse(localStorage.getItem('kolyoum_movie_rankings') || '{}');
            existingAll[safeRanking.monthKey] = safeRanking;
            localStorage.setItem('kolyoum_movie_rankings', JSON.stringify(existingAll));

            // Émettre l'événement navigateur synchrone pour mettre à jour instantanément
            // l'onglet Tfarrej, le Wrap-Up mensuel, et tout composant à l'écoute !
            window.dispatchEvent(new CustomEvent('kolyoum_ranking_updated', {
                detail: { monthKey: safeRanking.monthKey, ranking: safeRanking }
            }));
        } catch (err) {
            console.warn("Erreur sauvegarde localStorage pour movie ranking:", err);
        }
    }

    // 2. Sauvegarde locale persistante dans IndexedDB
    const effectiveUid = uid && uid !== 'guest' ? uid : 'guest';
    try {
        const localProfile = await getUserFromDb(effectiveUid);
        if (localProfile) {
            const currentRankings = localProfile.movieRankings || {};
            await storeUserInDb(effectiveUid, {
                ...localProfile,
                movieRankings: {
                    ...currentRankings,
                    [safeRanking.monthKey]: safeRanking
                }
            });
        }
    } catch (err) {
        console.warn("Erreur sauvegarde IndexedDB pour movie ranking:", err);
    }

    // 3. Synchronisation cloud dans Firestore
    if (uid && uid !== 'guest') {
        try {
            const userRef = doc(firestoreDb, 'users', uid);
            // Nettoyage de tout champ indéfini pour Firestore
            const cleanCatalog: Record<string, any> = {};
            if (safeRanking.movieCatalog) {
                Object.entries(safeRanking.movieCatalog).forEach(([t, item]) => {
                    if (item && !isTestMovieTitle(t)) {
                        cleanCatalog[t] = {
                            title: item.title,
                            ...(item.posterUrl && { posterUrl: item.posterUrl }),
                            ...(item.year && { year: item.year }),
                            ...(item.rating && { rating: item.rating }),
                            ...(item.watchedInCinema !== undefined && { watchedInCinema: item.watchedInCinema }),
                            ...(item.cinemaPlace && { cinemaPlace: item.cinemaPlace }),
                        };
                    }
                });
            }

            const firestoreRanking: Record<string, any> = {
                monthKey: safeRanking.monthKey,
                rankedTitles: safeRanking.rankedTitles || [],
                publishedAt: safeRanking.publishedAt || Date.now(),
                updatedAt: safeRanking.updatedAt || Date.now(),
                initialRankedTitles: safeRanking.initialRankedTitles || safeRanking.rankedTitles || [],
                newlyAddedTitles: safeRanking.newlyAddedTitles || [],
                hasUpdatesSincePublish: Boolean(safeRanking.hasUpdatesSincePublish),
                movieCatalog: cleanCatalog,
            };

            await setDoc(userRef, {
                movieRankings: {
                    [safeRanking.monthKey]: firestoreRanking
                }
            }, { merge: true });
        } catch (err) {
            console.warn("Avertissement: Impossible de synchroniser le classement dans Firestore (sauvegardé en local):", err);
        }
    }
}

export function getStoredSeriesRanking(
    monthKey: string,
    userProfile?: UserProfile | null
): MonthlyMovieRanking | null {
    const sanitizeRanking = (ranking: MonthlyMovieRanking): MonthlyMovieRanking => {
        return {
            ...ranking,
            rankedTitles: (ranking.rankedTitles || []).filter(t => !isTestMovieTitle(t)),
            initialRankedTitles: (ranking.initialRankedTitles || []).filter(t => !isTestMovieTitle(t)),
            newlyAddedTitles: (ranking.newlyAddedTitles || []).filter(t => !isTestMovieTitle(t)),
        };
    };

    let userRanking: MonthlyMovieRanking | null = null;
    if (userProfile?.seriesRankings?.[monthKey]) {
        userRanking = sanitizeRanking(userProfile.seriesRankings[monthKey]);
    }

    let localRanking: MonthlyMovieRanking | null = null;
    if (typeof window !== 'undefined') {
        try {
            const specific = localStorage.getItem(`kolyoum_series_ranking_${monthKey}`);
            if (specific) {
                const parsed = JSON.parse(specific);
                if (parsed?.rankedTitles?.length) localRanking = sanitizeRanking(parsed);
            }
            if (!localRanking) {
                const all = localStorage.getItem('kolyoum_series_rankings');
                if (all) {
                    const parsedAll = JSON.parse(all);
                    if (parsedAll?.[monthKey]?.rankedTitles?.length) {
                        localRanking = sanitizeRanking(parsedAll[monthKey]);
                    }
                }
            }
        } catch (e) {
            console.warn("Failed reading series ranking from localStorage", e);
        }
    }

    // Toujours privilégier la version avec le timestamp le plus récent
    if (userRanking && localRanking) {
        const userTime = userRanking.updatedAt || userRanking.publishedAt || 0;
        const localTime = localRanking.updatedAt || localRanking.publishedAt || 0;
        return localTime >= userTime ? localRanking : userRanking;
    }

    return userRanking || localRanking || null;
}

export async function saveMonthlySeriesRanking(
    uid: string,
    ranking: MonthlyMovieRanking
): Promise<void> {
    const cleanRankedTitles = (ranking.rankedTitles || []).filter(t => !isTestMovieTitle(t));
    const cleanInitialRankedTitles = (ranking.initialRankedTitles || cleanRankedTitles).filter(t => !isTestMovieTitle(t));
    const cleanNewlyAddedTitles = (ranking.newlyAddedTitles || []).filter(t => !isTestMovieTitle(t));
    
    const cleanMovieCatalog = { ...(ranking.movieCatalog || {}) };
    Object.keys(cleanMovieCatalog).forEach(k => {
        if (isTestMovieTitle(k)) delete cleanMovieCatalog[k];
    });

    const safeRanking: MonthlyMovieRanking = {
        ...ranking,
        rankedTitles: cleanRankedTitles,
        initialRankedTitles: cleanInitialRankedTitles,
        newlyAddedTitles: cleanNewlyAddedTitles,
        movieCatalog: cleanMovieCatalog,
    };

    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(`kolyoum_series_ranking_${safeRanking.monthKey}`, JSON.stringify(safeRanking));
            const existingAll = JSON.parse(localStorage.getItem('kolyoum_series_rankings') || '{}');
            existingAll[safeRanking.monthKey] = safeRanking;
            localStorage.setItem('kolyoum_series_rankings', JSON.stringify(existingAll));

            window.dispatchEvent(new CustomEvent('kolyoum_series_ranking_updated', {
                detail: { monthKey: safeRanking.monthKey, ranking: safeRanking }
            }));
            window.dispatchEvent(new CustomEvent('kolyoum_ranking_updated', {
                detail: { monthKey: safeRanking.monthKey, ranking: safeRanking, mediaType: 'tv' }
            }));
        } catch (err) {
            console.warn("Erreur sauvegarde localStorage pour series ranking:", err);
        }
    }

    const effectiveUid = uid && uid !== 'guest' ? uid : 'guest';
    try {
        const localProfile = await getUserFromDb(effectiveUid);
        if (localProfile) {
            const currentRankings = localProfile.seriesRankings || {};
            await storeUserInDb(effectiveUid, {
                ...localProfile,
                seriesRankings: {
                    ...currentRankings,
                    [safeRanking.monthKey]: safeRanking
                }
            });
        }
    } catch (err) {
        console.warn("Erreur sauvegarde IndexedDB pour series ranking:", err);
    }

    if (uid && uid !== 'guest') {
        try {
            const userRef = doc(firestoreDb, 'users', uid);
            const cleanCatalog: Record<string, any> = {};
            if (safeRanking.movieCatalog) {
                Object.entries(safeRanking.movieCatalog).forEach(([t, item]) => {
                    if (item && !isTestMovieTitle(t)) {
                        cleanCatalog[t] = {
                            title: item.title,
                            ...(item.posterUrl && { posterUrl: item.posterUrl }),
                            ...(item.year && { year: item.year }),
                            ...(item.rating && { rating: item.rating }),
                        };
                    }
                });
            }

            const firestoreRanking: Record<string, any> = {
                monthKey: safeRanking.monthKey,
                rankedTitles: safeRanking.rankedTitles || [],
                publishedAt: safeRanking.publishedAt || Date.now(),
                updatedAt: safeRanking.updatedAt || Date.now(),
                initialRankedTitles: safeRanking.initialRankedTitles || safeRanking.rankedTitles || [],
                newlyAddedTitles: safeRanking.newlyAddedTitles || [],
                hasUpdatesSincePublish: Boolean(safeRanking.hasUpdatesSincePublish),
                movieCatalog: cleanCatalog,
            };

            await setDoc(userRef, {
                seriesRankings: {
                    [safeRanking.monthKey]: firestoreRanking
                }
            }, { merge: true });
        } catch (err) {
            console.warn("Avertissement: Impossible de synchroniser le classement des séries dans Firestore:", err);
        }
    }
}

/**
 * Purge complètement les films de test comme "test00" et "test000" de tous les stockages :
 * localStorage, IndexedDB, UserProfile et Firestore.
 */
export async function purgeTestMovieData(
    uid: string,
    userProfile?: UserProfile | null
): Promise<{ cleaned: boolean; updatedProfile?: UserProfile }> {
    let hasChanges = false;

    // 1. Purge LocalStorage
    if (typeof window !== 'undefined') {
        try {
            const allRankingsRaw = localStorage.getItem('kolyoum_movie_rankings');
            if (allRankingsRaw) {
                const allRankings = JSON.parse(allRankingsRaw);
                let rankingsChanged = false;
                Object.keys(allRankings).forEach(k => {
                    const r = allRankings[k];
                    if (r) {
                        const prevCount = (r.rankedTitles || []).length;
                        r.rankedTitles = (r.rankedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                        r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                        r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                        if (r.movieCatalog) {
                            Object.keys(r.movieCatalog).forEach(catKey => {
                                if (isTestMovieTitle(catKey)) {
                                    delete r.movieCatalog[catKey];
                                    rankingsChanged = true;
                                }
                            });
                        }
                        if ((r.rankedTitles || []).length !== prevCount) {
                            rankingsChanged = true;
                        }
                    }
                });
                if (rankingsChanged) {
                    localStorage.setItem('kolyoum_movie_rankings', JSON.stringify(allRankings));
                    hasChanges = true;
                }
            }

            // Vérifier toutes les clés individuelles kolyoum_movie_ranking_*
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('kolyoum_movie_ranking_')) {
                    const val = localStorage.getItem(key);
                    if (val) {
                        try {
                            const r = JSON.parse(val);
                            const prevCount = (r.rankedTitles || []).length;
                            r.rankedTitles = (r.rankedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                            r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                            r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                            if (r.movieCatalog) {
                                Object.keys(r.movieCatalog).forEach(catKey => {
                                    if (isTestMovieTitle(catKey)) delete r.movieCatalog[catKey];
                                });
                            }
                            if ((r.rankedTitles || []).length !== prevCount) {
                                localStorage.setItem(key, JSON.stringify(r));
                                hasChanges = true;
                            }
                        } catch {}
                    }
                }
            }
        } catch (e) {
            console.warn("Erreur nettoyage localStorage test00:", e);
        }
    }

    // 2. Purge Profil Utilisateur (IndexedDB et Firestore)
    const effectiveUid = uid && uid !== 'guest' ? uid : 'guest';
    const profileToClean = userProfile || (await getUserFromDb(effectiveUid));
    if (!profileToClean) return { cleaned: hasChanges };

    let profileChanged = false;
    const updated = { ...profileToClean } as any;

    if (Array.isArray(updated.seenMovieTitles)) {
        const filtered = updated.seenMovieTitles.filter((t: string) => !isTestMovieTitle(t));
        if (filtered.length !== updated.seenMovieTitles.length) {
            updated.seenMovieTitles = filtered;
            profileChanged = true;
        }
    }

    if (Array.isArray(updated.seenMoviesData)) {
        const filtered = updated.seenMoviesData.filter((m: any) => !isTestMovieTitle(m?.title));
        if (filtered.length !== updated.seenMoviesData.length) {
            updated.seenMoviesData = filtered;
            profileChanged = true;
        }
    }

    if (Array.isArray(updated.moviesToWatch)) {
        const filtered = updated.moviesToWatch.filter((t: string) => !isTestMovieTitle(t));
        if (filtered.length !== updated.moviesToWatch.length) {
            updated.moviesToWatch = filtered;
            profileChanged = true;
        }
    }

    if (Array.isArray(updated.rejectedMovieTitles)) {
        const filtered = updated.rejectedMovieTitles.filter((t: string) => !isTestMovieTitle(t));
        if (filtered.length !== updated.rejectedMovieTitles.length) {
            updated.rejectedMovieTitles = filtered;
            profileChanged = true;
        }
    }

    // Khrouj visits are immutable activity logs and are strictly excluded from movie test purges

    if (updated.movieRankings) {
        Object.keys(updated.movieRankings).forEach(k => {
            const r = updated.movieRankings[k];
            if (r) {
                const prevCount = (r.rankedTitles || []).length;
                r.rankedTitles = (r.rankedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => !isTestMovieTitle(t));
                if (r.movieCatalog) {
                    Object.keys(r.movieCatalog).forEach(catKey => {
                        if (isTestMovieTitle(catKey)) {
                            delete r.movieCatalog[catKey];
                            profileChanged = true;
                        }
                    });
                }
                if ((r.rankedTitles || []).length !== prevCount) {
                    profileChanged = true;
                }
            }
        });
    }

    if (profileChanged) {
        await storeUserInDb(effectiveUid, updated);
        if (uid && uid !== 'guest') {
            try {
                const userRef = doc(firestoreDb, 'users', uid);
                await setDoc(userRef, {
                    seenMovieTitles: updated.seenMovieTitles || [],
                    seenMoviesData: updated.seenMoviesData || [],
                    moviesToWatch: updated.moviesToWatch || [],
                    rejectedMovieTitles: updated.rejectedMovieTitles || [],
                    movieRankings: updated.movieRankings || {},
                }, { merge: true });
            } catch (err) {
                console.warn("Impossible de synchroniser le profil purgé avec Firestore:", err);
            }
        }
        return { cleaned: true, updatedProfile: updated };
    }

    return { cleaned: hasChanges, updatedProfile: profileToClean };
}

/**
 * Rétro-remplit les affiches et métadonnées manquantes pour les films vus
 * dans seenMoviesData / seenSeriesData. Met à jour IndexedDB local et Firestore.
 */
export async function backfillMoviePosters(
    uid: string,
    postersMap: Record<string, { posterUrl?: string | null; year?: number | null; rating?: number | null; genres?: string[]; country?: string | null }>,
    type: 'movie' | 'tv' = 'movie'
): Promise<void> {
    if (!uid || !postersMap || Object.keys(postersMap).length === 0) return;

    const dataField = type === 'movie' ? 'seenMoviesData' : 'seenSeriesData';
    const effectiveUid = uid || 'guest';

    try {
        const localProfile = await getUserFromDb(effectiveUid);
        if (!localProfile) return;

        const currentList: any[] = [...(localProfile[dataField] || [])];
        let hasChanges = false;

        Object.entries(postersMap).forEach(([title, meta]) => {
            if (!meta || (!meta.posterUrl && !meta.country)) return;
            const normalizedTitle = title.trim().toLowerCase();
            const existingIndex = currentList.findIndex(
                (m: any) => m?.title && m.title.trim().toLowerCase() === normalizedTitle
            );

            if (existingIndex >= 0) {
                const item = currentList[existingIndex];
                let itemChanged = false;
                if (!item.posterUrl && meta.posterUrl) {
                    item.posterUrl = meta.posterUrl;
                    itemChanged = true;
                }
                if ((item.year === undefined || item.year === null) && meta.year) {
                    item.year = meta.year;
                    itemChanged = true;
                }
                if ((item.rating === undefined || item.rating === null) && meta.rating) {
                    item.rating = meta.rating;
                    itemChanged = true;
                }
                if (!item.country && meta.country) {
                    item.country = meta.country;
                    itemChanged = true;
                }
                if (itemChanged) {
                    currentList[existingIndex] = { ...item };
                    hasChanges = true;
                }
            } else {
                // SÉCURITÉ : Ne JAMAIS ajouter à seenMoviesData/seenSeriesData si le titre n'est pas explicitement dans les titres vus
                const titlesList: string[] = type === 'movie' ? (localProfile.seenMovieTitles || []) : (localProfile.seenSeriesTitles || []);
                const isExplicitlySeen = titlesList.some((t: string) => t && t.trim().toLowerCase() === normalizedTitle);
                if (isExplicitlySeen) {
                    currentList.push({
                        title,
                        posterUrl: meta.posterUrl || undefined,
                        ...(meta.year && { year: meta.year }),
                        ...(meta.rating && { rating: meta.rating }),
                        ...(meta.country && { country: meta.country }),
                    });
                    hasChanges = true;
                }
            }
        });

        if (hasChanges) {
            const updatedProfile = {
                ...localProfile,
                [dataField]: currentList,
            };
            await storeUserInDb(effectiveUid, updatedProfile);

            if (uid && uid !== 'guest') {
                const userRef = doc(firestoreDb, 'users', uid);
                await setDoc(userRef, {
                    [dataField]: currentList,
                }, { merge: true });
            }
        }
    } catch (err) {
        console.warn("Erreur backfillMoviePosters:", err);
    }
}

/**
 * Répare et harmonise les données de films vus :
 * 1. Détecte et élimine les faux horodatages du 04 septembre 2026 générés par l'ancien backfill d'affiches.
 * 2. Restaure les dates authentiques depuis les visites Cinéma (Khrouj), seenMovieHistory ou classements mensuels passés.
 * 3. Réconcilie l'ensemble des titres vus (seenMovieTitles <-> seenMoviesData <-> visites cinéma <-> classements) pour qu'aucun film vu ne disparaisse.
 * 4. Retire les films vus de moviesToWatch et rejectedMovieTitles.
 * 5. Persiste en local (IndexedDB) et sur Firestore.
 */
export async function sanitizeAndHealMovieData(
    uid: string,
    userProfile?: UserProfile | null
): Promise<{ healed: boolean; updatedProfile?: UserProfile }> {
    const effectiveUid = uid && uid !== 'guest' ? uid : 'guest';
    const profileToHeal = userProfile || (await getUserFromDb(effectiveUid));
    if (!profileToHeal) return { healed: false };

    let hasChanges = false;
    const updated = { ...profileToHeal } as any;

    // A. Nettoyage préliminaire des films de test
    const { cleaned, updatedProfile: cleanedProfile } = await purgeTestMovieData(effectiveUid, updated);
    if (cleaned && cleanedProfile) {
        Object.assign(updated, cleanedProfile);
        hasChanges = true;
    }

    // A2. Nettoyage catégorie obsolète 'Mind blowing' -> 'Drame'
    if (updated.movieCategories) {
        Object.entries(updated.movieCategories).forEach(([k, v]) => {
            if (v === 'Mind blowing' || v === 'Mind-Blow') {
                updated.movieCategories[k] = 'Drame';
                hasChanges = true;
            }
        });
    }
    if (updated.seriesCategories) {
        Object.entries(updated.seriesCategories).forEach(([k, v]) => {
            if (v === 'Mind blowing' || v === 'Mind-Blow') {
                updated.seriesCategories[k] = 'Drame';
                hasChanges = true;
            }
        });
    }
    if (Array.isArray(updated.seenMoviesData)) {
        updated.seenMoviesData.forEach((m: any) => {
            if (m && (m.category === 'Mind blowing' || m.category === 'Mind-Blow')) {
                m.category = 'Drame';
                hasChanges = true;
            }
        });
    }
    if (Array.isArray(updated.seenSeriesData)) {
        updated.seenSeriesData.forEach((m: any) => {
            if (m && (m.category === 'Mind blowing' || m.category === 'Mind-Blow')) {
                m.category = 'Drame';
                hasChanges = true;
            }
        });
    }

    // B. Collecte des dates réelles de cinéma (Khrouj)
    const cinemaDateByTitle = new Map<string, { date?: number; placeName?: string }>();
    if (Array.isArray(updated.visits)) {
        updated.visits.forEach((v: any) => {
            if (v && v.category === 'Cinéma' && v.orderedItem && typeof v.orderedItem === 'string') {
                const normTitle = v.orderedItem.trim().toLowerCase();
                let time: number | undefined;
                if (v.date) {
                    const parsed = new Date(v.date).getTime();
                    if (!isNaN(parsed)) time = parsed;
                }
                cinemaDateByTitle.set(normTitle, {
                    date: time,
                    placeName: v.placeName || undefined,
                });
            }
        });
    }

    // C. Collecte des dates réelles depuis seenMovieHistory (swipes ou ajouts manuels)
    const historyDateByTitle = new Map<string, number>();
    if (Array.isArray(updated.seenMovieHistory)) {
        updated.seenMovieHistory.forEach((h: any) => {
            if (h && h.title && typeof h.title === 'string' && h.addedAt) {
                const normTitle = h.title.trim().toLowerCase();
                const d = new Date(h.addedAt);
                // Si ce n'est pas le jour du bug du 4 septembre 2026
                const isBugDay = !isNaN(d.getTime()) && d.getFullYear() === 2026 && d.getMonth() === 8 && d.getDate() === 4;
                if (!isBugDay && !isNaN(d.getTime())) {
                    historyDateByTitle.set(normTitle, d.getTime());
                }
            }
        });
    }

    // D. Collecte de tous les films classés ou engagés dans des duels (tous mois confondus)
    const rankedTitlesSet = new Set<string>();
    const prettyTitleByNorm = new Map<string, string>();
    const monthlyRankingDateByTitle = new Map<string, number>();

    // Fusion avec localStorage si disponible pour récupérer tous les classements complets
    if (typeof window !== 'undefined') {
        try {
            const allLS = localStorage.getItem('kolyoum_movie_rankings');
            if (allLS) {
                const parsedLS = JSON.parse(allLS);
                if (parsedLS && typeof parsedLS === 'object') {
                    if (!updated.movieRankings) updated.movieRankings = {};
                    Object.entries(parsedLS).forEach(([mKey, rLS]: [string, any]) => {
                        const rCurrent = updated.movieRankings[mKey];
                        const lsLen = (rLS?.rankedTitles || []).length;
                        const currLen = (rCurrent?.rankedTitles || []).length;
                        if (lsLen > currLen) {
                            updated.movieRankings[mKey] = rLS;
                            hasChanges = true;
                        }
                    });
                }
            }
        } catch {}
    }

    if (updated.movieRankings && typeof updated.movieRankings === 'object') {
        Object.entries(updated.movieRankings).forEach(([mKey, r]: [string, any]) => {
            if (r) {
                const [yStr, mStr] = mKey.split('-');
                const y = parseInt(yStr, 10);
                const m = parseInt(mStr, 10) - 1;
                const estimatedTime = (!isNaN(y) && !isNaN(m)) ? new Date(y, m, 15).getTime() : undefined;
                const rankingTime = r.updatedAt || r.publishedAt || estimatedTime;

                const registerTitle = (t: string, specificTime?: number) => {
                    if (t && typeof t === 'string' && t.trim()) {
                        const norm = t.trim().toLowerCase();
                        const c = cleanStr(norm);
                        rankedTitlesSet.add(norm);
                        rankedTitlesSet.add(c);
                        if (!prettyTitleByNorm.has(c)) prettyTitleByNorm.set(c, t.trim());
                        const bestTime = specificTime || rankingTime;
                        if (bestTime && !monthlyRankingDateByTitle.has(c)) {
                            monthlyRankingDateByTitle.set(c, bestTime);
                        }
                    }
                };

                if (Array.isArray(r.duelHistory)) {
                    r.duelHistory.forEach((d: any) => {
                        const duelTs = typeof (d?.timestamp || d?.date) === 'number' ? (d?.timestamp || d?.date) : undefined;
                        if (d?.winner) registerTitle(d.winner, duelTs);
                        if (d?.loser) registerTitle(d.loser, duelTs);
                        if (d?.movieA) registerTitle(d.movieA, duelTs);
                        if (d?.movieB) registerTitle(d.movieB, duelTs);
                    });
                }
                if (Array.isArray(r.rankedTitles)) r.rankedTitles.forEach(t => registerTitle(t));
                if (Array.isArray(r.initialRankedTitles)) r.initialRankedTitles.forEach(t => registerTitle(t));
                if (Array.isArray(r.newlyAddedTitles)) r.newlyAddedTitles.forEach(t => registerTitle(t));
                if (r.movieCatalog && typeof r.movieCatalog === 'object') {
                    Object.entries(r.movieCatalog).forEach(([t, item]: [string, any]) => {
                        const catTs = item?.viewedAt || item?.addedAt;
                        registerTitle(t, typeof catTs === 'number' ? catTs : undefined);
                        if (item?.title) registerTitle(item.title, typeof catTs === 'number' ? catTs : undefined);
                    });
                }
            }
        });
    }

    // E. Fusion et tri minutieux entre VRAIS films vus et films 'À voir'
    const cleanStr = (s?: any) => String(s || '').toLowerCase().trim().replace(/['’`]/g, "'");
    const seenTitlesRaw: string[] = Array.isArray(updated.seenMovieTitles) ? updated.seenMovieTitles : [];
    const seenDataRaw: any[] = Array.isArray(updated.seenMoviesData) ? updated.seenMoviesData : [];
    const cinemaTitlesRaw = Array.from(cinemaDateByTitle.keys());
    const rejectedMovieTitlesRaw: string[] = Array.isArray(updated.rejectedMovieTitles) ? updated.rejectedMovieTitles : [];
    const rejectedTitlesSet = new Set(rejectedMovieTitlesRaw.map(t => cleanStr(t)));

    const isFakeSept4 = (ts?: any) => {
        if (!ts) return false;
        const d = new Date(ts);
        return !isNaN(d.getTime()) && d.getFullYear() === 2026 && d.getMonth() === 8 && d.getDate() === 4;
    };

    const seenMap = new Map<string, { title: string; posterUrl?: string; year?: number; rating?: number; watchedInCinema?: boolean; cinemaPlace?: string; viewedAt?: number; addedAt?: number; genres?: string[]; category?: string }>();

    // 1. Examiner seenMoviesData : TOUT film vu déclaré par l'utilisateur reste un film vu (jamais dégradé en 'à voir')
    seenDataRaw.forEach((item: any) => {
        if (!item || !item.title || typeof item.title !== 'string') return;
        const norm = item.title.trim().toLowerCase();
        const c = cleanStr(norm);
        if (isTestMovieTitle(c) || rejectedTitlesSet.has(c)) {
            hasChanges = true;
            return;
        }

        let viewedAt = item.viewedAt;
        let addedAt = item.addedAt;

        const cinemaInfo = cinemaDateByTitle.get(norm) || cinemaDateByTitle.get(c);
        const historyDate = historyDateByTitle.get(norm) || historyDateByTitle.get(c);
        const rankingDate = monthlyRankingDateByTitle.get(norm) || monthlyRankingDateByTitle.get(c);
        const realDate = cinemaInfo?.date || historyDate || rankingDate;

        if (isFakeSept4(viewedAt) || isFakeSept4(addedAt)) {
            if (realDate) {
                viewedAt = realDate;
                addedAt = realDate;
                hasChanges = true;
            }
        }

        // ── Détection des viewedAt corrompus (= bug addedAt=viewedAt) ──────────────
        // Si viewedAt == addedAt ET c'est une date récente (< 60 jours), on considère
        // que c'est probablement un artefact du bug « viewedAt = addedAt ».
        // On remplace par la date réelle si on en a une, sinon on supprime viewedAt.
        const SIXTY_DAYS = 60 * 24 * 60 * 60 * 1000;
        const isSuspectViewedAt = viewedAt && addedAt &&
            viewedAt === addedAt &&
            (Date.now() - viewedAt) < SIXTY_DAYS &&
            !cinemaInfo && !historyDate;  // pas de source réelle confirmée

        if (isSuspectViewedAt) {
            if (realDate && realDate !== viewedAt) {
                viewedAt = realDate;
                hasChanges = true;
            } else if (!rankingDate) {
                // Pas de date réelle du tout → supprimer la fausse date
                viewedAt = undefined;
                hasChanges = true;
            }
        }

        if (!viewedAt && realDate) {
            // On ne renseigne viewedAt qu'avec une date historique réelle (cinéma, historique, classement)
            viewedAt = realDate;
            addedAt = addedAt || realDate;
            hasChanges = true;
        }
        // NOTE : on ne fait PAS viewedAt = addedAt car addedAt peut être Date.now() (ajouté aujourd'hui)
        //        et cela provoquerait des "vu aujourd'hui" erronés sur tous les films sans date.


        const watchedInCinema = item.watchedInCinema || !!cinemaInfo;
        const cinemaPlace = item.cinemaPlace || cinemaInfo?.placeName;
        const category = item.category || updated.movieCategories?.[norm] || updated.movieCategories?.[c];

        seenMap.set(c, {
            title: item.title.trim(),
            ...(item.posterUrl && { posterUrl: item.posterUrl }),
            ...(item.year !== undefined && item.year !== null && { year: item.year }),
            ...(item.rating !== undefined && item.rating !== null && { rating: item.rating }),
            ...(watchedInCinema && { watchedInCinema: true }),
            ...(cinemaPlace && { cinemaPlace }),
            ...(viewedAt && { viewedAt }),
            ...(addedAt && { addedAt }),
            ...(Array.isArray(item.genres) && { genres: item.genres }),
            ...(category && { category }),
        });
    });

    // 2. Examiner seenMovieTitles
    seenTitlesRaw.forEach(t => {
        if (!t || typeof t !== 'string') return;
        const norm = t.trim().toLowerCase();
        const c = cleanStr(norm);
        if (isTestMovieTitle(c) || rejectedTitlesSet.has(c)) {
            hasChanges = true;
            return;
        }

        const existing = seenMap.get(c);
        const cinemaInfo = cinemaDateByTitle.get(norm) || cinemaDateByTitle.get(c);
        const historyDate = historyDateByTitle.get(norm) || historyDateByTitle.get(c);
        const rankingDate = monthlyRankingDateByTitle.get(norm) || monthlyRankingDateByTitle.get(c);
        const realDate = cinemaInfo?.date || historyDate || rankingDate;
        const category = updated.movieCategories?.[norm] || updated.movieCategories?.[c];

        if (!existing) {
            seenMap.set(c, {
                title: t.trim(),
                ...(cinemaInfo && { watchedInCinema: true, cinemaPlace: cinemaInfo.placeName }),
                ...(realDate && { viewedAt: realDate, addedAt: realDate }),
                ...(category && { category }),
            });
            hasChanges = true;
        } else {
            if (!existing.viewedAt && realDate) {
                existing.viewedAt = realDate;
                existing.addedAt = existing.addedAt || realDate;
                hasChanges = true;
            }
            if (cinemaInfo && !existing.watchedInCinema) {
                existing.watchedInCinema = true;
                if (cinemaInfo.placeName) existing.cinemaPlace = cinemaInfo.placeName;
                hasChanges = true;
            }
            if (!existing.category && category) {
                existing.category = category;
                hasChanges = true;
            }
        }
    });

    // 3. Ajouter depuis les visites Cinéma
    cinemaTitlesRaw.forEach(norm => {
        const c = cleanStr(norm);
        if (isTestMovieTitle(c) || rejectedTitlesSet.has(c)) return;
        if (!seenMap.has(c)) {
            const cinemaInfo = cinemaDateByTitle.get(norm);
            const visit = updated.visits.find((v: any) => v.category === 'Cinéma' && cleanStr(v.orderedItem) === c);
            const prettyTitle = visit?.orderedItem?.trim() || norm;
            seenMap.set(c, {
                title: prettyTitle,
                watchedInCinema: true,
                ...(cinemaInfo?.placeName && { cinemaPlace: cinemaInfo.placeName }),
                ...(cinemaInfo?.date && { viewedAt: cinemaInfo.date, addedAt: cinemaInfo.date }),
            });
            hasChanges = true;
        }
    });

    // 3b. Ajouter depuis tous les films classés (non rejetés) pour restaurer l'intégralité du palmarès
    rankedTitlesSet.forEach(norm => {
        const c = cleanStr(norm);
        if (isTestMovieTitle(c) || rejectedTitlesSet.has(c)) return;
        const rankingDate = monthlyRankingDateByTitle.get(norm) || monthlyRankingDateByTitle.get(c);
        if (!seenMap.has(c)) {
            const prettyTitle = prettyTitleByNorm.get(c) || prettyTitleByNorm.get(norm) || norm;
            seenMap.set(c, {
                title: prettyTitle,
                ...(rankingDate && { viewedAt: rankingDate, addedAt: rankingDate }),
            });
            hasChanges = true;
        } else {
            const existing = seenMap.get(c)!;
            if (!existing.viewedAt && rankingDate) {
                existing.viewedAt = rankingDate;
                existing.addedAt = existing.addedAt || rankingDate;
                hasChanges = true;
            }
        }
    });

    // 3c. SAUVETAGE CRUCIAL : Tout film actuellement dans moviesToWatch qui est en réalité un film vu
    // (classé, vu au cinéma, dans l'historique ou avec catégorie/note) est ramené dans les films vus
    const currentWatchlist: string[] = Array.isArray(updated.moviesToWatch) ? updated.moviesToWatch : [];
    currentWatchlist.forEach((t: string) => {
        if (!t || typeof t !== 'string') return;
        const norm = t.trim().toLowerCase();
        const c = cleanStr(norm);
        if (isTestMovieTitle(c) || rejectedTitlesSet.has(c)) return;

        const isActuallySeen = rankedTitlesSet.has(norm) || rankedTitlesSet.has(c) ||
            cinemaDateByTitle.has(norm) || cinemaDateByTitle.has(c) ||
            historyDateByTitle.has(norm) || historyDateByTitle.has(c) ||
            (updated.movieCategories && (updated.movieCategories[norm] || updated.movieCategories[c])) ||
            seenMap.has(c);

        if (isActuallySeen) {
            const cinemaInfo = cinemaDateByTitle.get(norm) || cinemaDateByTitle.get(c);
            const historyDate = historyDateByTitle.get(norm) || historyDateByTitle.get(c);
            const rankingDate = monthlyRankingDateByTitle.get(norm) || monthlyRankingDateByTitle.get(c);
            const realDate = cinemaInfo?.date || historyDate || rankingDate;
            const category = (updated.movieCategories && (updated.movieCategories[norm] || updated.movieCategories[c]));

            if (!seenMap.has(c)) {
                const prettyTitle = prettyTitleByNorm.get(c) || prettyTitleByNorm.get(norm) || t.trim();
                seenMap.set(c, {
                    title: prettyTitle,
                    ...(cinemaInfo && { watchedInCinema: true, cinemaPlace: cinemaInfo.placeName }),
                    ...(realDate && { viewedAt: realDate, addedAt: realDate }),
                    ...(category && { category }),
                });
                hasChanges = true;
            } else {
                const existing = seenMap.get(c)!;
                if (!existing.viewedAt && realDate) {
                    existing.viewedAt = realDate;
                    existing.addedAt = existing.addedAt || realDate;
                    hasChanges = true;
                }
                if (cinemaInfo && !existing.watchedInCinema) {
                    existing.watchedInCinema = true;
                    if (cinemaInfo.placeName) existing.cinemaPlace = cinemaInfo.placeName;
                    hasChanges = true;
                }
                if (!existing.category && category) {
                    existing.category = category;
                    hasChanges = true;
                }
            }
        }
    });

    // 4. Construire les nouvelles listes assainies de films vus
    const newSeenMoviesData = Array.from(seenMap.values());
    const newSeenMovieTitles = Array.from(seenMap.values()).map(m => m.title);

    if (newSeenMovieTitles.length !== seenTitlesRaw.length || newSeenMoviesData.length !== seenDataRaw.length) {
        hasChanges = true;
    }

    updated.seenMoviesData = newSeenMoviesData;
    updated.seenMovieTitles = newSeenMovieTitles;

    // F. Reconstitution fidèle de moviesToWatch (aucun film vu ne doit rester dans 'À voir')
    const seenNormSet = new Set(Array.from(seenMap.values()).map(m => cleanStr(m.title)));
    const filteredWatchlist = currentWatchlist.filter((t: string) => {
        const c = cleanStr(t);
        return !isTestMovieTitle(c) && !rejectedTitlesSet.has(c) && !seenNormSet.has(c);
    });

    if (filteredWatchlist.length !== currentWatchlist.length) {
        updated.moviesToWatch = filteredWatchlist;
        hasChanges = true;
    }

    if (Array.isArray(updated.rejectedMovieTitles)) {
        const filteredRejected = updated.rejectedMovieTitles.filter((t: string) => !isTestMovieTitle(t) && !seenNormSet.has(cleanStr(t)));
        if (filteredRejected.length !== updated.rejectedMovieTitles.length) {
            updated.rejectedMovieTitles = filteredRejected;
            hasChanges = true;
        }
    }

    // Scrub des classements mensuels de films (uniquement les films rejetés ou de test)
    if (updated.movieRankings && typeof updated.movieRankings === 'object') {
        Object.keys(updated.movieRankings).forEach(k => {
            const r = updated.movieRankings[k];
            if (r) {
                const origLen = (r.rankedTitles || []).length;
                r.rankedTitles = (r.rankedTitles || []).filter((t: string) => {
                    const c = cleanStr(t);
                    return !isTestMovieTitle(c) && !rejectedTitlesSet.has(c);
                });
                r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => {
                    const c = cleanStr(t);
                    return !isTestMovieTitle(c) && !rejectedTitlesSet.has(c);
                });
                r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => {
                    const c = cleanStr(t);
                    return !isTestMovieTitle(c) && !rejectedTitlesSet.has(c);
                });
                if (r.movieCatalog) {
                    Object.keys(r.movieCatalog).forEach(catKey => {
                        const c = cleanStr(catKey);
                        if (isTestMovieTitle(c) || rejectedTitlesSet.has(c)) {
                            delete r.movieCatalog[catKey];
                        }
                    });
                }
                if (origLen !== (r.rankedTitles || []).length) {
                    r.updatedAt = Date.now();
                    hasChanges = true;
                }
            }
        });
    }

    // G. Assainissement similaire pour les séries
    const rejectedSeriesTitlesRaw: string[] = Array.isArray(updated.rejectedSeriesTitles) ? updated.rejectedSeriesTitles : [];
    const rejectedSeriesTitlesSet = new Set(rejectedSeriesTitlesRaw.map(t => cleanStr(t)));

    const seriesRankingDateByTitle = new Map<string, number>();
    const seriesRankingsSet = new Set<string>();
    const seriesPrettyTitleByNorm = new Map<string, string>();

    // Fusion des séries depuis localStorage
    if (typeof window !== 'undefined') {
        try {
            const allSeriesLS = localStorage.getItem('kolyoum_series_rankings');
            if (allSeriesLS) {
                const parsedLS = JSON.parse(allSeriesLS);
                if (parsedLS && typeof parsedLS === 'object') {
                    if (!updated.seriesRankings) updated.seriesRankings = {};
                    Object.entries(parsedLS).forEach(([mKey, rLS]: [string, any]) => {
                        const rCurrent = updated.seriesRankings[mKey];
                        const lsLen = (rLS?.rankedTitles || []).length;
                        const currLen = (rCurrent?.rankedTitles || []).length;
                        if (lsLen > currLen) {
                            updated.seriesRankings[mKey] = rLS;
                            hasChanges = true;
                        }
                    });
                }
            }
        } catch {}
    }

    if (updated.seriesRankings && typeof updated.seriesRankings === 'object') {
        Object.entries(updated.seriesRankings).forEach(([mKey, r]: [string, any]) => {
            if (r) {
                const [yStr, mStr] = mKey.split('-');
                const y = parseInt(yStr, 10);
                const m = parseInt(mStr, 10) - 1;
                const estimatedTime = (!isNaN(y) && !isNaN(m)) ? new Date(y, m, 15).getTime() : undefined;
                const rankingTime = r.updatedAt || r.publishedAt || estimatedTime;
                const registerSeriesTitle = (t: string, specificTime?: number) => {
                    if (t && typeof t === 'string' && t.trim()) {
                        const norm = t.trim().toLowerCase();
                        const c = cleanStr(norm);
                        seriesRankingsSet.add(norm);
                        seriesRankingsSet.add(c);
                        if (!seriesPrettyTitleByNorm.has(c)) seriesPrettyTitleByNorm.set(c, t.trim());
                        const bestTime = specificTime || rankingTime;
                        if (bestTime && !seriesRankingDateByTitle.has(c)) {
                            seriesRankingDateByTitle.set(c, bestTime);
                        }
                    }
                };
                if (Array.isArray(r.duelHistory)) {
                    r.duelHistory.forEach((d: any) => {
                        const duelTs = typeof (d?.timestamp || d?.date) === 'number' ? (d?.timestamp || d?.date) : undefined;
                        if (d?.winner) registerSeriesTitle(d.winner, duelTs);
                        if (d?.loser) registerSeriesTitle(d.loser, duelTs);
                        if (d?.movieA) registerSeriesTitle(d.movieA, duelTs);
                        if (d?.movieB) registerSeriesTitle(d.movieB, duelTs);
                    });
                }
                if (Array.isArray(r.rankedTitles)) r.rankedTitles.forEach(t => registerSeriesTitle(t));
                if (Array.isArray(r.initialRankedTitles)) r.initialRankedTitles.forEach(t => registerSeriesTitle(t));
                if (Array.isArray(r.newlyAddedTitles)) r.newlyAddedTitles.forEach(t => registerSeriesTitle(t));
                if (r.movieCatalog && typeof r.movieCatalog === 'object') {
                    Object.entries(r.movieCatalog).forEach(([t, item]: [string, any]) => {
                        const catTs = item?.viewedAt || item?.addedAt;
                        registerSeriesTitle(t, typeof catTs === 'number' ? catTs : undefined);
                        if (item?.title) registerSeriesTitle(item.title, typeof catTs === 'number' ? catTs : undefined);
                    });
                }
            }
        });
    }

    if (Array.isArray(updated.seenSeriesTitles) || Array.isArray(updated.seenSeriesData) || Array.isArray(updated.seriesToWatch)) {
        const seenSeriesTitlesRaw: string[] = Array.isArray(updated.seenSeriesTitles) ? updated.seenSeriesTitles : [];
        const seenSeriesDataRaw: any[] = Array.isArray(updated.seenSeriesData) ? updated.seenSeriesData : [];
        const currentSeriesWatchlist: string[] = Array.isArray(updated.seriesToWatch) ? updated.seriesToWatch : [];
        const seenSeriesMap = new Map<string, any>();

        seenSeriesDataRaw.forEach((s: any) => {
            if (!s || !s.title || typeof s.title !== 'string') return;
            const norm = s.title.trim().toLowerCase();
            const c = cleanStr(norm);
            if (isTestMovieTitle(c) || rejectedSeriesTitlesSet.has(c)) {
                hasChanges = true;
                return;
            }

            let viewedAt = s.viewedAt;
            const rankingDate = seriesRankingDateByTitle.get(c) || seriesRankingDateByTitle.get(norm);
            if (!viewedAt && rankingDate) {
                viewedAt = rankingDate;
                s.viewedAt = rankingDate;
                hasChanges = true;
            }
            const category = s.category || (updated.seriesCategories && (updated.seriesCategories[norm] || updated.seriesCategories[c]));
            seenSeriesMap.set(c, { ...s, ...(viewedAt && { viewedAt }), ...(category && { category }) });
        });

        seenSeriesTitlesRaw.forEach((t: string) => {
            if (!t || typeof t !== 'string') return;
            const norm = t.trim().toLowerCase();
            const c = cleanStr(norm);
            if (isTestMovieTitle(c) || rejectedSeriesTitlesSet.has(c)) {
                hasChanges = true;
                return;
            }
            const rankingDate = seriesRankingDateByTitle.get(c) || seriesRankingDateByTitle.get(norm);
            const category = updated.seriesCategories && (updated.seriesCategories[norm] || updated.seriesCategories[c]);
            const existing = seenSeriesMap.get(c);
            if (!existing) {
                seenSeriesMap.set(c, {
                    title: t.trim(),
                    ...(rankingDate && { viewedAt: rankingDate, addedAt: rankingDate }),
                    ...(category && { category }),
                });
                hasChanges = true;
            } else {
                if (!existing.viewedAt && rankingDate) {
                    existing.viewedAt = rankingDate;
                    hasChanges = true;
                }
                if (!existing.category && category) {
                    existing.category = category;
                    hasChanges = true;
                }
            }
        });

        // Ajouter depuis les classements de séries
        seriesRankingsSet.forEach((norm: string) => {
            const c = cleanStr(norm);
            if (isTestMovieTitle(c) || rejectedSeriesTitlesSet.has(c)) return;
            const rankingDate = seriesRankingDateByTitle.get(c) || seriesRankingDateByTitle.get(norm);
            const category = updated.seriesCategories && (updated.seriesCategories[norm] || updated.seriesCategories[c]);
            if (!seenSeriesMap.has(c)) {
                seenSeriesMap.set(c, {
                    title: seriesPrettyTitleByNorm.get(c) || seriesPrettyTitleByNorm.get(norm) || norm,
                    ...(rankingDate && { viewedAt: rankingDate, addedAt: rankingDate }),
                    ...(category && { category }),
                });
                hasChanges = true;
            } else {
                const existing = seenSeriesMap.get(c)!;
                if (!existing.viewedAt && rankingDate) {
                    existing.viewedAt = rankingDate;
                    hasChanges = true;
                }
                if (!existing.category && category) {
                    existing.category = category;
                    hasChanges = true;
                }
            }
        });

        // Récupérer depuis seriesToWatch toute série qui a été vue ou classée
        currentSeriesWatchlist.forEach((t: string) => {
            if (!t || typeof t !== 'string') return;
            const norm = t.trim().toLowerCase();
            const c = cleanStr(norm);
            if (isTestMovieTitle(c) || rejectedSeriesTitlesSet.has(c)) return;
            const isActuallySeen = seriesRankingsSet.has(norm) || seriesRankingsSet.has(c) ||
                seriesRankingDateByTitle.has(c) || seriesRankingDateByTitle.has(norm) ||
                (updated.seriesCategories && (updated.seriesCategories[norm] || updated.seriesCategories[c])) ||
                seenSeriesMap.has(c);

            if (isActuallySeen) {
                const rankingDate = seriesRankingDateByTitle.get(c) || seriesRankingDateByTitle.get(norm);
                const category = (updated.seriesCategories && (updated.seriesCategories[norm] || updated.seriesCategories[c]));
                if (!seenSeriesMap.has(c)) {
                    seenSeriesMap.set(c, {
                        title: seriesPrettyTitleByNorm.get(c) || seriesPrettyTitleByNorm.get(norm) || t.trim(),
                        ...(rankingDate && { viewedAt: rankingDate, addedAt: rankingDate }),
                        ...(category && { category }),
                    });
                    hasChanges = true;
                } else {
                    const existing = seenSeriesMap.get(c)!;
                    if (!existing.viewedAt && rankingDate) {
                        existing.viewedAt = rankingDate;
                        hasChanges = true;
                    }
                }
            }
        });

        const newSeenSeriesData = Array.from(seenSeriesMap.values());
        const newSeenSeriesTitles = Array.from(seenSeriesMap.values()).map(s => s.title);
        const seenSeriesNormSet = new Set(Array.from(seenSeriesMap.values()).map(s => cleanStr(s.title)));

        const filteredSeriesWatchlist = currentSeriesWatchlist.filter(t => !isTestMovieTitle(t) && !seenSeriesNormSet.has(cleanStr(t)) && !rejectedSeriesTitlesSet.has(cleanStr(t)));

        if (newSeenSeriesTitles.length !== seenSeriesTitlesRaw.length || filteredSeriesWatchlist.length !== currentSeriesWatchlist.length) {
            updated.seenSeriesTitles = newSeenSeriesTitles;
            updated.seenSeriesData = newSeenSeriesData;
            updated.seriesToWatch = filteredSeriesWatchlist;
            hasChanges = true;
        }

        if (Array.isArray(updated.rejectedSeriesTitles)) {
            const filteredRejectedSeries = updated.rejectedSeriesTitles.filter((t: string) => !isTestMovieTitle(t) && !seenSeriesNormSet.has(cleanStr(t)));
            if (filteredRejectedSeries.length !== updated.rejectedSeriesTitles.length) {
                updated.rejectedSeriesTitles = filteredRejectedSeries;
                hasChanges = true;
            }
        }

        if (updated.seriesRankings && typeof updated.seriesRankings === 'object') {
            Object.keys(updated.seriesRankings).forEach(k => {
                const r = updated.seriesRankings[k];
                if (r) {
                    const origLen = (r.rankedTitles || []).length;
                    r.rankedTitles = (r.rankedTitles || []).filter((t: string) => {
                        const c = cleanStr(t);
                        return !isTestMovieTitle(c) && !rejectedSeriesTitlesSet.has(c) && seenSeriesNormSet.has(c);
                    });
                    r.initialRankedTitles = (r.initialRankedTitles || []).filter((t: string) => {
                        const c = cleanStr(t);
                        return !isTestMovieTitle(c) && !rejectedSeriesTitlesSet.has(c) && seenSeriesNormSet.has(c);
                    });
                    r.newlyAddedTitles = (r.newlyAddedTitles || []).filter((t: string) => {
                        const c = cleanStr(t);
                        return !isTestMovieTitle(c) && !rejectedSeriesTitlesSet.has(c) && seenSeriesNormSet.has(c);
                    });
                    if (r.movieCatalog) {
                        Object.keys(r.movieCatalog).forEach(catKey => {
                            const c = cleanStr(catKey);
                            if (isTestMovieTitle(c) || rejectedSeriesTitlesSet.has(c) || !seenSeriesNormSet.has(c)) {
                                delete r.movieCatalog[catKey];
                            }
                        });
                    }
                    if (origLen !== (r.rankedTitles || []).length) {
                        r.updatedAt = Date.now();
                        hasChanges = true;
                    }
                }
            });
        }
    }

    if (hasChanges) {
        await storeUserInDb(effectiveUid, updated);
        if (uid && uid !== 'guest') {
            try {
                const userRef = doc(firestoreDb, 'users', uid);
                await setDoc(userRef, {
                    seenMovieTitles: updated.seenMovieTitles,
                    seenMoviesData: updated.seenMoviesData,
                    moviesToWatch: updated.moviesToWatch || [],
                    rejectedMovieTitles: updated.rejectedMovieTitles || [],
                    movieRankings: updated.movieRankings || {},
                    seenSeriesTitles: updated.seenSeriesTitles || [],
                    seenSeriesData: updated.seenSeriesData || [],
                    seriesToWatch: updated.seriesToWatch || [],
                    rejectedSeriesTitles: updated.rejectedSeriesTitles || [],
                    seriesRankings: updated.seriesRankings || {},
                }, { merge: true });
            } catch (err) {
                console.warn("Erreur synchronisation Firestore sanitizeAndHealMovieData:", err);
            }
        }
        return { healed: true, updatedProfile: updated };
    }

    return { healed: false, updatedProfile: profileToHeal };
}


