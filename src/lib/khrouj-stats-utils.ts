
import { VisitLog, PlaceItem } from "./firebase/firestore";

export type WeekendHQResult = {
    placeName: string;
    weekendVisits: number;
    totalVisits: number;
    percentage: number;
    lastVisitDate: number;
} | null;

export type PassportPlaceCategoryFilter = 'all' | 'Restaurant' | 'Fast Food';

export type CategoryStat = {
    category: string;
    count: number;
    percentage: number;
    topPlaces: { name: string; count: number; specialties: string[]; placeCategories?: string[] }[];
    lastVisit: number;
    // For insights
    daysSinceLastVisit: number;
};

export type CategoryFrequency = {
    category: string;
    averageDays: number;
    count: number;
    lastVisit: number;
};

export type PeriodStats = {
    totalVisits: number;
    byCategory: Record<string, number>;
    averageDaysByCategory: Record<string, number>; // avg days between visits for this cat
    favoriteDay?: string; // New: Name of the most frequent day (e.g., "Samedi")
    monthlyTrend?: {
        value: number; // Percentage
        isIncrease: boolean;
        diff: number; // Raw difference
    };
};

export function getDishEmoji(text: string): string {
    if (!text) return '🍽️';
    const t = text.toLowerCase().trim();

    // Seafood / Crevettes / Poisson
    if (t.includes('crevette') || t.includes('shrimp') || t.includes('prawn') || t.includes('langoustine')) return '🦐';
    if (t.includes('calamar') || t.includes('poulpe') || t.includes('seiche') || t.includes('squid') || t.includes('octopus')) return '🦑';
    if (t.includes('poisson') || t.includes('fish') || t.includes('saumon') || t.includes('thon') || t.includes('dorade') || t.includes('loup') || t.includes('merlan')) return '🐟';
    if (t.includes('seafood') || t.includes('fruit de mer') || t.includes('fruits de mer')) return '🦐';

    // Risotto / Paella / Rice
    if (t.includes('risotto') || t.includes('paella')) return '🥘';
    if (t.includes('riz') || t.includes('rice')) return '🍚';

    // Ciabatta / Sandwich / Panini / Baguette / Zinger / Cordon Bleu / Escalope Panée
    if (t.includes('zinger') || t.includes('zingeur') || t.includes('zingueur')) return '🥪';
    if (t.includes('cordon bleu') || t.includes('cordon-bleu') || t.includes('cordonbleu') || t.includes('cordon')) return '🥪';
    if (t.includes('ciabatta') || t.includes('ciabata')) return '🥪';
    if ((t.includes('escalope') || t.includes('poulet')) && (t.includes('sandwich') || t.includes('panini') || t.includes('baguette') || t.includes('ciabatta') || t.includes('pain') || t.includes('toast') || t.includes('pané') || t.includes('panee') || t.includes('panée'))) return '🥪';
    if (t.includes('escalope') || t.includes('escalop') || t.includes('scalop') || t.includes('pané') || t.includes('panee') || t.includes('panée')) return '🍗';
    if (t.includes('sandwich') || t.includes('panini') || t.includes('sub') || t.includes('wrap') || t.includes('club')) return '🥪';
    if (t.includes('baguette')) return '🥖';

    // Pizza / Pasta / Noodles
    if (t.includes('pizza') || t.includes('calzone')) return '🍕';
    if (
        t.includes('pasta') || t.includes('spaghetti') || t.includes('spagetti') || t.includes('penne') ||
        t.includes('lasagne') || t.includes('lasagna') || t.includes('tagliatelle') || t.includes('ravioli') ||
        t.includes('tortellini') || t.includes('gnocchi') || t.includes('linguine') || t.includes('fettuccine') ||
        t.includes('rigatoni') || t.includes('macaroni') || t.includes('cannelloni') || t.includes('pâte') || t.includes('pate')
    ) return '🍝';
    if (t.includes('nouille') || t.includes('noodle') || t.includes('ramen') || t.includes('udon') || t.includes('pad thai') || t.includes('pho')) return '🍜';

    // Burger / Tacos / Fast Food
    if (t.includes('burger') || t.includes('cheeseburger') || t.includes('smash')) return '🍔';
    if (t.includes('tacos')) return '🌮';
    if (t.includes('maqloub') || t.includes('makloub') || t.includes('maklob')) return '🥙';
    if (t.includes('chapati') || t.includes('chappati')) return '🥪';
    if (t.includes('mlawi') || t.includes('melaoui') || t.includes('mlewi')) return '🌯';
    if (t.includes('msemen') || t.includes('msamen') || t.includes('mssamen') || t.includes('msammen') || t.includes('msemmen') || t.includes('msamemn') || t.includes('baghrir') || t.includes('batbout') || t.includes('harcha')) return '🫓';
    if (t.includes('pastilla') || t.includes('bastilla')) return '🥧';
    if (t.includes('harira') || t.includes('tagine') || t.includes('tanjia')) return '🍲';

    // Tunisian Specialties
    if (t.includes('fricassé') || t.includes('fricasse')) return '🥪';
    if (t.includes('brik')) return '🥟';
    if (t.includes('ojja')) return '🍳';
    if (t.includes('kafteji') || t.includes('kaffteji')) return '🥘';
    if (t.includes('lablebi') || t.includes('lablabi')) return '🍲';
    if (t.includes('couscous') || t.includes('mesfouf')) return '🍚';

    // Poultry & Chicken
    if (t.includes('poulet') || t.includes('chicken') || t.includes('chiken') || t.includes('nugget') || t.includes('tenders') || t.includes('wings') || t.includes('djedj') || t.includes('djaj') || t.includes('taouk')) return '🍗';

    // Meat / Viande / Lahma / Grillades / Steaks / Brochettes / Senia
    if (
        t.includes('viande') || t.includes('steak') || t.includes('entrecôte') || t.includes('entrecote') ||
        t.includes('grillade') || t.includes('brochette') || t.includes('merguez') || t.includes('bavette') ||
        t.includes('lahma') || t.includes('lahme') || t.includes('lahmé') || t.includes('lahem') ||
        t.includes('lahm') || t.includes('lham') || t.includes('l7am') || t.includes('l7em') ||
        t.includes('lhem') || t.includes('l7ma') || t.includes('لحمة') || t.includes('لحم') ||
        t.includes('boeuf') || t.includes('bœuf') || t.includes('veau') || t.includes('agneau') ||
        t.includes('mouton') || t.includes('cotelette') || t.includes('côtelette') || t.includes('boulette') ||
        t.includes('kafta') || t.includes('kefta') || t.includes('kofta') || t.includes('kufta') ||
        t.includes('kebab') || t.includes('kabab') || t.includes('senia') || t.includes('siniye') ||
        t.includes('siniyeh') || t.includes('tahina') || t.includes('tahini') || t.includes('tahine') ||
        t.includes('sfiha') || t.includes('arayes') || t.includes('makanek') || t.includes('soujouk') ||
        t.includes('sujuk') || t.includes('sojok') || t.includes('sojo9') || t.includes('sojokh') ||
        t.includes('sojuk') || t.includes('sojouk') || t.includes('soujok') || t.includes('soujo9') ||
        t.includes('soujou9') || t.includes('soudjouk') || t.includes('sujok') || t.includes('sujouk') ||
        t.includes('sudjuk') || t.includes('sodjok') || t.includes('sodjouk') || t.includes('sjok') ||
        t.includes('sjo9') || t.includes('سجق') || t.includes('mechoui') || t.includes('mchoui') || t.includes('machawi')
    ) return '🥩';

    if (
        t.includes('chawarma') || t.includes('shawarma') || t.includes('falafel') || t.includes('mchakkel') ||
        t.includes('maajouk') || t.includes('maajou9') || t.includes('majouk') || t.includes('majou9') ||
        t.includes('ma3jouk') || t.includes('ma3jou9') || t.includes('m3ajouk') || t.includes('m3ajou9') ||
        t.includes('ma9jouk') || t.includes('maajouq') || t.includes('maajouga') || t.includes('ma3jouga') ||
        t.includes('maajuka') || t.includes('معجوقة') || t.includes('معجوكة')
    ) return '🥙';
    if (t.includes('sushi') || t.includes('maki') || t.includes('sashimi')) return '🍣';

    // Soups & Bowls
    if (t.includes('soupe') || t.includes('chorba') || t.includes('soup') || t.includes('potage')) return '🥣';
    if (t.includes('salade') || t.includes('salad') || t.includes('bowl') || t.includes('caesar') || t.includes('cesar')) return '🥗';

    // Desserts & Drinks
    if (t.includes('cake') || t.includes('cheesecake') || t.includes('tiramisu') || t.includes('tarte') || t.includes('gâteau') || t.includes('gateau') || t.includes('brownie') || t.includes('mousse')) return '🍰';
    if (t.includes('glace') || t.includes('ice cream') || t.includes('gelato') || t.includes('sorbet')) return '🍦';
    if (t.includes('crêpe') || t.includes('crepe') || t.includes('gaufre') || t.includes('waffle') || t.includes('pancake')) return '🥞';
    if (t.includes('café') || t.includes('cafe') || t.includes('espresso') || t.includes('cappuccino') || t.includes('latte')) return '☕';
    if (t.includes('thé') || t.includes('the') || t.includes('chicha') || t.includes('tisane')) return '🫖';
    if (t.includes('jus') || t.includes('smoothie') || t.includes('citronnade') || t.includes('frappé') || t.includes('shake') || t.includes('milkshake')) return '🥤';

    // Kharjet / Activités & Nature
    if (t.includes('baignade') || t.includes('plage') || t.includes('beach') || t.includes('mer') || t.includes('piscine')) return '🏖️';
    if (t.includes('sunset') || t.includes('coucher de soleil') || t.includes('soirée') || t.includes('soiree') || t.includes('night')) return '🌅';
    if (t.includes('farniente') || t.includes('parc') || t.includes('nature') || t.includes('plein air') || t.includes('forêt') || t.includes('jardin')) return '🌿';
    if (t.includes('randonnée') || t.includes('randonnee') || t.includes('hike') || t.includes('trek')) return '🥾';
    if (t.includes('activité') || t.includes('activite') || t.includes('jeu') || t.includes('arcade') || t.includes('karting') || t.includes('bowling') || t.includes('loisir')) return '🎯';
    if (t.includes('bateau') || t.includes('kayak') || t.includes('paddle') || t.includes('nautique')) return '⛵';
    if (t.includes('vue mer') || t.includes('falaise')) return '🌊';

    return '🍽️';
}

// Helper: Normalize strings for comparison (preserves Arabic script, collapses punctuation/accents)
const normalize = (str: string) =>
    str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();

const normalizeSearchText = (str: string) =>
    normalize(str)
        .replace(/['’`".,;:!?/\\()\[\]{}&+_*\-–—]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const dedupRepeatedChars = (word: string) => word.replace(/(.)\1+/g, '$1');

const singularizeToken = (word: string): string => {
    if (word.length <= 3) return word;
    if (word.endsWith('ss') || word.endsWith('us') || word.endsWith('is')) return word;
    if (word.endsWith('aux') && word.length > 5) return word.slice(0, -3) + 'al';
    if (word.endsWith('s') || word.endsWith('x')) return word.slice(0, -1);
    return word;
};

function damerauLevenshtein(a: string, b: string): number {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 2) return 3;
    const dp: number[][] = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
    for (let i = 0; i <= la; i++) dp[i][0] = i;
    for (let j = 0; j <= lb; j++) dp[0][j] = j;
    for (let i = 1; i <= la; i++) {
        for (let j = 1; j <= lb; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost
            );
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
            }
        }
    }
    return dp[la][lb];
}

export const SOJOK_ORIENTAL_KEYWORDS = [
    'sojok', 'sojo9', 'sojokh', 'sojuk', 'sojouk', 'soujok', 'soujo9', 'soujouk', 'soujou9',
    'soudjouk', 'sujuk', 'sujok', 'sujouk', 'sudjuk', 'sodjok', 'sodjouk', 'sjok', 'sjo9', 'سجق',
];

export const MAAJOUKA_ORIENTAL_KEYWORDS = [
    'maajouka', 'maajou9a', 'maajouga', 'maajouqa', 'maajuka', 'majouka', 'majou9a',
    'ma3jouka', 'ma3jou9a', 'ma3jouga', 'm3ajouka', 'm3ajou9a', 'ma9jouka',
    'maajouk', 'maajou9', 'ma3jouk', 'ma3jou9', 'majouk', 'majou9', 'm3ajouk', 'm3ajou9',
    'معجوقة', 'معجوكة',
];

export const ORIENTAL_PRIORITY_DISH_KEYWORDS = [
    ...SOJOK_ORIENTAL_KEYWORDS,
    ...MAAJOUKA_ORIENTAL_KEYWORDS,
];

