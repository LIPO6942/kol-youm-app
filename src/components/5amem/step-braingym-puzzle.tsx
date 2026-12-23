'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  Brain,
  Search,
  Zap,
  Compass,
  Gem,
  Shield,
  Clock,
  Award,
  Puzzle,
  Landmark,
  Target,
} from 'lucide-react';
import type { DailyBrainGym, ExpressionLanguage, Step3Variant } from '@/lib/5amem/capsule-types';
import {
  computeOrderSequencePenalty,
  getOrderPenaltyForNthMistake,
  formatSchoolGradeScore,
} from '@/lib/5amem/capsule-grading';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';
import WordRevealText from './word-reveal-text';

interface StepBrainGymPuzzleProps {
  brainGym: DailyBrainGym;
  variant?: Step3Variant;
  bannerImageUrl?: string;
  language?: ExpressionLanguage;
  onSolved: (
    firstTry: boolean,
    orderMistakesCount?: number,
    gridMistakesCount?: number,
    usedFiftyFifty?: boolean
  ) => void;
}

const LETTERS = ['A', 'B', 'C', 'D'];

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  search: Search,
  zap: Zap,
  compass: Compass,
  gem: Gem,
  shield: Shield,
  clock: Clock,
  sparkles: Sparkles,
  award: Award,
  puzzle: Puzzle,
  landmark: Landmark,
  target: Target,
};

const FALLBACK_ICONS = [Search, Zap, Compass, Gem];

function renderOptionIcon(token: string | undefined, idx: number) {
  const key = (token || '').trim().toLowerCase();
  const IconComp = ICON_MAP[key] || FALLBACK_ICONS[idx % FALLBACK_ICONS.length];
  return <IconComp className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />;
}

