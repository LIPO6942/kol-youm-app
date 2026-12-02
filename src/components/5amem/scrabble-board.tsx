'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Lightbulb, RotateCcw, CheckCircle2, HelpCircle, Eye } from 'lucide-react';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

import type { ExpressionLanguage } from '@/lib/5amem/capsule-types';

interface ScrabbleBoardProps {
  targetWord: string;
  extraLetters: string[];
  mysteryClue: string;
  language?: ExpressionLanguage;
  onSuccess: () => void;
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
}

export default function ScrabbleBoard({
  targetWord,
  extraLetters,
  mysteryClue,
  language = 'fr',
  onSuccess,
}: ScrabbleBoardProps) {
  const isEn = language === 'en';
  const cleanTarget = useMemo(() => {
    return targetWord
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '');
  }, [targetWord]);

  const initialRackTiles = useMemo(() => {
    const letters = [...cleanTarget.split(''), ...extraLetters];
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }

    return letters.map((letter, idx) => ({
      id: `tile_${letter}_${idx}_${Date.now()}`,
      letter: letter.toUpperCase(),
      points: SCRABBLE_POINTS[letter.toUpperCase()] || 1,
    }));
  }, [cleanTarget, extraLetters]);

  const [availableTiles, setAvailableTiles] = useState<TileItem[]>(initialRackTiles);
  const [placedSlots, setPlacedSlots] = useState<(TileItem | null)[]>(
    () => new Array(cleanTarget.length).fill(null)
  );
  const [isSolved, setIsSolved] = useState(false);
  const [shakeError, setShakeError] = useState(false);

  const handleSelectTile = useCallback(
    (tile: TileItem) => {
      if (isSolved) return;
      const firstEmptyIndex = placedSlots.findIndex((s) => s === null);
      if (firstEmptyIndex === -1) return;

      soundFX.playTileClick();

      const nextSlots = [...placedSlots];
      nextSlots[firstEmptyIndex] = tile;
      setPlacedSlots(nextSlots);
      setAvailableTiles((prev) => prev.filter((t) => t.id !== tile.id));
    },
    [placedSlots, isSolved]
  );

  const handleRemoveTile = useCallback(
    (index: number) => {
      if (isSolved) return;
      const tile = placedSlots[index];
      if (!tile) return;

      soundFX.playTileRemove();

      const nextSlots = [...placedSlots];
      nextSlots[index] = null;
      setPlacedSlots(nextSlots);
      setAvailableTiles((prev) => [...prev, tile]);
    },
    [placedSlots, isSolved]
  );

  useEffect(() => {
    const isFull = placedSlots.every((s) => s !== null);
    if (!isFull) return;

    const currentWord = placedSlots.map((s) => s?.letter || '').join('');
    if (currentWord === cleanTarget) {
      if (!isSolved) {
        setIsSolved(true);
        soundFX.playSuccess();
        setTimeout(() => {
          onSuccess();
        }, 550);
      }
    } else {
      soundFX.playError();
      setShakeError(true);
      setTimeout(() => setShakeError(false), 500);
    }
  }, [placedSlots, cleanTarget, isSolved, onSuccess]);

  const handleReset = () => {
    if (isSolved) return;
    setPlacedSlots(new Array(cleanTarget.length).fill(null));
    setAvailableTiles(initialRackTiles);
  };

  const handleGiveClue = () => {
    if (isSolved) return;

    const targetLetters = cleanTarget.split('');
    let targetIndex = -1;
    for (let i = 0; i < targetLetters.length; i++) {
      if (!placedSlots[i] || placedSlots[i]?.letter !== targetLetters[i]) {
        targetIndex = i;
        break;
      }
    }

    if (targetIndex === -1) return;

    const neededLetter = targetLetters[targetIndex];
    const matchingTile =
      availableTiles.find((t) => t.letter === neededLetter) ||
      placedSlots.find((s, idx) => idx > targetIndex && s?.letter === neededLetter);

    if (matchingTile) {
      soundFX.playTileClick();
      const nextSlots = placedSlots.map((s) => (s?.id === matchingTile.id ? null : s));
      nextSlots[targetIndex] = matchingTile;
      setPlacedSlots(nextSlots);
      setAvailableTiles((prev) => prev.filter((t) => t.id !== matchingTile.id));
    }
  };

  const handleRevealSolution = () => {
    if (isSolved) return;
    const targetLetters = cleanTarget.split('');
    const solutionTiles = targetLetters.map((letter, idx) => ({
      id: `solution_${letter}_${idx}`,
      letter,
      points: SCRABBLE_POINTS[letter] || 1,
    }));
    setPlacedSlots(solutionTiles);
    setAvailableTiles([]);
    setIsSolved(true);
    soundFX.playSuccess();
    setTimeout(() => {
      onSuccess();
    }, 650);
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

      {/* Slots cibles (Plateau verre dépoli) */}
      <motion.div
        animate={shakeError ? { x: [-8, 8, -6, 6, -3, 3, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="flex flex-wrap justify-center gap-1.5 p-3 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 backdrop-blur-md shadow-inner"
      >
        {placedSlots.map((slot, index) => (
          <button
            key={`slot_${index}`}
            type="button"
            onClick={() => slot && handleRemoveTile(index)}
            disabled={isSolved || !slot}
            className={cn(
              'relative w-9 h-12 sm:w-10 sm:h-13 rounded-xl font-headline font-black text-base sm:text-lg transition-all duration-200 flex flex-col items-center justify-center select-none cursor-pointer',
              slot
                ? isSolved
                  ? 'bg-gradient-to-b from-emerald-500 to-teal-600 text-white border border-emerald-300 shadow-md shadow-emerald-500/25'
                  : 'bg-white/95 dark:bg-slate-800/95 text-slate-900 dark:text-slate-100 border border-slate-300/90 dark:border-slate-600 active:scale-95 shadow-sm hover:border-blue-400'
                : 'border border-dashed border-slate-300 dark:border-white/20 bg-white/40 dark:bg-white/[0.03] text-transparent cursor-default'
            )}
          >
            {slot ? (
              <>
                <span>{slot.letter}</span>
                <span
                  className={cn(
                    'absolute bottom-0.5 right-1 text-[8px] font-bold',
                    isSolved ? 'text-white/80' : 'text-slate-400 dark:text-slate-400'
                  )}
                >
                  {slot.points}
                </span>
              </>
            ) : (
              <span className="text-xs text-slate-400/50 font-mono">_</span>
            )}
          </button>
        ))}
      </motion.div>

      {/* Rack des tuiles en verre porcelaine */}
      <div className="p-3 rounded-2xl bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/10 backdrop-blur-xl shadow-sm">
        <p className="text-[10px] uppercase font-bold tracking-widest text-slate-500 dark:text-slate-400 text-center mb-2">
          {isEn ? `Available tiles (${availableTiles.length})` : `Tuiles disponibles (${availableTiles.length})`}
        </p>
        <div className="flex flex-wrap justify-center gap-1.5 min-h-[52px] items-center">
          <AnimatePresence>
            {availableTiles.map((tile) => (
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
                className="relative w-9 h-12 sm:w-10 sm:h-13 rounded-xl bg-white/95 dark:bg-slate-800/95 hover:bg-white text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-600 shadow-sm hover:border-blue-400 font-headline font-black text-base sm:text-lg flex flex-col items-center justify-center select-none cursor-pointer transition-colors"
              >
                <span>{tile.letter}</span>
                <span className="absolute bottom-0.5 right-1 text-[8px] font-bold text-slate-400">
                  {tile.points}
                </span>
              </motion.button>
            ))}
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
        <div className="flex items-center justify-between gap-2 pt-0.5">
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
              className="text-xs rounded-xl bg-white/60 dark:bg-white/5 border-slate-200 dark:border-white/15 text-blue-700 dark:text-blue-300 hover:bg-blue-500/10 gap-1.5 h-8 backdrop-blur-md"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{isEn ? 'Hint' : 'Indice'}</span>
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
      )}
    </div>
  );
}
