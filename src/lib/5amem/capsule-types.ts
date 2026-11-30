export type ExpressionLanguage = 'fr' | 'en';

export interface DailyExpression {
  expression: string;
  language: ExpressionLanguage;
  pronunciation?: string;
  meaningFR: string;
  meaningEN?: string;
  equivalentFR?: string;
  equivalentEN?: string;
  categoryLabel: string;
  howToUse: {
    context: string;
    dialogue: {
      speakerA: { name: string; text: string };
      speakerB: { name: string; text: string };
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
  whyItsCool: string; // Pourquoi ce mot est élégant ou marquant
}

export interface DailyBrainGym {
  title: string;
  challengeType: 'intrus' | 'deduction' | 'paradoxe';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DailyFlashQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DailyScrabbleClimax {
  storyTitle: string;
  storyText: string; // Récit immersif qui s'arrête au moment clé
  mysteryClue: string; // Indice pour guider le joueur
  targetWord: string; // Mot en MAJUSCULES sans accents à reconstituer
  extraLetters: string[]; // 2 à 3 lettres distractrices
  storyResolution: string; // Conclusion triomphale révélée après victoire
}

export interface DailyCapsule {
  id: string; // 'YYYY-MM-DD'
  date: string; // 'YYYY-MM-DD'
  theme: string;
  tagline: string;
  expression: DailyExpression;
  rareWord: DailyRareWord;
  brainGym: DailyBrainGym;
  flashQuiz: DailyFlashQuiz;
  climax: DailyScrabbleClimax;
}

export interface CompletedCapsuleRecord {
  date: string; // 'YYYY-MM-DD'
  completedAt: number; // timestamp
  theme: string;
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
}
