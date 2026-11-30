'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Lightbulb, RotateCcw, CheckCircle2, HelpCircle, Eye } from 'lucide-react';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface ScrabbleBoardProps {
  targetWord: string; // Mot en majuscules (ex: "SERENDIPITE")
  extraLetters: string[]; // 2 à 3 lettres supplémentaires
  mysteryClue: string;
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
  onSuccess,
}: ScrabbleBoardProps) {
  const cleanTarget = useMemo(() => {
    return targetWord
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '');
  }, [targetWord]);

  // Initialisation du rack de tuiles mélangées
  const initialRackTiles = useMemo(() => {
    const letters = [...cleanTarget.split(''), ...extraLetters];
    // Mélange Fisher-Yates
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
  const [showClue, setShowClue] = useState(false);
  const [shakeError, setShakeError] = useState(false);

  // Placer une tuile dans le premier slot vide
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

  // Retirer une tuile placée pour la remettre sur le rack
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

  // Vérification automatique quand tous les slots sont remplis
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
        }, 600);
      }
    } else {
      soundFX.playError();
      setShakeError(true);
      setTimeout(() => setShakeError(false), 500);
    }
  }, [placedSlots, cleanTarget, isSolved, onSuccess]);

  // Tout réinitialiser
  const handleReset = () => {
    if (isSolved) return;
    setPlacedSlots(new Array(cleanTarget.length).fill(null));
    setAvailableTiles(initialRackTiles);
  };

  // Indice : placer automatiquement la prochaine lettre correcte
  const handleGiveClue = () => {
    if (isSolved) return;
    setShowClue(true);

    // Trouver le premier slot incorrect ou vide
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
    // Chercher la tuile disponible
    const matchingTile =
      availableTiles.find((t) => t.letter === neededLetter) ||
      placedSlots.find((s, idx) => idx > targetIndex && s?.letter === neededLetter);

    if (matchingTile) {
      soundFX.playTileClick();
      // Si la tuile était déjà placée ailleurs, la libérer
      const nextSlots = placedSlots.map((s) => (s?.id === matchingTile.id ? null : s));
      nextSlots[targetIndex] = matchingTile;
      setPlacedSlots(nextSlots);
      setAvailableTiles((prev) => prev.filter((t) => t.id !== matchingTile.id));
    }
  };

  // Révéler la solution (zéro blocage)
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
    }, 700);
  };

  return (
    <div className="space-y-5 w-full max-w-lg mx-auto">
      {/* Indice / Définition mystère */}
      <div className="rounded-2xl p-3.5 bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
        <Lightbulb className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-200/90 leading-relaxed">
          <span className="font-bold text-amber-400 block mb-0.5">Le Mot Mystère ({cleanTarget.length} lettres) :</span>
          {mysteryClue}
        </div>
      </div>

      {/* Slots du mot cible (Grille de Scrabble) */}
      <motion.div
        animate={shakeError ? { x: [-8, 8, -6, 6, -3, 3, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="flex flex-wrap justify-center gap-1.5 sm:gap-2 p-3 sm:p-4 rounded-2xl bg-card/60 border border-border/70 backdrop-blur-md shadow-inner"
      >
        {placedSlots.map((slot, index) => (
          <button
            key={`slot_${index}`}
            type="button"
            onClick={() => slot && handleRemoveTile(index)}
            disabled={isSolved || !slot}
            className={cn(
              'relative w-10 h-13 sm:w-11 sm:h-14 rounded-xl font-headline font-black text-lg sm:text-xl transition-all duration-200 flex flex-col items-center justify-center select-none shadow-sm cursor-pointer',
              slot
                ? isSolved
                  ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-white border-2 border-emerald-300 shadow-emerald-500/30'
                  : 'bg-gradient-to-b from-amber-100 to-amber-200 text-amber-950 border-2 border-amber-300 active:scale-95 shadow-md hover:brightness-105'
                : 'border-2 border-dashed border-muted-foreground/30 bg-muted/20 text-transparent cursor-default'
            )}
          >
            {slot ? (
              <>
                <span>{slot.letter}</span>
                <span className="absolute bottom-1 right-1.5 text-[8px] font-bold text-amber-900/70">
                  {slot.points}
                </span>
              </>
            ) : (
              <span className="text-xs text-muted-foreground/40 font-mono">_</span>
            )}
          </button>
        ))}
      </motion.div>

      {/* Présentoir des tuiles disponibles (Le Rack en bois moderne) */}
      <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-b from-amber-950/40 via-amber-900/30 to-amber-950/50 border border-amber-800/40 shadow-lg">
        <p className="text-[10px] uppercase font-bold tracking-widest text-amber-300/70 text-center mb-2.5">
          Vos tuiles de lettres ({availableTiles.length} disponibles)
        </p>
        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 min-h-[58px] items-center">
          <AnimatePresence>
            {availableTiles.map((tile) => (
              <motion.button
                key={tile.id}
                layout
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.7, opacity: 0 }}
                whileHover={{ scale: 1.08, y: -2 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => handleSelectTile(tile)}
                className="relative w-10 h-13 sm:w-11 sm:h-14 rounded-xl bg-gradient-to-b from-amber-50 to-amber-100 hover:from-white hover:to-amber-50 text-amber-950 border-2 border-amber-200 shadow-md font-headline font-black text-lg sm:text-xl flex flex-col items-center justify-center select-none cursor-pointer transition-colors active:scale-90"
              >
                <span>{tile.letter}</span>
                <span className="absolute bottom-1 right-1.5 text-[8px] font-bold text-amber-900/70">
                  {tile.points}
                </span>
              </motion.button>
            ))}
          </AnimatePresence>
          {availableTiles.length === 0 && !isSolved && (
            <p className="text-xs text-muted-foreground italic text-center py-2">
              Toutes les tuiles sont posées ! Touchez une tuile ci-dessus pour la modifier.
            </p>
          )}
        </div>
      </div>

      {/* Barre d'actions d'aide (Effacer, Indice, Révéler) */}
      {!isSolved && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="text-xs text-muted-foreground hover:text-foreground gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Effacer tout</span>
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleGiveClue}
              className="text-xs gap-1.5 border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Indice</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRevealSolution}
              className="text-xs text-muted-foreground hover:text-foreground gap-1"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Solution</span>
            </Button>
          </div>
        </div>
      )}

      {/* Message de victoire immédiat */}
      {isSolved && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-center flex items-center justify-center gap-2 text-emerald-300 font-bold text-sm shadow-md"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-400 animate-bounce" />
          <span>Bravo ! Vous avez reconstitué le mot clé : « {cleanTarget} »</span>
        </motion.div>
      )}
    </div>
  );
}
