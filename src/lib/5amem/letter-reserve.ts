import type { UserProfile } from '@/lib/firebase/firestore';
import type {
  LetterReserveState,
  ReserveBridgeContext,
  ReserveChallengeItem,
  ReserveChallengeKind,
  UnlockedReserveReward,
} from '@/lib/5amem/capsule-types';
import { extractVisitedCountries } from '@/lib/5amem/special-capsule-selector';
import { WORLD_DISH_CATALOG, type WorldDishSeed } from '@/lib/5amem/world-dishes';

const LETTER_RESERVE_STORAGE_KEY = 'kolyoum_5amem_letter_reserve_v1';

export const MAX_LETTER_BANK_SIZE = 18;
export const MAX_LETTERS_PER_CAPSULE = 2;
export const MAX_CARRYOVER_LETTERS_AFTER_REWARD = 5;

const RESERVE_KIND_CYCLE: ReserveChallengeKind[] = [
  'movie',
  'dish',
  'series',
  'actor',
  'documentary',
];

interface CuratedMovieSeed {
  title: string;
  rating: number;
  year: number;
  genre: string;
  country: string;
  director: string;
  description: string;
}

interface CuratedSeriesSeed {
  title: string;
  rating: number;
  year: number;
  genre: string;
  country: string;
  creator: string;
  description: string;
}

interface CuratedDocSeed {
  title: string;
  rating: number;
  year: number;
  topic: string;
  country: string;
  description: string;
}

interface CuratedActorSeed {
  name: string;
  country: string;
  birthYear: number;
  signatureRole: string;
  recommendedWorkTitle: string;
  recommendedWorkKind: 'movie' | 'series';
  recommendedWorkRating: number;
  recommendedWorkYear: number;
  description: string;
}

type CuratedDishSeed = WorldDishSeed;

export const CURATED_RESERVE_MOVIES: CuratedMovieSeed[] = [
  {
    title: 'Arrival',
    rating: 7.9,
    year: 2016,
    genre: 'Science-Fiction',
    country: 'États-Unis',
    director: 'Denis Villeneuve',
    description: 'Une linguiste tente de décoder le langage fascinant de visiteurs venus d’ailleurs.',
  },
  {
    title: 'Memento',
    rating: 8.2,
    year: 2000,
    genre: 'Thriller',
    country: 'États-Unis',
    director: 'Christopher Nolan',
    description: 'Un polar à rebours vertigineux où chaque souvenir s’efface au bout de quelques minutes.',
  },
  {
    title: 'Oldboy',
    rating: 8.3,
    year: 2003,
    genre: 'Thriller',
    country: 'Corée du Sud',
    director: 'Park Chan-wook',
    description: 'Un thriller coréen culte sur la vengeance et le mystère d’un enfermement de quinze ans.',
  },
  {
    title: 'Amadeus',
    rating: 8.0,
    year: 1984,
    genre: 'Drame',
    country: 'États-Unis',
    director: 'Miloš Forman',
    description: 'La rivalité électrique et géniale entre Salieri et le jeune Mozart à la cour de Vienne.',
  },
  {
    title: 'Whiplash',
    rating: 8.4,
    year: 2014,
    genre: 'Drame musical',
    country: 'États-Unis',
    director: 'Damien Chazelle',
    description: 'Un duel électrique entre un jeune batteur ambitieux et un chef d’orchestre impitoyable.',
  },
  {
    title: 'Parasite',
    rating: 8.5,
    year: 2019,
    genre: 'Comédie noire',
    country: 'Corée du Sud',
    director: 'Bong Joon-ho',
    description: 'Une comédie noire imprévisible et Palme d’or absolue sur deux familles opposées.',
  },
  {
    title: 'Gladiator',
    rating: 8.2,
    year: 2000,
    genre: 'Péplum',
    country: 'Royaume-Uni',
    director: 'Ridley Scott',
    description: 'La fresque épique d’un général romain trahi qui reconquiert son honneur dans l’arène.',
  },
  {
    title: 'Inception',
    rating: 8.4,
    year: 2010,
    genre: 'Science-Fiction',
    country: 'États-Unis',
    director: 'Christopher Nolan',
    description: 'Un braquage cérébral vertigineux à travers les strates imbriquées du rêve.',
  },
  {
    title: 'Prisoners',
    rating: 8.1,
    year: 2013,
    genre: 'Thriller',
    country: 'États-Unis',
    director: 'Denis Villeneuve',
    description: 'Un suspense haletant et glacial sur la disparition de deux enfants.',
  },
  {
    title: 'Green Book',
    rating: 8.2,
    year: 2018,
    genre: 'Comédie dramatique',
    country: 'États-Unis',
    director: 'Peter Farrelly',
    description: 'Un road-trip humain et touchant à travers l’Amérique des années 60 entre deux mondes.',
  },
  {
    title: 'Chinatown',
    rating: 7.9,
    year: 1974,
    genre: 'Film noir',
    country: 'États-Unis',
    director: 'Roman Polanski',
    description: 'Le chef-d’œuvre incontournable du film noir entre secrets d’État et enquête trouble.',
  },
  {
    title: 'Knives Out',
    rating: 7.9,
    year: 2019,
    genre: 'Enquête',
    country: 'États-Unis',
    director: 'Rian Johnson',
    description: 'Un cluedo moderne malicieux et rythmé dans un manoir rempli d’héritiers suspects.',
  },
  {
    title: 'Past Lives',
    rating: 7.8,
    year: 2023,
    genre: 'Romance',
    country: 'Corée du Sud',
    director: 'Celine Song',
    description: 'Deux âmes d’enfance séparées entre Séoul et New York se retrouvent vingt ans plus tard.',
  },
  {
    title: 'La La Land',
    rating: 7.9,
    year: 2016,
    genre: 'Musical',
    country: 'États-Unis',
    director: 'Damien Chazelle',
    description: 'Une parenthèse enchantée et lumineuse entre passion artistique et choix de vie.',
  },
  {
    title: 'Goodfellas',
    rating: 8.5,
    year: 1990,
    genre: 'Crime',
    country: 'États-Unis',
    director: 'Martin Scorsese',
    description: 'L’ascension et la chute fulgurante d’un affranchi sous la caméra fiévreuse de Scorsese.',
  },
  {
    title: 'Gran Torino',
    rating: 8.0,
    year: 2008,
    genre: 'Drame',
    country: 'États-Unis',
    director: 'Clint Eastwood',
    description: 'La rédemption inattendue d’un vétéran solitaire face à ses jeunes voisins.',
  },
  {
    title: 'Interstellar',
    rating: 8.4,
    year: 2014,
    genre: 'Science-Fiction',
    country: 'États-Unis',
    director: 'Christopher Nolan',
    description: 'Une odyssée spatiale bouleversante mêlant relativité, survie et lien père-fille.',
  },
  {
    title: 'The Prestige',
    rating: 8.2,
    year: 2006,
    genre: 'Mystère',
    country: 'Royaume-Uni',
    director: 'Christopher Nolan',
    description: 'Deux illusionnistes rivaux du Londres victorien prêts à tout pour l’ultime tour.',
  },
];

