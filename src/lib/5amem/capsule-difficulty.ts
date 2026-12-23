import type {
  CapsuleDifficultyLevel,
  CapsuleDifficultyState,
  CompletedCapsuleRecord,
  ExpressionLanguage,
} from '@/lib/5amem/capsule-types';
import { getCapsuleRecordKey, getRecordLanguage } from '@/lib/5amem/capsule-storage';

export const DEFAULT_CAPSULE_DIFFICULTY_LEVEL: CapsuleDifficultyLevel = 2;

export interface CapsuleDifficultySpec {
  level: CapsuleDifficultyLevel;
  labelFr: string;
  labelEn: string;
  cefrEn: string;
  frTierName: string;
  targetWordMin: number;
  targetWordMax: number;
  extraLetterCount: number;
}

const FR_SPECS: Record<CapsuleDifficultyLevel, CapsuleDifficultySpec> = {
  1: {
    level: 1,
    labelFr: 'Niveau 1 • Accessible',
    labelEn: 'Level 1 • Accessible',
    cefrEn: 'B1',
    frTierName: 'Français accessible et courant',
    targetWordMin: 5,
    targetWordMax: 7,
    extraLetterCount: 3,
  },
  2: {
    level: 2,
    labelFr: 'Niveau 2 • Standard',
    labelEn: 'Level 2 • Standard',
    cefrEn: 'B1-B2',
    frTierName: 'Français cultivé standard',
    targetWordMin: 6,
    targetWordMax: 10,
    extraLetterCount: 5,
  },
  3: {
    level: 3,
    labelFr: 'Niveau 3 • Soutenu',
    labelEn: 'Level 3 • Soutenu',
    cefrEn: 'B2-C1',
    frTierName: 'Français soutenu et nuancé',
    targetWordMin: 7,
    targetWordMax: 11,
    extraLetterCount: 5,
  },
  4: {
    level: 4,
    labelFr: 'Niveau 4 • Érudit',
    labelEn: 'Level 4 • Expert',
    cefrEn: 'C1-C2',
    frTierName: 'Français littéraire et érudit',
    targetWordMin: 8,
    targetWordMax: 12,
    extraLetterCount: 6,
  },
};

const EN_SPECS: Record<CapsuleDifficultyLevel, CapsuleDifficultySpec> = {
  1: {
    level: 1,
    labelFr: 'Niveau 1 • B1 Accessible',
    labelEn: 'Level 1 • Accessible B1',
    cefrEn: 'B1',
    frTierName: 'Anglais naturel utile B1 (ni enfantin ni basique)',
    targetWordMin: 4,
    targetWordMax: 6,
    extraLetterCount: 2,
  },
  2: {
    level: 2,
    labelFr: 'Niveau 2 • B1+–B2 Standard',
    labelEn: 'Level 2 • Standard B1+-B2',
    cefrEn: 'B1+-B2',
    frTierName: 'Anglais idiomatique utile B1+-B2',
    targetWordMin: 5,
    targetWordMax: 8,
    extraLetterCount: 3,
  },
  3: {
    level: 3,
    labelFr: 'Niveau 3 • B2–C1 Soutenu',
    labelEn: 'Level 3 • Rich B2-C1',
    cefrEn: 'B2-C1',
    frTierName: 'Anglais nuancé et expressif B2-C1',
    targetWordMin: 6,
    targetWordMax: 10,
    extraLetterCount: 4,
  },
  4: {
    level: 4,
    labelFr: 'Niveau 4 • C1–C2 Avancé',
    labelEn: 'Level 4 • Advanced C1-C2',
    cefrEn: 'C1-C2',
    frTierName: 'Anglais idiomatique avancé C1-C2',
    targetWordMin: 7,
    targetWordMax: 12,
    extraLetterCount: 5,
  },
};

export function clampCapsuleDifficultyLevel(level?: number | null): CapsuleDifficultyLevel {
  if (!Number.isFinite(level)) return DEFAULT_CAPSULE_DIFFICULTY_LEVEL;
  const rounded = Math.round(Number(level));
  if (rounded <= 1) return 1;
  if (rounded === 2) return 2;
  if (rounded === 3) return 3;
  return 4;
}