export default function StepBrainGymPuzzle({
  brainGym,
  variant = 'classic',
  bannerImageUrl = '/images/5amem/step3-braingym.jpg',
  language = 'fr',
  onSolved,
}: StepBrainGymPuzzleProps) {
  const isEn = language === 'en';
  const isOrderMode = brainGym.mechanic === 'order' && Array.isArray(brainGym.correctOrder);
  const isEliminationMode = !isOrderMode && variant === 'reverse_eliminate' && brainGym.options.length >= 2;
  const isFiftyFiftyMode = !isOrderMode && variant === 'fifty_fifty_hint' && brainGym.options.length >= 3;
  const [selectedGridOption, setSelectedGridOption] = useState<number | null>(null);
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);
  const [elimMistakesCount, setElimMistakesCount] = useState(0);
  const elimMistakesRef = React.useRef(0);
  const [usedFiftyFifty, setUsedFiftyFifty] = useState(false);
  const [bannerSrc, setBannerSrc] = useState(bannerImageUrl || '/images/5amem/step3-braingym.jpg');

  const handleActivateFiftyFifty = () => {
    if (usedFiftyFifty || selectedGridOption !== null) return;
    soundFX.playTileClick();
    const wrong = brainGym.options
      .map((_, i) => i)
      .filter((i) => i !== brainGym.correctIndex)
      .slice(0, Math.min(2, brainGym.options.length - 2));
    setEliminatedIndices(wrong);
    setUsedFiftyFifty(true);
  };

  const [orderSlots, setOrderSlots] = useState<(number | null)[]>(() =>
    new Array(brainGym.options.length).fill(null)
  );
  const [orderCompleted, setOrderCompleted] = useState(false);
  const [orderMistakesCount, setOrderMistakesCount] = useState(0);
  const orderMistakesRef = React.useRef(0);
  const [shakeOrder, setShakeOrder] = useState(false);

  const handleSelectGrid = (idx: number) => {
    if (isEliminationMode) {
      if (eliminatedIndices.length >= brainGym.options.length - 1) return;
      if (eliminatedIndices.includes(idx)) return;

      if (idx === brainGym.correctIndex) {
        soundFX.playError();
        elimMistakesRef.current += 1;
        setElimMistakesCount(elimMistakesRef.current);
        return;
      }

      const nextElim = [...eliminatedIndices, idx];
      setEliminatedIndices(nextElim);
      if (nextElim.length >= brainGym.options.length - 1) {
        setSelectedGridOption(brainGym.correctIndex);
        soundFX.playSuccess();
        const mistakes = elimMistakesRef.current;
        onSolved(mistakes === 0, undefined, mistakes, usedFiftyFifty);
      } else {
        soundFX.playTileClick();
      }
      return;
    }

    if (selectedGridOption !== null) return;
    setSelectedGridOption(idx);
    const isCorrect = idx === brainGym.correctIndex;
    if (isCorrect) soundFX.playSuccess();
    else soundFX.playError();
    onSolved(isCorrect, undefined, isCorrect ? 0 : 1, usedFiftyFifty);
  };

  const handlePickOrderOption = (optionIdx: number) => {
    if (orderCompleted) return;
    if (orderSlots.includes(optionIdx)) return;

    const emptySlot = orderSlots.findIndex((s) => s === null);
    if (emptySlot === -1) return;

    soundFX.playTileClick();
    const next = [...orderSlots];
    next[emptySlot] = optionIdx;
    setOrderSlots(next);

    if (next.every((s) => s !== null)) {
      const target = brainGym.correctOrder!;
      const isMatch = next.every((val, i) => val === target[i]);
      if (isMatch) {
        setOrderCompleted(true);
        soundFX.playSuccess();
        const mistakes = orderMistakesRef.current;
        onSolved(mistakes === 0, mistakes);
      } else {
        orderMistakesRef.current += 1;
        setOrderMistakesCount(orderMistakesRef.current);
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
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Brain className="h-3 w-3" />
          <span>{isOrderMode ? (isEn ? 'Logical Sequence' : 'Séquence Logique') : brainGym.title}</span>
        </Badge>
        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
          {isOrderMode
            ? isEn
              ? 'Order 1 to 4'
              : 'Classez 1 à 4'
            : isEliminationMode
              ? isEn
                ? 'Eliminate Traps'
                : 'Mode Élimination'
              : isFiftyFiftyMode
                ? isEn
                  ? '50/50 Focus'
                  : 'Énigme 50/50'
                : isEn
                  ? 'Visual Grid'
                  : 'Grille visuelle'}
        </span>
      </div>

      <Card className="rounded-3xl bg-white/70 dark:bg-slate-900/60 backdrop-blur-2xl border border-white/80 dark:border-white/10 shadow-[0_8px_32px_rgba(79,70,229,0.08)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden">
        <div className="relative h-20 sm:h-24 w-full overflow-hidden">
          <img
            src={bannerSrc}
            alt={isEn ? 'Logic puzzle' : 'Puzzle logique'}
            onError={() => setBannerSrc('/images/5amem/step3-braingym.jpg')}
            className="w-full h-full object-cover object-center opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent dark:from-slate-900/95 dark:via-slate-900/35" />
        </div>

        <div className="p-4 sm:p-5 pt-2 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed flex-1">
              <WordRevealText text={brainGym.prompt} wordDelayMs={32} />
            </p>
            {isFiftyFiftyMode && !isSolved && !usedFiftyFifty && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleActivateFiftyFifty}
                className="shrink-0 h-7 px-2.5 text-[10px] font-bold rounded-full border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
              >
                50/50 (−0,5)
              </Button>
            )}
          </div>

          {isEliminationMode && !isSolved && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                {isEn
                  ? `Tap the wrong options one by one to isolate the truth (${eliminatedIndices.length}/${brainGym.options.length - 1})`
                  : `Éliminez les ${brainGym.options.length - 1} fausses pistes une par une pour isoler la vraie réponse (${eliminatedIndices.length}/${brainGym.options.length - 1})`}
              </p>
              {elimMistakesCount > 0 && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-2.5 py-1">
                  {isEn
                    ? `${elimMistakesCount} wrong tap${elimMistakesCount > 1 ? 's' : ''} (−${elimMistakesCount} pt)`
                    : `${elimMistakesCount} erreur${elimMistakesCount > 1 ? 's' : ''} (−${elimMistakesCount} pt)`}
                </p>
              )}
            </div>
          )}

          {isOrderMode ? (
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
                      'p-2.5 rounded-2xl border text-left transition-all min-h-[54px] flex items-center gap-2 cursor-pointer backdrop-blur-md',
                      optIdx !== null
                        ? orderCompleted
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-800 dark:text-emerald-200'
                          : 'bg-indigo-500/10 border-indigo-500/40 text-slate-900 dark:text-slate-100 hover:bg-indigo-500/15'
                        : 'border-dashed border-slate-300 dark:border-white/15 bg-slate-900/[0.02] dark:bg-white/[0.02] text-slate-400 cursor-default'
                    )}
                  >
                    <span className="w-5 h-5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold text-[10px] flex items-center justify-center shrink-0">
                      {slotIdx + 1}
                    </span>
                    <span className="text-[11px] leading-tight line-clamp-2">
                      {optIdx !== null
                        ? brainGym.options[optIdx]
                        : isEn
                        ? 'Empty slot'
                        : 'Emplacement libre'}
                    </span>
                  </button>
                ))}
              </motion.div>

              {!orderCompleted && orderMistakesCount > 0 && (
                <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2 flex-wrap">
                  <span>
                    {isEn
                      ? `Wrong order (#${orderMistakesCount}): −${formatSchoolGradeScore(getOrderPenaltyForNthMistake(orderMistakesCount), 'en')} pt`
                      : `Ordre incorrect (essai raté n°${orderMistakesCount}) : −${formatSchoolGradeScore(getOrderPenaltyForNthMistake(orderMistakesCount), 'fr')} pt`}
                  </span>
                  <span className="font-bold">
                    {isEn
                      ? `Total: −${formatSchoolGradeScore(computeOrderSequencePenalty(orderMistakesCount), 'en')} pt`
                      : `Total : −${formatSchoolGradeScore(computeOrderSequencePenalty(orderMistakesCount), 'fr')} pt`}
                  </span>
                </div>
              )}

              {!orderCompleted && (
                <div className="space-y-2 pt-1 border-t border-slate-900/10 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                      {isEn ? 'Tap in the right order:' : 'Touchez dans le bon ordre :'}
                    </span>
                    {orderSlots.some((s) => s !== null) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleResetOrder}
                        className="h-6 px-2 text-[10px] gap-1 text-slate-500 dark:text-slate-400"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{isEn ? 'Reset' : 'Vider'}</span>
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
                            'p-2.5 rounded-2xl border text-left text-[11px] font-medium transition-all flex items-start gap-2 cursor-pointer backdrop-blur-md',
                            isUsed
                              ? 'opacity-30 border-slate-200 dark:border-white/10 bg-slate-100/50 dark:bg-white/[0.02] cursor-default'
                              : 'bg-white/75 dark:bg-white/[0.05] hover:bg-indigo-500/10 border-slate-200/80 dark:border-white/15 hover:border-indigo-500/45 text-slate-800 dark:text-slate-100 shadow-xs'
                          )}
                        >
                          <div className="mt-0.5">{renderOptionIcon(brainGym.optionBadges?.[idx], idx)}</div>
                          <span className="leading-snug">{opt}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div
              className={cn(
                'grid gap-2.5',
                isFiftyFiftyMode ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
              )}
            >
              {brainGym.options.map((opt, idx) => {
                const isSelected = selectedGridOption === idx;
                const isCorrect = idx === brainGym.correctIndex;
                const isEliminated = eliminatedIndices.includes(idx);
                const hasAnswered = selectedGridOption !== null;

                return (
                  <motion.button
                    key={idx}
                    type="button"
                    whileTap={!hasAnswered && !isEliminated ? { scale: 0.97 } : undefined}
                    onClick={() => handleSelectGrid(idx)}
                    disabled={isEliminated}
                    className={cn(
                      'p-3 rounded-2xl text-left text-xs font-medium transition-all border flex flex-col justify-between gap-2 cursor-pointer relative backdrop-blur-md',
                      !hasAnswered &&
                        !isEliminated &&
                        'bg-white/75 dark:bg-white/[0.05] hover:bg-indigo-500/10 border-slate-200/80 dark:border-white/15 hover:border-indigo-500/45 text-slate-800 dark:text-slate-100',
                      isEliminated &&
                        !hasAnswered &&
                        'bg-slate-200/60 dark:bg-white/[0.03] border-slate-300/60 dark:border-white/10 text-slate-400 line-through opacity-55 cursor-default',
                      hasAnswered &&
                        isCorrect &&
                        'bg-emerald-500/15 border-emerald-500/50 text-emerald-800 dark:text-emerald-200 font-bold',
                      hasAnswered &&
                        isSelected &&
                        !isCorrect &&
                        'bg-rose-500/15 border-rose-500/50 text-rose-800 dark:text-rose-200',
                      hasAnswered && !isSelected && !isCorrect && 'opacity-45 border-slate-200/50 dark:border-white/5'
                    )}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="w-5 h-5 rounded-md bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold text-[10px] flex items-center justify-center">
                        {LETTERS[idx] || idx + 1}
                      </span>
                      {renderOptionIcon(brainGym.optionBadges?.[idx], idx)}
                    </div>
                    <span className="leading-snug">{opt}</span>
                    {hasAnswered && isCorrect && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 absolute bottom-2.5 right-2.5" />
                    )}
                    {hasAnswered && isSelected && !isCorrect && (
                      <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 absolute bottom-2.5 right-2.5" />
                    )}
                  </motion.button>
                );
              })}
            </div>
          )}

          {isSolved && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-xs leading-relaxed flex items-start gap-2"
            >
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" />
              <p className="text-slate-800 dark:text-slate-100">
                <WordRevealText text={brainGym.explanation} wordDelayMs={32} />
              </p>
            </motion.div>
          )}
        </div>
      </Card>
    </div>
  );
}