export function matchesOrientalPriorityDish(rawText?: string): boolean {
    if (!rawText) return false;
    const normalized = normalize(rawText);
    return ORIENTAL_PRIORITY_DISH_KEYWORDS.some((kw) => normalized.includes(kw));
}

export function getAvailableYears(): number[] {
    const currentYear = new Date().getFullYear();
    const startYear = 2026;

    // We want current year and up to 2 previous years, but never before 2026
    const years: number[] = [];
    for (let y = currentYear; y >= Math.max(startYear, currentYear - 2); y--) {
        years.push(y);
    }
    return years.sort((a, b) => a - b);
}

export interface CuisineMetaInfo {
    flag: string;
    color: string;
    gradStart: string;
    gradEnd: string;
    gradient: string;
}

export const CUISINE_META: Record<string, CuisineMetaInfo> = {
    'Tunisien': { flag: '🇹🇳', color: '#e11d48', gradStart: '#fb7185', gradEnd: '#be123c', gradient: 'from-rose-600 via-red-600 to-orange-500' },
    'Oriental': { flag: '🌙', color: '#d97706', gradStart: '#fbbf24', gradEnd: '#b45309', gradient: 'from-amber-600 via-orange-600 to-yellow-500' },
    'Italien': { flag: '🇮🇹', color: '#16a34a', gradStart: '#34d399', gradEnd: '#15803d', gradient: 'from-emerald-600 via-teal-600 to-green-500' },
    'Américain': { flag: '🇺🇸', color: '#2563eb', gradStart: '#60a5fa', gradEnd: '#1d4ed8', gradient: 'from-blue-600 via-indigo-600 to-sky-500' },
    'Français': { flag: '🇫🇷', color: '#7c3aed', gradStart: '#a78bfa', gradEnd: '#5b21b6', gradient: 'from-indigo-600 via-violet-600 to-purple-500' },
    'Mexicain': { flag: '🇲🇽', color: '#ea580c', gradStart: '#fb923c', gradEnd: '#c2410c', gradient: 'from-orange-600 via-red-500 to-amber-500' },
    'Japonaise': { flag: '🇯🇵', color: '#ec4899', gradStart: '#f472b6', gradEnd: '#be185d', gradient: 'from-pink-600 via-rose-500 to-fuchsia-500' },
    'Chinoise': { flag: '🇨🇳', color: '#dc2626', gradStart: '#f87171', gradEnd: '#991b1b', gradient: 'from-red-600 via-rose-600 to-amber-500' },
    'Thaïlandaise': { flag: '🇹🇭', color: '#0d9488', gradStart: '#2dd4bf', gradEnd: '#0f766e', gradient: 'from-teal-600 via-emerald-600 to-cyan-500' },
    'Indien': { flag: '🇮🇳', color: '#f59e0b', gradStart: '#fcd34d', gradEnd: '#d97706', gradient: 'from-amber-500 via-orange-600 to-red-500' },
    'Espagnol': { flag: '🇪🇸', color: '#ef4444', gradStart: '#fca5a5', gradEnd: '#b91c1c', gradient: 'from-red-600 via-amber-500 to-yellow-500' },
    'Coréen': { flag: '🇰🇷', color: '#6366f1', gradStart: '#818cf8', gradEnd: '#4338ca', gradient: 'from-indigo-600 via-blue-600 to-cyan-500' },
    'Grec': { flag: '🇬🇷', color: '#0284c7', gradStart: '#38bdf8', gradEnd: '#0369a1', gradient: 'from-sky-600 via-cyan-600 to-blue-500' },
    'Vietnamien': { flag: '🇻🇳', color: '#10b981', gradStart: '#6ee7b7', gradEnd: '#047857', gradient: 'from-emerald-600 via-green-600 to-teal-500' },
    'Marocain': { flag: '🇲🇦', color: '#b91c1c', gradStart: '#ef4444', gradEnd: '#15803d', gradient: 'from-red-700 via-rose-700 to-emerald-700' },
};

export const CUISINE_OPTIONS: string[] = Object.keys(CUISINE_META);

const FALLBACK_PALETTES: Array<{ color: string; gradStart: string; gradEnd: string; gradient: string }> = [
    { color: '#f97316', gradStart: '#fb923c', gradEnd: '#c2410c', gradient: 'from-orange-600 via-amber-500 to-yellow-500' },
    { color: '#8b5cf6', gradStart: '#a78bfa', gradEnd: '#6d28d9', gradient: 'from-violet-600 via-purple-600 to-indigo-500' },
    { color: '#06b6d4', gradStart: '#22d3ee', gradEnd: '#0e7490', gradient: 'from-cyan-600 via-sky-600 to-blue-500' },
    { color: '#10b981', gradStart: '#34d399', gradEnd: '#047857', gradient: 'from-emerald-600 via-teal-600 to-green-500' },
    { color: '#ec4899', gradStart: '#f472b6', gradEnd: '#be185d', gradient: 'from-pink-600 via-rose-600 to-red-500' },
];

export function getCuisineMeta(cuisine: string): CuisineMetaInfo {
    if (CUISINE_META[cuisine]) return CUISINE_META[cuisine];
    let hash = 0;
    for (let i = 0; i < cuisine.length; i++) {
        hash = (hash * 31 + cuisine.charCodeAt(i)) >>> 0;
    }
    const palette = FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
    return {
        flag: '🌍',
        color: palette.color,
        gradStart: palette.gradStart,
        gradEnd: palette.gradEnd,
        gradient: palette.gradient,
    };
}

interface CuisineKeywordGroup {
    dishes: string[];
    origins: string[];
}

