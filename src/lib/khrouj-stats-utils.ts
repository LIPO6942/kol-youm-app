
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
  if (t.includes('pasta') || t.includes('spaghetti') || t.includes('penne') || t.includes('lasagne') || t.includes('tagliatelle') || t.includes('pâte') || t.includes('pate')) return '🍝';
  if (t.includes('nouille') || t.includes('noodle') || t.includes('ramen')) return '🍜';

  // Burger / Tacos / Fast Food
  if (t.includes('burger') || t.includes('cheeseburger') || t.includes('smash')) return '🍔';
  if (t.includes('tacos')) return '🌮';
  if (t.includes('maqloub') || t.includes('makloub') || t.includes('maklob')) return '🥙';
  if (t.includes('chapati') || t.includes('chappati')) return '🥪';
  if (t.includes('mlawi') || t.includes('melaoui') || t.includes('mlewi')) return '🌯';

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

// Helper: Normalize strings for comparsion
const normalize = (str: string) => str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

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

const CUISINE_MAP: Record<string, string[]> = {
    'Tunisien': ['lablebi', 'kefteji', 'kafteji', 'kaffteji', 'mloukhia', 'couscous', 'brik', 'fricasse', 'chapati', 'ma9loub', 'makloub', 'baguette farcie', 'sahn tounsi', 'ojja', 'tunisien', 'tunisian', 'mlawi', 'melaoui', 'fricassé'],
    'Oriental': [
        // === GRILLADES / VIANDES ===
        'kebab', 'kabab', 'kabeb', 'kebeb', 'kbab', 'kbeb', 'kebap', 'kabap',
        'kofta', 'kafta', 'kefta', 'kufta', 'kofte', 'köfte', 'koufte', 'keufta', 'kafté',
        'chich taouk', 'shish taouk', 'chiche taouk', 'chichtaouk', 'chishtaouk', 'chicha taouk',
        'shish kebab', 'chich kebab', 'chichekabab',
        'chawarma', 'shawarma', 'chawalma', 'chawirma', 'shawirma', 'chawerma', 'shawerma', 'chaouerma',
        'tikka', 'tika', 'chicken tikka',
        'meshwi', 'michawi', 'machawi', 'machaoui', 'mchoui', 'méchoui', 'mechoui',
        'ouzi', 'ouzy', 'ouzzi', 'uzi',
        'mansaf',
        'madfoun', 'mdfoun',
        'biryani', 'briyani', 'biryane', 'bryani',
        'djaj mshoui', 'poulet oriental', 'poulet grille oriental',
        'lahma', 'lahme', 'lahmé', 'lahem', 'lahm', 'lham', 'l7am', 'l7em', 'lhem', 'l7ma', 'لحمة', 'لحم',
        'lahma bel senia', 'lahme bel senia', 'lahmé bel senia', 'lahma bi tahina', 'lahmé bi tahiné', 'lahm bi tahini',
        'senia', 'siniye', 'siniyeh', 'tahina', 'tahini', 'tahine', 'tahiné', 'tehina', 'tehine',
        'arayes', 'arayece', 'jawaneh', 'makanek', ...SOJOK_ORIENTAL_KEYWORDS, 'hummus bi lahme', 'houmous lahmé',
        // === SANDWICHS ORIENTAUX ===
        'mchakkel', 'mchakel', 'mechakkel', 'mechakel', 'mechakl', 'mchakl',
        ...MAAJOUKA_ORIENTAL_KEYWORDS,
        'sandwich kabab', 'sandwich kebab', 'sandwich chawarma', 'sandwich kofta', 'sandwich kafta',
        'sandwich oriental', 'sandwich libanais', 'sandwich syrien',
        // === MEZZÉ / ENTRÉES ===
        'houmous', 'hummus', 'houmos', 'homos', 'hamous', 'hommos', 'hoummos',
        'moutabal', 'mutabbal', 'motabbal', 'baba ghanouj', 'baba ganoush', 'baba ghannouj',
        'fattoush', 'fatouche', 'fatouch', 'fatoush',
        'taboulé', 'tabouleh', 'tabbouleh', 'taboule', 'tabbule',
        'falafel', 'falafels', 'felafel', 'tameya', 'tamiya',
        'fatayer', 'fatayr', 'fataer', 'fetatir',
        'sambousek', 'sambousak', 'samboussek', 'samboussak', 'sambusak',
        'labneh', 'labné', 'labne',
        'fatteh', 'fatta', 'fatté',
        'warak enab', 'feuilles de vigne', 'waraq dawali', 'dolma', 'dolmades',
        'kibbeh', 'kibbi', 'kobeba', '9obba', '9obeiba', 'kobeibat', 'kibbé', 'kibe', 'kebbeh',
        'sfiha', 'sfeeha', 'lahm bi ajin', 'lahm bi 3ajin', 'lahem bi ajeen',
        'manakeish', 'manaqeesh', 'mana2ich', 'manouché', 'manoucheh', 'man2ouche', 'manousheh',
        'pita', 'pain pita', 'khobez', 'khobz', 'pain libanais',
        'fattouche', 'crackers orientaux',
        // === PLATS PRINCIPAUX ===
        'freekeh', 'frikeh', 'freeka', 'friki',
        'moujaddara', 'mujaddara', 'mjaddara', 'mujadara', 'moujadara',
        'yakhne', 'ya9na', 'yakhni', 'yakhneh',
        'harak osbao', 'harak osba3',
        'bamia', 'bamya', 'baamia',
        'dawoud basha', 'daoud bacha',
        'kafta bi tahini', 'kafta tahini', 'kofta bi tahini', 'kafta bel senia', 'kafta senia',
        'sheikh el mahshi', 'cheikh al mahchi', 'cheikh mahchi',
        'mahchi', 'mahshi', 'mahche', 'farci oriental',
        'riz bi djaj', 'riz djaj', 'riz au poulet oriental', 'ruz bi djaj',
        'riz basmati', 'basmati oriental',
        'knefeh', 'knafeh', 'konafeh', 'knefe', 'kanafeh', 'kunafa', 'kunafeh',
        'maamoul', 'mamoul', 'ma3moul', 'mamul',
        // === ORIGINE / NATIONALITÉ ===
        'libanais', 'libanaise', 'liban', 'lebanese', 'lebanon',
        'syrien', 'syrienne', 'syrie', 'syrian', 'syria',
        'palestinien', 'palestinienne', 'palestine', 'palestinian',
        'egyptien', 'egyptienne', 'egypte', 'egyptian', 'egypt',
        'jordanien', 'jordanienne', 'jordanie', 'jordanian', 'jordan',
        'irakien', 'irakienne', 'irak', 'iraqi', 'iraq',
        'yemenite', 'yemeni', 'yemni', 'yemen',
        'khaleeji', 'golfe', 'gulf', 'saoudien', 'saoudienne',
        'turc', 'turque', 'turquie', 'turkish', 'turkey',
        'oriental', 'orientale', 'orient', 'moyen-orient', 'moyen orient', 'middle east', 'levant', 'levantin',
        'arabe', 'cuisine arabe', 'resto arabe',
    ],
    'Thaïlandaise': ['thai', 'pad thai', 'tom yum', 'curry vert', 'massaman', 'som tam'],
    'Japonaise': ['sushi', 'ramen', 'maki', 'sashimi', 'tempura', 'yakitori', 'takoyaki', 'wasabi', 'jap', 'gyoza', 'tonkatsu'],
    'Chinoise': ['chinois', 'chinese', 'nem', 'riz cantonnais', 'wok', 'dim sum', 'canard laque', 'bao', 'spring rolls'],
    'Italien': ['pizza', 'pates', 'pasta', 'lasagne', 'risotto', 'tiramisu', 'spaghetti', 'italien', 'italian', 'ciabatta', 'ciabata', 'tchabatta', 'tchabata', 'tiabatta', 'tiabata', 'panuzzo', 'panuzo', 'pannuzzo', 'pannozo', 'panuozzo', 'panuzio'],
    'Américain': ['burger', 'cheeseburger', 'fries', 'hot dog', 'wings', 'nuggets', 'milkshake', 'fast food', 'fast-food', 'americain', 'american', 'brunch', 'pancake', 'bagel', 'zinger', 'zingeur', 'zingueur'],
    'Français': ['crepe', 'croissant', 'omelette', 'quiche', 'fromage', 'baguette', 'francais', 'french', 'raclette', 'fondue', 'tartiflette', 'bistro', 'steak frites', 'cordon bleu', 'cordon-bleu'],
    'Mexicain': ['tacos', 'burrito', 'quesadilla', 'fajita', 'nachos', 'guacamole', 'mexicain', 'mexican', 'chili'],
};

