import type {
  CapsuleSchoolGrade,
  CompletedCapsuleRecord,
  ExpressionLanguage,
} from '@/lib/5amem/capsule-types';

export interface CapsuleGradingInput {
  language: ExpressionLanguage;
  step1FirstTry: boolean;
  /** Nombre total de tentatives incorrectes à l'étape 1 (expression / révision 10e capsule) */
  step1Mistakes?: number;
  step2FirstTry: boolean;
  /** Nombre total de tentatives incorrectes / lettres erronées / retournement direct à l'étape 2 */
  step2Mistakes?: number;
  step3FirstTry: boolean;
  /** Nombre d'erreurs sur une séquence logique complète (pénalité progressive : -0,5, -1, -2, -3...) */
  step3OrderMistakes?: number;
  /** Nombre d'erreurs en mode Élimination ou grille BrainGym */
  step3Mistakes?: number;
  /** True si l'utilisateur a activé l'indice 50/50 à l'étape 3 (−0,5 pt) */
  step3FiftyFiftyUsed?: boolean;
  step4CorrectCount: number;
  step4TotalCount: number;
  hasWordRecall: boolean;
  step6FirstTry?: boolean;
  /** Nombre total de tentatives incorrectes dans le jeu Rappel de mots (étape 6) */
  step6Mistakes?: number;
  scrabbleHintsUsed?: number;
  scrabbleWrongAttempts?: number;
  scrabbleRevealedSolution?: boolean;
}

/**
 * Pénalité marginale appliquée lors de la N-ième erreur de séquence logique :
 * 1re erreur : 0.5 pt, 2e : 1 pt, 3e : 2 pts, 4e : 3 pts, 5e+ : 4 pts.
 */
export function getOrderPenaltyForNthMistake(nthMistake: number): number {
  if (!Number.isFinite(nthMistake) || nthMistake <= 0) return 0;
  const n = Math.floor(nthMistake);
  if (n === 1) return 0.5;
  if (n === 2) return 1;
  if (n === 3) return 2;
  if (n === 4) return 3;
  return 4;
}

/**
 * Pénalité cumulée pour `mistakeCount` erreurs en mode Séquence Logique
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 3.5, 4 -> 6.5, plafonnée à 8 pts).
 */
export function computeOrderSequencePenalty(mistakeCount: number): number {
  if (!Number.isFinite(mistakeCount) || mistakeCount <= 0) return 0;
  const count = Math.floor(mistakeCount);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getOrderPenaltyForNthMistake(i);
    if (total >= 8) return 8;
  }
  return Math.min(8, Math.round(total * 2) / 2);
}

/**
 * Pénalité marginale appliquée lors du N-ième indice (hint) dans le puzzle final Scrabble :
 * 1er indice : 0.5 pt, 2e indice : 1 pt (cumul 1.5), 3e+ : 0.5 pt chacun (plafond 3 pts).
 */
export function getScrabbleHintPenaltyForNthHint(nthHint: number): number {
  if (!Number.isFinite(nthHint) || nthHint <= 0) return 0;
  const n = Math.floor(nthHint);
  if (n === 1) return 0.5;
  if (n === 2) return 1;
  return 0.5;
}

/**
 * Pénalité cumulée pour `hintsUsed` indices utilisés au puzzle final Scrabble
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 2.0, 4 -> 2.5, 5+ -> 3.0).
 */
export function computeScrabbleHintPenalty(hintsUsed: number): number {
  if (!Number.isFinite(hintsUsed) || hintsUsed <= 0) return 0;
  const count = Math.floor(hintsUsed);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getScrabbleHintPenaltyForNthHint(i);
    if (total >= 3) return 3;
  }
  return Math.min(3, Math.round(total * 2) / 2);
}

/**
 * Pénalité marginale appliquée lors de la N-ième tentative complète erronée au Scrabble final :
 * 1re erreur : 0.5 pt, 2e et suivantes : 1 pt chacune (plafond 5 pts).
 */
export function getScrabbleWrongAttemptPenaltyForNthMistake(nthMistake: number): number {
  if (!Number.isFinite(nthMistake) || nthMistake <= 0) return 0;
  const n = Math.floor(nthMistake);
  if (n === 1) return 0.5;
  return 1;
}

