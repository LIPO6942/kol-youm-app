import type {
  CapsuleSessionVariants,
  ExpressionLanguage,
  Step1Variant,
  Step2Variant,
  Step3Variant,
  Step4Variant,
  Step5Variant,
  WordRecallMode,
} from '@/lib/5amem/capsule-types';

const LAST_VARIANTS_KEY = 'kolyoum_5amem_last_session_variants_v4';

const STEP1_OPTIONS: Step1Variant[] = ['fill_blank', 'decode_situation', 'word_order'];
const STEP2_OPTIONS: Step2Variant[] = ['guess_nuance', 'guess_word_from_clue', 'missing_letters'];
const STEP3_OPTIONS: Step3Variant[] = ['classic', 'reverse_eliminate', 'fifty_fifty_hint'];
const STEP4_OPTIONS: Step4Variant[] = ['swipe_cards', 'dossier_verdict', 'rapid_mcq'];
const STEP5_OPTIONS: Step5Variant[] = [
  'classic_scrabble',
  'prefilled_slots',
  'vowels_locked',
  'letter_blocks',
];
const WORD_RECALL_MODES: WordRecallMode[] = [
  'place_in_context',
  'find_definition',
  'find_word_from_definition',
];

export const HERO_LOCAL_POOL = [
  '/images/5amem/hero-atlas-night.jpg',
  '/images/5amem/hero-library-mystery.jpg',
  '/images/5amem/hero-medina-horizon.jpg',
  '/images/5amem/step-world-mosaic.jpg',
  '/images/5amem/step-clockwork-mind.jpg',
  '/images/5amem/step-curiosity-desk.jpg',
  '/images/5amem/capsule-hero.jpg',
  '/images/5amem/anecdote-fallback.jpg',
  '/images/5amem/trivia.png',
  '/images/5amem/talla3.png',
  '/images/5amem/daily_quiz.png',
];

export const STEP_BANNER_POOL = [
  '/images/5amem/step-curiosity-desk.jpg',
  '/images/5amem/step-clockwork-mind.jpg',
  '/images/5amem/step-world-mosaic.jpg',
  '/images/5amem/hero-atlas-night.jpg',
  '/images/5amem/hero-library-mystery.jpg',
  '/images/5amem/hero-medina-horizon.jpg',
  '/images/5amem/step1-expression.jpg',
  '/images/5amem/step2-rareword.jpg',
  '/images/5amem/step3-braingym.jpg',
  '/images/5amem/step4-swipe.jpg',
  '/images/5amem/anecdote-fallback.jpg',
  '/images/5amem/trivia.png',
  '/images/5amem/daily_quiz.png',
];

export function pickRotatedLocalImage(seed: string, pool: string[] = HERO_LOCAL_POOL): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return pool[Math.abs(hash) % pool.length];
}

const OPTIONAL_MINIGAME_POOL = [2, 3, 4, 7, 8, 9] as const;

// Empêche d'avoir deux jeux Vrai/Piège trop proches (4 = Réflexe/Swipe, 8 = Chrono-Flash) dans la même capsule
const MUTUALLY_EXCLUSIVE_STEP_PAIRS: ReadonlyArray<readonly [number, number]> = [[4, 8]];

function conflictsWithChosenSteps(candidateId: number, chosen: Set<number>): boolean {
  return MUTUALLY_EXCLUSIVE_STEP_PAIRS.some(
    ([a, b]) => (candidateId === a && chosen.has(b)) || (candidateId === b && chosen.has(a))
  );
}