/**
 * Règle d'évolution de difficulté par langue :
 * - note > 18  -> niveau + 1 (max 4, plus difficile)
 * - 15 <= note <= 18 -> niveau conservé à l'identique
 * - note < 15  -> niveau - 1 (min 1, plus facile)
 */
export function computeNextDifficultyLevel(
  currentLevel: CapsuleDifficultyLevel,
  score: number
): CapsuleDifficultyLevel {
  const safeLevel = clampCapsuleDifficultyLevel(currentLevel);
  if (!Number.isFinite(score)) return safeLevel;
  if (score > 18) {
    return clampCapsuleDifficultyLevel(safeLevel + 1);
  }
  if (score < 15) {
    return clampCapsuleDifficultyLevel(safeLevel - 1);
  }
  return safeLevel;
}

export function getCapsuleDifficultySpec(
  level: CapsuleDifficultyLevel = DEFAULT_CAPSULE_DIFFICULTY_LEVEL,
  language: ExpressionLanguage = 'fr'
): CapsuleDifficultySpec {
  const safeLevel = clampCapsuleDifficultyLevel(level);
  return language === 'en' ? EN_SPECS[safeLevel] : FR_SPECS[safeLevel];
}

/**
 * Détermine le niveau actuel de chaque langue (FR et EN indépendamment)
 * en rejouant chronologiquement l'historique des capsules notées.
 */
export function deriveCapsuleDifficultyState(
  completedCapsules: CompletedCapsuleRecord[] = []
): CapsuleDifficultyState {
  const state: CapsuleDifficultyState = {
    fr: { level: DEFAULT_CAPSULE_DIFFICULTY_LEVEL },
    en: { level: DEFAULT_CAPSULE_DIFFICULTY_LEVEL },
  };

  if (!Array.isArray(completedCapsules) || completedCapsules.length === 0) {
    return state;
  }

  const gradedSorted = completedCapsules
    .filter(
      (c) =>
        Boolean(c) &&
        c.schoolGrade !== undefined &&
        c.schoolGrade !== null &&
        typeof c.schoolGrade.score === 'number' &&
        Number.isFinite(c.schoolGrade.score)
    )
    .sort((a, b) => {
      const timeA = Number(a.completedAt) || 0;
      const timeB = Number(b.completedAt) || 0;
      if (timeA !== timeB) return timeA - timeB;
      return String(a.date || '').localeCompare(String(b.date || ''));
    });

  for (const record of gradedSorted) {
    const lang: ExpressionLanguage = getRecordLanguage(record);
    const key = getCapsuleRecordKey(record);
    if (state[lang].lastCapsuleKey === key) continue;
    const score = record.schoolGrade!.score;
    state[lang] = {
      level: computeNextDifficultyLevel(state[lang].level, score),
      lastScore: score,
      lastCapsuleKey: key,
    };
  }

  return state;
}

export function getDifficultyLevelForLanguage(
  completedCapsules: CompletedCapsuleRecord[] = [],
  language: ExpressionLanguage
): CapsuleDifficultyLevel {
  return deriveCapsuleDifficultyState(completedCapsules)[language].level;
}

export function describeDifficultyTransitionForScore(
  score: number,
  language: ExpressionLanguage
): {
  delta: -1 | 0 | 1;
  messageFr: string;
  messageEn: string;
} {
  const langLabel = language === 'en' ? 'English' : 'Français';
  if (score > 18) {
    return {
      delta: 1,
      messageFr: `Note > 18 : la prochaine capsule ${langLabel} sera plus difficile.`,
      messageEn: 'Score > 18: next English capsule will step up in difficulty.',
    };
  }
  if (score < 15) {
    return {
      delta: -1,
      messageFr: `Note < 15 : la prochaine capsule ${langLabel} sera plus accessible.`,
      messageEn: 'Score < 15: next English capsule will be gentler.',
    };
  }
  return {
    delta: 0,
    messageFr: `Entre 15 et 18 : niveau ${langLabel} maintenu pour la prochaine fois.`,
    messageEn: 'Between 15 and 18: keeping the same English difficulty level.',
  };
}
