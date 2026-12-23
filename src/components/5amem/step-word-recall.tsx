'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Layers,
  CheckCircle2,
  XCircle,
  Sparkles,
  Check,
  X,
  RotateCcw,
  HelpCircle,
} from 'lucide-react';
import type { DailyWordRecall } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface StepWordRecallProps {
  wordRecall: DailyWordRecall;
  bannerImageUrl?: string;
  onSolved: (firstTry: boolean, mistakesCount?: number) => void;
}

function deterministicShuffleStrings(items: string[], seedStr: string): string[] {
  const copy = [...items];
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function StepWordRecall({
  wordRecall,
  bannerImageUrl = '/images/5amem/step2-rareword.jpg',
  onSolved,
}: StepWordRecallProps) {
  const isEn = wordRecall.language === 'en';
  const [bannerSrc, setBannerSrc] = useState(
    bannerImageUrl || '/images/5amem/step2-rareword.jpg'
  );

  // État modes QCM ('find_definition' | 'find_word_from_definition')
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [wrongQuizIndices, setWrongQuizIndices] = useState<number[]>([]);
  const wrongQuizRef = React.useRef<number[]>([]);
  const [quizSolved, setQuizSolved] = useState(false);

  // État mode placement en contexte ('place_in_context')
  const segments = wordRecall.segments || [];
  const slotCount = segments.length;
  const [placedWords, setPlacedWords] = useState<Array<string | null>>(() =>
    new Array(slotCount).fill(null)
  );
  const [lockedSlots, setLockedSlots] = useState<number[]>([]);
  const [wrongSlots, setWrongSlots] = useState<number[]>([]);
  const [activeSlot, setActiveSlot] = useState<number | null>(0);
  const [wrongChecks, setWrongChecks] = useState(0);
  const wrongChecksRef = React.useRef(0);
  const [contextSolved, setContextSolved] = useState(false);
  const [showDefHints, setShowDefHints] = useState(false);

  const bankWords = useMemo(() => {
    const seen = new Set<string>();
    const all: string[] = [];
    for (const seg of segments) {
      if (!seen.has(seg.expectedWord)) {
        seen.add(seg.expectedWord);
        all.push(seg.expectedWord);
      }
    }
    for (const d of wordRecall.distractorWords || []) {
      if (d && !seen.has(d)) {
        seen.add(d);
        all.push(d);
      }
    }
    const shuffled = deterministicShuffleStrings(
      all,
      `recall-bank:${wordRecall.title}:${all.join('|')}`
    );
    if (
      shuffled.length >= 2 &&
      segments.every((seg, i) => shuffled[i] === seg.expectedWord)
    ) {
      [shuffled[0], shuffled[shuffled.length - 1]] = [
        shuffled[shuffled.length - 1],
        shuffled[0],
      ];
    }
    return shuffled;
  }, [segments, wordRecall.distractorWords, wordRecall.title]);

  const filledCount = placedWords.filter(Boolean).length;
  const allFilled = slotCount > 0 && filledCount === slotCount;

  const handleQuizChoice = (idx: number) => {
    if (quizSolved || wrongQuizRef.current.includes(idx)) return;
    const isCorrect = idx === (wordRecall.correctIndex ?? 0);
    setSelectedIdx(idx);
    if (isCorrect) {
      soundFX.playSuccess();
      setQuizSolved(true);
      const mistakes = wrongQuizRef.current.length;
      onSolved(mistakes === 0, mistakes);
    } else {
      soundFX.playError();
      wrongQuizRef.current = [...wrongQuizRef.current, idx];
      setWrongQuizIndices(wrongQuizRef.current);
    }
  };

  const findNextOpenSlot = (
    nextPlaced: Array<string | null>,
    fromIdx: number
  ): number | null => {
    for (let offset = 1; offset <= slotCount; offset++) {
      const idx = (fromIdx + offset) % slotCount;
      if (!lockedSlots.includes(idx) && !nextPlaced[idx]) return idx;
    }
    return null;
  };

  const handleSlotTap = (idx: number) => {
    if (contextSolved || lockedSlots.includes(idx)) return;
    soundFX.playTileClick();
    if (placedWords[idx]) {
      const next = [...placedWords];
      next[idx] = null;
      setPlacedWords(next);
      setWrongSlots((prev) => prev.filter((x) => x !== idx));
      setActiveSlot(idx);
    } else {
      setActiveSlot(idx);
    }
  };

  const handleBankWordTap = (word: string) => {
    if (contextSolved) return;
    const placedIdx = placedWords.findIndex((w) => w === word);
    if (placedIdx !== -1) {
      if (lockedSlots.includes(placedIdx)) return;
      soundFX.playTileClick();
      const next = [...placedWords];
      next[placedIdx] = null;
      setPlacedWords(next);
      setWrongSlots((prev) => prev.filter((x) => x !== placedIdx));
      setActiveSlot(placedIdx);
      return;
    }

    let targetIdx = activeSlot;
    if (
      targetIdx === null ||
      targetIdx < 0 ||
      targetIdx >= slotCount ||
      lockedSlots.includes(targetIdx) ||
      Boolean(placedWords[targetIdx])
    ) {
      targetIdx = placedWords.findIndex((w, i) => !w && !lockedSlots.includes(i));
    }
    if (targetIdx === -1) return;

    soundFX.playTileClick();
    const next = [...placedWords];
    next[targetIdx] = word;
    setPlacedWords(next);
    setWrongSlots((prev) => prev.filter((x) => x !== targetIdx));
    setActiveSlot(findNextOpenSlot(next, targetIdx));
  };

  const handleVerifyContext = () => {
    if (!allFilled || contextSolved) return;
    const nextLocked = new Set(lockedSlots);
    const nextWrong: number[] = [];
    segments.forEach((seg, idx) => {
      if (nextLocked.has(idx)) return;
      if (placedWords[idx] === seg.expectedWord) {
        nextLocked.add(idx);
      } else {
        nextWrong.push(idx);
      }
    });

    if (nextWrong.length === 0 && nextLocked.size === slotCount) {
      setLockedSlots(Array.from(nextLocked));
      setWrongSlots([]);
      setActiveSlot(null);
      setContextSolved(true);
      soundFX.playSuccess();
      const mistakes = wrongChecksRef.current;
      onSolved(mistakes === 0, mistakes);
    } else {
      setLockedSlots(Array.from(nextLocked));
      setWrongSlots(nextWrong);
      wrongChecksRef.current += 1;
      setWrongChecks(wrongChecksRef.current);
      setActiveSlot(nextWrong[0] ?? null);
      soundFX.playError();
    }
  };

  const handleResetUnlocked = () => {
    if (contextSolved) return;
    soundFX.playTileClick();
    const next = placedWords.map((val, idx) =>
      lockedSlots.includes(idx) ? val : null
    );
    setPlacedWords(next);
    setWrongSlots([]);
    const openIdx = next.findIndex((v, i) => !v && !lockedSlots.includes(i));
    setActiveSlot(openIdx === -1 ? null : openIdx);
  };

  const modeBadgeText =
    wordRecall.mode === 'place_in_context'
      ? isEn
        ? 'Recall • Place Words'
        : 'Rappel • Mots en contexte'
      : wordRecall.mode === 'find_definition'
        ? isEn
          ? 'Recall • True Definition'
          : 'Rappel • Trouver la définition'
        : isEn
          ? 'Recall • Find Old Word'
          : 'Rappel • Retrouver le mot';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Layers className="h-3 w-3" />
          <span>{modeBadgeText}</span>
        </Badge>

        {wordRecall.mode === 'place_in_context' && !contextSolved && segments.length > 0 && (
          <button
            type="button"
            onClick={() => setShowDefHints((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/15 text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>
              {showDefHints
                ? isEn
                  ? 'Hide definitions'
                  : 'Masquer l’aide'
                : isEn
                  ? 'Definition hints'
                  : 'Rappel définitions'}
            </span>
          </button>
        )}
      </div>

      <Card className="rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-white/85 dark:border-white/15 shadow-[0_8px_32px_rgba(245,158,11,0.1)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden">
        <div className="relative h-20 sm:h-24 w-full overflow-hidden">
          <img
            src={bannerSrc}
            alt={wordRecall.title}
            onError={() => setBannerSrc('/images/5amem/step2-rareword.jpg')}
            className="w-full h-full object-cover object-center opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/35 to-transparent dark:from-slate-900/95 dark:via-slate-900/35" />
          <div className="absolute bottom-2 left-4 right-4 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100 truncate">
              {wordRecall.title}
            </span>
            {wordRecall.sourceDate && (
              <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 bg-white/75 dark:bg-slate-900/75 px-2 py-0.5 rounded-full">
                {wordRecall.sourceDate}
              </span>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 pt-2 space-y-3.5">
          {wordRecall.mode === 'place_in_context' ? (
            <>
              {wordRecall.intro && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  {wordRecall.intro}
                </p>
              )}

              <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/10 font-serif text-xs sm:text-sm leading-loose text-slate-800 dark:text-slate-100">
                {segments.map((seg, idx) => {
                  const placed = placedWords[idx];
                  const isLocked = lockedSlots.includes(idx);
                  const isWrong = wrongSlots.includes(idx);
                  const isActive = activeSlot === idx && !contextSolved;

                  return (
                    <React.Fragment key={`wr_seg_${idx}`}>
                      <span>{seg.textBefore}</span>
                      <button
                        type="button"
                        disabled={isLocked || contextSolved}
                        onClick={() => handleSlotTap(idx)}
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 mx-1 rounded-xl font-sans font-bold text-xs align-baseline transition-all border',
                          isLocked
                            ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-800 dark:text-emerald-200 cursor-default'
                            : isWrong
                              ? 'bg-rose-500/15 border-rose-500/60 text-rose-700 dark:text-rose-200 ring-2 ring-rose-500/25 cursor-pointer'
                              : placed
                                ? 'bg-amber-500/15 border-amber-500/45 text-amber-900 dark:text-amber-100 hover:bg-amber-500/25 cursor-pointer'
                                : isActive
                                  ? 'bg-amber-500/15 border-amber-500 text-amber-900 dark:text-amber-200 ring-2 ring-amber-500/30 border-dashed cursor-pointer animate-pulse'
                                  : 'bg-white/75 dark:bg-white/5 border-dashed border-slate-400/60 dark:border-white/25 text-slate-500 dark:text-slate-300 hover:border-amber-500/60 cursor-pointer'
                        )}
                      >
                        {isLocked && <Check className="h-3 w-3 shrink-0" />}
                        {isWrong && <X className="h-3 w-3 shrink-0" />}
                        <span>
                          {isLocked
                            ? seg.insertedForm || seg.expectedWord
                            : placed
                              ? placed
                              : `[ ${idx + 1} ]`}
                        </span>
                      </button>
                    </React.Fragment>
                  );
                })}
                <span>{wordRecall.endingText}</span>
              </div>

              {!contextSolved && wrongSlots.length > 0 && (
                <p className="text-[11px] font-semibold text-center text-rose-600 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-2.5 py-1">
                  {isEn
                    ? `${lockedSlots.length}/${slotCount} right! Adjust the red slots. (${wrongChecks} failed check${wrongChecks > 1 ? 's' : ''}: −${wrongChecks} pt)`
                    : `${lockedSlots.length}/${slotCount} bien placés ! Ajustez les emplacements rouges. (${wrongChecks} essai${wrongChecks > 1 ? 's' : ''} raté${wrongChecks > 1 ? 's' : ''} : −${wrongChecks} pt)`}
                </p>
              )}

              <AnimatePresence>
                {showDefHints && !contextSolved && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-3 rounded-2xl bg-amber-500/[0.08] border border-amber-500/25 space-y-1 text-[11px]">
                      {segments.map((seg) => (
                        <p key={seg.expectedWord} className="text-slate-700 dark:text-slate-200">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {seg.expectedWord}
                          </span>{' '}
                          — {seg.definition}
                        </p>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {!contextSolved ? (
                <div className="space-y-2.5 pt-2 border-t border-slate-900/10 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {isEn
                        ? 'Tap your previously learned words to place them:'
                        : 'Touchez vos anciens mots appris pour les placer :'}
                    </p>
                    {filledCount > lockedSlots.length && (
                      <button
                        type="button"
                        onClick={handleResetUnlocked}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{isEn ? 'Clear' : 'Effacer'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 justify-center">
                    {bankWords.map((word) => {
                      const placedIdx = placedWords.findIndex((p) => p === word);
                      const isPlaced = placedIdx !== -1;
                      const isLocked = isPlaced && lockedSlots.includes(placedIdx);
                      return (
                        <motion.button
                          key={word}
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          disabled={isLocked}
                          onClick={() => handleBankWordTap(word)}
                          className={cn(
                            'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all inline-flex items-center gap-1.5',
                            isLocked
                              ? 'opacity-35 bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 cursor-default'
                              : isPlaced
                                ? 'bg-amber-500/10 border-amber-500/35 text-amber-800 dark:text-amber-200 cursor-pointer'
                                : 'bg-white/85 dark:bg-white/[0.08] hover:bg-amber-500/15 border-slate-200/80 dark:border-white/15 hover:border-amber-500/50 text-slate-900 dark:text-white shadow-xs cursor-pointer'
                          )}
                        >
                          <span>{word}</span>
                          {isPlaced && (
                            <span className="text-[10px] px-1.5 rounded-full bg-slate-900/10 dark:bg-white/15 font-mono">
                              #{placedIdx + 1}
                            </span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>

                  <Button
                    type="button"
                    disabled={!allFilled}
                    onClick={handleVerifyContext}
                    className={cn(
                      'w-full h-10 rounded-xl text-xs font-bold gap-2 transition-all cursor-pointer',
                      allFilled
                        ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-white shadow-sm'
                        : 'bg-slate-200/80 dark:bg-white/10 text-slate-400 dark:text-slate-500'
                    )}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {allFilled
                        ? isEn
                          ? 'Verify words'
                          : 'Vérifier mes choix'
                        : isEn
                          ? `Place ${slotCount - filledCount} more word${slotCount - filledCount > 1 ? 's' : ''}`
                          : `Encore ${slotCount - filledCount} mot${slotCount - filledCount > 1 ? 's' : ''} à placer`}
                    </span>
                  </Button>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-1.5 text-xs">
                  <p className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {isEn ? 'Previous words reactivated!' : 'Anciens mots réactivés avec justesse !'}
                    </span>
                  </p>
                  {segments.map((seg) => (
                    <p key={seg.expectedWord} className="text-[11px] text-slate-700 dark:text-slate-200">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {seg.expectedWord}
                      </span>{' '}
                      — {seg.definition}
                    </p>
                  ))}
                </div>
              )}
            </>
          ) : (
            /* Modes QCM : 'find_definition' | 'find_word_from_definition' */
            <>
              <div className="p-3.5 rounded-2xl bg-amber-500/[0.08] border border-amber-500/25 text-center space-y-1.5">
                {wordRecall.sourceTheme && (
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    {isEn ? `Learned from: ${wordRecall.sourceTheme}` : `Découvert dans : ${wordRecall.sourceTheme}`}
                  </p>
                )}

                {wordRecall.mode === 'find_definition' ? (
                  <h3 className="text-2xl font-headline font-black text-slate-900 dark:text-white">
                    {wordRecall.focusWord}
                  </h3>
                ) : (
                  <p className="text-xs sm:text-sm font-serif italic text-slate-800 dark:text-slate-100 leading-relaxed">
                    « {wordRecall.focusDefinition} »
                  </p>
                )}
              </div>

              {wordRecall.prompt && (
                <p className="text-xs font-semibold text-center text-slate-800 dark:text-slate-100">
                  {wordRecall.prompt}
                </p>
              )}

              <div
                className={cn(
                  'gap-2',
                  wordRecall.mode === 'find_word_from_definition'
                    ? 'grid grid-cols-2'
                    : 'flex flex-col'
                )}
              >
                {(wordRecall.choices || []).map((choice, idx) => {
                  const isCorrectChoice = idx === (wordRecall.correctIndex ?? 0);
                  const isWrongPicked = wrongQuizIndices.includes(idx);
                  const isSelected = selectedIdx === idx;
                  const showCorrectHighlight = quizSolved && isCorrectChoice;

                  return (
                    <button
                      key={`${choice}_${idx}`}
                      type="button"
                      disabled={quizSolved || isWrongPicked}
                      onClick={() => handleQuizChoice(idx)}
                      className={cn(
                        'px-3.5 py-2.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 cursor-pointer',
                        wordRecall.mode === 'find_word_from_definition'
                          ? 'font-bold justify-center text-center'
                          : 'text-left font-medium',
                        showCorrectHighlight
                          ? 'bg-emerald-500/15 border-emerald-500/55 text-emerald-800 dark:text-emerald-200 font-bold'
                          : isWrongPicked
                            ? 'bg-rose-500/15 border-rose-500/45 text-rose-700 dark:text-rose-300 opacity-65 line-through cursor-default'
                            : isSelected
                              ? 'bg-amber-500/15 border-amber-500/50 text-slate-900 dark:text-white'
                              : 'bg-white/80 dark:bg-white/[0.06] hover:bg-amber-500/10 border-slate-200/80 dark:border-white/15 text-slate-800 dark:text-slate-100'
                      )}
                    >
                      <span>{choice}</span>
                      {showCorrectHighlight && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      {isWrongPicked && (
                        <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {quizSolved && wordRecall.explanation && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-slate-800 dark:text-slate-100 leading-relaxed flex items-start gap-2"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{wordRecall.explanation}</span>
                </motion.div>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