export const CURATED_RESERVE_SERIES: CuratedSeriesSeed[] = [
  {
    title: 'Shogun',
    rating: 8.6,
    year: 2024,
    genre: 'Fresque historique',
    country: 'Japon',
    creator: 'Rachel Kondo & Justin Marks',
    description: 'Jeux de pouvoir et chocs de cultures dans le Japon féodal de l’an 1600.',
  },
  {
    title: 'Fleabag',
    rating: 8.7,
    year: 2016,
    genre: 'Comédie dramatique',
    country: 'Royaume-Uni',
    creator: 'Phoebe Waller-Bridge',
    description: 'Chronique londonienne mordante, drôle et bouleversante pleine de regards caméra.',
  },
  {
    title: 'Lupin',
    rating: 7.5,
    year: 2021,
    genre: 'Thriller',
    country: 'France',
    creator: 'George Kay',
    description: 'Un gentleman cambrioleur orchestre des coups brillants au cœur de Paris.',
  },
  {
    title: 'Gomorrah',
    rating: 8.6,
    year: 2014,
    genre: 'Crime',
    country: 'Italie',
    creator: 'Roberto Saviano',
    description: 'Plongée réaliste et implacable dans les luttes de pouvoir des quartiers de Naples.',
  },
  {
    title: 'Severance',
    rating: 8.7,
    year: 2022,
    genre: 'Thriller Sci-Fi',
    country: 'États-Unis',
    creator: 'Dan Erickson',
    description: 'Des employés acceptent de dissocier chirurgicalement leurs souvenirs professionnels et personnels.',
  },
  {
    title: 'Chernobyl',
    rating: 9.3,
    year: 2019,
    genre: 'Drame historique',
    country: 'Royaume-Uni',
    creator: 'Craig Mazin',
    description: 'La reconstitution glaçante de la catastrophe de 1986 et de ceux qui ont contenu l’invisible.',
  },
  {
    title: 'Mindhunter',
    rating: 8.6,
    year: 2017,
    genre: 'Thriller policier',
    country: 'États-Unis',
    creator: 'Joe Penhall & David Fincher',
    description: 'À la fin des années 70, deux agents du FBI inventent le profilage criminel moderne.',
  },
  {
    title: 'Ted Lasso',
    rating: 8.8,
    year: 2020,
    genre: 'Comédie feel-good',
    country: 'Royaume-Uni',
    creator: 'Jason Sudeikis',
    description: 'Un coach américain optimiste débarque à Londres pour diriger un club de football anglais.',
  },
];

export const CURATED_RESERVE_DOCS: CuratedDocSeed[] = [
  {
    title: 'Free Solo',
    rating: 8.1,
    year: 2018,
    topic: 'Exploit & Vertige',
    country: 'États-Unis',
    description: 'Le défi fou d’Alex Honnold escaladant sans corde les 900 mètres d’El Capitan à Yosemite.',
  },
  {
    title: 'Blackfish',
    rating: 8.1,
    year: 2013,
    topic: 'Enquête océanique',
    country: 'États-Unis',
    description: 'Une enquête documentaire marquante sur la captivité des orques et son impact.',
  },
  {
    title: 'Man on Wire',
    rating: 7.7,
    year: 2008,
    topic: 'Audace & Casse impossible',
    country: 'France',
    description: 'L’incroyable préparation clandestine du funambule Philippe Petit entre les tours jumelles en 1974.',
  },
  {
    title: 'Samsara',
    rating: 8.4,
    year: 2011,
    topic: 'Voyage visuel mondial',
    country: 'États-Unis',
    description: 'Cinq ans de tournage dans 25 pays pour capturer la beauté et les contrastes du monde sans paroles.',
  },
  {
    title: 'Virunga',
    rating: 8.2,
    year: 2014,
    topic: 'Nature & Courage',
    country: 'Royaume-Uni',
    description: 'Des gardes forestiers risquent tout pour protéger les derniers gorilles des montagnes.',
  },
  {
    title: 'The Cove',
    rating: 8.4,
    year: 2009,
    topic: 'Enquête environnementale',
    country: 'Japon',
    description: 'Une mission documentaire sous haute tension tournée sur les côtes japonaises.',
  },
];

export const CURATED_RESERVE_ACTORS: CuratedActorSeed[] = [
  {
    name: 'Omar Sy',
    country: 'France',
    birthYear: 1978,
    signatureRole: 'Rôles lumineux mêlant humour, charme et émotion dans le cinéma français et international',
    recommendedWorkTitle: 'Intouchables',
    recommendedWorkKind: 'movie',
    recommendedWorkRating: 8.5,
    recommendedWorkYear: 2011,
    description: 'Acteur français solaire révélé par des comédies cultes et des thrillers internationaux.',
  },
  {
    name: 'Dev Patel',
    country: 'Royaume-Uni',
    birthYear: 1990,
    signatureRole: 'Héros vulnérable et intense entre épopées indiennes et drames britanniques',
    recommendedWorkTitle: 'Lion',
    recommendedWorkKind: 'movie',
    recommendedWorkRating: 8.0,
    recommendedWorkYear: 2016,
    description: 'Acteur britannique magnétique passé de Slumdog Millionaire à des drames bouleversants.',
  },
  {
    name: 'Emma Stone',
    country: 'États-Unis',
    birthYear: 1988,
    signatureRole: 'Actrice doublement oscarisée capable de passer du musical flamboyant au cinéma d’auteur audacieux',
    recommendedWorkTitle: 'La La Land',
    recommendedWorkKind: 'movie',
    recommendedWorkRating: 8.0,
    recommendedWorkYear: 2016,
    description: 'Comédienne expressive et audacieuse aux rôles marquants entre comédie et fable moderne.',
  },
  {
    name: 'Rami Malek',
    country: 'États-Unis',
    birthYear: 1981,
    signatureRole: 'Regard habité célèbre pour ses rôles de génie solitaire et d’icône du rock',
    recommendedWorkTitle: 'Mr. Robot',
    recommendedWorkKind: 'series',
    recommendedWorkRating: 8.5,
    recommendedWorkYear: 2015,
    description: 'Interprète fascinant récompensé aux Oscars et aux Emmys pour ses transformations saisissantes.',
  },
  {
    name: 'Tony Leung',
    country: 'Chine',
    birthYear: 1962,
    signatureRole: 'Légende du cinéma asiatique au jeu tout en silence et en retenue poétique',
    recommendedWorkTitle: 'In the Mood for Love',
    recommendedWorkKind: 'movie',
    recommendedWorkRating: 8.1,
    recommendedWorkYear: 2000,
    description: 'Icône majeure du cinéma de Hong Kong dont chaque regard vaut mille répliques.',
  },
  {
    name: 'Tahar Rahim',
    country: 'France',
    birthYear: 1981,
    signatureRole: 'Acteur caméléon acclamé pour sa justesse dramatique en France comme à Hollywood',
    recommendedWorkTitle: 'Un prophète',
    recommendedWorkKind: 'movie',
    recommendedWorkRating: 7.8,
    recommendedWorkYear: 2009,
    description: 'Comédien français césarisé reconnu pour l’intensité de ses métamorphoses à l’écran.',
  },
  {
    name: 'Song Kangho',
    country: 'Corée du Sud',
    birthYear: 1967,
    signatureRole: 'Visage emblématique du grand cinéma sud-coréen contemporain et acteur fétiche de Bong Joon-ho',
    recommendedWorkTitle: 'Memories of Murder',
    recommendedWorkKind: 'movie',
    recommendedWorkRating: 8.1,
    recommendedWorkYear: 2003,
    description: 'Monument du cinéma coréen, capable de mêler tension tragique et humanité truculente.',
  },
  {
    name: 'Viola Davis',
    country: 'États-Unis',
    birthYear: 1965,
    signatureRole: 'Présence dramatique puissante couronnée par le rare triplé EGOT (Oscar, Emmy, Grammy, Tony)',
    recommendedWorkTitle: 'Prisoners',
    recommendedWorkKind: 'movie',
    recommendedWorkRating: 8.1,
    recommendedWorkYear: 2013,
    description: 'Actrice d’une force rare capable d’électriser chaque scène en quelques mots.',
  },
];