const CUISINE_KEYWORD_GROUPS: Record<string, CuisineKeywordGroup> = {
    'Tunisien': {
        dishes: [
            'lablebi', 'lablabi', 'leblabi', 'lablébi',
            'kefteji', 'kafteji', 'kaffteji', 'kaftaji', 'kaftéji',
            'mloukhia', 'mloukhiya', 'mlokhia', 'mouloukhia',
            'couscous', 'kosksi', 'kouskous', 'kousksi', 'couscouss', 'mesfouf', 'masfouf',
            'brik', 'brike', 'brick', 'bricks', 'brik thon', 'brik oeuf', 'brik danouni',
            'fricasse', 'fricassé', 'fricassee', 'fricasses', 'frikasse',
            'chapati', 'chappati', 'chapatti', 'chappatti',
            'ma9loub', 'makloub', 'maqloub', 'maklob', 'ma9lob',
            'baguette farcie', 'baguettes farcies',
            'sahn tounsi', 'sahan tounsi', 'plat tunisien', 'sandwich tunisien',
            'ojja', 'ojja merguez', 'ojja crevette', 'ojja fruit de mer', 'chakchouka', 'shakshuka', 'shakshouka',
            'mlawi', 'melaoui', 'mlewi', 'melawi', 'mlewii',
            'tabouna', 'pain tabouna', 'tajine tunisien', 'tajine malsouka', 'malsouka',
            'slata mechouia', 'salade mechouia', 'mechouia', 'mechwia', 'ommek houria', 'omak houria',
            'merguez', 'osban', 'osbane', 'osben', 'kammounia', 'kamounia', 'kammouniya',
            'mosli', 'masli', 'jelbena', 'joulbena', 'mar9a', 'marka', 'marga', 'madfouna',
            'mhammas', 'mhamsa', 'nwasser', 'nouasser', 'rechta', 'hlalem', 'barkoukech', 'berkoukech',
            'chorba frik', 'rouz jerbi', 'riz djerbien', 'djerbien', 'akoud', 'hergma', 'gargoulette',
            'garantita', 'calentica', 'harissa', 'hrous',
            'bambalouni', 'bambaloni', 'makroudh', 'makroud', 'assida', 'zgougou', 'zlabia', 'yoyo', 'yo-yo', 'samsa', 'mhalbi', 'bouza',
        ],
        origins: ['tunisien', 'tunisienne', 'tunisian', 'tunisie', 'tunisia', 'tounsi', 'tounsia', 'tounssi'],
    },
    'Oriental': {
        dishes: [
            // === GRILLADES / VIANDES ===
            'kebab', 'kabab', 'kabeb', 'kebeb', 'kbab', 'kbeb', 'kebap', 'kabap', 'kabbeb', 'kabeeb',
            'doner', 'döner', 'doner kebab', 'durum', 'dürüm', 'adana', 'adana kebab', 'iskender',
            'kofta', 'kafta', 'kefta', 'kufta', 'kofte', 'köfte', 'koufte', 'keufta', 'kafté',
            'chich taouk', 'shish taouk', 'chiche taouk', 'chichtaouk', 'chishtaouk', 'chicha taouk', 'taouk', 'tawouk', 'tawook',
            'shish kebab', 'chich kebab', 'chichekabab',
            'chawarma', 'shawarma', 'chawalma', 'chawirma', 'shawirma', 'chawerma', 'shawerma', 'chaouerma', 'chawrama', 'shawrma',
            'meshwi', 'michawi', 'machawi', 'machaoui', 'mchoui', 'méchoui', 'mechoui',
            'ouzi', 'ouzy', 'ouzzi', 'uzi',
            'mansaf', 'mensaf', 'mandi', 'mendi', 'kabsa', 'kabssa', 'madfoun', 'mdfoun', 'maqluba', 'maklouba',
            'djaj mshoui', 'poulet oriental', 'poulet grille oriental',
            'lahma', 'lahme', 'lahmé', 'lahem', 'lahm', 'lham', 'l7am', 'l7em', 'lhem', 'l7ma', 'لحمة', 'لحم',
            'lahma bel senia', 'lahme bel senia', 'lahmé bel senia', 'lahma bi tahina', 'lahmé bi tahiné', 'lahm bi tahini',
            'senia', 'siniye', 'siniyeh', 'tahina', 'tahini', 'tahine', 'tahiné', 'tehina', 'tehine',
            'arayes', 'arayece', 'jawaneh', 'makanek', ...SOJOK_ORIENTAL_KEYWORDS, 'hummus bi lahme', 'houmous lahmé',
            // === SANDWICHS ORIENTAUX ===
            'mchakkel', 'mchakel', 'mechakkel', 'mechakel', 'mechakl', 'mchakl',
            ...MAAJOUKA_ORIENTAL_KEYWORDS,
            'sandwich kabab', 'sandwich kebab', 'sandwich kabeb', 'sandwich chawarma', 'sandwich kofta', 'sandwich kafta',
            'sandwich oriental', 'sandwich libanais', 'sandwich syrien',
            // === MEZZÉ / ENTRÉES ===
            'houmous', 'hummus', 'houmos', 'homos', 'hamous', 'hommos', 'hoummos', 'humus',
            'moutabal', 'mutabbal', 'motabbal', 'baba ghanouj', 'baba ganoush', 'baba ghannouj', 'muhammara', 'mohamara',
            'fattoush', 'fatouche', 'fatouch', 'fatoush', 'fattouche',
            'taboulé', 'tabouleh', 'tabbouleh', 'taboule', 'tabbule',
            'falafel', 'falafels', 'felafel', 'tameya', 'tamiya',
            'fatayer', 'fatayr', 'fataer', 'fetatir',
            'sambousek', 'sambousak', 'samboussek', 'samboussak', 'sambusak',
            'labneh', 'labné', 'labne',
            'fatteh', 'fatta', 'fatté',
            'warak enab', 'feuilles de vigne', 'waraq dawali', 'dolma', 'dolmades',
            'kibbeh', 'kibbi', 'kobeba', '9obba', '9obeiba', 'kobeibat', 'kibbé', 'kibe', 'kibbe', 'kebbeh', 'kebbe',
            'sfiha', 'sfeeha', 'lahm bi ajin', 'lahm bi 3ajin', 'lahem bi ajeen', 'lahmacun', 'lahmajun',
            'manakeish', 'manaqeesh', 'mana2ich', 'manouché', 'manoucheh', 'manouche', 'man2ouche', 'manousheh', 'manakish',
            'pide', 'borek', 'börek', 'gozleme', 'menemen', 'manti', 'simit',
            'pita', 'pain pita', 'khobez', 'khobz', 'pain libanais', 'mezze', 'mezzé', 'meze', 'mezzeh',
            'crackers orientaux',
            // === PLATS PRINCIPAUX & DESSERTS ===
            'freekeh', 'frikeh', 'freeka', 'friki',
            'moujaddara', 'mujaddara', 'mjaddara', 'mujadara', 'moujadara',
            'yakhne', 'ya9na', 'yakhni', 'yakhneh',
            'harak osbao', 'harak osba3',
            'bamia', 'bamya', 'baamia',
            'dawoud basha', 'daoud bacha',
            'kafta bi tahini', 'kafta tahini', 'kofta bi tahini', 'kafta bel senia', 'kafta senia',
            'sheikh el mahshi', 'cheikh al mahchi', 'cheikh mahchi',
            'mahchi', 'mahshi', 'mahche', 'farci oriental', 'chichbarak', 'shishbarak', 'musakhan', 'msakhan',
            'koshari', 'kochari', 'foul', 'ful medames', 'hawawshi',
            'riz bi djaj', 'riz djaj', 'riz au poulet oriental', 'ruz bi djaj', 'basmati oriental',
            'knefeh', 'knafeh', 'konafeh', 'knefe', 'kanafeh', 'kunafa', 'kunafeh',
            'maamoul', 'mamoul', 'ma3moul', 'mamul', 'baklava', 'baklawa', 'kataifi', 'loukoum', 'lokum', 'halawa',
        ],
        origins: [
            'libanais', 'libanaise', 'liban', 'lebanese', 'lebanon', 'lobnan',
            'syrien', 'syrienne', 'syrie', 'syrian', 'syria', 'chem', 'cham', 'echam', 'damascino', 'halab',
            'palestinien', 'palestinienne', 'palestine', 'palestinian',
            'egyptien', 'egyptienne', 'egypte', 'egyptian', 'egypt',
            'jordanien', 'jordanienne', 'jordanie', 'jordanian', 'jordan',
            'irakien', 'irakienne', 'irak', 'iraqi', 'iraq',
            'yemenite', 'yemeni', 'yemni', 'yemen',
            'khaleeji', 'golfe', 'gulf', 'saoudien', 'saoudienne',
            'turc', 'turque', 'turquie', 'turkish', 'turkich', 'turkey',
            'oriental', 'orientale', 'orient', 'moyen-orient', 'moyen orient', 'middle east', 'levant', 'levantin',
            'arabe', 'cuisine arabe', 'resto arabe',
        ],
    },
    'Italien': {
        dishes: [
            'pizza', 'piza', 'pizzas', 'calzone', 'stromboli', 'focaccia', 'foccacia', 'bruschetta', 'bruschettas',
            'margherita', 'margarita', 'pepperoni', 'peperoni', 'diavola', 'capricciosa', 'quattro formaggi', '4 fromages', 'quatre fromages',
            'ravioli', 'raviolis', 'raviolo', 'raviolone', 'raviole', 'ravioles',
            'tortellini', 'tortellinis', 'tortelloni', 'gnocchi', 'gnocchis',
            'pasta', 'pastas', 'pate', 'pates', 'pâte', 'pâtes',
            'spaghetti', 'spaghettis', 'spagetti', 'spageti', 'spaguetti',
            'penne', 'pennes', 'tagliatelle', 'tagliatelles', 'fettuccine', 'fettuccini', 'linguine', 'linguines',
            'rigatoni', 'macaroni', 'cannelloni', 'cannellonis', 'farfalle', 'fusilli', 'pappardelle', 'trofie', 'orecchiette',
            'lasagne', 'lasagnes', 'lasagna', 'lasagnas',
            'carbonara', 'bolognaise', 'bolognese', 'pesto', 'alfredo', 'arrabbiata', 'arrabiata', 'puttanesca', 'amatriciana', 'cacio e pepe', 'frutti di mare',
            'risotto', 'risottos', 'rizotto', 'arancini', 'suppli', 'polenta', 'minestrone',
            'carpaccio', 'burrata', 'stracciatella', 'mozzarella', 'parmesan', 'parmigiano', 'parmigiana', 'salade caprese', 'caprese',
            'escalope milanaise', 'milanaise', 'osso buco', 'ossobuco', 'saltimbocca', 'piccata', 'scaloppine',
            'ciabatta', 'ciabata', 'tchabatta', 'tchabata', 'tiabatta', 'tiabata',
            'panuzzo', 'panuzo', 'pannuzzo', 'pannozo', 'panuozzo', 'panuzio',
            'panini', 'paninis', 'piadina', 'tramezzino', 'bresaola', 'prosciutto', 'mortadella',
            'tiramisu', 'tiramissu', 'panna cotta', 'pannacotta', 'cannoli', 'gelato', 'affogato', 'zabaglione',
        ],
        origins: ['italien', 'italienne', 'italiano', 'italian', 'italiani', 'italy', 'italie', 'trattoria', 'osteria', 'pizzeria', 'napolitaine', 'napoli', 'roma', 'romana', 'milano', 'siciliana'],
    },
    'Américain': {
        dishes: [
            'burger', 'burgers', 'hamburger', 'hamburgers', 'cheeseburger', 'cheeseburgers', 'smash', 'smashburger',
            'hot dog', 'hot-dog', 'hotdog', 'corn dog', 'corndog',
            'wings', 'wing', 'chicken wings', 'buffalo wings', 'nuggets', 'nugget', 'tenders', 'tender', 'chicken tenders',
            'crispy chicken', 'fried chicken', 'poulet frit', 'crunchy chicken', 'popcorn chicken',
            'fries', 'frites', 'frite', 'curly fries', 'loaded fries', 'chili cheese fries',
            'onion rings', 'coleslaw', 'mac and cheese', 'mac & cheese', 'mac n cheese',
            'pulled pork', 'brisket', 'ribs', 'spare ribs', 'bbq', 'barbecue', 'cheesesteak', 'philly cheesesteak', 'sloppy joe',
            'club sandwich', 'bagel', 'bagels', 'zinger', 'zingeur', 'zingueur',
            'pancake', 'pancakes', 'eggs benedict', 'benedict', 'avocado toast', 'hash brown',
            'milkshake', 'milkshakes', 'milk-shake', 'brownie', 'brownies', 'cookie', 'cookies', 'cheesecake',
            'donut', 'donuts', 'doughnut', 'muffin', 'muffins', 'cupcake', 'cupcakes', 'sundae', 'banana split',
            'salade cesar', 'salade caesar', 'caesar salad', 'cesar salad', 't-bone', 'ribeye', 'tomahawk', 'steakhouse',
        ],
        origins: ['americain', 'americaine', 'american', 'amerika', 'usa', 'new york', 'texas', 'california', 'fast food', 'fast-food', 'brunch'],
    },
    'Français': {
        dishes: [
            'crepe', 'crepes', 'crêpe', 'crêpes', 'galette', 'galettes', 'gaufre', 'gaufres',
            'croissant', 'croissants', 'pain au chocolat', 'chocolatine', 'brioche', 'viennoiserie',
            'omelette', 'omelettes', 'quiche', 'quiches', 'quiche lorraine',
            'croque monsieur', 'croque-monsieur', 'croque madame', 'croque-madame', 'croque',
            'fromage', 'baguette', 'raclette', 'fondue', 'tartiflette', 'aligot',
            'steak frites', 'cordon bleu', 'cordon-bleu', 'cordonbleu',
            'entrecote', 'entrecôte', 'bavette', 'faux filet', 'filet mignon', 'tournedos', 'tartare', 'steak tartare',
            'magret', 'magret de canard', 'confit de canard', 'foie gras', 'escargot', 'escargots', 'cuisses de grenouille',
            'boeuf bourguignon', 'bourguignon', 'blanquette', 'blanquette de veau', 'coq au vin', 'cassoulet', 'pot au feu', 'pot-au-feu', 'choucroute',
            'ratatouille', 'bouillabaisse', 'pissaladiere', 'flammekueche', 'tarte flambee',
            'gratin dauphinois', 'gratin', 'dauphinois', 'hachis parmentier', 'parmentier',
            'moules frites', 'moules marinieres', 'sole meuniere', 'brandade',
            'escalope a la creme', 'escalope normande', 'sauce forestiere', 'sauce roquefort', 'sauce poivre',
            'soupe a l oignon', 'veloute', 'vichyssoise', 'pate en croute',
            'salade nicoise', 'nicoise', 'salade lyonnaise', 'salade chevre chaud', 'chevre chaud',
            'tarte', 'tartes', 'tarte tatin', 'tarte au citron', 'eclair', 'millefeuille', 'mille-feuille', 'paris brest',
            'macaron', 'macarons', 'profiterole', 'profiteroles', 'creme brulee', 'fondant au chocolat', 'moelleux', 'mousse au chocolat', 'clafoutis', 'flan', 'pain perdu',
        ],
        origins: ['francais', 'francaise', 'french', 'france', 'bistro', 'bistrot', 'brasserie', 'parisien', 'parisienne', 'lyonnais', 'breton', 'bretonne', 'savoyard', 'savoyarde', 'provencal', 'provencale'],
    },
    'Mexicain': {
        dishes: [
            'taco', 'tacos', 'burrito', 'burritos', 'quesadilla', 'quesadillas',
            'fajita', 'fajitas', 'enchilada', 'enchiladas', 'nachos', 'nacho',
            'guacamole', 'guac', 'chili', 'chili con carne', 'chili sin carne',
            'chimichanga', 'chilaquiles', 'tamale', 'tamales', 'tostada', 'tostadas', 'gordita',
            'empanada', 'empanadas', 'birria', 'carnitas', 'al pastor', 'carne asada',
            'pico de gallo', 'jalapeno', 'elote', 'pozole', 'mole', 'salsa mexicaine', 'tortilla',
        ],
        origins: ['mexicain', 'mexicaine', 'mexican', 'mexique', 'mexico', 'tex mex', 'tex-mex', 'texmex', 'taqueria', 'azteca'],
    },
    'Japonaise': {
        dishes: [
            'sushi', 'sushis', 'maki', 'makis', 'sashimi', 'sashimis', 'nigiri', 'nigiris',
            'temaki', 'futomaki', 'chirashi', 'california roll', 'california', 'dragon roll', 'oshizushi',
            'ramen', 'ramens', 'udon', 'soba', 'yakisoba',
            'tempura', 'tempuras', 'yakitori', 'yakitoris', 'takoyaki', 'gyoza', 'gyozas',
            'tonkatsu', 'katsu', 'katsudon', 'donburi', 'gyudon', 'oyakodon', 'teriyaki',
            'onigiri', 'bento', 'edamame', 'poke', 'poke bowl', 'okonomiyaki', 'karaage', 'tataki',
            'wasabi', 'wakame', 'goma wakame', 'matcha', 'mochi', 'mochis', 'unagi',
        ],
        origins: ['japonais', 'japonaise', 'japanese', 'japon', 'japan', 'jap', 'izakaya', 'sushi bar'],
    },
    'Chinoise': {
        dishes: [
            'nem', 'nems', 'riz cantonnais', 'cantonnais', 'wok',
            'dim sum', 'dimsum', 'canard laque', 'porc laque',
            'bao', 'baos', 'gua bao', 'spring roll', 'spring rolls', 'rouleau de printemps', 'rouleaux de printemps',
            'nouilles', 'nouille', 'noodles', 'nouilles sautees', 'chow mein', 'lo mein', 'chop suey', 'shop suey',
            'aigre doux', 'aigre-doux', 'poulet caramel', 'general tao', 'kung pao',
            'wonton', 'wantan', 'ravioli chinois', 'raviolis chinois', 'jiaozi', 'boeuf aux oignons', 'boeuf sate',
        ],
        origins: ['chinois', 'chinoise', 'chinese', 'chine', 'china', 'cantonais', 'sichuan', 'pekin', 'pekinois', 'asiatique'],
    },
    'Thaïlandaise': {
        dishes: [
            'pad thai', 'phad thai', 'pad see ew', 'pad kra pao', 'khao pad',
            'tom yum', 'tom kha', 'curry vert', 'curry rouge', 'curry jaune', 'curry thai',
            'massaman', 'panang', 'som tam', 'salade papaye', 'satay', 'brochette satay',
        ],
        origins: ['thai', 'thailandaise', 'thailandais', 'thailande', 'thailand', 'bangkok'],
    },
    'Indien': {
        dishes: [
            'butter chicken', 'tikka masala', 'chicken tikka masala', 'chicken tikka', 'tikka', 'tika',
            'naan', 'naans', 'cheese naan', 'garlic naan', 'tandoori',
            'biryani', 'briyani', 'biryane', 'bryani',
            'samosa', 'samossa', 'samoussa', 'korma', 'vindaloo', 'masala', 'curry indien',
            'dhal', 'dal', 'paneer', 'palak paneer', 'pakora', 'lassi', 'mango lassi', 'aloo gobi', 'rogan josh',
        ],
        origins: ['indien', 'indienne', 'indian', 'inde', 'india', 'bombay', 'goa', 'tandoor'],
    },
    'Espagnol': {
        dishes: [
            'paella', 'paellas', 'tapas', 'pintxos', 'pinchos', 'patatas bravas',
            'gazpacho', 'gaspacho', 'churros', 'tortilla espagnole', 'croquetas', 'jamon serrano', 'sangria', 'fideua',
        ],
        origins: ['espagnol', 'espagnole', 'spanish', 'espagne', 'spain', 'madrid', 'barcelona', 'andalou'],
    },
    'Coréen': {
        dishes: [
            'bibimbap', 'kimchi', 'bulgogi', 'tteokbokki', 'topokki', 'kimbap', 'gimbap',
            'japchae', 'ramyeon', 'samgyeopsal', 'korean fried chicken', 'corn dog coreen', 'bingsu',
        ],
        origins: ['coreen', 'coreenne', 'korean', 'coree', 'korea', 'seoul'],
    },
    'Grec': {
        dishes: [
            'gyros', 'gyro', 'souvlaki', 'tzatziki', 'moussaka', 'spanakopita', 'halloumi', 'salade grecque', 'horiatiki', 'feta', 'pita gyros',
        ],
        origins: ['grec', 'grecque', 'greek', 'grece', 'greece', 'athenes', 'mykonos'],
    },
    'Vietnamien': {
        dishes: [
            'pho', 'bo bun', 'bobun', 'banh mi', 'banh xeo', 'bun cha', 'ca phe sua da',
        ],
        origins: ['vietnamien', 'vietnamienne', 'vietnamese', 'vietnam', 'saigon', 'hanoi'],
    },
    'Marocain': {
        dishes: [
            'msemen', 'msemens', 'msamen', 'msamens', 'mssamen', 'mssamens', 'msammen', 'msammens',
            'msemmen', 'mssemmen', 'mesemen', 'messemen', 'mesamen', 'messamen',
            'msamemn', 'mssamemn', 'msemem', 'msamn', 'msemn', 'msamne', 'msemne', 'msemna', 'msamna',
            'm semen', 'm samen', 'm ssamen', 'مسمن',
            'rghaif', 'rghayef', 'reghaif',
            'pastilla', 'bastilla', 'pastila', 'bastila', 'bistilla',
            'rfissa', 'trid', 'seffa', 'medfouna marocaine',
            'harira', 'hrira', 'bissara', 'bessara',
            'tanjia', 'tangia', 'tagine', 'tagines',
            'tajine marocain', 'tajine pruneaux', 'tajine citron', 'tajine kefta', 'tajine olives',
            'couscous marocain', 'couscous tfaya', 'tfaya', 'couscous sept legumes',
            'zaalouk', 'zalouk', 'taktouka', 'briouate', 'briouates', 'briwat',
            'baghrir', 'beghrir', 'batbout', 'harcha', 'mrouzia', 'khlii', 'khli3', 'maakouda', 'makouda',
            'chebakia', 'chebbakia', 'sellou', 'sfouf', 'kaab el ghazal', 'cornes de gazelle', 'corne de gazelle', 'ghriba',
            'the marocain', 'atay',
        ],
        origins: ['marocain', 'marocaine', 'moroccan', 'maroc', 'morocco', 'marrakech', 'casablanca', 'fes', 'tanger'],
    },
};

