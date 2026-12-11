export interface WorldDishSeed {
  title: string;
  origin: string;
  country: string;
  ingredientsHint: string;
  description: string;
}

/**
 * Répertoire généraliste de spécialités culinaires du monde entier
 * (indépendant de l'historique Khrouj de l'utilisateur).
 */
export const WORLD_DISH_CATALOG: WorldDishSeed[] = [
  {
    title: 'Tajine',
    origin: 'Cuisine Maghrébine',
    country: 'Maroc',
    ingredientsHint: 'Cuisson lente en plat conique, épices douces, olives et citron confit',
    description: 'Un mijoté parfumé aux épices douces, olives et citron confit cuit en plat de terre.',
  },
  {
    title: 'Couscous',
    origin: 'Patrimoine Maghrébin',
    country: 'Tunisie',
    ingredientsHint: 'Semoule roulée cuite à la vapeur au-dessus d’un bouillon safrané aux légumes et pois chiches',
    description: 'Semoule aérienne cuite deux fois à la vapeur sur un bouillon riche et épicé.',
  },
  {
    title: 'Mloukhia',
    origin: 'Spécialité Tunisienne',
    country: 'Tunisie',
    ingredientsHint: 'Feuilles de corète réduites en poudre, mijotées de longues heures jusqu’au noir brillant',
    description: 'Ragoût noir velouté aux feuilles de corète longuement confites, monument de patience.',
  },
  {
    title: 'Shakshuka',
    origin: 'Cuisine Tunisienne & Orientale',
    country: 'Tunisie',
    ingredientsHint: 'Tomates confites, poivrons grillés, cumin, ail et œufs pochés à saucer',
    description: 'Poêlée vibrante de tomates, poivrons grillés, cumin et œufs pochés à saucer au pain chaud.',
  },
  {
    title: 'Kammounia',
    origin: 'Spécialité Tunisienne',
    country: 'Tunisie',
    ingredientsHint: 'Sauce onctueuse très parfumée au cumin torréfié et à l’ail fondant',
    description: 'Plat emblématique richement parfumé au cumin torréfié et à l’ail fondant.',
  },
  {
    title: 'Ramen',
    origin: 'Cuisine Japonaise',
    country: 'Japon',
    ingredientsHint: 'Bouillon longuement mijoté, nouilles alcalines, œuf mariné ajitama et tare umami',
    description: 'Bol réconfortant de nouilles dans un bouillon complexe mijoté pendant des heures.',
  },
  {
    title: 'Pad Thaï',
    origin: 'Cuisine Thaïlandaise',
    country: 'Thaïlande',
    ingredientsHint: 'Nouilles de riz sautées au wok entre tamarin acidulé, sucre de palme et cacahuètes grillées',
    description: 'Équilibre vif entre acide, sucré et salé sauté minute au wok avec citrons verts et cacahuètes.',
  },
  {
    title: 'Bibimbap',
    origin: 'Cuisine Coréenne',
    country: 'Corée du Sud',
    ingredientsHint: 'Grand bol de riz, légumes colorés sautés, œuf coulant et pointe de gochujang',
    description: 'Bol chaud de riz croquant garni de légumes sautés, œuf coulant et sauce gochujang.',
  },
  {
    title: 'Pho',
    origin: 'Cuisine Vietnamienne',
    country: 'Vietnam',
    ingredientsHint: 'Bouillon clair infusé à l’anis étoilé, cannelle, gingembre grillé et nouilles de riz',
    description: 'Soupe aromatique de Hanoï parfumée aux épices chaudes et herbes fraîches.',
  },
  {
    title: 'Ceviche',
    origin: 'Cuisine Péruvienne',
    country: 'Pérou',
    ingredientsHint: 'Poisson frais cru « cuit » au citron vert avec coriandre, piment et oignon rouge',
    description: 'Poisson frais mariné à vif dans le citron vert, piment doux, coriandre et oignon rouge.',
  },
  {
    title: 'Biryani',
    origin: 'Cuisine Indienne',
    country: 'Inde',
    ingredientsHint: 'Riz basmati parfumé en strates avec safran, cardamome et oignons caramélisés',
    description: 'Riz basmati royal infusé au safran, cardamome, oignons frits et herbes fraîches.',
  },
  {
    title: 'Paella',
    origin: 'Cuisine Espagnole',
    country: 'Espagne',
    ingredientsHint: 'Grande poêle plate, riz doré au safran et fond légèrement grillé (socarrat)',
    description: 'Riz doré au safran et socarrat croustillant préparé à la poêle large traditionnelle.',
  },
  {
    title: 'Gnocchi',
    origin: 'Cuisine Italienne',
    country: 'Italie',
    ingredientsHint: 'Petits coussins tendres de pomme de terre roulés à la fourchette avec beurre de sauge',
    description: 'Coussins fondants de pomme de terre sautés au beurre de sauge ou sauce tomate rôtie.',
  },
  {
    title: 'Risotto',
    origin: 'Cuisine Italienne',
    country: 'Italie',
    ingredientsHint: 'Riz rond nacré cuit louche après louche au bouillon chaud et parmesan',
    description: 'Riz crémeux cuit louche après louche au bouillon chaud et parmigiano affiné.',
  },
  {
    title: 'Focaccia',
    origin: 'Boulangerie Italienne',
    country: 'Italie',
    ingredientsHint: 'Mie ultra moelleuse à l’huile d’olive vierge, romarin frais et fleur de sel',
    description: 'Pain alvéolé à l’huile d’olive vierge, romarin frais et fleur de sel croquante.',
  },
  {
    title: 'Tiramisu',
    origin: 'Dessert Italien',
    country: 'Italie',
    ingredientsHint: 'Café espresso, crème onctueuse au mascarpone et voile de cacao amer',
    description: 'Biscuits imbibés d’espresso corsé, crème mascarpone aérienne et voile de cacao pur.',
  },
  {
    title: 'Carpaccio',
    origin: 'Cuisine Italienne',
    country: 'Italie',
    ingredientsHint: 'Tranches très fines arrosées d’huile d’olive, câpres, citron et copeaux de parmesan',
    description: 'Tranches fines nacrées relevées d’huile d’olive, câpres, roquette et copeaux de parmesan.',
  },
  {
    title: 'Bruschetta',
    origin: 'Antipasti Italien',
    country: 'Italie',
    ingredientsHint: 'Pain grillé frotté à l’ail frais, dés de tomates mûres et basilic',
    description: 'Tartine de pain grillé frottée à l’ail avec tomates mûres, basilic et huile fruitée.',
  },
  {
    title: 'Churros',
    origin: 'Douceur Ibérique',
    country: 'Espagne',
    ingredientsHint: 'Pâte cannelée frite bien dorée à tremper dans un chocolat chaud épais',
    description: 'Bâtonnets dorés et croustillants à tremper dans un chocolat chaud épais.',
  },
  {
    title: 'Pastel de Nata',
    origin: 'Pâtisserie Portugaise',
    country: 'Portugal',
    ingredientsHint: 'Pâte feuilletée ultra croustillante et crème caramélisée à la cannelle née à Belém',
    description: 'Tartelette dorée de Lisbonne à la crème onctueuse légèrement caramélisée au four vif.',
  },
  {
    title: 'Khachapuri',
    origin: 'Cuisine Géorgienne',
    country: 'Géorgie',
    ingredientsHint: 'Pain chaud en forme de barque garni de fromage fondant et d’un jaune d’œuf',
    description: 'Barque de pain doré fourrée au fromage filant, surmontée d’un jaune d’œuf fondant.',
  },
  {
    title: 'Moussaka',
    origin: 'Cuisine Grecque & Levantine',
    country: 'Grèce',
    ingredientsHint: 'Strates d’aubergines dorées, sauce mijotée aux épices douces et béchamel gratinée',
    description: 'Gratin méditerranéen fondant d’aubergines dorées et de béchamel dorée au four.',
  },
  {
    title: 'Baklava',
    origin: 'Pâtisserie Méditerranéenne',
    country: 'Turquie',
    ingredientsHint: 'Dizaines de feuilles de pâte filo ultra fines, pistaches concassées et sirop parfumé',
    description: 'Feuilletage croustillant aux pistaches ou noix parfumé au sirop de fleur d’oranger.',
  },
  {
    title: 'Quesadilla',
    origin: 'Cuisine Mexicaine',
    country: 'Mexique',
    ingredientsHint: 'Tortilla pliée et toastée garnie de fromage fondant et d’épices douces',
    description: 'Tortilla toastée garnie de fromage fondu, épices fumées et avocat frais.',
  },
  {
    title: 'Guacamole',
    origin: 'Cuisine Mexicaine',
    country: 'Mexique',
    ingredientsHint: 'Avocat écrasé au mortier de pierre (molcajete) avec citron vert, coriandre et jalapeno',
    description: 'Préparation fraîche née chez les Aztèques écrasée à la main au mortier volcanique.',
  },
  {
    title: 'Ratatouille',
    origin: 'Cuisine Provençale',
    country: 'France',
    ingredientsHint: 'Aubergines, courgettes, poivrons et tomates confits au thym et huile d’olive',
    description: 'Mijoté solaire de légumes d’été confits doucement au thym et à l’huile d’olive.',
  },
  {
    title: 'Bouillabaisse',
    origin: 'Tradition Marseillaise',
    country: 'France',
    ingredientsHint: 'Soupe de poissons de roche safranée servie avec croûtons aillés et rouille',
    description: 'Plat de pêcheurs marseillais relevé au safran, fenouil et rouille pimentée.',
  },
  {
    title: 'Falafel',
    origin: 'Cuisine Levantine',
    country: 'Liban',
    ingredientsHint: 'Boulettes croustillantes de pois chiches crus mixés aux herbes fraîches et cumin',
    description: 'Croquettes dorées et herbacées à cœur moelleux servies avec sauce tahini.',
  },
];
