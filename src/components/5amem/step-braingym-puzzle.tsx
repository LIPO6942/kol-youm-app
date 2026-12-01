'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, RotateCcw, Sparkles } from 'lucide-react';
import type { DailyBrainGym } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';
import WordRevealText from './word-reveal-text';

interface StepBrainGymPuzzleProps {
  brainGym: DailyBrainGym;
  onSolved: (firstTry: boolean) => void;
}

const LETTERS = ['A', 'B', 'C', 'D'];
const DEFAULT_BADGES = ['🔍', '⚡', '🧭', '💎'];

/** Petit visuel SVG compact et animé propre au type de puzzle (ne prend jamais trop de hauteur) */
function PuzzleVisualHeader({ type }: { type: DailyBrainGym['challengeType'] }) {
  return (
    <div className="h-16 w-full rounded-2xl bg-gradient-to-r from-indigo-500/10 via-violet-500/15 to-indigo-500/10 border border-indigo-400/20 flex items-center justify-center overflow-hidden relative">
      <svg viewBox="0 0 220 56" className="h-14 w-auto opacity-90" fill="none">
        {type === 'order' ? (
          <>
            <line x1="28" y1="28" x2="192" y2="28" stroke="#818cf8" strokeWidth="2" strokeDasharray="4 4" />
            {[35, 85, 135, 185].map((cx, i) => (
              <g key={cx}>
                <circle cx={cx} cy="28" r="13" fill="#1e1b4b" stroke="#a5b4fc" strokeWidth="2" />
                <text x={cx} y="32" textAnchor="middle" fill="#e0e7ff" fontSize="11" fontWeight="bold">
                  {i + 1}
                </text>
              </g>
            ))}
          </>
        ) : type === 'paradoxe' ? (
          <>
            <path d="M55 38 Q110 8 165 38" stroke="#a78bfa" strokeWidth="2.5" fill="none" />
            <circle cx="55" cy="38" r="8" fill="#4f46e5" stroke="#c4b5fd" strokeWidth="2" />
            <circle cx="165" cy="38" r="8" fill="#4f46e5" stroke="#c4b5fd" strokeWidth="2" />
            <polygon points="110,12 117,24 103,24" fill="#fbbf24" />
            <line x1="75" y1="45" x2="145" y2="45" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" />
          </>
        ) : (
          <>
            {[40, 90, 140, 180].map((x, idx) => (
              <rect
                key={x}
                x={x - 13}
                y="15"
                width="26"
                height="26"
                rx="7"
                fill={idx === 2 ? '#f59e0b33' : '#312e81'}
                stroke={idx === 2 ? '#fbbf24' : '#818cf8'}
                strokeWidth="2"
              />
            ))}
            <text x="140" y="32" textAnchor="middle" fill="#fcd34d" fontSize="13" fontWeight="bold">
              ?
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

export default function StepBrainGymPuzzle({ brainGym, onSolved }: StepBrainGymPuzzleProps) {
  const isOrderMode = brainGym.mechanic === 'order' && Array.isArray(brainGym.correctOrder);
  const badges = brainGym.optionBadges?.length === brainGym.options.length ? brainGym.optionBadges : DEFAULT_BADGES;

  // Mode Grid state
  const [selectedGridOption, setSelectedGridOption] = useState<number | null>(null);

  // Mode Order state : liste d'indices placés dans l'ordre [slot0, slot1, slot2, slot3]
  const [orderSlots, setOrderSlots] = useState<(number | null)[]>(() =>
    new Array(brainGym.options.length).fill(null)
  );
  const [orderCompleted, setOrderCompleted] = useState(false);
  const [orderFirstTry, setOrderFirstTry] = useState(true);
  const [shakeOrder, setShakeOrder] = useState(false);

  const handleSelectGrid = (idx: number) => {
    if (selectedGridOption !== null) return;
    setSelectedGridOption(idx);
    const isCorrect = idx === brainGym.correctIndex;
    if (isCorrect) soundFX.playSuccess();
    else soundFX.playError();
    onSolved(isCorrect);
  };

  // Mode Order : ajouter un item dans le premier socle libre
  const handlePickOrderOption = (optionIdx: number) => {
    if (orderCompleted) return;
    if (orderSlots.includes(optionIdx)) return;

    const emptySlot = orderSlots.findIndex((s) => s === null);
    if (emptySlot === -1) return;

    soundFX.playTileClick();
    const next = [...orderSlots];
    next[emptySlot] = optionIdx;
    setOrderSlots(next);

    // Si tous les socles sont remplis, vérifier l'ordre
    if (next.every((s) => s !== null)) {
      const target = brainGym.correctOrder!;
      const isMatch = next.every((val, i) => val === target[i]);
      if (isMatch) {
        setOrderCompleted(true);
        soundFX.playSuccess();
        onSolved(orderFirstTry);
      } else {
        setOrderFirstTry(false);
        soundFX.playError();
        setShakeOrder(true);
        setTimeout(() => setShakeOrder(false), 450);
      }
    }
  };

  const handleRemoveOrderSlot = (slotIdx: number) => {
    if (orderCompleted) return;
    if (orderSlots[slotIdx] === null) return;
    soundFX.playTileRemove();
    const next = [...orderSlots];
    next[slotIdx] = null;
    setOrderSlots(next);
  };

  const handleResetOrder = () => {
    if (orderCompleted) return;
    setOrderSlots(new Array(brainGym.options.length).fill(null));
  };

  const isSolved = isOrderMode ? orderCompleted : selectedGridOption !== null;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-indigo-500/15 text-indigo-300 border-indigo-500/30 text-[10px] uppercase font-bold">
          🧠 {isOrderMode ? 'Séquence Logique' : brainGym.title}
        </Badge>
        <span className="text-[10px] font-semibold text-muted-foreground uppercase">
          {isOrderMode ? 'Classez 1 → 4' : 'Grille visuelle'}
        </span>
      </div>

      <Card className="p-4 sm:p-5 rounded-3xl border-indigo-500/25 bg-gradient-to-br from-card via-card to-indigo-950/20 shadow-xl space-y-3.5">
        {/* Visuel SVG compact */}
        <PuzzleVisualHeader type={brainGym.challengeType} />

        {/* Consigne avec écriture mot à mot */}
        <p className="text-xs sm:text-sm font-semibold text-foreground/95 leading-relaxed">
          <WordRevealText text={brainGym.prompt} wordDelayMs={32} />
        </p>

        {isOrderMode ? (
          /* ── MODE ORDER : SOCLES 1 → 4 + CARTES À CLIQUER ── */
          <div className="space-y-3">
            <motion.div
              animate={shakeOrder ? { x: [-7, 7, -5, 5, 0] } : {}}
              transition={{ duration: 0.4 }}
              className="grid grid-cols-2 gap-2"
            >
              {orderSlots.map((optIdx, slotIdx) => (
                <button
                  key={`slot_${slotIdx}`}
                  type="button"
                  onClick={() => handleRemoveOrderSlot(slotIdx)}
                  disabled={orderCompleted || optIdx === null}
                  className={cn(
                    'p-2.5 rounded-2xl border text-left transition-all min-h-[56px] flex items-center gap-2 cursor-pointer',
                    optIdx !== null
                      ? orderCompleted
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-indigo-500/15 border-indigo-400/60 text-foreground hover:bg-indigo-500/20'
                      : 'border-dashed border-muted-foreground/30 bg-muted/20 text-muted-foreground cursor-default'
                  )}
                >
                  <span className="w-5 h-5 rounded-full bg-indigo-500/25 text-indigo-300 font-bold text-[10px] flex items-center justify-center shrink-0">
                    {slotIdx + 1}
                  </span>
                  <span className="text-[11px] leading-tight line-clamp-2">
                    {optIdx !== null ? brainGym.options[optIdx] : 'Vide...'}
                  </span>
                </button>
              ))}
            </motion.div>

            {!orderCompleted && (
              <div className="space-y-2 pt-1 border-t border-border/40">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                    Touchez dans le bon ordre :
                  </span>
                  {orderSlots.some((s) => s !== null) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleResetOrder}
                      className="h-6 px-2 text-[10px] gap-1 text-muted-foreground"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Vider</span>
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {brainGym.options.map((opt, idx) => {
                    const isUsed = orderSlots.includes(idx);
                    return (
                      <motion.button
                        key={idx}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        disabled={isUsed}
                        onClick={() => handlePickOrderOption(idx)}
                        className={cn(
                          'p-2.5 rounded-2xl border text-left text-[11px] font-medium transition-all flex items-start gap-2 cursor-pointer',
                          isUsed
                            ? 'opacity-30 border-border/30 bg-muted/20 cursor-default'
                            : 'bg-card hover:bg-indigo-500/10 border-border/80 hover:border-indigo-400/50 shadow-sm'
                        )}
                      >
                        <span className="text-base shrink-0 leading-none">{badges[idx]}</span>
                        <span className="leading-snug">{opt}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ── MODE GRID : GRILLE VISUELLE 2×2 A / B / C / D ── */
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {brainGym.options.map((opt, idx) => {
              const isSelected = selectedGridOption === idx;
              const isCorrect = idx === brainGym.correctIndex;
              const hasAnswered = selectedGridOption !== null;

              return (
                <motion.button
                  key={idx}
                  type="button"
                  whileTap={!hasAnswered ? { scale: 0.97 } : undefined}
                  onClick={() => handleSelectGrid(idx)}
                  className={cn(
                    'p-3 rounded-2xl text-left text-xs font-medium transition-all border flex flex-col justify-between gap-2 cursor-pointer relative',
                    !hasAnswered &&
                      'bg-background/60 hover:bg-indigo-500/10 border-border/70 hover:border-indigo-400/60',
                    hasAnswered && isCorrect && 'bg-emerald-500/15 border-emerald-400 text-emerald-200 font-bold',
                    hasAnswered && isSelected && !isCorrect && 'bg-rose-500/15 border-rose-400 text-rose-200',
                    hasAnswered && !isSelected && !isCorrect && 'opacity-45 border-border/30'
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="w-5 h-5 rounded-md bg-indigo-500/15 text-indigo-300 font-bold text-[10px] flex items-center justify-center">
                      {LETTERS[idx]}
                    </span>
                    <span className="text-base leading-none">{badges[idx]}</span>
                  </div>
                  <span className="leading-snug">{opt}</span>
                  {hasAnswered && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 absolute bottom-2.5 right-2.5" />
                  )}
                  {hasAnswered && isSelected && !isCorrect && (
                    <XCircle className="h-4 w-4 text-rose-400 absolute bottom-2.5 right-2.5" />
                  )}
                </motion.button>
              );
            })}
          </div>
        )}

        {/* Explication après résolution */}
        {isSolved && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-400/25 text-xs leading-relaxed flex items-start gap-2"
          >
            <Sparkles className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-foreground/90">
              <WordRevealText text={brainGym.explanation} wordDelayMs={32} />
            </p>
          </motion.div>
        )}
      </Card>
    </div>
  );
}