export const CURATED_RESERVE_DISHES: CuratedDishSeed[] = WORLD_DISH_CATALOG;

const COUNTRY_EQUIVALENTS: Record<string, string[]> = {
  etatsunis: ['usa', 'us', 'unitedstates', 'unitedstatesofamerica', 'amerique', 'etatsunis'],
  royaumeuni: ['uk', 'unitedkingdom', 'angleterre', 'england', 'ecosse', 'royaumeuni'],
  coreedusud: ['southkorea', 'korea', 'coree', 'coreedusud'],
  italie: ['italy', 'italie'],
  espagne: ['spain', 'espagne'],
  france: ['france'],
  tunisie: ['tunisia', 'tunisie'],
  maroc: ['morocco', 'maroc'],
  japon: ['japan', 'japon'],
  inde: ['india', 'inde'],
  perou: ['peru', 'perou'],
  mexique: ['mexico', 'mexique'],
  georgie: ['georgia', 'georgie'],
  chine: ['china', 'hongkong', 'chine'],
  allemagne: ['germany', 'allemagne'],
};

export function normalizeReserveWord(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

function normalizeComparable(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function buildSilhouetteHint(title: string): string {
  const words = title.split(/\s+/).filter(Boolean);
  const pattern = words
    .map((w) => {
      const clean = normalizeReserveWord(w);
      if (!clean) return '';
      return `${clean.charAt(0)}${' _'.repeat(Math.max(0, clean.length - 1))}`;
    })
    .filter(Boolean)
    .join('  •  ');
  return `Initiale${words.length > 1 ? 's' : ''} et silhouette : ${pattern}`;
}

export function matchVisitedCountryName(
  country: string | undefined,
  visitedCountries: string[]
): string | null {
  if (!country || visitedCountries.length === 0) return null;
  const targetKey = normalizeComparable(country);
  if (!targetKey) return null;
  // Ne jamais présenter la Tunisie comme une destination de voyage (pays de résidence).
  if (
    targetKey === 'tn' ||
    targetKey.includes('tunisi') ||
    targetKey === 'tounes' ||
    targetKey === 'tunis' ||
    country.includes('تونس')
  ) {
    return null;
  }

  for (const visited of visitedCountries) {
    const vKey = normalizeComparable(visited);
    if (!vKey) continue;
    if (vKey === 'tn' || vKey.includes('tunisi') || vKey === 'tounes' || vKey === 'tunis') {
      continue;
    }
    if (vKey === targetKey || vKey.includes(targetKey) || targetKey.includes(vKey)) {
      return visited;
    }
    for (const aliases of Object.values(COUNTRY_EQUIVALENTS)) {
      if (aliases.includes(targetKey) && aliases.includes(vKey)) {
        return visited;
      }
    }
  }
  return null;
}

export function buildVisitedCountryWink(
  matchedCountry: string,
  kind: ReserveChallengeKind
): string {
  if (kind === 'dish') {
    return `Puisque tu as déjà visité ${matchedCountry}, est-ce que tu as déjà goûté cette spécialité sur place — ou savais-tu qu’elle y puise ses racines ?`;
  }
  if (kind === 'actor') {
    return `Puisque tu as déjà visité ${matchedCountry}, est-ce que tu savais que cette personnalité y a ses racines ?`;
  }
  return `Puisque tu as déjà visité ${matchedCountry}, est-ce que tu savais que cette œuvre y est liée ? As-tu retrouvé son ambiance lors de ton passage là-bas ?`;
}

export function enrichReserveItemWithContext(params: {
  item: ReserveChallengeItem;
  userProfile?: UserProfile | null;
  capsuleTheme?: string;
  capsuleRareWord?: string;
}): ReserveChallengeItem {
  const { item, userProfile, capsuleTheme, capsuleRareWord } = params;
  const visitedCountries = extractVisitedCountries(userProfile);
  const matchedCountry = matchVisitedCountryName(item.country || item.countryOrOrigin, visitedCountries);

  const visitedCountryWink =
    matchedCountry
      ? buildVisitedCountryWink(matchedCountry, item.kind)
      : item.visitedCountryWink;

  const countryPart = item.country ? ` • Escale : ${item.country}` : '';
  const capsuleRelation = capsuleTheme
    ? `En relation avec ta capsule « ${capsuleTheme} »${capsuleRareWord ? ` (${capsuleRareWord})` : ''}${countryPart}.`
    : item.capsuleRelation || (item.country ? `En escale vers : ${item.country}.` : undefined);

  return {
    ...item,
    visitedCountryWink,
    capsuleRelation,
  };
}

/** Détermine dynamiquement la cadence (6, 7 ou 8 capsules) selon la longueur du défi proposé. */
export function computeRequiredCapsules(normalizedWord: string): 6 | 7 | 8 {
  const len = normalizedWord.length;
  if (len <= 7) return 6;
  if (len <= 9) return 7;
  return 8;
}

export function getLetterFrequencyMap(letters: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ch of letters) {
    const clean = normalizeReserveWord(ch).charAt(0);
    if (!clean) continue;
    counts[clean] = (counts[clean] || 0) + 1;
  }
  return counts;
}

export function getMissingLettersForTarget(normalizedWord: string, letterBank: string[]): string[] {
  const counts = getLetterFrequencyMap(letterBank);
  const missing: string[] = [];
  for (const ch of normalizeReserveWord(normalizedWord)) {
    if (counts[ch] && counts[ch] > 0) {
      counts[ch] -= 1;
    } else {
      missing.push(ch);
    }
  }
  return missing;
}

export function canFormTargetFromBank(normalizedWord: string, letterBank: string[]): boolean {
  const clean = normalizeReserveWord(normalizedWord);
  if (!clean) return false;
  return getMissingLettersForTarget(clean, letterBank).length === 0;
}

/** Consomme exactement les lettres nécessaires pour constituer le mot, en gardant le surplus pour la suite. */
export function consumeWordLettersFromBank(normalizedWord: string, letterBank: string[]): string[] {
  const toConsume = getLetterFrequencyMap(normalizeReserveWord(normalizedWord).split(''));
  const remaining: string[] = [];

  for (const rawCh of letterBank) {
    const ch = normalizeReserveWord(rawCh).charAt(0);
    if (!ch) continue;
    if (toConsume[ch] && toConsume[ch] > 0) {
      toConsume[ch] -= 1;
    } else {
      remaining.push(ch);
    }
  }
  return remaining;
}

export function createEmptyLetterReserveState(): LetterReserveState {
  return {
    letterBank: [],
    capsulesInCycle: 0,
    currentTarget: null,
    pendingReward: null,
    completedHistory: [],
    processedCapsuleIds: [],
    updatedAt: 0,
  };
}

export function buildExcludedMovieSet(
  userProfile?: UserProfile | null,
  completedHistory: UnlockedReserveReward[] = []
): Set<string> {
  const excluded = new Set<string>();
  const add = (val?: string | null) => {
    if (typeof val !== 'string' || !val.trim()) return;
    const key = normalizeComparable(val);
    if (key) excluded.add(key);
  };

  if (Array.isArray(userProfile?.seenMoviesData)) {
    for (const m of userProfile.seenMoviesData) add(m?.title);
  }
  if (Array.isArray(userProfile?.seenMovieTitles)) {
    for (const t of userProfile.seenMovieTitles) add(t);
  }
  if (Array.isArray(userProfile?.rejectedMovieTitles)) {
    for (const t of userProfile.rejectedMovieTitles) add(t);
  }
  if (Array.isArray(userProfile?.seenSeriesData)) {
    for (const s of userProfile.seenSeriesData) add(s?.title);
  }
  if (Array.isArray(userProfile?.seenSeriesTitles)) {
    for (const t of userProfile.seenSeriesTitles) add(t);
  }
  if (Array.isArray(userProfile?.rejectedSeriesTitles)) {
    for (const t of userProfile.rejectedSeriesTitles) add(t);
  }
  if (Array.isArray(userProfile?.completedCapsules)) {
    for (const c of userProfile.completedCapsules) {
      add(c?.specialReference);
      add(c?.revealedReward?.title);
    }
  }
  for (const h of completedHistory) {
    add(h.title);
  }
  return excluded;
}

export interface ExternalTmdbReserveCandidate {
  id: number;
  kind?: 'movie' | 'series' | 'documentary' | 'actor';
  title: string;
  normalizedWord: string;
  rating?: number;
  year: number | null;
  posterUrl: string | null;
  description: string;
  country?: string;
  hints?: string[];
  recommendedWorkTitle?: string;
  recommendedWorkKind?: 'movie' | 'series';
  recommendedWorkSubtitle?: string;
}

export type ExternalTmdbReserveMovie = ExternalTmdbReserveCandidate;

export function buildReserveItemFromMovie(
  movie: CuratedMovieSeed | ExternalTmdbReserveCandidate
): ReserveChallengeItem {
  const kind: ReserveChallengeKind =
    'kind' in movie && movie.kind ? movie.kind : 'movie';
  const normalizedWord =
    'normalizedWord' in movie ? movie.normalizedWord : normalizeReserveWord(movie.title);
  const requiredCapsules = computeRequiredCapsules(normalizedWord);
  const yearLabel = movie.year ? ` (${movie.year})` : '';
  const ratingText = movie.rating ? `⭐ ${movie.rating}/10` : 'Œuvre acclamée';

  if (kind === 'actor') {
    const actorCandidate = movie as ExternalTmdbReserveCandidate;
    const hints =
      actorCandidate.hints && actorCandidate.hints.length >= 3
        ? actorCandidate.hints
        : [
            `Personnalité du 7e art${actorCandidate.country ? ` (${actorCandidate.country})` : ''}.`,
            actorCandidate.recommendedWorkTitle
              ? `À découvrir notamment dans « ${actorCandidate.recommendedWorkTitle} ».`
              : actorCandidate.description,
            buildSilhouetteHint(actorCandidate.title),
          ];

    return {
      id: `reserve-actor-${normalizeComparable(actorCandidate.title)}`,
      kind: 'actor',
      title: actorCandidate.title,
      normalizedWord,
      requiredCapsules,
      subtitle: `${actorCandidate.country || 'Cinéma & Séries'} • À retrouver sur Tfarrej`,
      description: actorCandidate.description,
      actionPrompt: actorCandidate.recommendedWorkTitle
        ? `Vos lettres révèlent ${actorCandidate.title} ! Prochaine pépite à voir : « ${actorCandidate.recommendedWorkTitle} » (${actorCandidate.recommendedWorkKind === 'series' ? 'série' : 'film'}).`
        : `Vos lettres révèlent ${actorCandidate.title} ! Explorez sa filmographie sur Tfarrej.`,
      hints,
      rating: actorCandidate.rating,
      year: actorCandidate.year ?? null,
      posterUrl: actorCandidate.posterUrl ?? null,
      countryOrOrigin: actorCandidate.country,
      country: actorCandidate.country,
      recommendedWorkTitle: actorCandidate.recommendedWorkTitle,
      recommendedWorkKind: actorCandidate.recommendedWorkKind,
      recommendedWorkSubtitle: actorCandidate.recommendedWorkSubtitle,
    };
  }

  const labelPrefix =
    kind === 'series'
      ? 'Série bien notée'
      : kind === 'documentary'
        ? 'Documentaire captivant'
        : 'Film bien noté';

  const defaultHints =
    'hints' in movie && Array.isArray(movie.hints) && movie.hints.length >= 3
      ? movie.hints
      : [
          `${'genre' in movie ? movie.genre : labelPrefix}${movie.country ? ` • Pays : ${movie.country}` : ''}${yearLabel} • ${ratingText}`,
          `${movie.description}${'director' in movie && movie.director ? ` (Réal. ${movie.director})` : ''}`,
          buildSilhouetteHint(movie.title),
        ];

  return {
    id: `reserve-${kind}-${normalizeComparable(movie.title)}`,
    kind,
    title: movie.title,
    normalizedWord,
    requiredCapsules,
    subtitle: `${labelPrefix} • ${ratingText}${yearLabel}`,
    description: movie.description,
    actionPrompt: `Vos lettres assemblent « ${movie.title} » (${ratingText}, pas encore vu dans Tfarrej) ! Jouez le jeu et regardez-le bientôt.`,
    hints: defaultHints,
    rating: movie.rating,
    year: movie.year ?? null,
    posterUrl: 'posterUrl' in movie ? movie.posterUrl : null,
    countryOrOrigin: movie.country,
    country: movie.country,
  };
}

export function buildReserveItemFromSeries(series: CuratedSeriesSeed): ReserveChallengeItem {
  const normalizedWord = normalizeReserveWord(series.title);
  return {
    id: `reserve-series-${normalizeComparable(series.title)}`,
    kind: 'series',
    title: series.title,
    normalizedWord,
    requiredCapsules: computeRequiredCapsules(normalizedWord),
    subtitle: `Série bien notée • ⭐ ${series.rating}/10 (${series.year})`,
    description: series.description,
    actionPrompt: `Vos lettres assemblent la série « ${series.title} » (⭐ ${series.rating}/10) ! À lancer sur Tfarrej.`,
    hints: [
      `${series.genre} • Pays : ${series.country} (${series.year}) • ⭐ ${series.rating}/10`,
      `${series.description} (Création : ${series.creator})`,
      buildSilhouetteHint(series.title),
    ],
    rating: series.rating,
    year: series.year,
    countryOrOrigin: series.country,
    country: series.country,
  };
}

export function buildReserveItemFromDoc(doc: CuratedDocSeed): ReserveChallengeItem {
  const normalizedWord = normalizeReserveWord(doc.title);
  return {
    id: `reserve-documentary-${normalizeComparable(doc.title)}`,
    kind: 'documentary',
    title: doc.title,
    normalizedWord,
    requiredCapsules: computeRequiredCapsules(normalizedWord),
    subtitle: `Documentaire • ⭐ ${doc.rating}/10 (${doc.year})`,
    description: doc.description,
    actionPrompt: `Vos lettres dévoilent le documentaire « ${doc.title} » (⭐ ${doc.rating}/10) ! Une vraie histoire à découvrir.`,
    hints: [
      `Documentaire (${doc.topic}) • Pays : ${doc.country} (${doc.year}) • ⭐ ${doc.rating}/10`,
      doc.description,
      buildSilhouetteHint(doc.title),
    ],
    rating: doc.rating,
    year: doc.year,
    countryOrOrigin: doc.country,
    country: doc.country,
  };
}

export function buildReserveItemFromActor(actor: CuratedActorSeed): ReserveChallengeItem {
  const normalizedWord = normalizeReserveWord(actor.name);
  const recKindLabel = actor.recommendedWorkKind === 'series' ? 'Série' : 'Film';
  return {
    id: `reserve-actor-${normalizeComparable(actor.name)}`,
    kind: 'actor',
    title: actor.name,
    normalizedWord,
    requiredCapsules: computeRequiredCapsules(normalizedWord),
    subtitle: `${actor.country} • Acteur / Actrice à l’honneur`,
    description: actor.description,
    actionPrompt: `Vos lettres révèlent ${actor.name} ! Découvre « ${actor.recommendedWorkTitle} » (${recKindLabel}, ⭐ ${actor.recommendedWorkRating}/10).`,
    hints: [
      `Artiste né·e en ${actor.birthYear} (${actor.country}) — ${actor.signatureRole}.`,
      `S’illustre notamment dans le ${recKindLabel.toLowerCase()} « ${actor.recommendedWorkTitle} » (${actor.recommendedWorkYear}).`,
      buildSilhouetteHint(actor.name),
    ],
    rating: actor.recommendedWorkRating,
    year: actor.recommendedWorkYear,
    countryOrOrigin: actor.country,
    country: actor.country,
    recommendedWorkTitle: actor.recommendedWorkTitle,
    recommendedWorkKind: actor.recommendedWorkKind,
    recommendedWorkSubtitle: `${recKindLabel} • ⭐ ${actor.recommendedWorkRating}/10 (${actor.recommendedWorkYear})`,
  };
}

export function buildReserveItemFromDish(dish: CuratedDishSeed): ReserveChallengeItem {
  const normalizedWord = normalizeReserveWord(dish.title);
  const requiredCapsules = computeRequiredCapsules(normalizedWord);

  return {
    id: `reserve-dish-${normalizeComparable(dish.title)}`,
    kind: 'dish',
    title: dish.title,
    normalizedWord,
    requiredCapsules,
    subtitle: `${dish.origin} • Spécialité du monde`,
    description: dish.description,
    actionPrompt: `Vos lettres révèlent une envie de « ${dish.title} » (${dish.country}) ! À cuisiner chez soi ou à savourer lors d’une prochaine sortie.`,
    hints: [
      `${dish.origin} • Pays d’origine : ${dish.country}`,
      dish.ingredientsHint,
      `${dish.description} — ${buildSilhouetteHint(dish.title)}`,
    ],
    countryOrOrigin: dish.origin,
    country: dish.country,
  };
}

export function selectNextReserveKind(completedHistory: UnlockedReserveReward[] = []): ReserveChallengeKind {
  const sorted = [...completedHistory].sort((a, b) => (b.unlockedAt || 0) - (a.unlockedAt || 0));
  const lastKind = sorted[0]?.kind;
  if (!lastKind) return 'movie';
  const idx = RESERVE_KIND_CYCLE.indexOf(lastKind);
  if (idx === -1) return 'movie';
  return RESERVE_KIND_CYCLE[(idx + 1) % RESERVE_KIND_CYCLE.length];
}

export function selectNextReserveTarget(params: {
  userProfile?: UserProfile | null;
  completedHistory?: UnlockedReserveReward[];
  preferredKind?: ReserveChallengeKind;
  tmdbCandidate?: ExternalTmdbReserveCandidate | null;
  randomFn?: () => number;
}): ReserveChallengeItem {
  const {
    userProfile,
    completedHistory = [],
    preferredKind,
    tmdbCandidate,
    randomFn = Math.random,
  } = params;

  const sortedHistory = [...completedHistory].sort((a, b) => (b.unlockedAt || 0) - (a.unlockedAt || 0));
  const kind: ReserveChallengeKind = preferredKind || selectNextReserveKind(sortedHistory);

  const excludedMedia = buildExcludedMovieSet(userProfile, sortedHistory);
  const watchlistSet = new Set(
    [...(userProfile?.moviesToWatch || []), ...(userProfile?.seriesToWatch || [])]
      .map((t) => normalizeComparable(t))
      .filter(Boolean)
  );
  const visitedCountries = extractVisitedCountries(userProfile);

  const historyTitleSet = new Set(
    sortedHistory.filter((h) => h.kind === kind).map((h) => normalizeComparable(h.title))
  );
  const eatenDishSet = new Set<string>();
  for (const v of userProfile?.visits || []) {
    if (typeof v?.orderedItem === 'string') {
      for (const part of v.orderedItem.split(/[,;\n+/&]+/)) {
        const k = normalizeComparable(part);
        if (k) eatenDishSet.add(k);
      }
    }
    if (typeof v?.dishName === 'string') {
      const k = normalizeComparable(v.dishName);
      if (k) eatenDishSet.add(k);
    }
  }

  // Candidat TMDB dynamique (film, série, documentaire ou acteur)
  if (
    kind !== 'dish' &&
    tmdbCandidate &&
    (!tmdbCandidate.kind || tmdbCandidate.kind === kind) &&
    !excludedMedia.has(normalizeComparable(tmdbCandidate.title)) &&
    tmdbCandidate.normalizedWord.length >= 6 &&
    tmdbCandidate.normalizedWord.length <= 13
  ) {
    return enrichReserveItemWithContext({
      item: buildReserveItemFromMovie({ ...tmdbCandidate, kind }),
      userProfile,
    });
  }

  const pickWithCountryAffinity = <T extends { country?: string }>(pool: T[]): T => {
    const visitedMatches = pool.filter((item) =>
      Boolean(matchVisitedCountryName(item.country, visitedCountries))
    );
    const chosenPool =
      visitedMatches.length > 0 && randomFn() < 0.55 ? visitedMatches : pool;
    return chosenPool[Math.floor(randomFn() * chosenPool.length)] || pool[0];
  };

  let rawItem: ReserveChallengeItem;

  if (kind === 'series') {
    const fresh = CURATED_RESERVE_SERIES.filter(
      (s) => !excludedMedia.has(normalizeComparable(s.title)) && !historyTitleSet.has(normalizeComparable(s.title))
    );
    const notInWatchlist = fresh.filter((s) => !watchlistSet.has(normalizeComparable(s.title)));
    const pool =
      notInWatchlist.length > 0 ? notInWatchlist : fresh.length > 0 ? fresh : CURATED_RESERVE_SERIES;
    rawItem = buildReserveItemFromSeries(pickWithCountryAffinity(pool));
  } else if (kind === 'documentary') {
    const fresh = CURATED_RESERVE_DOCS.filter(
      (d) => !excludedMedia.has(normalizeComparable(d.title)) && !historyTitleSet.has(normalizeComparable(d.title))
    );
    const pool = fresh.length > 0 ? fresh : CURATED_RESERVE_DOCS;
    rawItem = buildReserveItemFromDoc(pickWithCountryAffinity(pool));
  } else if (kind === 'actor') {
    const fresh = CURATED_RESERVE_ACTORS.filter(
      (a) =>
        !historyTitleSet.has(normalizeComparable(a.name)) &&
        !excludedMedia.has(normalizeComparable(a.recommendedWorkTitle))
    );
    const fallbackFresh = CURATED_RESERVE_ACTORS.filter(
      (a) => !historyTitleSet.has(normalizeComparable(a.name))
    );
    const pool =
      fresh.length > 0 ? fresh : fallbackFresh.length > 0 ? fallbackFresh : CURATED_RESERVE_ACTORS;
    rawItem = buildReserveItemFromActor(pickWithCountryAffinity(pool));
  } else if (kind === 'dish') {
    const freshDishes = CURATED_RESERVE_DISHES.filter(
      (d) => !historyTitleSet.has(normalizeComparable(d.title))
    );
    const untriedDishes = freshDishes.filter((d) => !eatenDishSet.has(normalizeComparable(d.title)));
    const pool =
      untriedDishes.length > 0
        ? untriedDishes
        : freshDishes.length > 0
          ? freshDishes
          : CURATED_RESERVE_DISHES;
    rawItem = buildReserveItemFromDish(pickWithCountryAffinity(pool));
  } else {
    const notWatched = CURATED_RESERVE_MOVIES.filter(
      (m) => !excludedMedia.has(normalizeComparable(m.title))
    );
    const notInWatchlistEither = notWatched.filter(
      (m) => !watchlistSet.has(normalizeComparable(m.title))
    );
    const pool =
      notInWatchlistEither.length > 0
        ? notInWatchlistEither
        : notWatched.length > 0
          ? notWatched
          : CURATED_RESERVE_MOVIES;
    rawItem = buildReserveItemFromMovie(pickWithCountryAffinity(pool));
  }

  return enrichReserveItemWithContext({
    item: rawItem,
    userProfile,
  });
}

/** Retourne 1 à 3 lettres nécessaires à glisser discrètement dans la prochaine capsule. */
export function computeReserveHintLetters(state?: LetterReserveState | null): string[] {
  if (!state || state.pendingReward || !state.currentTarget) return [];
  const missing = getMissingLettersForTarget(state.currentTarget.normalizedWord, state.letterBank);
  if (missing.length === 0) return [];

  const remainingSteps = Math.max(1, state.currentTarget.requiredCapsules - state.capsulesInCycle);
  const quota = Math.min(3, Math.max(1, Math.ceil(missing.length / remainingSteps)));
  return missing.slice(0, quota);
}

/** Masque les mots du titre secret dans une description avant de la passer comme pont thématique sans spoiler. */
function maskReserveTitleInText(text: string, secretTitle: string): string {
  if (!text) return '';
  let masked = text;
  const words = secretTitle
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((w) => w.length >= 3);
  for (const w of words) {
    const rx = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    masked = masked.replace(rx, '••••');
  }
  return masked;
}

/** Construit le pont thématique discret pour lier réellement les jeux de la capsule au film, série ou plat de la Réserve. */
export function buildReserveBridgeForTarget(
  target?: ReserveChallengeItem | null,
  userProfile?: UserProfile | null
): ReserveBridgeContext | undefined {
  if (!target) return undefined;
  const visitedCountries = extractVisitedCountries(userProfile);
  const matched = matchVisitedCountryName(target.country || target.countryOrOrigin, visitedCountries);
  const rawEssence =
    target.kind === 'dish'
      ? `${target.countryOrOrigin || ''} — ${target.hints?.[1] || target.description || ''}`
      : `${target.hints?.[0] || target.subtitle || ''} — ${target.description || ''}`;
  const clueEssence = maskReserveTitleInText(rawEssence, target.title)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);

  const rawCountry = matched || target.country || undefined;
  const normRawCountry = normalizeComparable(rawCountry || '');
  const isHomeTunisia =
    normRawCountry === 'tn' ||
    normRawCountry.includes('tunisi') ||
    normRawCountry === 'tounes' ||
    normRawCountry === 'tunis' ||
    (rawCountry ? rawCountry.includes('تونس') : false);

  return {
    kind: target.kind,
    country: isHomeTunisia ? undefined : rawCountry,
    countryOrOrigin: isHomeTunisia ? undefined : target.countryOrOrigin,
    isVisitedCountry: isHomeTunisia ? false : Boolean(matched),
    genreOrOrigin: isHomeTunisia
      ? undefined
      : target.countryOrOrigin || target.subtitle?.split('•')[0]?.trim(),
    clueEssence: isHomeTunisia ? undefined : clueEssence || undefined,
  };
}