/**
 * Pénalité cumulée pour `wrongAttempts` mots complets soumis incorrects au Scrabble final
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 2.5, 4 -> 3.5, 5 -> 4.5, 6+ -> 5.0).
 */
export function computeScrabbleWrongAttemptPenalty(wrongAttempts: number): number {
  if (!Number.isFinite(wrongAttempts) || wrongAttempts <= 0) return 0;
  const count = Math.floor(wrongAttempts);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getScrabbleWrongAttemptPenaltyForNthMistake(i);
    if (total >= 5) return 5;
  }
  return Math.min(5, Math.round(total * 2) / 2);
}

export function getGradeMentionAndAppreciation(
  score: number,
  language: ExpressionLanguage
): { mention: string; appreciation: string } {
  const isEn = language === 'en';
  if (score === 20) {
    return {
      mention: isEn ? 'Flawless' : 'Félicitations',
      appreciation: isEn
        ? 'Outstanding work! Not a single slip.'
        : 'Copie parfaite ! Zéro faute du début à la fin.',
    };
  }
  if (score >= 18) {
    return {
      mention: isEn ? 'Excellent' : 'Félicitations',
      appreciation: isEn
        ? 'Excellent work! Sharp mind & fluency.'
        : 'Excellent travail ! Belle rigueur et intuition.',
    };
  }
  if (score >= 16) {
    return {
      mention: isEn ? 'Very Good' : 'Très Bien',
      appreciation: isEn
        ? 'Very good grasp, keep this pace!'
        : 'Très bien ! Ensemble solide et maîtrisé.',
    };
  }
  if (score >= 14) {
    return {
      mention: isEn ? 'Good' : 'Bien',
      appreciation: isEn
        ? 'Good effort — steady progress.'
        : 'Bien ! Travail sérieux et régulier.',
    };
  }
  if (score >= 12) {
    return {
      mention: isEn ? 'Fair' : 'Assez Bien',
      appreciation: isEn
        ? 'Solid attempt, watch the subtle traps.'
        : 'Assez bien ! Attention aux petits pièges.',
    };
  }
  return {
    mention: isEn ? 'Keep Going' : 'Encouragements',
    appreciation: isEn
      ? 'Keep practicing, next one will shine!'
      : 'Peut mieux faire, persévère au prochain essai !',
  };
}

/**
 * Calcule une note scolaire authentique sur 20 (par demi-points, comme au lycée)
 * propre à la session jouée (Français ou English).
 */
export function computeCapsuleSchoolGrade(input: CapsuleGradingInput): CapsuleSchoolGrade {
  const {
    language,
    step1FirstTry,
    step1Mistakes,
    step2FirstTry,
    step2Mistakes,
    step3FirstTry,
    step3OrderMistakes,
    step3Mistakes,
    step3FiftyFiftyUsed = false,
    step4CorrectCount,
    step4TotalCount,
    hasWordRecall,
    step6FirstTry = true,
    step6Mistakes,
    scrabbleHintsUsed = 0,
    scrabbleWrongAttempts = 0,
    scrabbleRevealedSolution = false,
  } = input;

  let deduction = 0;

  // Étape 1 : chaque tentative erronée retire 1 pt (1re) puis 0,75/1 pt cumulé exact (1 pt par erreur)
  const effectiveStep1Mistakes =
    typeof step1Mistakes === 'number' && step1Mistakes > 0
      ? Math.floor(step1Mistakes)
      : !step1FirstTry
        ? 1
        : 0;
  if (effectiveStep1Mistakes > 0) {
    deduction += effectiveStep1Mistakes * 1;
  }

  // Étape 2 : chaque lettre/choix erroné ou retournement direct sans répondre retire 1 pt
  const effectiveStep2Mistakes =
    typeof step2Mistakes === 'number' && step2Mistakes > 0
      ? Math.floor(step2Mistakes)
      : !step2FirstTry
        ? 1
        : 0;
  if (effectiveStep2Mistakes > 0) {
    deduction += effectiveStep2Mistakes * 1;
  }

  // Étape 3 : séquence logique (pénalité progressive) OU élimination/grille (1 pt par erreur) + indice 50/50 (−0,5 pt)
  if (typeof step3OrderMistakes === 'number' && step3OrderMistakes > 0) {
    deduction += computeOrderSequencePenalty(step3OrderMistakes);
  } else if (typeof step3Mistakes === 'number' && step3Mistakes > 0) {
    deduction += Math.floor(step3Mistakes) * 1;
  } else if (!step3FirstTry) {
    deduction += 1;
  }
  if (step3FiftyFiftyUsed) {
    deduction += 0.5;
  }

  // Étape 6 (Rappel de mots) : chaque tentative incorrecte retire 1 pt
  if (hasWordRecall) {
    const effectiveStep6Mistakes =
      typeof step6Mistakes === 'number' && step6Mistakes > 0
        ? Math.floor(step6Mistakes)
        : !step6FirstTry
          ? 1
          : 0;
    if (effectiveStep6Mistakes > 0) {
      deduction += effectiveStep6Mistakes * 1;
    }
  }

  // Étape 4 (Swipe / Mythes / Dossiers) : chaque carte erronée retire 1 pt
  const wrongCards = Math.max(0, (step4TotalCount || 0) - (step4CorrectCount || 0));
  deduction += wrongCards * 1;

  // Étape 5 (Scrabble climax) : chaque indice et chaque tentative complète incorrecte sont pénalisés
  const hintPenalty = computeScrabbleHintPenalty(scrabbleHintsUsed);
  const wrongAttemptPenalty = computeScrabbleWrongAttemptPenalty(scrabbleWrongAttempts);
  if (scrabbleRevealedSolution) {
    deduction += Math.max(3.5, hintPenalty) + wrongAttemptPenalty;
  } else {
    deduction += hintPenalty + wrongAttemptPenalty;
  }

  const rawScore = Math.max(0, Math.min(20, 20 - deduction));
  const roundedScore = Math.round(rawScore * 2) / 2;
  const { mention, appreciation } = getGradeMentionAndAppreciation(roundedScore, language);

  return {
    score: roundedScore,
    outOf: 20,
    mention,
    appreciation,
  };
}

