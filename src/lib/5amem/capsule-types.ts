export type ExpressionLanguage = 'fr' | 'en';

export interface DailyExpression {
  expression: string;
  /** Forme exacte conjuguée/accordée qui s'insère dans la réplique B (sinon = expression) */
  dialogueTarget?: string;
  language: ExpressionLanguage;
  pronunciation?: string;
  meaningFR: string;
  meaningEN?: string;
  equivalentFR?: string;
  equivalentEN?: string;
  categoryLabel: string;
  /** 1 à 2 fausses expressions accordées/conjuguées exactement pour la même phrase */
  distractorExpressions?: string[];
  /** 2 fausses significations plausibles pour la variante "Sens caché" */
  meaningDistractors?: string[];
  howToUse: {
    context: string;
    dialogue: {
      speakerA: { name: string; text: string };
      speakerB: {
        name: string;
        /** Texte complet avec l'expression */
        text: string;
        /** Partie avant le trou (optionnel, générée automatiquement sinon) */
        beforeBlank?: string;
        /** Partie après le trou (optionnel) */
        afterBlank?: string;
      };
    };
    tip?: string;
  };
}

export interface DailyRareWord {
  word: string;
  phonetic?: string;
  grammaticalType: string; // 'nom masculin', 'adjectif', etc.
  definition: string;
  etymology?: string;
  usageExample: string;
  whyItsCool: string;
  /** Traduction courte en français pour l'aide optionnelle en mode anglais */
  meaningFR?: string;
  /** 2 mots leurres de même nature grammaticale pour la variante "Deviner le mot" */
  distractorWords?: string[];
  /** Question rapide d'intuition au recto de la carte 3D (ex: "Plutôt positif, critique ou neutre ?") */
  nuanceQuestion?: {
    prompt: string;
    choices: string[];
    correctIndex: number;
  };
}

export type BrainGymChallengeType = 'intrus' | 'deduction' | 'paradoxe' | 'order';

export interface DailyBrainGym {
  title: string;
  challengeType: BrainGymChallengeType;
  /** Mode visuel: 'grid' (grille 2x2 A/B/C/D) ou 'order' (classer 1->2->3->4) */
  mechanic?: 'grid' | 'order';
  /** Icônes/émojis ou petits tags visuels associés aux options */
  optionBadges?: string[];
  prompt: string;
  options: string[];
  /** Pour 'grid': index de la bonne réponse */
  correctIndex: number;
  /** Pour 'order': indices dans l'ordre logique attendu (ex: [2, 0, 3, 1]) */
  correctOrder?: number[];
  explanation: string;
}

export interface SwipeCardItem {
  statement: string;
  isTrue: boolean;
  feedback: string;
}