interface PreparedKeyword {
    cuisine: string;
    rawNorm: string;
    tokens: string[];
    wordCount: number;
    isOrigin: boolean;
}

const ALL_PREPARED_KEYWORDS: PreparedKeyword[] = (() => {
    const list: PreparedKeyword[] = [];
    for (const [cuisine, grp] of Object.entries(CUISINE_KEYWORD_GROUPS)) {
        const pushKw = (kw: string, isOrigin: boolean) => {
            const rawNorm = normalizeSearchText(kw);
            if (!rawNorm) return;
            const tokens = rawNorm.split(' ').filter(Boolean);
            list.push({ cuisine, rawNorm, tokens, wordCount: tokens.length, isOrigin });
        };
        grp.dishes.forEach((d) => pushKw(d, false));
        grp.origins.forEach((o) => pushKw(o, true));
    }
    // Longer phrases first, and dish nouns before origin adjectives
    return list.sort((a, b) => {
        if (a.isOrigin !== b.isOrigin) return a.isOrigin ? 1 : -1;
        if (b.wordCount !== a.wordCount) return b.wordCount - a.wordCount;
        return b.rawNorm.length - a.rawNorm.length;
    });
})();

function singleTokenMatches(textToken: string, kwToken: string, allowFuzzy: boolean): boolean {
    if (textToken === kwToken) return true;
    const sText = singularizeToken(textToken);
    const sKw = singularizeToken(kwToken);
    if (sText === sKw || sText === kwToken || textToken === sKw) return true;

    if (textToken.length >= 5 && kwToken.length >= 5) {
        if (dedupRepeatedChars(sText) === dedupRepeatedChars(sKw)) return true;
    }

    if (allowFuzzy && kwToken.length >= 6 && textToken.length >= 5) {
        if (textToken[0] === kwToken[0] && damerauLevenshtein(sText, sKw) <= 1) {
            return true;
        }
    }
    return false;
}

function phraseMatchesTokens(textTokens: string[], kwTokens: string[], allowFuzzy: boolean): boolean {
    if (kwTokens.length === 0 || textTokens.length < kwTokens.length) return false;
    if (kwTokens.length === 1) {
        const kwTok = kwTokens[0];
        return textTokens.some((tok) => singleTokenMatches(tok, kwTok, allowFuzzy));
    }
    for (let i = 0; i <= textTokens.length - kwTokens.length; i++) {
        let allMatch = true;
        for (let j = 0; j < kwTokens.length; j++) {
            if (!singleTokenMatches(textTokens[i + j], kwTokens[j], allowFuzzy)) {
                allMatch = false;
                break;
            }
        }
        if (allMatch) return true;
    }
    return false;
}

/**
 * Détecte la spécialité culinaire d'un plat (ou texte) avec tolérance orthographique,
 * pluriels, et mots suivants quelconques (ex: "ravioli aux crevettes", "raviolis aux saumon", "kabeb viande").
 */
export function detectDishCuisine(
    rawDishText: string,
    customRules: Record<string, string> = {}
): string | null {
    if (!rawDishText || !rawDishText.trim()) return null;

    const rawNormRaw = normalize(rawDishText);
    const normSearch = normalizeSearchText(rawDishText);
    if (!normSearch && !rawNormRaw) return null;

    const textTokens = normSearch.split(' ').filter(Boolean);

    // 1. PRIORITY 0 — Règles personnalisées / apprises par l'utilisateur (plus longues en premier)
    const sortedCustomRules = Object.entries(customRules)
        .filter(([kw, cuisine]) => Boolean(kw && cuisine))
        .sort((a, b) => b[0].trim().length - a[0].trim().length);

    for (const [keyword, cuisine] of sortedCustomRules) {
        const kRaw = normalize(keyword);
        const kSearch = normalizeSearchText(keyword);
        if (!kSearch && !kRaw) continue;
        const kwTokens = kSearch.split(' ').filter(Boolean);

        if (kwTokens.length > 0 && phraseMatchesTokens(textTokens, kwTokens, true)) {
            return cuisine;
        }
        // Fallback substring pour mots collés ou règles multi-caractères (>= 4 chars)
        if (kSearch.length >= 4 && normSearch.includes(kSearch)) {
            return cuisine;
        }
        if (kRaw.length >= 2 && /[\u0600-\u06FF]/.test(kRaw) && rawNormRaw.includes(kRaw)) {
            return cuisine;
        }
    }

    // 2. Priorité explicite pour sojok / maajouka / maajou9a et leurs dérivés
    if (matchesOrientalPriorityDish(rawDishText)) {
        return 'Oriental';
    }

    // 2b. Détection souple pour msemen / msamen / mssamen / msamemn et toutes variantes orthographiques (quel que soit le mot qui suit)
    const collapsedMsemenTokens = normSearch.replace(/\bm\s+s/g, 'ms').split(' ').filter(Boolean);
    if (collapsedMsemenTokens.some((tok) => /^m+e?s+[ae]+m+[ae]*[mn]+[ae]?s?$/.test(tok))) {
        return 'Marocain';
    }

    // 3. Multi-word dish phrases exact/singular match (ex: "ravioli chinois", "cordon bleu", "pad thai")
    for (const kw of ALL_PREPARED_KEYWORDS) {
        if (!kw.isOrigin && kw.wordCount >= 2 && phraseMatchesTokens(textTokens, kw.tokens, false)) {
            return kw.cuisine;
        }
    }

    // 4. Single-word dish exact / singular / repeated-char match (ex: "ravioli", "raviolis", "kabeb", "kebab")
    for (const kw of ALL_PREPARED_KEYWORDS) {
        if (!kw.isOrigin && kw.wordCount === 1) {
            if (kw.tokens.length === 1 && textTokens.some((tok) => singleTokenMatches(tok, kw.tokens[0], false))) {
                return kw.cuisine;
            }
            if (/[\u0600-\u06FF]/.test(kw.rawNorm) && rawNormRaw.includes(kw.rawNorm)) {
                return kw.cuisine;
            }
        }
    }

    // 5. Spelling-tolerant / fuzzy match on dish nouns (ex: "ravioly", "raviole", "spagetti", "lasange", "kabebb")
    for (const kw of ALL_PREPARED_KEYWORDS) {
        if (!kw.isOrigin && phraseMatchesTokens(textTokens, kw.tokens, true)) {
            return kw.cuisine;
        }
    }

    // 6. Glued compound words fallback for dish nouns >= 5 chars (ex: "raviolicrevettes", "kabebviande", "smashburger")
    for (const kw of ALL_PREPARED_KEYWORDS) {
        if (!kw.isOrigin && kw.wordCount === 1 && kw.rawNorm.length >= 5) {
            const kwDedup = dedupRepeatedChars(kw.rawNorm);
            if (
                textTokens.some(
                    (tok) =>
                        tok.includes(kw.rawNorm) ||
                        (kwDedup.length >= 5 && dedupRepeatedChars(tok).includes(kwDedup))
                )
            ) {
                return kw.cuisine;
            }
        }
    }

    // 7. Origin / nationality adjectives (ex: "plat mexicain", "specialite francaise", "cuisine orientale")
    for (const kw of ALL_PREPARED_KEYWORDS) {
        if (kw.isOrigin && phraseMatchesTokens(textTokens, kw.tokens, true)) {
            return kw.cuisine;
        }
    }

    return null;
}

const NON_DISH_DRINK_EXACT = new Set([
    'eau', 'eau minerale', 'eau gazeuse', 'water', 'garci', 'safia', 'marwa', 'sabrine', 'viviane',
    'cafe', 'coffee', 'cappuccino', 'capucin', 'espresso', 'expresso', 'latte', 'macchiato', 'americano',
    'direct', 'allonge', 'noisette', 'cafe creme', 'cafe turc', 'nescafe', 'chocolat chaud',
    'the', 'tea', 'tisane', 'the a la menthe', 'the vert', 'the rouge', 'the pignons',
    'jus', 'juice', 'citronnade', 'limonade', 'soda', 'coca', 'coca cola', 'coca zero', 'pepsi',
    'sprite', 'fanta', 'boga', 'boga cidre', 'boga lim', 'schweppes', 'orangina', 'apla', 'tropico',
    'ice tea', 'smoothie', 'cocktail', 'mojito', 'boisson', 'drink', 'red bull', 'monster',
    'chicha', 'hookah', 'narguile', 'biere', 'vin',
    'rien', 'aucun', 'none', 'n a', 'na', 'test', 'autre', 'divers', 'menu', 'formule', 'plat', 'plat du jour', 'specialite',
]);

const NON_DISH_DRINK_PREFIXES = [
    'eau ', 'cafe ', 'coffee ', 'cappuccino ', 'espresso ', 'expresso ', 'latte ',
    'the ', 'tea ', 'jus ', 'juice ', 'citronnade ', 'limonade ', 'mojito ', 'cocktail ',
    'smoothie ', 'ice tea ', 'coca ', 'boga ', 'schweppes ', 'chicha ', 'boisson ',
];

export function isDrinkOrGenericNonDish(rawDish: string): boolean {
    const norm = normalizeSearchText(rawDish);
    if (norm.length < 2 || norm.length > 80) return true;
    if (/^\d+$/.test(norm)) return true;
    if (NON_DISH_DRINK_EXACT.has(norm)) return true;
    if (NON_DISH_DRINK_PREFIXES.some((prefix) => norm.startsWith(prefix))) return true;
    return false;
}

export function splitDishItems(rawText?: string): string[] {
    if (!rawText || !rawText.trim()) return [];
    return rawText
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
}

const GENERIC_LEARNING_WORDS = new Set([
    'poulet', 'chicken', 'dinde', 'viande', 'boeuf', 'veau', 'agneau', 'mouton', 'merguez',
    'poisson', 'saumon', 'thon', 'dorade', 'loup', 'crevette', 'crevettes', 'calamar', 'poulpe', 'fruits', 'fruit', 'mer',
    'fromage', 'fromages', 'cheddar', 'mozzarella', 'gruyere', 'emmental', 'sauce', 'creme', 'tomate',
    'salade', 'soupe', 'sandwich', 'pain', 'plat', 'assiette', 'menu', 'formule', 'bol', 'bowl',
    'gratin', 'grille', 'grillee', 'pane', 'panee', 'frit', 'frite', 'frites', 'farcie', 'farci',
    'legumes', 'legume', 'champignon', 'champignons', 'oignon', 'oignons', 'ail', 'huile',
    'chef', 'maison', 'special', 'speciale', 'double', 'triple', 'maxi', 'mega', 'mini',
    'petit', 'petite', 'grand', 'grande', 'royal', 'royale', 'classique', 'classic',
    'crispy', 'crunchy', 'spicy', 'epice', 'epicee', 'fume', 'fumee', 'frais', 'fraiche', 'chaud', 'chaude', 'froid', 'froide',
    'aux', 'avec', 'sans', 'sur', 'dans', 'pour', 'style', 'facon', 'les', 'des', 'une', 'est',
]);