function shuffleStepOrder(randomFn: () => number): number[] {
  // L'étape 1 (Expression du jour) est toujours présente dans une position aléatoire ;
  // les autres mini-jeux sont mélangés dans le pool avant le Climax (5).
  const pool = [1, ...OPTIONAL_MINIGAME_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [...pool, 5];
}

export interface StepOrderOptions {
  includeRecall?: boolean;
  /** Garantit l'inclusion de l'étape 1 (par défaut true : l'expression du jour n'est jamais sautée) */
  requireStep1?: boolean;
}

/**
 * Retourne EXACTEMENT 5 jeux par capsule :
 * - L'étape 1 (Expression du jour / révision) TOUJOURS incluse à une position aléatoire,
 * - L'étape 6 (Rappel de mots) incluse si présente,
 * - Le reste tiré aléatoirement parmi [2 Mot rare, 3 Cerveau, 4 Réflexe, 7 Coffre à Indices, 8 Chrono-Flash, 9 Swap Chronologique],
 * - Et l'étape 5 (Climax Scrabble) toujours en final.
 */
export function normalizeStepOrder(
  stepOrder?: number[],
  includeRecallOrOptions: boolean | StepOrderOptions = false
): number[] {
  const opts: StepOrderOptions =
    typeof includeRecallOrOptions === 'boolean'
      ? { includeRecall: includeRecallOrOptions, requireStep1: true }
      : {
          includeRecall: Boolean(includeRecallOrOptions?.includeRecall),
          requireStep1: includeRecallOrOptions?.requireStep1 ?? true,
        };
  const includeRecall = Boolean(opts.includeRecall);
  const requireStep1 = Boolean(opts.requireStep1);

  const ALL_OPTIONAL: number[] = [...OPTIONAL_MINIGAME_POOL];
  const validIds = new Set([1, ...ALL_OPTIONAL]);
  const rawOrder = Array.isArray(stepOrder)
    ? Array.from(new Set(stepOrder.filter((n) => validIds.has(n))))
    : [];

  // Compléter le pool avec tout jeu absent (compatibilité avec d'anciens stepOrder stockés)
  const candidates = [...rawOrder];
  const missing = ALL_OPTIONAL.filter((id) => !candidates.includes(id));
  if (missing.length > 0) {
    const seed = candidates[0] || 3;
    for (let i = 0; i < missing.length; i++) {
      const insertAt = (seed + i * 2) % (candidates.length + 1);
      candidates.splice(insertAt, 0, missing[i]);
    }
  }
  if (!candidates.includes(1)) {
    const insertAt = (candidates[0] || 1) % (candidates.length + 1);
    candidates.splice(insertAt, 0, 1);
  }

  const MAX_PRE_CLIMAX = 4;
  const chosen = new Set<number>();
  if (requireStep1) chosen.add(1);

  const standardQuota = MAX_PRE_CLIMAX - (includeRecall ? 1 : 0);
  for (const id of candidates) {
    if (chosen.size >= standardQuota) break;
    if (conflictsWithChosenSteps(id, chosen)) continue;
    chosen.add(id);
  }

  // Respecter l'ordre aléatoire tiré pour la session
  const preClimax = candidates.filter((id) => chosen.has(id)).slice(0, standardQuota);

  if (includeRecall) {
    const posSeed = (preClimax[0] || 1) + (preClimax[1] || 2);
    const insertPos = Math.max(0, Math.min(preClimax.length, posSeed % (preClimax.length + 1)));
    preClimax.splice(insertPos, 0, 6);
  }

  // Sécurité finale : étape 1 garantie si demandée
  if (requireStep1 && !preClimax.includes(1)) {
    const replaceIdx = preClimax.findIndex((id) => id !== 6);
    preClimax[replaceIdx !== -1 ? replaceIdx : preClimax.length - 1] = 1;
  }

  return [...preClimax.slice(0, MAX_PRE_CLIMAX), 5];
}

function pickOne<T>(items: T[], randomFn: () => number): T {
  return items[Math.floor(randomFn() * items.length) % items.length];
}

function areVariantsIdentical(a?: CapsuleSessionVariants | null, b?: CapsuleSessionVariants | null): boolean {
  if (!a || !b) return false;
  return (
    a.step1 === b.step1 &&
    a.step2 === b.step2 &&
    a.step3 === b.step3 &&
    a.step4 === b.step4 &&
    a.step5 === b.step5 &&
    JSON.stringify(normalizeStepOrder(a.stepOrder)) ===
      JSON.stringify(normalizeStepOrder(b.stepOrder))
  );
}

/**
 * Tire une combinaison fraîche de mécaniques de jeu et un ordre surprise pour la session en cours,
 * en garantissant qu'elle diffère de la dernière connexion.
 */
export function pickFreshSessionVariants(
  previous?: CapsuleSessionVariants | null,
  randomFn: () => number = Math.random
): CapsuleSessionVariants {
  const prevRecallIdx = previous?.wordRecallMode
    ? WORD_RECALL_MODES.indexOf(previous.wordRecallMode)
    : -1;
  const rotatedRecallMode =
    prevRecallIdx !== -1
      ? WORD_RECALL_MODES[(prevRecallIdx + 1) % WORD_RECALL_MODES.length]
      : pickOne(WORD_RECALL_MODES, randomFn);

  let candidate: CapsuleSessionVariants = {
    step1: pickOne(STEP1_OPTIONS, randomFn),
    step2: pickOne(STEP2_OPTIONS, randomFn),
    step3: pickOne(STEP3_OPTIONS, randomFn),
    step4: pickOne(STEP4_OPTIONS, randomFn),
    step5: pickOne(STEP5_OPTIONS, randomFn),
    stepOrder: shuffleStepOrder(randomFn),
    wordRecallMode: rotatedRecallMode,
  };

  if (previous && areVariantsIdentical(candidate, previous)) {
    candidate = {
      ...candidate,
      step1: STEP1_OPTIONS[(STEP1_OPTIONS.indexOf(previous.step1) + 1) % STEP1_OPTIONS.length],
      step2: STEP2_OPTIONS[(STEP2_OPTIONS.indexOf(previous.step2) + 1) % STEP2_OPTIONS.length],
      step3: STEP3_OPTIONS[(STEP3_OPTIONS.indexOf(previous.step3) + 1) % STEP3_OPTIONS.length],
      step4: STEP4_OPTIONS[(STEP4_OPTIONS.indexOf(previous.step4) + 1) % STEP4_OPTIONS.length],
      step5: STEP5_OPTIONS[(STEP5_OPTIONS.indexOf(previous.step5) + 1) % STEP5_OPTIONS.length],
      stepOrder: shuffleStepOrder(() => (randomFn() + 0.37) % 1),
      wordRecallMode: WORD_RECALL_MODES[(Math.max(0, prevRecallIdx) + 1) % WORD_RECALL_MODES.length],
    };
  }

  return candidate;
}

export function loadAndRotateSessionVariants(): CapsuleSessionVariants {
  if (typeof window === 'undefined') {
    return {
      step1: 'fill_blank',
      step2: 'guess_nuance',
      step3: 'classic',
      step4: 'swipe_cards',
      step5: 'classic_scrabble',
      stepOrder: [1, 2, 3, 4, 7, 8, 9, 5],
      wordRecallMode: 'place_in_context',
    };
  }

  let previous: CapsuleSessionVariants | null = null;
  try {
    const raw = localStorage.getItem(LAST_VARIANTS_KEY);
    if (raw) previous = JSON.parse(raw);
  } catch {}

  const fresh = pickFreshSessionVariants(previous);
  try {
    localStorage.setItem(LAST_VARIANTS_KEY, JSON.stringify(fresh));
  } catch {}

  return fresh;
}

/**
 * Garantit qu'en version française chaque tuile Scrabble ne porte qu'une seule lettre.
 */
export function resolveStep5VariantForLanguage(
  variant: Step5Variant,
  lang: ExpressionLanguage = 'fr'
): Step5Variant {
  if (lang === 'fr' && variant === 'letter_blocks') {
    return 'vowels_locked';
  }
  return variant;
}

export function describeSessionVariants(
  variants: CapsuleSessionVariants,
  lang: ExpressionLanguage = 'fr',
  options?: { isExpressionReview?: boolean; wordRecallMode?: WordRecallMode }
): string {
  const isEn = lang === 'en';
  const effectiveStep5 = resolveStep5VariantForLanguage(variants.step5, lang);
  const labelForStep = (stepId: number): string => {
    if (stepId === 6) {
      if (options?.wordRecallMode === 'find_definition') {
        return isEn ? 'Old definition' : 'Sens ancien mot';
      }
      if (options?.wordRecallMode === 'find_word_from_definition') {
        return isEn ? 'Word recall' : 'Retrouver le mot';
      }
      return isEn ? 'Place old words' : 'Mots en contexte';
    }
    if (stepId === 7) {
      return isEn ? 'Clue Vault' : 'Coffre';
    }
    if (stepId === 8) {
      return isEn ? 'Speed Blitz' : 'Chrono';
    }
    if (stepId === 9) {
      return isEn ? 'Timeline Swap' : 'Frise Swap';
    }
    if (stepId === 1) {
      if (options?.isExpressionReview) {
        return isEn ? 'Story review' : 'Histoire à trous';
      }
      return variants.step1 === 'word_order'
        ? isEn
          ? 'Word build'
          : 'Puzzle expression'
        : variants.step1 === 'decode_situation'
          ? isEn
            ? 'Meaning decode'
            : 'Sens caché'
          : isEn
            ? 'Fill reply'
            : 'Réplique à trous';
    }
    if (stepId === 2) {
      return variants.step2 === 'missing_letters'
        ? isEn
          ? 'Secret letters'
          : 'Mot à compléter'
        : variants.step2 === 'guess_word_from_clue'
          ? isEn
            ? 'Word hunt'
            : 'Deviner le mot'
          : isEn
            ? 'Word nuance'
            : 'Nuance';
    }
    if (stepId === 3) {
      return variants.step3 === 'fifty_fifty_hint'
        ? isEn
          ? '50/50 Clue'
          : 'Énigme 50/50'
        : variants.step3 === 'reverse_eliminate'
          ? isEn
            ? 'Eliminate'
            : 'Élimination'
          : isEn
            ? 'Logic puzzle'
            : 'Logique';
    }
    if (stepId === 4) {
      return variants.step4 === 'rapid_mcq'
        ? isEn
          ? 'Flash Myths'
          : 'Mythes Express'
        : variants.step4 === 'dossier_verdict'
          ? isEn
            ? 'Fact files'
            : 'Dossiers Réflexe'
          : isEn
            ? 'Swipe Reflex'
            : 'Swipe Réflexe';
    }
    return effectiveStep5 === 'letter_blocks'
      ? isEn
        ? 'Syllable blocks'
        : 'Scrabble'
      : effectiveStep5 === 'vowels_locked'
        ? isEn
          ? 'Consonants'
          : 'Consonnes Mystères'
        : effectiveStep5 === 'prefilled_slots'
          ? isEn
            ? 'Guided slots'
            : 'Cases pré-remplies'
          : 'Scrabble';
  };
  const order = normalizeStepOrder(variants.stepOrder, {
    includeRecall: Boolean(options?.wordRecallMode),
    requireStep1: true,
  });
  return order.map(labelForStep).join(' • ');
}

/**
 * Pour la variante Step 5 "prefilled_slots", verrouille 1 ou 2 lettres repères
 * (la première + une au milieu) tout en laissant >= 4 cases à trouver.
 */
export function selectPrefilledIndices(cleanTarget: string): number[] {
  const len = cleanTarget.length;
  if (len <= 4) return [0];
  if (len <= 6) return [0, Math.floor(len / 2)];
  return [0, Math.floor(len / 2)];
}

/**
 * Pour la variante Step 5 "vowels_locked" (strictement 1 lettre par tuile),
 * verrouille jusqu'à 2–3 voyelles pour varier la mécanique tout en laissant des consonnes à placer.
 */
export function selectVowelLockedIndices(cleanTarget: string): number[] {
  const vowels = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);
  const vowelIndices: number[] = [];
  for (let i = 0; i < cleanTarget.length; i++) {
    if (vowels.has(cleanTarget[i])) vowelIndices.push(i);
  }
  const maxLocked = Math.max(1, cleanTarget.length - 3);
  if (vowelIndices.length === 0) return [0];
  return vowelIndices.slice(0, Math.min(3, maxLocked));
}