export interface DailyFlashQuiz {
  /** Cartes à swiper Vrai / Piège */
  swipeCards?: SwipeCardItem[];
  /** Fallback classique si jamais absent */
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DailyScrabbleClimax {
  storyTitle: string;
  /** Mise en contexte (époque, lieu, enjeu et lien avec le thème du jour) */
  storyContext?: string;
  /** Terme Wikipédia pour récupérer une vraie vignette d'archive compacte */
  wikiSearchTerm?: string;
  /** URL image dynamique (Wikipédia ou fallback local) */
  imageUrl?: string;
  /** Crédit ou légende très courte sous l'image */
  imageCaption?: string;
  /** Lien vers l'article complet (ex: Wikipédia) pour continuer l'histoire */
  storyUrl?: string;
  storyText: string; // Récit court et percutant s'arrêtant au mot manquant
  mysteryClue: string; // Indice pour guider le joueur
  secondaryClue?: string; // 2e explication alternative pour le 2e indice
  wordExplanation?: string; // Explication du mot cible révélée au clic après résolution
  targetWord: string; // Mot en MAJUSCULES sans accents à reconstituer
  extraLetters: string[]; // 2 à 3 lettres distractrices
  storyResolution: string; // Conclusion triomphale révélée après victoire
}

export type CapsuleSpecialKind =
  | 'cine_climax'
  | 'serie_climax'
  | 'user_dish'
  | 'general_dish'
  | 'movie_dish'
  | 'visited_country';

export interface CapsuleSpecialBadge {
  kind: CapsuleSpecialKind;
  label: string;
  highlight?: string;
  sublabel?: string;
  hidden?: boolean;
}

export interface SpecialCapsuleContext {
  kind: CapsuleSpecialKind;
  capsuleNumber: number;
  movieTitle?: string;
  seriesTitle?: string;
  dishName?: string;
  placeName?: string;
  countryName?: string;
  seenMoviesToExclude?: string[];
  usedItemsToExclude?: string[];
}

export type CapsuleUniverse =
  | 'country_culture'
  | 'remarkable_figure'
  | 'true_fact'
  | 'science_invention'
  | 'arts_culture'
  | 'psychology_strategy';

export interface ExpressionReviewBlankSegment {
  blankIndex: number;
  textBefore: string;
  expectedPhrase: string;
  insertedForm: string;
  meaning: string;
}

export interface DailyExpressionReview {
  capsuleNumber: number;
  language: ExpressionLanguage;
  storyTitle: string;
  storyContext?: string;
  segments: ExpressionReviewBlankSegment[];
  endingText: string;
  targetPhrases: string[];
  distractorPhrases: string[];
  recapNote?: string;
}

export type WordRecallMode =
  | 'place_in_context'
  | 'find_definition'
  | 'find_word_from_definition';

export interface WordRecallBlankSegment {
  blankIndex: number;
  textBefore: string;
  expectedWord: string;
  insertedForm: string;
  definition: string;
}

export interface DailyWordRecall {
  mode: WordRecallMode;
  language: ExpressionLanguage;
  title: string;
  intro?: string;
  /** Mode 'place_in_context' */
  segments?: WordRecallBlankSegment[];
  endingText?: string;
  targetWords?: string[];
  distractorWords?: string[];
  /** Modes 'find_definition' & 'find_word_from_definition' */
  focusWord?: string;
  focusDefinition?: string;
  sourceTheme?: string;
  sourceDate?: string;
  prompt?: string;
  choices?: string[];
  correctIndex?: number;
  explanation?: string;
}

export interface DailyCapsule {
  id: string; // 'YYYY-MM-DD-fr' | 'YYYY-MM-DD-en'
  date: string; // 'YYYY-MM-DD'
  language: ExpressionLanguage;
  universe?: CapsuleUniverse;
  theme: string;
  tagline: string;
  heroSearchTerm?: string;
  heroImageUrl?: string;
  stepImages?: {
    step1?: string;
    step2?: string;
    step3?: string;
    step4?: string;
  };
  specialBadge?: CapsuleSpecialBadge;
  expression: DailyExpression;
  /** Activé toutes les 10 capsules dans une langue : remplace l'étape 1 par une histoire continue à trous (Format B) */
  expressionReview?: DailyExpressionReview;
  /** Nouveau jeu unique par capsule : réactiver un ou plusieurs anciens mots appris (hors capsule révision #10) */
  wordRecall?: DailyWordRecall;
  rareWord: DailyRareWord;
  brainGym: DailyBrainGym;
  flashQuiz: DailyFlashQuiz;
  climax: DailyScrabbleClimax;
}

export type ReserveChallengeKind = 'movie' | 'series' | 'documentary' | 'dish' | 'actor';

export interface RevealedCapsuleRewardSummary {
  kind: ReserveChallengeKind;
  title: string;
  subtitle?: string;
  countryOrOrigin?: string;
  country?: string;
  visitedCountryWink?: string;
  recommendedWorkTitle?: string;
  recommendedWorkKind?: 'movie' | 'series';
  capsuleRelation?: string;
  posterUrl?: string | null;
  rating?: number;
}

export interface ReserveBridgeContext {
  kind: ReserveChallengeKind;
  country?: string;
  countryOrOrigin?: string;
  isVisitedCountry?: boolean;
  /** Genre ciné ou origine culinaire sans spoiler le titre exact */
  genreOrOrigin?: string;
  /** Indice thématique masqué (sans le titre) pour ancrer réellement les jeux de la capsule dans le sujet */
  clueEssence?: string;
}

export interface CompletedCapsuleRecord {
  date: string; // 'YYYY-MM-DD'
  completedAt: number; // timestamp
  language?: ExpressionLanguage;
  theme: string;
  tagline?: string; // Quote courte affichée sous le titre de la capsule
  rareWord: {
    word: string;
    definition: string;
  };
  expression: {
    phrase: string;
    meaning: string;
    lang: ExpressionLanguage;
  };
  scrabbleWord: string;
  quizSuccess: boolean;
  streak: number;
  comboScore?: number;
  storyTitle?: string;
  storyUrl?: string;
  isBonus?: boolean;
  isExpressionReview?: boolean;
  specialKind?: CapsuleSpecialKind;
  specialReference?: string;
  revealedReward?: RevealedCapsuleRewardSummary;
}

export interface ReserveChallengeItem {
  id: string;
  kind: ReserveChallengeKind;
  title: string;
  normalizedWord: string;
  requiredCapsules: 6 | 7 | 8;
  subtitle?: string;
  description: string;
  actionPrompt: string;
  hints?: string[];
  rating?: number;
  year?: number | null;
  posterUrl?: string | null;
  countryOrOrigin?: string;
  country?: string;
  recommendedWorkTitle?: string;
  recommendedWorkKind?: 'movie' | 'series';
  recommendedWorkSubtitle?: string;
  capsuleRelation?: string;
  visitedCountryWink?: string;
}

export interface UnlockedReserveReward extends ReserveChallengeItem {
  unlockedAt: number;
  capsulesSpent: number;
  assembledByUser?: boolean;
  addedToWatchlist?: boolean;
}

export interface LetterReserveState {
  letterBank: string[];
  capsulesInCycle: number;
  currentTarget: ReserveChallengeItem | null;
  pendingReward: UnlockedReserveReward | null;
  completedHistory: UnlockedReserveReward[];
  processedCapsuleIds?: string[];
  updatedAt: number;
}

export type Step1Variant = 'fill_blank' | 'decode_situation' | 'word_order';
export type Step2Variant = 'guess_nuance' | 'guess_word_from_clue' | 'missing_letters';
export type Step3Variant = 'classic' | 'reverse_eliminate' | 'fifty_fifty_hint';
export type Step4Variant = 'swipe_cards' | 'dossier_verdict' | 'rapid_mcq';
export type Step5Variant =
  | 'classic_scrabble'
  | 'prefilled_slots'
  | 'vowels_locked'
  | 'letter_blocks';

export interface CapsuleSessionVariants {
  step1: Step1Variant;
  step2: Step2Variant;
  step3: Step3Variant;
  step4: Step4Variant;
  step5: Step5Variant;
  /** Ordre surprise des premiers mini-jeux avant le Climax (5) */
  stepOrder?: number[];
  /** Mode diversifié du jeu Rappel de mots appris (un seul par capsule) */
  wordRecallMode?: WordRecallMode;
}