/**
 * Suggère intelligemment le mot-clé à retenir pour l'apprentissage d'un plat inconnu
 * (ex: "Ravioli aux crevettes" -> "ravioli", "Assiette Yassa poulet" -> "yassa", "Salade spéciale" -> "salade speciale").
 */
export function suggestDishLearningKeyword(rawDish: string): string {
    const cleaned = normalizeSearchText(rawDish);
    if (!cleaned) return '';
    const tokens = cleaned.split(' ').filter(Boolean);
    if (tokens.length === 1) return tokens[0];

    const firstSpecific = tokens.find(
        (tok) => tok.length >= 4 && !GENERIC_LEARNING_WORDS.has(tok) && !GENERIC_LEARNING_WORDS.has(singularizeToken(tok))
    );
    if (firstSpecific) {
        return singularizeToken(firstSpecific);
    }
    return cleaned;
}

export function isFoodPassportEligibleCategory(category?: string, source?: string): boolean {
    const cat = normalize(category || '');
    if (!cat) return source === 'momenty';
    if (
        cat.includes('cinema') ||
        cat.includes('cafe') ||
        cat.includes('kharj') ||
        cat.includes('balade') ||
        cat.includes('shopping')
    ) {
        return false;
    }
    return true;
}

export interface UnclassifiedPassportDish {
    dishName: string;
    normalizedKey: string;
    suggestedKeyword: string;
    count: number;
    places: string[];
    categories: string[];
    lastDate: number;
}

/**
 * Retourne la liste des plats saisis dans un texte qui ne correspondent encore à aucune spécialité connue.
 */
export function getUnclassifiedDishesFromText(
    rawText: string | undefined,
    customRules: Record<string, string> = {}
): string[] {
    if (!rawText || !rawText.trim()) return [];
    const items = splitDishItems(rawText);
    const results: string[] = [];
    const seen = new Set<string>();
    for (const item of items) {
        if (isDrinkOrGenericNonDish(item)) continue;
        if (detectDishCuisine(item, customRules)) continue;
        const key = normalizeSearchText(item);
        if (key && !seen.has(key)) {
            seen.add(key);
            results.push(item);
        }
    }
    return results;
}

/**
 * Construit des candidats structurés d'apprentissage pour un texte saisi par l'utilisateur.
 */
export function buildUnclassifiedDishCandidates(
    rawText: string | undefined,
    customRules: Record<string, string> = {},
    placeName?: string,
    category?: string
): UnclassifiedPassportDish[] {
    if (!rawText || !rawText.trim()) return [];
    if (category && !isFoodPassportEligibleCategory(category)) return [];
    const unknownItems = getUnclassifiedDishesFromText(rawText, customRules);
    return unknownItems.map((dishName) => ({
        dishName,
        normalizedKey: normalizeSearchText(dishName),
        suggestedKeyword: suggestDishLearningKeyword(dishName),
        count: 1,
        places: placeName ? [placeName] : [],
        categories: category ? [category] : [],
        lastDate: Date.now(),
    }));
}

/**
 * Recense tous les plats enregistrés dans les visites alimentaires qui restent sans spécialité.
 */
export function getUnclassifiedPassportDishes(
    visits: VisitLog[] = [],
    customRules: Record<string, string> = {}
): UnclassifiedPassportDish[] {
    if (!visits.length) return [];
    const map = new Map<string, UnclassifiedPassportDish>();

    for (const visit of visits) {
        if (!isFoodPassportEligibleCategory(visit.category, visit.source)) continue;
        const rawPrimary = (
            visit.orderedItem ||
            visit.dishName ||
            (visit.source === 'momenty' ? ((visit as any).description || visit.note || '') : '')
        ).trim();
        if (!rawPrimary) continue;

        const items = splitDishItems(rawPrimary);
        for (const item of items) {
            if (isDrinkOrGenericNonDish(item)) continue;
            if (detectDishCuisine(item, customRules)) continue;

            const key = normalizeSearchText(item);
            if (!key) continue;
            const existing = map.get(key);
            if (existing) {
                existing.count += 1;
                if (visit.placeName && !existing.places.includes(visit.placeName)) {
                    existing.places.push(visit.placeName);
                }
                if (visit.category && !existing.categories.includes(visit.category)) {
                    existing.categories.push(visit.category);
                }
                if (visit.date > existing.lastDate) existing.lastDate = visit.date;
            } else {
                map.set(key, {
                    dishName: item,
                    normalizedKey: key,
                    suggestedKeyword: suggestDishLearningKeyword(item),
                    count: 1,
                    places: visit.placeName ? [visit.placeName] : [],
                    categories: visit.category ? [visit.category] : [],
                    lastDate: Number(visit.date || 0),
                });
            }
        }
    }

    return Array.from(map.values()).sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return b.lastDate - a.lastDate;
    });
}

function detectCuisine(visit: VisitLog, customRules: Record<string, string> = {}): string | null {
    // Inclure tous les champs texte possibles (notamment ceux envoyés par Momenty : dishName, description, note)
    const rawDishText = [
        visit.orderedItem,
        visit.dishName,
        (visit as any).description,
        visit.note,
    ].filter(Boolean).join(' ');
    const possibleCats = (visit.possibleCategories || []).map(normalize);
    const cat = normalize(visit.category || '');

    // 0. Always exclude Cinéma, Kharjet, Balade, Shopping
    if (cat.includes('cinema') || cat.includes('kharj') || cat.includes('balade') || cat.includes('shopping')) {
        return null;
    }

    // 1. Check dish text with universal detector (custom rules -> Oriental priority -> phrases -> dish tokens -> fuzzy -> origins)
    const fromDish = detectDishCuisine(rawDishText, customRules);
    if (fromDish) return fromDish;

    // Skip plain Café visits without explicit dish match
    if (cat.includes('cafe')) return null;

    // 2. Check Place Name (ex: "Momenti Italiani", "Karam Lobnan", "Wok Thaï")
    if (visit.placeName) {
        const fromPlace = detectDishCuisine(visit.placeName, customRules);
        if (fromPlace) return fromPlace;
    }

    // 3. Check Category / possibleCategories explicitly
    const catText = [visit.category || '', ...(visit.possibleCategories || [])].join(' ');
    const fromCat = detectDishCuisine(catText, customRules);
    if (fromCat) return fromCat;

    // 4. Fallback uniquement si AUCUN plat alimentaire non-boisson n'a été saisi sur la visite
    const hasExplicitFoodDish = splitDishItems(visit.orderedItem || visit.dishName || '').some(
        (d) => !isDrinkOrGenericNonDish(d)
    );
    if (!hasExplicitFoodDish) {
        if (cat.includes('fast-food') || cat.includes('fast food')) return 'Américain';
        if (cat.includes('brunch')) return 'Américain';
        if (possibleCats.some((pc) => pc.includes('fast-food') || pc.includes('fast food') || pc.includes('brunch'))) {
            return 'Américain';
        }
    }

    return null;
}

export function getVisitFrequencies(visits: VisitLog[] = []): CategoryFrequency[] {
    if (!visits.length) return [];

    const visitsByCategory: Record<string, number[]> = {};

    visits.forEach(v => {
        if (!v.category) return;
        const lowerCat = v.category.toLowerCase().trim();
        // Exclure expressément Kharjet et Balade des statistiques de Rythmes & Habitudes
        if (lowerCat === 'kharjet' || lowerCat.includes('kharj') || lowerCat === 'balade') {
            return;
        }

        if (!visitsByCategory[v.category]) {
            visitsByCategory[v.category] = [];
        }
        visitsByCategory[v.category].push(v.date);
    });

    const frequencies: CategoryFrequency[] = Object.entries(visitsByCategory)
        .map(([category, dates]) => {
            const sortedDates = dates.sort((a, b) => a - b);
            const count = sortedDates.length;
            const lastVisit = sortedDates[count - 1];

            if (count < 2) {
                return { category, averageDays: 0, count, lastVisit };
            }

            const totalDays = (Date.now() - sortedDates[0]) / (1000 * 60 * 60 * 24);
            const averageDays = totalDays / count;

            return { category, averageDays: Math.round(averageDays), count, lastVisit };
        })
        .filter(f => f.count >= 2);

    return frequencies.sort((a, b) => a.averageDays - b.averageDays);
}


export function getWeeklyHeatmap(visits: VisitLog[] = []): number[] {
    const days = new Array(7).fill(0);
    visits.forEach(v => {
        const day = new Date(v.date).getDay();
        // Convert to 0=Mon, 6=Sun (Standard for heatmaps usually starts with Mon)
        const adjustedDay = (day + 6) % 7;
        days[adjustedDay]++;
    });
    return days;
}

export function getMonthlyHeatmap(visits: VisitLog[] = [], year?: number): number[] {
    const targetYear = year || new Date().getFullYear();
    const intensity = new Array(12).fill(0);

    visits.forEach(v => {
        const d = new Date(v.date);
        if (d.getFullYear() === targetYear) {
            intensity[d.getMonth()]++;
        }
    });

    return intensity;
}

export function getYearlyHeatmap(visits: VisitLog[] = [], year?: number): number[] {
    const targetYear = year || new Date().getFullYear();

    const intensity = new Array(12).fill(0);

    visits.forEach(v => {
        const d = new Date(v.date);
        if (d.getFullYear() === targetYear) {
            intensity[d.getMonth()]++;
        }
    });

    return intensity;
}

export function getStatsForPeriod(visits: VisitLog[] = [], period: 'month' | 'year', specificMonth?: number, year?: number): PeriodStats {
    const now = new Date();
    const currentYear = now.getFullYear();
    const targetYear = year !== undefined ? year : currentYear;
    const targetMonth = specificMonth !== undefined ? specificMonth : now.getMonth();

    const filtered = visits.filter(v => {
        const d = new Date(v.date);
        if (period === 'month') {
            return d.getMonth() === targetMonth && d.getFullYear() === targetYear;
        }
        return d.getFullYear() === targetYear;
    });

    const byCategory: Record<string, number> = {};
    const categoryDates: Record<string, number[]> = {};

    filtered.forEach(v => {
        byCategory[v.category] = (byCategory[v.category] || 0) + 1;
        if (!categoryDates[v.category]) categoryDates[v.category] = [];
        categoryDates[v.category].push(v.date);
    });

    // Calculate Average Days per category
    const averageDaysByCategory: Record<string, number> = {};
    Object.entries(categoryDates).forEach(([cat, dates]) => {
        const sorted = dates.sort((a, b) => a - b);

        // Calculate days relative to the end of the period (or now if it's the current period)
        let periodEnd = now.getTime();
        if (period === 'month') {
            const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0);
            periodEnd = Math.min(now.getTime(), lastDayOfMonth.getTime());
        } else {
            const lastDayOfYear = new Date(targetYear, 11, 31);
            periodEnd = Math.min(now.getTime(), lastDayOfYear.getTime());
        }

        if (dates.length >= 2) {
            const totalDays = (periodEnd - sorted[0]) / (1000 * 60 * 60 * 24);
            averageDaysByCategory[cat] = Math.max(1, Math.round(totalDays / dates.length));
        }
    });

    // Calculate Favorite Day
    const dayCounts = new Array(7).fill(0);
    filtered.forEach(v => {
        const day = new Date(v.date).getDay();
        dayCounts[day]++;
    });

    let maxVisitsOnDay = -1;
    let favoriteDayIdx = -1;
    dayCounts.forEach((count, idx) => {
        if (count > maxVisitsOnDay && count > 0) {
            maxVisitsOnDay = count;
            favoriteDayIdx = idx;
        }
    });

    const dayNames = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const favoriteDay = favoriteDayIdx !== -1 ? dayNames[favoriteDayIdx] : undefined;

    // Calculate Monthly Trend
    let monthlyTrend: { value: number; isIncrease: boolean; diff: number } | undefined;
    if (period === 'month') {
        const prevMonth = targetMonth === 0 ? 11 : targetMonth - 1;
        const prevYear = targetMonth === 0 ? targetYear - 1 : targetYear;

        const prevMonthVisits = visits.filter(v => {
            const d = new Date(v.date);
            return d.getMonth() === prevMonth && d.getFullYear() === prevYear;
        }).length;

        const diff = filtered.length - prevMonthVisits;
        if (prevMonthVisits > 0) {
            const percentage = Math.round((diff / prevMonthVisits) * 100);
            monthlyTrend = {
                value: Math.abs(percentage),
                isIncrease: diff > 0,
                diff
            };
        } else if (filtered.length > 0) {
            // If previous month had 0 and this one has visits, it's 100% since it's a new activity
            monthlyTrend = {
                value: 100,
                isIncrease: true,
                diff
            };
        }
    }

    const stats: PeriodStats = {
        totalVisits: filtered.length,
        byCategory,
        averageDaysByCategory,
        favoriteDay,
        monthlyTrend
    };

    return stats;
}