/**
 * Trouve s'il existe déjà un défi éligible immédiatement constructible depuis `letterBank`.
 */
function findFormableFallbackTarget(params: {
  letterBank: string[];
  kind: ReserveChallengeKind;
  userProfile?: UserProfile | null;
  completedHistory: UnlockedReserveReward[];
}): ReserveChallengeItem | null {
  const { letterBank, kind, userProfile, completedHistory } = params;
  const excludedMedia = buildExcludedMovieSet(userProfile, completedHistory);
  const historySet = new Set(
    completedHistory.filter((h) => h.kind === kind).map((h) => normalizeComparable(h.title))
  );

  let found: ReserveChallengeItem | null = null;

  if (kind === 'movie') {
    const candidate = CURATED_RESERVE_MOVIES.find(
      (m) =>
        !excludedMedia.has(normalizeComparable(m.title)) &&
        canFormTargetFromBank(normalizeReserveWord(m.title), letterBank)
    );
    if (candidate) found = buildReserveItemFromMovie(candidate);
  } else if (kind === 'series') {
    const candidate = CURATED_RESERVE_SERIES.find(
      (s) =>
        !excludedMedia.has(normalizeComparable(s.title)) &&
        !historySet.has(normalizeComparable(s.title)) &&
        canFormTargetFromBank(normalizeReserveWord(s.title), letterBank)
    );
    if (candidate) found = buildReserveItemFromSeries(candidate);
  } else if (kind === 'documentary') {
    const candidate = CURATED_RESERVE_DOCS.find(
      (d) =>
        !excludedMedia.has(normalizeComparable(d.title)) &&
        !historySet.has(normalizeComparable(d.title)) &&
        canFormTargetFromBank(normalizeReserveWord(d.title), letterBank)
    );
    if (candidate) found = buildReserveItemFromDoc(candidate);
  } else if (kind === 'actor') {
    const candidate = CURATED_RESERVE_ACTORS.find(
      (a) =>
        !historySet.has(normalizeComparable(a.name)) &&
        canFormTargetFromBank(normalizeReserveWord(a.name), letterBank)
    );
    if (candidate) found = buildReserveItemFromActor(candidate);
  } else {
    const candidate = CURATED_RESERVE_DISHES.find(
      (d) =>
        !historySet.has(normalizeComparable(d.title)) &&
        canFormTargetFromBank(normalizeReserveWord(d.title), letterBank)
    );
    if (candidate) found = buildReserveItemFromDish(candidate);
  }

  return found ? enrichReserveItemWithContext({ item: found, userProfile }) : null;
}