function detectCuisine(visit: VisitLog, customRules: Record<string, string> = {}): string | null {
    // Inclure tous les champs texte possibles (notamment ceux envoyés par Momenty : dishName, description, note)
    const rawDishText = [
        visit.orderedItem,
        visit.dishName,
        (visit as any).description,
        visit.note,
    ].filter(Boolean).join(' ');
    const item = normalize(rawDishText);
    const possibleCats = (visit.possibleCategories || []).map(normalize);
    const cat = normalize(visit.category || "");

    // 0. Always exclude Cinéma
    if (cat.includes('cinema')) return null;

    // 1. PRIORITY 0 — Custom user-defined rules (checked first, exact substring match)
    for (const [keyword, cuisine] of Object.entries(customRules)) {
        const k = normalize(keyword);
        if (item.includes(k) || cat.includes(k) || possibleCats.some(pc => pc.includes(k))) {
            return cuisine;
        }
    }

    // 1b. Priorité explicite pour sojok / maajouka / maajou9a et leurs dérivés (même dans une phrase ex: "sojok lahma", ou depuis Momenty)
    if (matchesOrientalPriorityDish(item) || matchesOrientalPriorityDish(visit.placeName)) {
        return 'Oriental';
    }

    // Skip plain Café visits without explicit dish match
    if (cat.includes('cafe')) return null;

    // 2. Check Ordered Item Keywords against built-in map
    for (const [cuisine, keywords] of Object.entries(CUISINE_MAP)) {
        if (keywords.some(k => item.includes(normalize(k)))) return cuisine;
    }

    // 3. Check Category Explicitly
    for (const [cuisine, keywords] of Object.entries(CUISINE_MAP)) {
        if (keywords.some(k => {
            const nk = normalize(k);
            return cat.includes(nk) || possibleCats.some(pc => pc.includes(nk));
        })) {
            return cuisine;
        }
    }

    // 4. Fallbacks
    if (cat.includes('fast-food') || cat.includes('fast food')) return 'Américain';
    if (cat.includes('brunch')) return 'Américain';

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

    visits.forEach(visit => {
        if (!matchesPassportCategoryFilter(visit.category, categoryFilter)) return;

        // Detect Cuisine/Nation
        const cuisine = detectCuisine(visit, customDishRules);

        if (!cuisine) return; // Skip if unrecognized or Cafe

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

        const primaryItemText = visit.orderedItem || visit.dishName || (visit as any).description || '';
        if (primaryItemText) {
            const items = primaryItemText.split(',').map((s: string) => s.trim()).filter(Boolean);
            items.forEach((item: string) => {
                cuisineStats[cuisine].places[visit.placeName].items[item] = (cuisineStats[cuisine].places[visit.placeName].items[item] || 0) + 1;
            });
        }

        if (visit.date > cuisineStats[cuisine].lastVisit) {
            cuisineStats[cuisine].lastVisit = visit.date;
        }
        totalCategorized++;
    });

    const now = Date.now();

    const stats: CategoryStat[] = Object.entries(cuisineStats).map(([cat, data]) => {
        // Convert places map to sorted array
        const sortedPlaces = Object.entries(data.places)
            .sort((a, b) => b[1].count - a[1].count)
            .slice(0, 3) // Top 3
            .map(([name, placeData]) => {
                // Get top 2 specialties for this place
                const specialties = Object.entries(placeData.items)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 2)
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
