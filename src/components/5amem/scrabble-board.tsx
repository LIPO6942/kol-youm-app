'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Lightbulb, RotateCcw, CheckCircle2, HelpCircle, Eye, Sparkles } from 'lucide-react';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

import type { ExpressionLanguage, Step5Variant } from '@/lib/5amem/capsule-types';
import {
  selectPrefilledIndices,
  selectVowelLockedIndices,
  buildLetterBlocks,
} from '@/lib/5amem/session-variants';
import {
  computeScrabbleHintPenalty,
  getScrabbleHintPenaltyForNthHint,
  computeScrabbleWrongAttemptPenalty,
  getScrabbleWrongAttemptPenaltyForNthMistake,
  formatSchoolGradeScore,
} from '@/lib/5amem/capsule-grading';
import { sanitizeClueNoLetterGiveaway } from '@/lib/5amem/word-guard';

export interface ScrabbleSolveMetrics {
  hintsUsed: number;
  revealedSolution: boolean;
  wrongAttempts: number;
}

interface ScrabbleBoardProps {
  targetWord: string;
  extraLetters: string[];
  mysteryClue: string;
  secondaryClue?: string;
  variant?: Step5Variant;
  language?: ExpressionLanguage;
  onSuccess: (metrics?: ScrabbleSolveMetrics) => void;
  onWordTap?: () => void;
}

const SCRABBLE_POINTS: Record<string, number> = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 10,
  L: 1, M: 2, N: 1, O: 1, P: 3, Q: 8, R: 1, S: 1, T: 1, U: 1, V: 4,
  W: 10, X: 10, Y: 10, Z: 10,
};

interface TileItem {
  id: string;
  letter: string;
  points: number;
  locked?: boolean;
  isDecoyBlock?: boolean;
}