/**
 * Accumule les lettres restantes après résolution du mot Scrabble d'une capsule
 * et déclenche la récompense dès le palier 6/7/8 capsules lorsque les lettres forment la cible.
 */
/**
 * Compacte et plafonne la réserve de lettres sous la taille de l'alphabet (max 18 lettres)
 * tout en préservant prioritairement les lettres utiles (et doublons) pour le défi en cours.
 */
export function compactLetterBank(
  letterBank: string[] = [],
  targetNormalized = '',
  maxSize: number = MAX_LETTER_BANK_SIZE
): string[] {
  const cleaned = (Array.isArray(letterBank) ? letterBank : [])
    .map((ch) => normalizeReserveWord(String(ch || '')).charAt(0))
    .filter((ch) => ch.length === 1);

  if (maxSize <= 0 || cleaned.length === 0) return [];

  const targetCounts = getLetterFrequencyMap(normalizeReserveWord(targetNormalized).split(''));
  const neededRemaining: Record<string, number> = { ...targetCounts };

  const keptForTarget: string[] = [];
  const surplusPool: string[] = [];

  for (const ch of cleaned) {
    if ((neededRemaining[ch] || 0) > 0) {
      neededRemaining[ch] -= 1;
      keptForTarget.push(ch);
    } else {
      surplusPool.push(ch);
    }
  }

  const result: string[] = keptForTarget.slice(0, maxSize);
  const countInResult = getLetterFrequencyMap(result);

  // Garder les lettres excédentaires les plus récentes, sans empiler plusieurs copies inutiles
  for (let i = surplusPool.length - 1; i >= 0 && result.length < maxSize; i--) {
    const ch = surplusPool[i];
    const allowedDuplicates = Math.max(1, targetCounts[ch] || 0);
    if ((countInResult[ch] || 0) < allowedDuplicates) {
      result.push(ch);
      countInResult[ch] = (countInResult[ch] || 0) + 1;
    }
  }

  return result;
}