export function getWeekendHQ(visits: VisitLog[] = []): WeekendHQResult {
    if (!visits.length) return null;

    const placeStats: Record<string, { weekend: number; total: number; lastDate: number }> = {};

    visits.forEach(visit => {
        // FILTER: ONLY CAFES (Robust Check)
        const cat = normalize(visit.category || "");
        if (!cat.includes('cafe')) return;

        const date = new Date(visit.date);
        const day = date.getDay(); // 0 = Sunday, 6 = Saturday
        const isWeekend = day === 0 || day === 6;

        const placeLower = visit.placeName.trim();

        if (!placeStats[placeLower]) {
            placeStats[placeLower] = { weekend: 0, total: 0, lastDate: 0 };
        }

        placeStats[placeLower].total += 1;
        if (isWeekend) {
            placeStats[placeLower].weekend += 1;
        }
        if (visit.date > placeStats[placeLower].lastDate) {
            placeStats[placeLower].lastDate = visit.date;
        }
    });

    let bestHQ: WeekendHQResult = null;

    Object.entries(placeStats).forEach(([name, stats]) => {
        // Lower threshold to 1 for small datasets to show SOMETHING
        if (stats.weekend < 1) return;

        const percentage = (stats.weekend / stats.total) * 100;

        // Definition: Mostly visited on weekends (> 40% allows for some flexibility)
        if (percentage >= 40) {
            if (!bestHQ || stats.weekend > bestHQ.weekendVisits) {
                bestHQ = {
                    placeName: name,
                    weekendVisits: stats.weekend,
                    totalVisits: stats.total,
                    percentage: Math.round(percentage),
                    lastVisitDate: stats.lastDate
                };
            }
        }
    });

    return bestHQ;
}


export function matchesPassportCategoryFilter(
    visitCategory: string | undefined,
    filter: PassportPlaceCategoryFilter = 'all'
): boolean {
    if (filter === 'all') return true;
    const normCat = normalize(visitCategory || '');
    if (filter === 'Fast Food') {
        return normCat.includes('fast food') || normCat.includes('fast-food') || normCat.includes('fastfood');
    }
    if (filter === 'Restaurant') {
        return normCat.includes('restaurant') && !normCat.includes('fast');
    }
    return true;
}

export function getCulinaryPassport(
    visits: VisitLog[] = [],
    customDishRules: Record<string, string> = {},
    categoryFilter: PassportPlaceCategoryFilter = 'all'
): CategoryStat[] {
    if (!visits.length) return [];

    const cuisineStats: Record<string, {
        count: number;
        places: Record<string, { count: number; items: Record<string, number>; categories: Set<string> }>;
        lastVisit: number
    }> = {};

    let totalCategorized = 0;

    const recordVisitForCuisine = (
        cuisine: string,
        visit: VisitLog,
        itemsForCuisine: string[]
    ) => {
        if (!cuisineStats[cuisine]) {
            cuisineStats[cuisine] = { count: 0, places: {}, lastVisit: 0 };
        }
        cuisineStats[cuisine].count += 1;

        if (!cuisineStats[cuisine].places[visit.placeName]) {
            cuisineStats[cuisine].places[visit.placeName] = { count: 0, items: {}, categories: new Set() };
        }
        cuisineStats[cuisine].places[visit.placeName].count += 1;
        if (visit.category) {
            cuisineStats[cuisine].places[visit.placeName].categories.add(visit.category);
        }

        itemsForCuisine.forEach((item) => {
            cuisineStats[cuisine].places[visit.placeName].items[item] =
                (cuisineStats[cuisine].places[visit.placeName].items[item] || 0) + 1;
        });

        if (visit.date > cuisineStats[cuisine].lastVisit) {
            cuisineStats[cuisine].lastVisit = visit.date;
        }
        totalCategorized++;
    };

    visits.forEach(visit => {
        if (!matchesPassportCategoryFilter(visit.category, categoryFilter)) return;

        const cat = normalize(visit.category || '');
        if (cat.includes('cinema') || cat.includes('kharj') || cat.includes('balade') || cat.includes('shopping')) {
            return;
        }

        const primaryItemText = (
            visit.orderedItem ||
            visit.dishName ||
            (visit.source === 'momenty' ? ((visit as any).description || visit.note || '') : '')
        ).trim();

        const items = splitDishItems(primaryItemText);

        // Classer plat par plat afin qu'une visite multi-plats (ex: "Pizza, Tacos") crédite chaque spécialité
        if (items.length > 0 && !cat.includes('cafe')) {
            const perCuisineItems = new Map<string, string[]>();
            for (const item of items) {
                const dishCuisine = detectDishCuisine(item, customDishRules);
                if (dishCuisine) {
                    const existing = perCuisineItems.get(dishCuisine) || [];
                    existing.push(item);
                    perCuisineItems.set(dishCuisine, existing);
                }
            }

            if (perCuisineItems.size > 0) {
                perCuisineItems.forEach((dishItems, cuisine) => {
                    recordVisitForCuisine(cuisine, visit, dishItems);
                });
                return;
            }
        }

        // Fallback visite complète (ex: note Momenty, nom du lieu, catégorie sans plat saisi)
        const cuisine = detectCuisine(visit, customDishRules);
        if (!cuisine) return;

        const nonDrinkItems = items.filter((item) => !isDrinkOrGenericNonDish(item));
        recordVisitForCuisine(cuisine, visit, nonDrinkItems.length > 0 ? nonDrinkItems : items);
    });

    const now = Date.now();

    const stats: CategoryStat[] = Object.entries(cuisineStats).map(([cat, data]) => {
        // Convert places map to sorted array
        const sortedPlaces = Object.entries(data.places)
            .sort((a, b) => b[1].count - a[1].count)
            .slice(0, 6)
            .map(([name, placeData]) => {
                // Get top 4 specialties for this place
                const specialties = Object.entries(placeData.items)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 4)
                    .map(([itemName]) => itemName);

                return {
                    name,
                    count: placeData.count,
                    specialties,
                    placeCategories: Array.from(placeData.categories),
                };
            });

        const daysSinceLastVisit = Math.floor((now - data.lastVisit) / (1000 * 60 * 60 * 24));

        return {
            category: cat,
            count: data.count,
            percentage: totalCategorized > 0 ? Math.round((data.count / totalCategorized) * 100) : 0,
            topPlaces: sortedPlaces,
            lastVisit: data.lastVisit,
            daysSinceLastVisit
        };
    });

    return stats.sort((a, b) => b.count - a.count);
}

export interface IconicDishDef {
    id: string;
    label: string;
    emoji: string;
    keywords: string[];
}

export interface OutsideChecklistTasting {
    label?: string;
    place?: string;
    date: number;
}

export interface CuisineChecklistStatus {
    id: string;
    label: string;
    emoji: string;
    checked: boolean;
    source: 'visit' | 'manual' | 'none';
    outsidePlaces: string[];
    outsideCount: number;
    manualPlace?: string;
    lastDate?: number;
    isExtraDiscovery?: boolean;
}

export interface CuisineChecklistResult {
    unlocked: CuisineChecklistStatus[];
    nextToUnlock: CuisineChecklistStatus[];
    totalPoolSize: number;
    remainingInPool: number;
}

export const CHECKLIST_ACTIVE_WINDOW = 6;