function normalizeAsciiLetters(raw: string): string {
  return raw
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

/**
 * Sélectionne toutes les tuiles nécessaires pour former le mot cible
 * (avec la multiplicité exacte de chaque lettre) pour le 2e indice en vert.
 */
export function selectWordHintTileIds(
  cleanTarget: string,
  placedSlots: Array<{ id: string; letter: string } | null>,
  availableTiles: Array<{ id: string; letter: string }>
): string[] {
  const neededCounts: Record<string, number> = {};
  for (const ch of cleanTarget) {
    neededCounts[ch] = (neededCounts[ch] || 0) + 1;
  }

  const matchingIds: string[] = [];
  const matchedSet = new Set<string>();

  // 1. Priorité aux tuiles déjà bien placées dans les emplacements cibles
  for (let i = 0; i < cleanTarget.length; i++) {
    const slot = placedSlots[i];
    if (slot && slot.letter === cleanTarget[i] && (neededCounts[slot.letter] || 0) > 0) {
      neededCounts[slot.letter] -= 1;
      matchingIds.push(slot.id);
      matchedSet.add(slot.id);
    }
  }

  // 2. Ensuite les tuiles appartenant au mot déjà posées ailleurs sur le plateau
  for (const slot of placedSlots) {
    if (slot && !matchedSet.has(slot.id) && (neededCounts[slot.letter] || 0) > 0) {
      neededCounts[slot.letter] -= 1;
      matchingIds.push(slot.id);
      matchedSet.add(slot.id);
    }
  }

  // 3. Enfin toutes les lettres restantes nécessaires depuis le chevalet
  for (const tile of availableTiles) {
    if ((neededCounts[tile.letter] || 0) > 0) {
      neededCounts[tile.letter] -= 1;
      matchingIds.push(tile.id);
      matchedSet.add(tile.id);
    }
  }

  return matchingIds;
}

export const selectPartialHintTileIds = selectWordHintTileIds;

export default function ScrabbleBoard({
  targetWord,
  extraLetters,
  mysteryClue,
  secondaryClue,
  variant = 'classic_scrabble',
  language = 'fr',
  onSuccess,
  onWordTap,
}: ScrabbleBoardProps) {
  const isEn = language === 'en';
  const cleanTarget = useMemo(() => {
    return normalizeAsciiLetters(targetWord || '');
  }, [targetWord]);

  // La version française impose strictement 1 lettre par tuile (jamais de blocs multi-lettres).
  const isBlocksMode = isEn && variant === 'letter_blocks' && cleanTarget.length >= 4;
  const isVowelsLockedMode = variant === 'vowels_locked' && cleanTarget.length >= 4;
  const isPrefilledMode = variant === 'prefilled_slots' && cleanTarget.length >= 5;

  const { initialSlots, initialRackTiles, expectedSequence } = useMemo(() => {
    const rawCleanExtras = (Array.isArray(extraLetters) ? extraLetters : [])
      .map((l) => normalizeAsciiLetters(String(l || '')).charAt(0))
      .filter((ch) => ch.length === 1);
    const cleanExtras = rawCleanExtras.slice(0, 6);

    if (isBlocksMode) {
      const { targetBlocks, shuffledTiles } = buildLetterBlocks(cleanTarget, cleanExtras);
      return {
        initialSlots: new Array(targetBlocks.length).fill(null) as Array<TileItem | null>,
        initialRackTiles: shuffledTiles.map((b) => ({
          id: b.id,
          letter: b.text,
          points: b.points,
          isDecoyBlock: b.isDecoy,
        })) as TileItem[],
        expectedSequence: targetBlocks,
      };
    }

    const prefilledIndices = isVowelsLockedMode
      ? selectVowelLockedIndices(cleanTarget)
      : isPrefilledMode
        ? selectPrefilledIndices(cleanTarget)
        : [];
    const prefilledSet = new Set(prefilledIndices);
    const slots: Array<TileItem | null> = new Array(cleanTarget.length).fill(null);
    const remainingTargetLetters: string[] = [];

    cleanTarget.split('').forEach((ch, idx) => {
      if (prefilledSet.has(idx)) {
        slots[idx] = {
          id: `locked_${ch}_${idx}_${cleanTarget}`,
          letter: ch,
          points: SCRABBLE_POINTS[ch] || 1,
          locked: true,
        };
      } else {
        remainingTargetLetters.push(ch);
      }
    });

    const letters = [...remainingTargetLetters, ...cleanExtras];
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }

    return {
      initialSlots: slots,
      initialRackTiles: letters.map((letter, idx) => ({
        id: `tile_${letter}_${idx}_${cleanTarget}`,
        letter,
        points: SCRABBLE_POINTS[letter] || 1,
      })) as TileItem[],
      expectedSequence: cleanTarget.split(''),
    };
  }, [cleanTarget, extraLetters, isBlocksMode, isPrefilledMode, isVowelsLockedMode]);

  const [availableTiles, setAvailableTiles] = useState<TileItem[]>(initialRackTiles);
  const [placedSlots, setPlacedSlots] = useState<(TileItem | null)[]>(initialSlots);
  const [isSolved, setIsSolved] = useState(false);
  const [shakeError, setShakeError] = useState(false);
  const [hintStep, setHintStep] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [lastWrongPenalty, setLastWrongPenalty] = useState<number | null>(null);
  const [showSecondaryClue, setShowSecondaryClue] = useState(false);
  const [highlightedTileIds, setHighlightedTileIds] = useState<Set<string>>(() => new Set());
  const hintStepRef = React.useRef(hintStep);
  hintStepRef.current = hintStep;
  const wrongAttemptsRef = React.useRef(0);
  const isSolvedRef = React.useRef(false);
  isSolvedRef.current = isSolved;
  const onSuccessRef = React.useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const pendingTimersRef = React.useRef<number[]>([]);

  useEffect(() => {
    return () => {
      pendingTimersRef.current.forEach((id) => window.clearTimeout(id));
      pendingTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    pendingTimersRef.current.forEach((id) => window.clearTimeout(id));
    pendingTimersRef.current = [];
    setAvailableTiles(initialRackTiles);
    setPlacedSlots(initialSlots);
    setIsSolved(false);
    isSolvedRef.current = false;
    setShakeError(false);
    setHintStep(0);
    hintStepRef.current = 0;
    wrongAttemptsRef.current = 0;
    setWrongAttempts(0);
    setLastWrongPenalty(null);
    setShowSecondaryClue(false);
    setHighlightedTileIds(new Set());
  }, [initialRackTiles, initialSlots]);

  const evaluateFullBoard = useCallback(
    (nextSlots: Array<TileItem | null>, isUserSubmission: boolean) => {
      if (isSolvedRef.current) return;
      if (!nextSlots.every((s) => s !== null)) return;

      const currentWord = nextSlots.map((s) => s?.letter || '').join('');
      if (currentWord === cleanTarget) {
        isSolvedRef.current = true;
        setIsSolved(true);
        setLastWrongPenalty(null);
        soundFX.playSuccess();
        const usedHints = hintStepRef.current;
        const attempts = wrongAttemptsRef.current;
        const timerId = window.setTimeout(() => {
          onSuccessRef.current({
            hintsUsed: usedHints,
            revealedSolution: false,
            wrongAttempts: attempts,
          });
        }, 550);
        pendingTimersRef.current.push(timerId);
      } else if (isUserSubmission) {
        const nextWrong = wrongAttemptsRef.current + 1;
        const previousPenalty = computeScrabbleWrongAttemptPenalty(wrongAttemptsRef.current);
        const nextPenalty = computeScrabbleWrongAttemptPenalty(nextWrong);
        const marginalPenalty = Math.max(
          0,
          Math.round((nextPenalty - previousPenalty) * 2) / 2
        );
        wrongAttemptsRef.current = nextWrong;
        setWrongAttempts(nextWrong);
        setLastWrongPenalty(marginalPenalty > 0 ? marginalPenalty : getScrabbleWrongAttemptPenaltyForNthMistake(nextWrong));
        soundFX.playError();
        setShakeError(true);
        const timerId = window.setTimeout(() => setShakeError(false), 500);
        pendingTimersRef.current.push(timerId);
      }
    },
    [cleanTarget]
  );

  const handleSelectTile = useCallback(
    (tile: TileItem) => {
      if (isSolvedRef.current) return;
      const firstEmptyIndex = placedSlots.findIndex((s) => s === null);
      if (firstEmptyIndex === -1) return;

      soundFX.playTileClick();

      const nextSlots = [...placedSlots];
      nextSlots[firstEmptyIndex] = tile;
      setPlacedSlots(nextSlots);
      setAvailableTiles((prev) => prev.filter((t) => t.id !== tile.id));
      evaluateFullBoard(nextSlots, true);
    },
    [placedSlots, evaluateFullBoard]
  );

  const handleRemoveTile = useCallback(
    (index: number) => {
      if (isSolvedRef.current) return;
      const tile = placedSlots[index];
      if (!tile || tile.locked) return;

      soundFX.playTileRemove();

      const nextSlots = [...placedSlots];
      nextSlots[index] = null;
      setPlacedSlots(nextSlots);
      setAvailableTiles((prev) => [...prev, tile]);
    },
    [placedSlots]
  );

  const handleReset = () => {
    if (isSolvedRef.current) return;
    setPlacedSlots(initialSlots);
    setAvailableTiles(initialRackTiles);
  };

  const placeOneMissingLetter = () => {
    let targetIndex = -1;
    for (let i = 0; i < expectedSequence.length; i++) {
      if (!placedSlots[i] || placedSlots[i]?.letter !== expectedSequence[i]) {
        targetIndex = i;
        break;
      }
    }

    if (targetIndex === -1) return;

    const neededToken = expectedSequence[targetIndex];
    const matchingTile: TileItem =
      availableTiles.find((t) => t.letter === neededToken && highlightedTileIds.has(t.id)) ||
      availableTiles.find((t) => t.letter === neededToken) ||
      placedSlots.find(
        (s, idx): s is TileItem =>
          Boolean(
            s &&
              !s.locked &&
              idx !== targetIndex &&
              s.letter === neededToken &&
              s.letter !== expectedSequence[idx]
          )
      ) ||
      placedSlots.find(
        (s, idx): s is TileItem =>
          Boolean(s && !s.locked && idx !== targetIndex && s.letter === neededToken)
      ) || {
        id: `tile_${neededToken}_recovery_${Date.now()}_${targetIndex}`,
        letter: neededToken,
        points: SCRABBLE_POINTS[neededToken.charAt(0)] || 1,
      };

    soundFX.playTileClick();
    const displacedTile = placedSlots[targetIndex];
    const nextSlots = placedSlots.map((s) => (s?.id === matchingTile.id ? null : s));
    nextSlots[targetIndex] = matchingTile;
    setPlacedSlots(nextSlots);
    setAvailableTiles((prev) => {
      const withoutPlaced = prev.filter((t) => t.id !== matchingTile.id);
      if (
        displacedTile &&
        !displacedTile.locked &&
        displacedTile.id !== matchingTile.id &&
        !withoutPlaced.some((t) => t.id === displacedTile.id)
      ) {
        return [...withoutPlaced, displacedTile];
      }
      return withoutPlaced;
    });
    evaluateFullBoard(nextSlots, false);
  };

  const handleGiveClue = () => {
    if (isSolved) return;

    // 2e clic sur Indice : autre explication + coloration en VERT des tuiles utiles (en blocs ou lettres)
    if (hintStepRef.current === 1) {
      soundFX.playTileClick();
      if (isBlocksMode) {
        const blockIds = [...placedSlots.filter((s): s is TileItem => Boolean(s)), ...availableTiles]
          .filter((t) => !t.isDecoyBlock && expectedSequence.includes(t.letter))
          .map((t) => t.id);
        setHighlightedTileIds(new Set(blockIds));
      } else {
        const wordTileIds = selectWordHintTileIds(cleanTarget, placedSlots, availableTiles);
        setHighlightedTileIds(new Set(wordTileIds));
      }
      setShowSecondaryClue(true);
      hintStepRef.current = 2;
      setHintStep(2);
      return;
    }

    // 1er clic et 3e+ clics : placer une lettre/bloc exact
    placeOneMissingLetter();
    const nextHintStep = hintStepRef.current + 1;
    hintStepRef.current = nextHintStep;
    setHintStep(nextHintStep);
  };

  const handleRevealSolution = () => {
    if (isSolved) return;
    const solutionTiles = expectedSequence.map((token, idx) => ({
      id: `solution_${token}_${idx}`,
      letter: token,
      points: token
        .split('')
        .reduce((acc, ch) => acc + (SCRABBLE_POINTS[ch] || 1), 0),
    }));
    setPlacedSlots(solutionTiles);
    setAvailableTiles([]);
    isSolvedRef.current = true;
    setIsSolved(true);
    setLastWrongPenalty(null);
    soundFX.playSuccess();
    const usedHints = hintStepRef.current;
    const attempts = wrongAttemptsRef.current;
    const timerId = window.setTimeout(() => {
      onSuccessRef.current({
        hintsUsed: usedHints,
        revealedSolution: true,
        wrongAttempts: attempts,
      });
    }, 650);
    pendingTimersRef.current.push(timerId);
  };

  return (
    <div className="space-y-3 w-full max-w-lg mx-auto">
      {/* Indice en verre dépoli bleu/indigo (jamais jaune sur fond blanc) */}
      <div className="rounded-xl px-3 py-2 bg-blue-500/[0.07] dark:bg-blue-500/10 border border-blue-500/20 flex items-center gap-2.5 backdrop-blur-md">
        <Lightbulb className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
        <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
          <span className="font-bold text-blue-700 dark:text-blue-300">
            {cleanTarget.length} {isEn ? 'letters:' : 'lettres :'}{' '}
          </span>
          {mysteryClue}
        </p>
      </div>

      {/* 2e Indice : angle d'explication alternatif + lettres à utiliser surlignées en vert */}
      {showSecondaryClue && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl px-3 py-2 bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/35 flex items-start gap-2.5 backdrop-blur-md"
        >
          <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-[11px] leading-snug">
            <p className="font-semibold text-emerald-950 dark:text-emerald-100">
              {sanitizeClueNoLetterGiveaway({
                clue: secondaryClue,
                fallbackExpression: isEn
                  ? `Think of the exact idea or expression that completes the story: "${mysteryClue}"`
                  : `Pensez à l’expression ou à l’idée qui complète le récit : « ${mysteryClue} »`,
                targetWord: cleanTarget,
                language,
              })}
            </p>
            <p className="text-[10px] text-emerald-800/90 dark:text-emerald-200/85">
              {isEn
                ? 'The green highlighted tiles show all the letters to use for this word.'
                : 'Les tuiles surlignées en vert indiquent toutes les lettres à utiliser pour ce mot.'}
            </p>
          </div>
        </motion.div>
      )}

      {/* Slots cibles (Plateau verre dépoli) */}
      <motion.div
        animate={shakeError ? { x: [-8, 8, -6, 6, -3, 3, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="flex flex-wrap justify-center gap-1.5 p-3 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 backdrop-blur-md shadow-inner"
      >
        {placedSlots.map((slot, index) => {
          const isHighlighted = Boolean(slot && !isSolved && highlightedTileIds.has(slot.id));
          return (
            <button
              key={`slot_${index}`}
              type="button"
              onClick={() => {
                if (isSolved) {
                  onWordTap?.();
                } else if (slot) {
                  handleRemoveTile(index);
                }
              }}
              disabled={!isSolved && !slot}
              className={cn(
                'relative h-12 sm:h-13 rounded-xl font-headline font-black text-base sm:text-lg transition-all duration-200 flex flex-col items-center justify-center select-none',
                isBlocksMode ? 'min-w-12 px-2.5' : 'w-9 sm:w-10',
                slot
                  ? isSolved
                    ? 'bg-gradient-to-b from-emerald-500 to-teal-600 text-white border border-emerald-300 shadow-md shadow-emerald-500/25 cursor-pointer hover:brightness-105'
                    : slot.locked
                    ? 'bg-sky-500/15 dark:bg-sky-400/20 text-sky-900 dark:text-sky-100 border border-sky-500/50 shadow-xs cursor-default'
                    : isHighlighted
                    ? 'bg-emerald-100/95 dark:bg-emerald-900/55 text-emerald-950 dark:text-emerald-100 border border-emerald-500 ring-1 ring-emerald-400/50 active:scale-95 shadow-sm cursor-pointer'
                    : 'bg-white/95 dark:bg-slate-800/95 text-slate-900 dark:text-slate-100 border border-slate-300/90 dark:border-slate-600 active:scale-95 shadow-sm hover:border-blue-400 cursor-pointer'
                  : 'border border-dashed border-slate-300 dark:border-white/20 bg-white/40 dark:bg-white/[0.03] text-transparent cursor-default'
              )}
            >
              {slot ? (
                <>
                  {isHighlighted && (
                    <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  )}
                  <span>{slot.letter}</span>
                  <span
                    className={cn(
                      'absolute bottom-0.5 right-1 text-[8px] font-bold',
                      isSolved
                        ? 'text-white/80'
                        : isHighlighted
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-400 dark:text-slate-400'
                    )}
                  >
                    {slot.points}
                  </span>
                </>
              ) : (
                <span className="text-xs text-slate-400/50 font-mono">_</span>
              )}
            </button>
          );
        })}
      </motion.div>

      {/* Rack des tuiles en verre porcelaine */}
      <div className="p-3 rounded-2xl bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/10 backdrop-blur-xl shadow-sm">
        <p className="text-[10px] uppercase font-bold tracking-widest text-slate-500 dark:text-slate-400 text-center mb-2">
          {isBlocksMode
            ? isEn
              ? `Available blocks (${availableTiles.length})`
              : `Blocs disponibles (${availableTiles.length})`
            : isEn
              ? `Available tiles (${availableTiles.length})`
              : `Tuiles disponibles (${availableTiles.length})`}
        </p>
        <div className="flex flex-wrap justify-center gap-1.5 min-h-[52px] items-center">
          <AnimatePresence>
            {availableTiles.map((tile) => {
              const isHighlighted = !isSolved && highlightedTileIds.has(tile.id);
              return (
                <motion.button
                  key={tile.id}
                  layout
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.7, opacity: 0 }}
                  whileHover={{ scale: 1.06, y: -2 }}
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => handleSelectTile(tile)}
                  className={cn(
                    'relative h-12 sm:h-13 rounded-xl border shadow-sm font-headline font-black text-base sm:text-lg flex flex-col items-center justify-center select-none cursor-pointer transition-colors',
                    isBlocksMode ? 'min-w-12 px-2.5' : 'w-9 sm:w-10',
                    isHighlighted
                      ? 'bg-emerald-100/95 dark:bg-emerald-900/55 text-emerald-950 dark:text-emerald-100 border-emerald-500 ring-1 ring-emerald-400/50 hover:bg-emerald-100'
                      : 'bg-white/95 dark:bg-slate-800/95 hover:bg-white text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-600 hover:border-blue-400'
                  )}
                >
                  {isHighlighted && (
                    <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  )}
                  <span>{tile.letter}</span>
                  <span
                    className={cn(
                      'absolute bottom-0.5 right-1 text-[8px] font-bold',
                      isHighlighted ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-400'
                    )}
                  >
                    {tile.points}
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>

          {availableTiles.length === 0 && !isSolved && (
            <p className="text-xs text-slate-500 dark:text-slate-400 italic">
              {isEn ? 'All tiles placed' : 'Toutes les tuiles ont été placées'}
            </p>
          )}
          {isSolved && (
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-xs py-2">
              <CheckCircle2 className="h-4 w-4" />
              <span>{isEn ? 'Word solved' : 'Mot reconstitué'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      {!isSolved && (
        <div className="space-y-2 pt-0.5">
          {(hintStep > 0 || wrongAttempts > 0) && (() => {
            const hintPenalty = computeScrabbleHintPenalty(hintStep);
            const wrongPenalty = computeScrabbleWrongAttemptPenalty(wrongAttempts);
            const totalPenalty = Math.round((hintPenalty + wrongPenalty) * 2) / 2;
            const summaryParts: string[] = [];
            if (hintStep > 0) {
              summaryParts.push(
                isEn
                  ? `${hintStep} hint${hintStep > 1 ? 's' : ''}`
                  : `${hintStep} indice${hintStep > 1 ? 's' : ''}`
              );
            }
            if (wrongAttempts > 0) {
              summaryParts.push(
                isEn
                  ? `${wrongAttempts} wrong attempt${wrongAttempts > 1 ? 's' : ''}`
                  : `${wrongAttempts} essai${wrongAttempts > 1 ? 's' : ''} faux`
              );
            }
            return (
              <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[11px] font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2 flex-wrap">
                <span>
                  {summaryParts.join(' • ')}
                  {shakeError && lastWrongPenalty !== null && (
                    <span className="ml-1.5 font-bold">
                      {isEn
                        ? `(−${formatSchoolGradeScore(lastWrongPenalty, 'en')} pt)`
                        : `(−${formatSchoolGradeScore(lastWrongPenalty, 'fr')} pt)`}
                    </span>
                  )}
                </span>
                <span className="font-bold">
                  {isEn
                    ? `Penalty: −${formatSchoolGradeScore(totalPenalty, 'en')} pt`
                    : `Pénalité : −${formatSchoolGradeScore(totalPenalty, 'fr')} pt`}
                </span>
              </div>
            );
          })()}

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white gap-1.5 h-8"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isEn ? 'Reset' : 'Réinitialiser'}</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleGiveClue}
                className={cn(
                  'text-xs rounded-xl backdrop-blur-md gap-1.5 h-8',
                  hintStep === 1
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/20'
                    : 'bg-white/60 dark:bg-white/5 border-slate-200 dark:border-white/15 text-blue-700 dark:text-blue-300 hover:bg-blue-500/10'
                )}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>
                  {(() => {
                    const nextPen = computeScrabbleHintPenalty(hintStep) < 3
                      ? getScrabbleHintPenaltyForNthHint(hintStep + 1)
                      : 0;
                    const penLabel = nextPen > 0
                      ? ` (−${formatSchoolGradeScore(nextPen, language)})`
                      : '';
                    return hintStep === 1
                      ? `${isEn ? '2nd Hint' : '2e indice'}${penLabel}`
                      : `${isEn ? 'Hint' : 'Indice'}${penLabel}`;
                  })()}
                </span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRevealSolution}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white gap-1.5 h-8"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Solution</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