function selectCappedLettersForCapsule(params: {
  extraLetters: string[];
  currentBank: string[];
  targetNormalized?: string;
}): string[] {
  const { extraLetters, currentBank, targetNormalized = '' } = params;
  const cleanedExtras = (Array.isArray(extraLetters) ? extraLetters : [])
    .map((l) => normalizeReserveWord(String(l || '')).charAt(0))
    .filter((ch) => ch.length === 1);

  if (cleanedExtras.length === 0) return [];

  const targetCounts = getLetterFrequencyMap(normalizeReserveWord(targetNormalized).split(''));
  const missingList = targetNormalized
    ? getMissingLettersForTarget(targetNormalized, currentBank)
    : [];
  const missingCounts = getLetterFrequencyMap(missingList);
  const bankCounts = getLetterFrequencyMap(currentBank);

  const selected: string[] = [];

  // Priorité 1 : lettres présentes dans la capsule qui manquent réellement au défi en cours
  for (const ch of cleanedExtras) {
    if (selected.length >= MAX_LETTERS_PER_CAPSULE) break;
    if ((missingCounts[ch] || 0) > 0) {
      missingCounts[ch] -= 1;
      selected.push(ch);
    }
  }

  // Priorité 2 : jusqu'à MAX_LETTERS_PER_CAPSULE lettres distinctes non déjà en banque
  for (const ch of cleanedExtras) {
    if (selected.length >= MAX_LETTERS_PER_CAPSULE) break;
    const totalCount = (bankCounts[ch] || 0) + selected.filter((s) => s === ch).length;
    const allowed = Math.max(1, targetCounts[ch] || 0);
    if (totalCount < allowed) {
      selected.push(ch);
    }
  }

  return selected;
}

