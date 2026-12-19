import type { CapsuleSchoolGrade, ExpressionLanguage } from '@/lib/5amem/capsule-types';

export interface CapsuleGradingInput {
  language: ExpressionLanguage;
  step1FirstTry: boolean;
  step2FirstTry: boolean;
  step3FirstTry: boolean;
  /** Nombre d'erreurs sur une séquence logique complète (pénalité progressive : -0,5, -1, -2, -3...) */
  step3OrderMistakes?: number;
  step4CorrectCount: number;
  step4TotalCount: number;
  hasWordRecall: boolean;
  step6FirstTry?: boolean;
  scrabbleHintsUsed?: number;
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
 * Calcule une note scolaire authentique sur 20 (par demi-points, comme au lycée)
 * propre à la session jouée (Français ou English).
 */
export function computeCapsuleSchoolGrade(input: CapsuleGradingInput): CapsuleSchoolGrade {
  const {
    language,
    step1FirstTry,
    step2FirstTry,
    step3FirstTry,
    step3OrderMistakes,
    step4CorrectCount,
    step4TotalCount,
    hasWordRecall,
    step6FirstTry = true,
    scrabbleHintsUsed = 0,
    scrabbleRevealedSolution = false,
  } = input;

  let deduction = 0;

  if (!step1FirstTry) deduction += 1;
  if (!step2FirstTry) deduction += 1;
  if (typeof step3OrderMistakes === 'number' && step3OrderMistakes > 0) {
    deduction += computeOrderSequencePenalty(step3OrderMistakes);
  } else if (!step3FirstTry) {
    deduction += 1;
  }
  if (hasWordRecall && !step6FirstTry) deduction += 1;

  const wrongCards = Math.max(0, (step4TotalCount || 0) - (step4CorrectCount || 0));
  deduction += Math.min(3, wrongCards * 1);

  if (scrabbleRevealedSolution) {
    deduction += 3.5;
  } else if (scrabbleHintsUsed >= 2) {
    deduction += 1.5;
  } else if (scrabbleHintsUsed === 1) {
    deduction += 0.5;
  }

  const rawScore = Math.max(8, Math.min(20, 20 - deduction));
  const roundedScore = Math.round(rawScore * 2) / 2;

  const isEn = language === 'en';

  if (roundedScore === 20) {
    return {
      score: roundedScore,
      outOf: 20,
      mention: isEn ? 'Flawless' : 'Félicitations',
      appreciation: isEn
        ? 'Outstanding work! Not a single slip.'
        : 'Copie parfaite ! Zéro faute du début à la fin.',
    };
  }
  if (roundedScore >= 18) {
    return {
      score: roundedScore,
      outOf: 20,
      mention: isEn ? 'Excellent' : 'Félicitations',
      appreciation: isEn
        ? 'Excellent work! Sharp mind & fluency.'
        : 'Excellent travail ! Belle rigueur et intuition.',
    };
  }
  if (roundedScore >= 16) {
    return {
      score: roundedScore,
      outOf: 20,
      mention: isEn ? 'Very Good' : 'Très Bien',
      appreciation: isEn
        ? 'Very good grasp, keep this pace!'
        : 'Très bien ! Ensemble solide et maîtrisé.',
    };
  }
  if (roundedScore >= 14) {
    return {
      score: roundedScore,
      outOf: 20,
      mention: isEn ? 'Good' : 'Bien',
      appreciation: isEn
        ? 'Good effort — steady progress.'
        : 'Bien ! Travail sérieux et régulier.',
    };
  }
  if (roundedScore >= 12) {
    return {
      score: roundedScore,
      outOf: 20,
      mention: isEn ? 'Fair' : 'Assez Bien',
      appreciation: isEn
        ? 'Solid attempt, watch the subtle traps.'
        : 'Assez bien ! Attention aux petits pièges.',
    };
  }
  return {
    score: roundedScore,
    outOf: 20,
    mention: isEn ? 'Keep Going' : 'Encouragements',
    appreciation: isEn
      ? 'Keep practicing, next one will shine!'
      : 'Peut mieux faire, persévère au prochain essai !',
  };
}

export function formatSchoolGradeScore(score: number, language: ExpressionLanguage = 'fr'): string {
  const formatted = Number.isInteger(score) ? String(score) : score.toFixed(1);
  return language === 'en' ? formatted : formatted.replace('.', ',');
}