export interface LanguageGradeSummary {
  language: ExpressionLanguage;
  count: number;
  average: number;
  best: number;
  mention: string;
  appreciation: string;
}

export interface MonthlyGradeCertificate {
  monthIndex: number; // 0 to 11
  year: number;
  fr: LanguageGradeSummary | null;
  en: LanguageGradeSummary | null;
  totalGraded: number;
}

/**
 * Calcule le bulletin / attestation mensuelle des notes moyennes par langue (FR et EN séparément).
 */
export function computeMonthlyGradeCertificate(
  capsules: CompletedCapsuleRecord[],
  year: number,
  monthIndex: number
): MonthlyGradeCertificate {
  const buckets: Record<ExpressionLanguage, number[]> = { fr: [], en: [] };

  for (const c of Array.isArray(capsules) ? capsules : []) {
    if (!c?.date || !c.schoolGrade || typeof c.schoolGrade.score !== 'number') continue;
    if (!Number.isFinite(c.schoolGrade.score)) continue;
    const parts = c.date.split('-');
    if (parts.length !== 3) continue;
    const rYear = parseInt(parts[0], 10);
    const rMonth = parseInt(parts[1], 10) - 1;
    if (rYear !== year || rMonth !== monthIndex) continue;

    const lang: ExpressionLanguage = c.language || c.expression?.lang || 'fr';
    buckets[lang === 'en' ? 'en' : 'fr'].push(c.schoolGrade.score);
  }

  const buildSummary = (lang: ExpressionLanguage): LanguageGradeSummary | null => {
    const scores = buckets[lang];
    if (scores.length === 0) return null;
    const sum = scores.reduce((acc, s) => acc + s, 0);
    const average = Math.round((sum / scores.length) * 10) / 10;
    const best = Math.max(...scores);
    const { mention, appreciation } = getGradeMentionAndAppreciation(average, lang);
    return {
      language: lang,
      count: scores.length,
      average,
      best,
      mention,
      appreciation,
    };
  };

  const fr = buildSummary('fr');
  const en = buildSummary('en');

  return {
    monthIndex,
    year,
    fr,
    en,
    totalGraded: buckets.fr.length + buckets.en.length,
  };
}

export function formatSchoolGradeScore(score: number, language: ExpressionLanguage = 'fr'): string {
  const formatted = Number.isInteger(score) ? String(score) : score.toFixed(1);
  return language === 'en' ? formatted : formatted.replace('.', ',');
}