export function accumulateLettersOnCapsuleFinish(params: {
  state: LetterReserveState;
  extraLetters: string[];
  capsuleId?: string;
  shouldIncrementCycle?: boolean;
  cycleCapsuleId?: string;
  userProfile?: UserProfile | null;
  tmdbCandidate?: ExternalTmdbReserveCandidate | null;
  capsuleTheme?: string;
  capsuleRareWord?: string;
}): LetterReserveState {
  const {
    state,
    extraLetters,
    capsuleId,
    shouldIncrementCycle = true,
    cycleCapsuleId,
    userProfile,
    tmdbCandidate,
    capsuleTheme,
    capsuleRareWord,
  } = params;

  const processedIds = Array.isArray(state.processedCapsuleIds) ? state.processedCapsuleIds : [];
  const effectiveCycleId = cycleCapsuleId || capsuleId;
  const lettersAlreadyProcessed = Boolean(capsuleId && processedIds.includes(capsuleId));
  const cycleAlreadyProcessed = Boolean(effectiveCycleId && processedIds.includes(effectiveCycleId));

  if (lettersAlreadyProcessed && (!shouldIncrementCycle || cycleAlreadyProcessed)) {
    return state;
  }

  const target =
    state.currentTarget ||
    selectNextReserveTarget({
      userProfile,
      completedHistory: state.completedHistory,
      tmdbCandidate,
    });

  const compactedCurrentBank = compactLetterBank(state.letterBank, target?.normalizedWord);
  const addedLetters = lettersAlreadyProcessed
    ? []
    : selectCappedLettersForCapsule({
        extraLetters,
        currentBank: compactedCurrentBank,
        targetNormalized: target?.normalizedWord,
      });

  const updatedBank = compactLetterBank(
    [...compactedCurrentBank, ...addedLetters],
    target?.normalizedWord
  );
  const canIncrementCycle = shouldIncrementCycle && !cycleAlreadyProcessed;
  const updatedCapsulesCount = state.capsulesInCycle + (canIncrementCycle ? 1 : 0);

  const nextIds = [...processedIds];
  if (capsuleId && !nextIds.includes(capsuleId)) {
    nextIds.push(capsuleId);
  }
  if (canIncrementCycle && effectiveCycleId && !nextIds.includes(effectiveCycleId)) {
    nextIds.push(effectiveCycleId);
  }
  const updatedProcessedIds = nextIds.slice(-60);

  let pendingReward = state.pendingReward;
  if (!pendingReward && updatedCapsulesCount >= target.requiredCapsules) {
    let unlockedRaw: ReserveChallengeItem | null = null;
    if (canFormTargetFromBank(target.normalizedWord, updatedBank)) {
      unlockedRaw = target;
    } else {
      for (const candidateKind of RESERVE_KIND_CYCLE) {
        const alt = findFormableFallbackTarget({
          letterBank: updatedBank,
          kind: candidateKind,
          userProfile,
          completedHistory: state.completedHistory,
        });
        if (alt) {
          unlockedRaw = alt;
          break;
        }
      }
      // Sécurité : si la banque plafonnée ne couvre pas encore un autre mot, on débloque quand même la cible atteinte à l'échéance des 6/7/8 capsules
      if (!unlockedRaw) {
        unlockedRaw = target;
      }
    }

    if (unlockedRaw) {
      const enriched = enrichReserveItemWithContext({
        item: unlockedRaw,
        userProfile,
        capsuleTheme,
        capsuleRareWord,
      });
      pendingReward = {
        ...enriched,
        unlockedAt: Date.now(),
        capsulesSpent: updatedCapsulesCount,
      };
    }
  }

  return {
    ...state,
    letterBank: updatedBank,
    capsulesInCycle: updatedCapsulesCount,
    currentTarget: target,
    pendingReward,
    processedCapsuleIds: updatedProcessedIds,
    updatedAt: Date.now(),
  };
}