export interface LetterBlockTile {
  id: string;
  text: string;
  points: number;
  isDecoy: boolean;
}

const SCRABBLE_LETTER_PTS: Record<string, number> = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 10,
  L: 1, M: 2, N: 1, O: 1, P: 3, Q: 8, R: 1, S: 1, T: 1, U: 1, V: 4,
  W: 10, X: 10, Y: 10, Z: 10,
};

function scoreBlock(block: string): number {
  return block.split('').reduce((acc, ch) => acc + (SCRABBLE_LETTER_PTS[ch] || 1), 0);
}

/**
 * Pour la variante Step 5 "letter_blocks", découpe le mot en blocs ordonnés de 2 lettres
 * (et un bloc final de 3 si longueur impaire) + 2 faux blocs construits depuis extraLetters.
 */
export function buildLetterBlocks(
  cleanTarget: string,
  extraLetters: string[],
  randomFn: () => number = Math.random
): { targetBlocks: string[]; shuffledTiles: LetterBlockTile[] } {
  const targetBlocks: string[] = [];
  let i = 0;
  while (i < cleanTarget.length) {
    const remaining = cleanTarget.length - i;
    if (remaining === 3) {
      targetBlocks.push(cleanTarget.slice(i, i + 3));
      break;
    }
    const step = remaining >= 2 ? 2 : 1;
    targetBlocks.push(cleanTarget.slice(i, i + step));
    i += step;
  }

  const decoys: string[] = [];
  const cleanExtras = extraLetters
    .map((l) => l.toUpperCase().replace(/[^A-Z]/g, '').charAt(0))
    .filter(Boolean);
  if (cleanExtras.length >= 2) {
    const d1 = `${cleanExtras[0]}${cleanExtras[1]}`;
    const d2 = `${cleanExtras[cleanExtras.length - 1]}${cleanExtras[0]}`;
    if (!targetBlocks.includes(d1)) decoys.push(d1);
    if (!targetBlocks.includes(d2) && d2 !== d1) decoys.push(d2);
  }
  if (decoys.length === 0) {
    const fallbackDecoys = ['RE', 'TA'].filter((d) => !targetBlocks.includes(d));
    decoys.push(...fallbackDecoys);
  }

  const allTiles: LetterBlockTile[] = [
    ...targetBlocks.map((text, idx) => ({
      id: `blk_t_${idx}_${text}`,
      text,
      points: scoreBlock(text),
      isDecoy: false,
    })),
    ...decoys.map((text, idx) => ({
      id: `blk_d_${idx}_${text}`,
      text,
      points: scoreBlock(text),
      isDecoy: true,
    })),
  ];

  for (let idx = allTiles.length - 1; idx > 0; idx--) {
    const j = Math.floor(randomFn() * (idx + 1));
    [allTiles[idx], allTiles[j]] = [allTiles[j], allTiles[idx]];
  }

  return { targetBlocks, shuffledTiles: allTiles };
}
