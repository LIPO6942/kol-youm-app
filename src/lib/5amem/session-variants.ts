import type {
  CapsuleSessionVariants,
  ExpressionLanguage,
  Step1Variant,
  Step2Variant,
  Step3Variant,
  Step4Variant,
  Step5Variant,
} from '@/lib/5amem/capsule-types';

const LAST_VARIANTS_KEY = 'kolyoum_5amem_last_session_variants_v1';

const STEP1_OPTIONS: Step1Variant[] = ['fill_blank', 'decode_situation'];
const STEP2_OPTIONS: Step2Variant[] = ['guess_nuance', 'guess_word_from_clue'];
const STEP3_OPTIONS: Step3Variant[] = ['classic', 'reverse_eliminate'];
const STEP4_OPTIONS: Step4Variant[] = ['swipe_cards', 'dossier_verdict'];
const STEP5_OPTIONS: Step5Variant[] = ['classic_scrabble', 'prefilled_slots', 'letter_blocks'];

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
    a.step5 === b.step5
  );
}

/**
 * Tire une combinaison fraîche de mécaniques de jeu pour la session en cours,
 * en garantissant qu'elle diffère de la dernière connexion.
 */
export function pickFreshSessionVariants(
  previous?: CapsuleSessionVariants | null,
  randomFn: () => number = Math.random
): CapsuleSessionVariants {
  let candidate: CapsuleSessionVariants = {
    step1: pickOne(STEP1_OPTIONS, randomFn),
    step2: pickOne(STEP2_OPTIONS, randomFn),
    step3: pickOne(STEP3_OPTIONS, randomFn),
    step4: pickOne(STEP4_OPTIONS, randomFn),
    step5: pickOne(STEP5_OPTIONS, randomFn),
  };

  if (previous && areVariantsIdentical(candidate, previous)) {
    // Basculer au moins 2 étapes pour garantir un ressenti différent
    candidate = {
      ...candidate,
      step1: previous.step1 === 'fill_blank' ? 'decode_situation' : 'fill_blank',
      step4: previous.step4 === 'swipe_cards' ? 'dossier_verdict' : 'swipe_cards',
      step5:
        previous.step5 === 'classic_scrabble'
          ? 'prefilled_slots'
          : previous.step5 === 'prefilled_slots'
            ? 'letter_blocks'
            : 'classic_scrabble',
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
    return 'classic_scrabble';
  }
  return variant;
}

export function describeSessionVariants(
  variants: CapsuleSessionVariants,
  lang: ExpressionLanguage = 'fr'
): string {
  const isEn = lang === 'en';
  const effectiveStep5 = resolveStep5VariantForLanguage(variants.step5, lang);
  const tags: string[] = [];
  tags.push(
    variants.step1 === 'decode_situation'
      ? isEn
        ? 'Meaning decode'
        : 'Sens caché'
      : isEn
        ? 'Fill reply'
        : 'Réplique à trous'
  );
  tags.push(
    variants.step2 === 'guess_word_from_clue'
      ? isEn
        ? 'Word hunt'
        : 'Deviner le mot'
      : isEn
        ? 'Word nuance'
        : 'Nuance'
  );
  tags.push(
    variants.step4 === 'dossier_verdict'
      ? isEn
        ? 'Fact files'
        : 'Dossiers Réflexe'
      : isEn
        ? 'Swipe Reflex'
        : 'Swipe Réflexe'
  );
  tags.push(
    effectiveStep5 === 'letter_blocks'
      ? isEn
        ? 'Syllable blocks'
        : 'Scrabble'
      : effectiveStep5 === 'prefilled_slots'
        ? isEn
          ? 'Guided slots'
          : 'Cases pré-remplies'
        : 'Scrabble'
  );
  return tags.join(' • ');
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