/**
 * Clôture la récompense une fois le défi découvert/accepté, consomme les lettres du titre/plat
 * et initialise la cible du cycle suivant (6/7/8 capsules) avec une réserve plafonnée propre.
 */
export function completePendingReserveReward(params: {
  state: LetterReserveState;
  userProfile?: UserProfile | null;
  assembledByUser?: boolean;
  addedToWatchlist?: boolean;
  tmdbCandidate?: ExternalTmdbReserveCandidate | null;
}): LetterReserveState {
  const { state, userProfile, assembledByUser, addedToWatchlist, tmdbCandidate } = params;
  if (!state.pendingReward) return state;

  const finishedReward: UnlockedReserveReward = {
    ...state.pendingReward,
    assembledByUser: Boolean(assembledByUser),
    addedToWatchlist: Boolean(addedToWatchlist),
  };

  const remainingAfterConsume = consumeWordLettersFromBank(
    finishedReward.normalizedWord,
    state.letterBank
  );
  const nextHistory = [finishedReward, ...state.completedHistory].slice(0, 60);
  const nextTarget = selectNextReserveTarget({
    userProfile,
    completedHistory: nextHistory,
    tmdbCandidate,
  });
  const trimmedNextBank = compactLetterBank(
    remainingAfterConsume,
    nextTarget.normalizedWord,
    MAX_CARRYOVER_LETTERS_AFTER_REWARD
  );

  return {
    letterBank: trimmedNextBank,
    capsulesInCycle: 0,
    currentTarget: nextTarget,
    pendingReward: null,
    completedHistory: nextHistory,
    processedCapsuleIds: state.processedCapsuleIds || [],
    updatedAt: Math.max(Date.now(), (state.updatedAt || 0) + 1),
  };
}

export function loadLocalLetterReserveState(): LetterReserveState {
  if (typeof window === 'undefined') return createEmptyLetterReserveState();
  try {
    const raw = localStorage.getItem(LETTER_RESERVE_STORAGE_KEY);
    if (!raw) return createEmptyLetterReserveState();
    const parsed = JSON.parse(raw);
    const base = createEmptyLetterReserveState();
    const currentTarget = parsed?.currentTarget || null;
    const rawBank = Array.isArray(parsed?.letterBank) ? parsed.letterBank : [];
    const completedHistory: UnlockedReserveReward[] = Array.isArray(parsed?.completedHistory)
      ? parsed.completedHistory
      : [];
    const completedIds = new Set(completedHistory.map((h) => h?.id).filter(Boolean));
    const safePending =
      parsed?.pendingReward && !completedIds.has(parsed.pendingReward.id)
        ? parsed.pendingReward
        : null;

    return {
      ...base,
      ...parsed,
      letterBank: compactLetterBank(rawBank, currentTarget?.normalizedWord),
      pendingReward: safePending,
      completedHistory,
      processedCapsuleIds: Array.isArray(parsed?.processedCapsuleIds) ? parsed.processedCapsuleIds : [],
    };
  } catch {
    return createEmptyLetterReserveState();
  }
}

export function saveLocalLetterReserveState(state: LetterReserveState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LETTER_RESERVE_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function mergeLetterReserveStates(
  local?: LetterReserveState | null,
  remote?: LetterReserveState | null
): LetterReserveState {
  if (!local && !remote) return createEmptyLetterReserveState();
  if (!local) {
    const base = { ...createEmptyLetterReserveState(), ...remote };
    return {
      ...base,
      letterBank: compactLetterBank(base.letterBank, base.currentTarget?.normalizedWord),
    };
  }
  if (!remote) {
    const base = { ...createEmptyLetterReserveState(), ...local };
    return {
      ...base,
      letterBank: compactLetterBank(base.letterBank, base.currentTarget?.normalizedWord),
    };
  }

  const primary = (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local;

  const historyMap = new Map<string, UnlockedReserveReward>();
  for (const h of [...(remote.completedHistory || []), ...(local.completedHistory || [])]) {
    if (h?.id) {
      const existing = historyMap.get(h.id);
      if (!existing || (h.unlockedAt || 0) > (existing.unlockedAt || 0)) {
        historyMap.set(h.id, h);
      }
    }
  }
  const mergedHistory = Array.from(historyMap.values()).sort(
    (a, b) => (b.unlockedAt || 0) - (a.unlockedAt || 0)
  );
  const completedIds = new Set(mergedHistory.map((h) => h.id));

  const mergedProcessedIds = Array.from(
    new Set([...(remote.processedCapsuleIds || []), ...(local.processedCapsuleIds || [])])
  ).slice(-60);

  // Ne jamais ressusciter un défi déjà finalisé et archivé dans completedHistory
  const resolvedPending =
    primary.pendingReward && !completedIds.has(primary.pendingReward.id)
      ? primary.pendingReward
      : null;
  const resolvedTarget = primary.currentTarget || local.currentTarget || remote.currentTarget || null;
  const compactedBank = compactLetterBank(
    primary.letterBank || [],
    resolvedTarget?.normalizedWord
  );

  return {
    ...createEmptyLetterReserveState(),
    ...primary,
    currentTarget: resolvedTarget,
    pendingReward: resolvedPending,
    letterBank: compactedBank,
    completedHistory: mergedHistory,
    processedCapsuleIds: mergedProcessedIds,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
  };
}