export const CUISINE_ICONIC_DISHES: Record<string, IconicDishDef[]> = {
    'Tunisien': [
        { id: 'couscous', label: 'Couscous', emoji: '🍚', keywords: ['couscous', 'kosksi', 'kouskous', 'kousksi'] },
        { id: 'lablebi', label: 'Lablebi', emoji: '🍲', keywords: ['lablebi', 'lablabi', 'leblabi'] },
        { id: 'kafteji', label: 'Kafteji', emoji: '🥘', keywords: ['kafteji', 'kefteji', 'kaffteji', 'kaftaji'] },
        { id: 'brik', label: 'Brik', emoji: '🥟', keywords: ['brik', 'brike', 'brick', 'bricks'] },
        { id: 'ojja', label: 'Ojja', emoji: '🍳', keywords: ['ojja', 'chakchouka', 'shakshuka', 'shakshouka'] },
        { id: 'fricasse', label: 'Fricassé', emoji: '🥪', keywords: ['fricasse', 'fricassee', 'fricassé', 'frikasse'] },
        { id: 'mlawi', label: 'Mlawi', emoji: '🌯', keywords: ['mlawi', 'melaoui', 'mlewi', 'melawi'] },
        { id: 'chapati', label: 'Chapati', emoji: '🥪', keywords: ['chapati', 'chappati', 'chapatti'] },
        { id: 'maqloub', label: 'Ma9loub', emoji: '🥙', keywords: ['ma9loub', 'makloub', 'maqloub', 'maklob'] },
        { id: 'baguette_farcie', label: 'Baguette Farcie', emoji: '🥖', keywords: ['baguette farcie', 'baguettes farcies'] },
        { id: 'mloukhia', label: 'Mloukhia', emoji: '🍲', keywords: ['mloukhia', 'mloukhiya', 'mlokhia'] },
        { id: 'kammounia', label: 'Kammounia', emoji: '🥘', keywords: ['kammounia', 'kamounia', 'kammouniya'] },
        { id: 'mechouia', label: 'Slata Méchouia', emoji: '🥗', keywords: ['mechouia', 'mechwia', 'slata mechouia', 'salade mechouia'] },
        { id: 'nwasser', label: 'Nwasser / Rechta', emoji: '🍝', keywords: ['nwasser', 'nouasser', 'rechta', 'hlalem'] },
        { id: 'rouz_jerbi', label: 'Rouz Jerbi', emoji: '🍚', keywords: ['rouz jerbi', 'riz djerbien', 'djerbien'] },
        { id: 'bambalouni', label: 'Bambalouni', emoji: '🍩', keywords: ['bambalouni', 'bambaloni'] },
        { id: 'zgougou', label: 'Assidet Zgougou', emoji: '🍮', keywords: ['zgougou', 'assida'] },
    ],
    'Marocain': [
        { id: 'msemen', label: 'Msamen / Msemen', emoji: '🫓', keywords: ['msemen', 'msamen', 'mssamen', 'msammen', 'msemmen', 'msamemn', 'rghaif'] },
        { id: 'pastilla', label: 'Pastilla', emoji: '🥧', keywords: ['pastilla', 'bastilla', 'pastila', 'bastila'] },
        { id: 'harira', label: 'Harira', emoji: '🍲', keywords: ['harira', 'hrira'] },
        { id: 'tagine', label: 'Tajine / Tanjia', emoji: '🍲', keywords: ['tanjia', 'tangia', 'tagine', 'tajine marocain', 'tajine pruneaux', 'tajine citron', 'tajine kefta', 'tajine olives'] },
        { id: 'rfissa', label: 'Rfissa', emoji: '🍽️', keywords: ['rfissa', 'trid'] },
        { id: 'baghrir', label: 'Baghrir', emoji: '🥞', keywords: ['baghrir', 'beghrir'] },
        { id: 'briouate', label: 'Briouates', emoji: '🥟', keywords: ['briouate', 'briouates', 'briwat'] },
        { id: 'zaalouk', label: 'Zaalouk', emoji: '🍆', keywords: ['zaalouk', 'zalouk'] },
        { id: 'taktouka', label: 'Taktouka', emoji: '🫑', keywords: ['taktouka'] },
        { id: 'batbout', label: 'Batbout farci', emoji: '🥙', keywords: ['batbout'] },
        { id: 'harcha', label: 'Harcha', emoji: '🫓', keywords: ['harcha'] },
        { id: 'seffa', label: 'Seffa', emoji: '🍚', keywords: ['seffa'] },
        { id: 'mrouzia', label: 'Mrouzia', emoji: '🍖', keywords: ['mrouzia'] },
        { id: 'chebakia', label: 'Chebakia', emoji: '🍯', keywords: ['chebakia', 'chebbakia'] },
        { id: 'cornes_gazelle', label: 'Cornes de Gazelle', emoji: '🥐', keywords: ['kaab el ghazal', 'cornes de gazelle', 'corne de gazelle'] },
    ],
    'Oriental': [
        { id: 'kebab', label: 'Kebab / Kabeb', emoji: '🥩', keywords: ['kebab', 'kabeb', 'kabab', 'kebeb', 'kebap', 'kabap', 'doner', 'durum', 'adana'] },
        { id: 'chawarma', label: 'Chawarma', emoji: '🥙', keywords: ['chawarma', 'shawarma', 'chawerma', 'shawerma', 'chawirma'] },
        { id: 'taouk', label: 'Chich Taouk', emoji: '🍗', keywords: ['chich taouk', 'shish taouk', 'chiche taouk', 'chichtaouk', 'taouk'] },
        { id: 'mezze', label: 'Houmous & Mezzé', emoji: '🥣', keywords: ['houmous', 'hummus', 'hommos', 'moutabal', 'baba ghanouj', 'fattoush', 'taboule', 'mezze'] },
        { id: 'falafel', label: 'Falafel', emoji: '🧆', keywords: ['falafel', 'felafel'] },
        { id: 'knefeh', label: 'Knefeh', emoji: '🍯', keywords: ['knefeh', 'knafeh', 'kunafa', 'kunafeh'] },
        { id: 'kofta', label: 'Kafta / Kofta', emoji: '🥩', keywords: ['kofta', 'kafta', 'kefta', 'kufta', 'kofte'] },
        { id: 'sojok', label: 'Sojok / Makanek', emoji: '🌭', keywords: ['sojok', 'soujok', 'sujuk', 'makanek'] },
        { id: 'maajouka', label: 'Maajouka', emoji: '🥙', keywords: ['maajouka', 'maajou9a', 'ma3jouka'] },
        { id: 'manouche', label: 'Manakish / Manouché', emoji: '🫓', keywords: ['manakeish', 'manaqeesh', 'manouche', 'manakish'] },
        { id: 'kibbeh', label: 'Kibbeh', emoji: '🥟', keywords: ['kibbeh', 'kibbe', 'kebbeh', 'kibe'] },
        { id: 'arayes', label: 'Arayes / Sfiha', emoji: '🥪', keywords: ['arayes', 'sfiha', 'lahmacun'] },
        { id: 'sambousek', label: 'Sambousek / Fatayer', emoji: '🥟', keywords: ['sambousek', 'sambusak', 'fatayer'] },
        { id: 'warak_enab', label: 'Feuilles de Vigne', emoji: '🌿', keywords: ['warak enab', 'feuilles de vigne', 'dolma'] },
        { id: 'mansaf', label: 'Mansaf / Mandi / Kabsa', emoji: '🍚', keywords: ['mansaf', 'mandi', 'kabsa', 'ouzi', 'maqluba'] },
        { id: 'baklava', label: 'Baklava', emoji: '🍯', keywords: ['baklava', 'baklawa', 'maamoul'] },
    ],
    'Italien': [
        { id: 'pizza', label: 'Pizza', emoji: '🍕', keywords: ['pizza', 'margherita', 'pepperoni', 'diavola'] },
        { id: 'pasta', label: 'Pasta / Spaghetti', emoji: '🍝', keywords: ['pasta', 'spaghetti', 'spagetti', 'penne', 'tagliatelle', 'pate', 'pates', 'carbonara', 'bolognaise', 'pesto'] },
        { id: 'ravioli', label: 'Ravioli', emoji: '🥟', keywords: ['ravioli', 'raviolis', 'raviole', 'tortellini'] },
        { id: 'lasagne', label: 'Lasagne', emoji: '🍝', keywords: ['lasagne', 'lasagnes', 'lasagna'] },
        { id: 'risotto', label: 'Risotto', emoji: '🥘', keywords: ['risotto', 'rizotto'] },
        { id: 'tiramisu', label: 'Tiramisu', emoji: '🍰', keywords: ['tiramisu', 'tiramissu'] },
        { id: 'gnocchi', label: 'Gnocchi', emoji: '🥟', keywords: ['gnocchi', 'gnocchis'] },
        { id: 'burrata', label: 'Burrata / Caprese', emoji: '🧀', keywords: ['burrata', 'stracciatella', 'caprese'] },
        { id: 'focaccia', label: 'Focaccia / Bruschetta', emoji: '🥖', keywords: ['focaccia', 'foccacia', 'bruschetta'] },
        { id: 'calzone', label: 'Calzone', emoji: '🍕', keywords: ['calzone', 'stromboli'] },
        { id: 'panuzzo', label: 'Panuzzo / Ciabatta', emoji: '🥪', keywords: ['panuzzo', 'panuozzo', 'ciabatta', 'piadina'] },
        { id: 'carpaccio', label: 'Carpaccio', emoji: '🥩', keywords: ['carpaccio'] },
        { id: 'milanaise', label: 'Escalope Milanaise', emoji: '🍗', keywords: ['milanaise', 'parmigiana', 'osso buco'] },
        { id: 'arancini', label: 'Arancini', emoji: '🍙', keywords: ['arancini', 'suppli'] },
        { id: 'panna_cotta', label: 'Panna Cotta / Cannoli', emoji: '🍮', keywords: ['panna cotta', 'pannacotta', 'cannoli', 'gelato'] },
    ],
    'Américain': [
        { id: 'burger', label: 'Burger / Smash', emoji: '🍔', keywords: ['burger', 'hamburger', 'cheeseburger', 'smash', 'smashburger'] },
        { id: 'wings', label: 'Wings / Tenders', emoji: '🍗', keywords: ['wings', 'tenders', 'nuggets', 'crispy chicken', 'fried chicken'] },
        { id: 'hotdog', label: 'Hot Dog', emoji: '🌭', keywords: ['hot dog', 'hotdog', 'corn dog'] },
        { id: 'mac_cheese', label: 'Mac & Cheese', emoji: '🧀', keywords: ['mac and cheese', 'mac & cheese', 'mac n cheese'] },
        { id: 'pancake', label: 'Pancakes', emoji: '🥞', keywords: ['pancake', 'pancakes'] },
        { id: 'cheesecake', label: 'Cheesecake / Brownie', emoji: '🍰', keywords: ['cheesecake', 'brownie'] },
        { id: 'eggs_benedict', label: 'Eggs Benedict', emoji: '🍳', keywords: ['eggs benedict', 'benedict'] },
        { id: 'bagel', label: 'Bagel / Club Sandwich', emoji: '🥯', keywords: ['bagel', 'bagels', 'club sandwich'] },
        { id: 'ribs', label: 'BBQ Ribs / Brisket', emoji: '🍖', keywords: ['ribs', 'spare ribs', 'brisket', 'pulled pork'] },
        { id: 'loaded_fries', label: 'Loaded Fries / Onion Rings', emoji: '🍟', keywords: ['loaded fries', 'chili cheese fries', 'onion rings', 'curly fries'] },
        { id: 'caesar', label: 'Salade César', emoji: '🥗', keywords: ['salade cesar', 'salade caesar', 'caesar salad'] },
        { id: 'milkshake', label: 'Milkshake / Sundae', emoji: '🥤', keywords: ['milkshake', 'milk-shake', 'sundae', 'donut', 'cookie'] },
    ],
    'Français': [
        { id: 'crepe', label: 'Crêpe / Galette', emoji: '🥞', keywords: ['crepe', 'crepes', 'galette', 'gaufre'] },
        { id: 'cordon_bleu', label: 'Cordon Bleu', emoji: '🍗', keywords: ['cordon bleu', 'cordonbleu'] },
        { id: 'croissant', label: 'Croissant / Pain au chocolat', emoji: '🥐', keywords: ['croissant', 'pain au chocolat', 'chocolatine', 'brioche'] },
        { id: 'croque', label: 'Croque-Monsieur', emoji: '🥪', keywords: ['croque monsieur', 'croque madame', 'croque'] },
        { id: 'entrecote', label: 'Entrecôte / Bavette', emoji: '🥩', keywords: ['entrecote', 'bavette', 'steak frites', 'filet mignon'] },
        { id: 'gratin', label: 'Gratin / Quiche', emoji: '🧀', keywords: ['quiche', 'gratin', 'dauphinois'] },
        { id: 'raclette', label: 'Raclette / Tartiflette', emoji: '🫕', keywords: ['raclette', 'tartiflette', 'fondue'] },
        { id: 'tartare', label: 'Steak Tartare', emoji: '🥩', keywords: ['tartare', 'steak tartare'] },
        { id: 'magret', label: 'Magret / Confit de Canard', emoji: '🍗', keywords: ['magret', 'confit de canard'] },
        { id: 'bourguignon', label: 'Bœuf Bourguignon / Blanquette', emoji: '🍲', keywords: ['bourguignon', 'blanquette', 'cassoulet', 'coq au vin'] },
        { id: 'ratatouille', label: 'Ratatouille', emoji: '🥘', keywords: ['ratatouille', 'bouillabaisse'] },
        { id: 'soupe_oignon', label: "Soupe à l'oignon", emoji: '🥣', keywords: ['soupe a l oignon', 'veloute'] },
        { id: 'creme_brulee', label: 'Crème Brûlée / Fondant', emoji: '🍮', keywords: ['creme brulee', 'fondant au chocolat', 'profiterole', 'tarte tatin', 'eclair'] },
    ],
    'Mexicain': [
        { id: 'tacos', label: 'Tacos', emoji: '🌮', keywords: ['taco', 'tacos'] },
        { id: 'burrito', label: 'Burrito', emoji: '🌯', keywords: ['burrito', 'burritos'] },
        { id: 'quesadilla', label: 'Quesadilla', emoji: '🫓', keywords: ['quesadilla', 'quesadillas'] },
        { id: 'fajita', label: 'Fajitas', emoji: '🥘', keywords: ['fajita', 'fajitas'] },
        { id: 'nachos', label: 'Nachos & Guacamole', emoji: '🥑', keywords: ['nachos', 'nacho', 'guacamole', 'guac'] },
        { id: 'enchilada', label: 'Enchiladas', emoji: '🌶️', keywords: ['enchilada', 'enchiladas'] },
        { id: 'chili', label: 'Chili con Carne', emoji: '🍲', keywords: ['chili', 'chili con carne'] },
        { id: 'birria', label: 'Birria / Carnitas', emoji: '🌮', keywords: ['birria', 'carnitas', 'al pastor'] },
        { id: 'empanada', label: 'Empanadas', emoji: '🥟', keywords: ['empanada', 'empanadas'] },
        { id: 'chimichanga', label: 'Chimichanga / Tostada', emoji: '🌯', keywords: ['chimichanga', 'tostada', 'chilaquiles', 'tamale'] },
    ],
    'Japonaise': [
        { id: 'sushi', label: 'Sushi / Nigiri', emoji: '🍣', keywords: ['sushi', 'sushis', 'nigiri'] },
        { id: 'maki', label: 'Maki / California', emoji: '🍣', keywords: ['maki', 'makis', 'california', 'temaki'] },
        { id: 'ramen', label: 'Ramen', emoji: '🍜', keywords: ['ramen', 'ramens'] },
        { id: 'gyoza', label: 'Gyoza', emoji: '🥟', keywords: ['gyoza', 'gyozas'] },
        { id: 'tempura', label: 'Tempura', emoji: '🍤', keywords: ['tempura', 'tempuras'] },
        { id: 'poke', label: 'Poké Bowl', emoji: '🥣', keywords: ['poke', 'poke bowl'] },
        { id: 'yakitori', label: 'Yakitori', emoji: '🍢', keywords: ['yakitori', 'yakitoris'] },
        { id: 'sashimi', label: 'Sashimi / Chirashi', emoji: '🐟', keywords: ['sashimi', 'chirashi', 'tataki'] },
        { id: 'udon', label: 'Udon / Yakisoba', emoji: '🍜', keywords: ['udon', 'soba', 'yakisoba'] },
        { id: 'donburi', label: 'Donburi / Katsudon', emoji: '🍚', keywords: ['donburi', 'katsudon', 'gyudon', 'oyakodon'] },
        { id: 'tonkatsu', label: 'Tonkatsu / Karaage', emoji: '🍗', keywords: ['tonkatsu', 'katsu', 'karaage'] },
        { id: 'takoyaki', label: 'Takoyaki / Onigiri', emoji: '🍙', keywords: ['takoyaki', 'onigiri', 'okonomiyaki', 'edamame'] },
        { id: 'mochi', label: 'Mochi / Matcha', emoji: '🍡', keywords: ['mochi', 'mochis', 'matcha'] },
    ],
    'Chinoise': [
        { id: 'nem', label: 'Nems', emoji: '🥢', keywords: ['nem', 'nems', 'spring roll', 'rouleau de printemps'] },
        { id: 'wok', label: 'Wok / Nouilles sautées', emoji: '🍜', keywords: ['wok', 'nouilles', 'noodles', 'chow mein', 'lo mein'] },
        { id: 'riz_cantonnais', label: 'Riz Cantonnais', emoji: '🍚', keywords: ['riz cantonnais', 'cantonnais'] },
        { id: 'dim_sum', label: 'Dim Sum / Ravioli chinois', emoji: '🥟', keywords: ['dim sum', 'dimsum', 'ravioli chinois', 'jiaozi'] },
        { id: 'bao', label: 'Gua Bao', emoji: '🥯', keywords: ['bao', 'baos', 'gua bao'] },
        { id: 'canard_laque', label: 'Canard Laqué', emoji: '🍗', keywords: ['canard laque', 'porc laque'] },
        { id: 'poulet_caramel', label: 'Poulet Caramel', emoji: '🥡', keywords: ['poulet caramel'] },
        { id: 'aigre_doux', label: 'Aigre-doux / Général Tao', emoji: '🥡', keywords: ['aigre doux', 'general tao', 'kung pao'] },
        { id: 'wonton', label: 'Soupe Wonton', emoji: '🥣', keywords: ['wonton', 'wantan'] },
        { id: 'chop_suey', label: 'Chop Suey / Bœuf oignons', emoji: '🥘', keywords: ['chop suey', 'shop suey', 'boeuf aux oignons', 'boeuf sate'] },
    ],
    'Thaïlandaise': [
        { id: 'pad_thai', label: 'Pad Thaï', emoji: '🍜', keywords: ['pad thai', 'phad thai'] },
        { id: 'curry_vert', label: 'Curry Vert', emoji: '🍛', keywords: ['curry vert'] },
        { id: 'tom_yum', label: 'Tom Yum', emoji: '🍲', keywords: ['tom yum', 'tom kha'] },
        { id: 'massaman', label: 'Massaman / Panang', emoji: '🍛', keywords: ['massaman', 'panang', 'curry rouge', 'curry jaune'] },
        { id: 'khao_pad', label: 'Khao Pad', emoji: '🍚', keywords: ['khao pad'] },
        { id: 'pad_see_ew', label: 'Pad See Ew / Kra Pao', emoji: '🍜', keywords: ['pad see ew', 'pad kra pao'] },
        { id: 'som_tam', label: 'Som Tam (Salade Papaye)', emoji: '🥗', keywords: ['som tam', 'salade papaye'] },
        { id: 'satay', label: 'Brochettes Satay', emoji: '🍢', keywords: ['satay', 'brochette satay'] },
    ],
    'Indien': [
        { id: 'butter_chicken', label: 'Butter Chicken', emoji: '🍛', keywords: ['butter chicken'] },
        { id: 'tikka_masala', label: 'Tikka Masala', emoji: '🍛', keywords: ['tikka masala', 'chicken tikka', 'tikka'] },
        { id: 'naan', label: 'Cheese / Garlic Naan', emoji: '🫓', keywords: ['naan', 'cheese naan', 'garlic naan'] },
        { id: 'biryani', label: 'Biryani', emoji: '🍚', keywords: ['biryani', 'briyani', 'biryane'] },
        { id: 'samosa', label: 'Samosa / Pakora', emoji: '🥟', keywords: ['samosa', 'samossa', 'samoussa', 'pakora'] },
        { id: 'tandoori', label: 'Poulet Tandoori', emoji: '🍗', keywords: ['tandoori'] },
        { id: 'korma', label: 'Korma / Vindaloo', emoji: '🍛', keywords: ['korma', 'vindaloo', 'rogan josh'] },
        { id: 'palak_paneer', label: 'Palak Paneer / Dhal', emoji: '🥬', keywords: ['paneer', 'palak paneer', 'dhal', 'dal', 'aloo gobi'] },
        { id: 'lassi', label: 'Mango Lassi', emoji: '🥭', keywords: ['lassi', 'mango lassi'] },
    ],
    'Espagnol': [
        { id: 'paella', label: 'Paella', emoji: '🥘', keywords: ['paella', 'paellas', 'fideua'] },
        { id: 'tapas', label: 'Tapas / Pintxos', emoji: '🍤', keywords: ['tapas', 'pintxos', 'pinchos'] },
        { id: 'patatas_bravas', label: 'Patatas Bravas', emoji: '🥔', keywords: ['patatas bravas'] },
        { id: 'croquetas', label: 'Croquetas', emoji: '🧆', keywords: ['croquetas'] },
        { id: 'tortilla', label: 'Tortilla Espagnole', emoji: '🍳', keywords: ['tortilla espagnole'] },
        { id: 'gazpacho', label: 'Gazpacho', emoji: '🥣', keywords: ['gazpacho', 'gaspacho'] },
        { id: 'churros', label: 'Churros', emoji: '🥨', keywords: ['churros'] },
    ],
    'Coréen': [
        { id: 'bibimbap', label: 'Bibimbap', emoji: '🍚', keywords: ['bibimbap'] },
        { id: 'kimchi', label: 'Kimchi', emoji: '🥬', keywords: ['kimchi'] },
        { id: 'bulgogi', label: 'Bulgogi', emoji: '🥩', keywords: ['bulgogi', 'samgyeopsal'] },
        { id: 'tteokbokki', label: 'Tteokbokki', emoji: '🌶️', keywords: ['tteokbokki', 'topokki'] },
        { id: 'kimbap', label: 'Kimbap', emoji: '🍙', keywords: ['kimbap', 'gimbap'] },
        { id: 'kfc_coreen', label: 'Korean Fried Chicken', emoji: '🍗', keywords: ['korean fried chicken'] },
        { id: 'japchae', label: 'Japchae / Ramyeon', emoji: '🍜', keywords: ['japchae', 'ramyeon'] },
        { id: 'bingsu', label: 'Bingsu', emoji: '🍧', keywords: ['bingsu'] },
    ],
    'Grec': [
        { id: 'gyros', label: 'Gyros', emoji: '🥙', keywords: ['gyros', 'gyro', 'pita gyros'] },
        { id: 'souvlaki', label: 'Souvlaki', emoji: '🍢', keywords: ['souvlaki'] },
        { id: 'moussaka', label: 'Moussaka', emoji: '🥘', keywords: ['moussaka'] },
        { id: 'tzatziki', label: 'Tzatziki', emoji: '🥣', keywords: ['tzatziki'] },
        { id: 'salade_grecque', label: 'Salade Grecque', emoji: '🥗', keywords: ['salade grecque', 'horiatiki', 'feta'] },
        { id: 'halloumi', label: 'Halloumi Grillé', emoji: '🧀', keywords: ['halloumi'] },
        { id: 'spanakopita', label: 'Spanakopita', emoji: '🥧', keywords: ['spanakopita'] },
    ],
    'Vietnamien': [
        { id: 'pho', label: 'Phở', emoji: '🍜', keywords: ['pho'] },
        { id: 'bo_bun', label: 'Bò Bún', emoji: '🥗', keywords: ['bo bun', 'bobun'] },
        { id: 'banh_mi', label: 'Bánh Mì', emoji: '🥖', keywords: ['banh mi'] },
        { id: 'banh_xeo', label: 'Bánh Xèo', emoji: '🥞', keywords: ['banh xeo'] },
        { id: 'bun_cha', label: 'Bún Chả', emoji: '🍲', keywords: ['bun cha'] },
    ],
};

function dishItemMatchesIconic(dishText: string, item: IconicDishDef): boolean {
    const norm = normalizeSearchText(dishText);
    if (!norm) return false;
    const tokens = norm.split(' ').filter(Boolean);
    if (item.id === 'msemen') {
        const collapsed = norm.replace(/\bm\s+s/g, 'ms').split(' ').filter(Boolean);
        if (collapsed.some((tok) => /^m+e?s+[ae]+m+[ae]*[mn]+[ae]?s?$/.test(tok))) {
            return true;
        }
    }
    return item.keywords.some((kw) => {
        const kwTokens = normalizeSearchText(kw).split(' ').filter(Boolean);
        return phraseMatchesTokens(tokens, kwTokens, true);
    });
}

/**
 * Jeu illimité de plats cultes :
 * - Tous les plats réellement débloqués dehors (catalogue + hors-catalogue + validations manuelles)
 * - Une fenêtre roulante constante de prochains défis à débloquer (dès qu'un plat est débloqué,
 *   un nouveau plat du catalogue entre automatiquement dans la liste).
 */
export function getCuisineIconicChecklist(
    cuisine: string,
    visits: VisitLog[] = [],
    outsideChecklistTastings: Record<string, OutsideChecklistTasting> = {},
    categoryFilter: PassportPlaceCategoryFilter = 'all',
    customDishRules: Record<string, string> = {}
): CuisineChecklistResult {
    const defs = CUISINE_ICONIC_DISHES[cuisine] || [];
    const unlocked: CuisineChecklistStatus[] = [];
    const lockedPool: CuisineChecklistStatus[] = [];

    // 1. Evaluer chaque plat du catalogue progressif de cette spécialité
    for (const item of defs) {
        const outsidePlacesSet = new Set<string>();
        let outsideCount = 0;
        let lastDate = 0;

        for (const visit of visits) {
            if (!isFoodPassportEligibleCategory(visit.category, visit.source)) continue;
            if (!matchesPassportCategoryFilter(visit.category, categoryFilter)) continue;

            const rawDish = (
                visit.orderedItem ||
                visit.dishName ||
                (visit.source === 'momenty' ? ((visit as any).description || visit.note || '') : '')
            ).trim();
            if (!rawDish) continue;

            const parts = splitDishItems(rawDish);
            if (parts.some((p) => dishItemMatchesIconic(p, item))) {
                outsideCount += 1;
                if (visit.placeName) outsidePlacesSet.add(visit.placeName);
                if (Number(visit.date || 0) > lastDate) lastDate = Number(visit.date || 0);
            }
        }

        const manualKey = `${cuisine}::${item.id}`;
        const manualEntry = outsideChecklistTastings[manualKey];

        if (outsideCount > 0) {
            unlocked.push({
                id: item.id,
                label: item.label,
                emoji: item.emoji,
                checked: true,
                source: 'visit',
                outsidePlaces: Array.from(outsidePlacesSet),
                outsideCount,
                lastDate,
            });
        } else if (manualEntry) {
            unlocked.push({
                id: item.id,
                label: item.label,
                emoji: item.emoji,
                checked: true,
                source: 'manual',
                outsidePlaces: manualEntry.place ? [manualEntry.place] : [],
                outsideCount: 1,
                manualPlace: manualEntry.place,
                lastDate: manualEntry.date,
            });
        } else {
            lockedPool.push({
                id: item.id,
                label: item.label,
                emoji: item.emoji,
                checked: false,
                source: 'none',
                outsidePlaces: [],
                outsideCount: 0,
            });
        }
    }

    // 2. Plats réellement commandés dehors dans cette spécialité hors catalogue prédéfini (découvertes bonus)
    const extraVisitDishes = new Map<string, CuisineChecklistStatus>();
    for (const visit of visits) {
        if (!isFoodPassportEligibleCategory(visit.category, visit.source)) continue;
        if (!matchesPassportCategoryFilter(visit.category, categoryFilter)) continue;

        const rawDish = (
            visit.orderedItem ||
            visit.dishName ||
            (visit.source === 'momenty' ? ((visit as any).description || visit.note || '') : '')
        ).trim();
        if (!rawDish) continue;

        for (const part of splitDishItems(rawDish)) {
            if (isDrinkOrGenericNonDish(part)) continue;
            if (detectDishCuisine(part, customDishRules) !== cuisine) continue;
            if (defs.some((d) => dishItemMatchesIconic(part, d))) continue;

            const key = normalizeSearchText(part);
            if (!key) continue;
            const existing = extraVisitDishes.get(key);
            if (existing) {
                existing.outsideCount += 1;
                if (visit.placeName && !existing.outsidePlaces.includes(visit.placeName)) {
                    existing.outsidePlaces.push(visit.placeName);
                }
                if (Number(visit.date || 0) > (existing.lastDate || 0)) {
                    existing.lastDate = Number(visit.date || 0);
                }
            } else {
                extraVisitDishes.set(key, {
                    id: `visit_${key}`,
                    label: part,
                    emoji: getDishEmoji(part),
                    checked: true,
                    source: 'visit',
                    outsidePlaces: visit.placeName ? [visit.placeName] : [],
                    outsideCount: 1,
                    lastDate: Number(visit.date || 0),
                    isExtraDiscovery: true,
                });
            }
        }
    }
    unlocked.push(...Array.from(extraVisitDishes.values()));

    // 3. Découvertes manuelles illimitées saisies au-delà du catalogue
    const extraPrefix = `${cuisine}::extra_`;
    for (const [key, entry] of Object.entries(outsideChecklistTastings)) {
        if (!key.startsWith(extraPrefix) || !entry?.label) continue;
        const extraId = key.slice(`${cuisine}::`.length);
        unlocked.push({
            id: extraId,
            label: entry.label,
            emoji: getDishEmoji(entry.label),
            checked: true,
            source: 'manual',
            outsidePlaces: entry.place ? [entry.place] : [],
            outsideCount: 1,
            manualPlace: entry.place,
            lastDate: entry.date,
            isExtraDiscovery: true,
        });
    }

    // Trier les plats débloqués du plus récent au plus ancien
    unlocked.sort((a, b) => (b.lastDate || 0) - (a.lastDate || 0));

    return {
        unlocked,
        nextToUnlock: lockedPool.slice(0, CHECKLIST_ACTIVE_WINDOW),
        totalPoolSize: defs.length,
        remainingInPool: lockedPool.length,
    };
}
