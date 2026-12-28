'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  BookOpen,
  CheckCircle2,
  Globe,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Check,
  X,
} from 'lucide-react';
import type { DailyExpressionReview } from '@/lib/5amem/capsule-types';
import {
  canonicalizeExpressionPhraseKey,
  sanitizeBlankArticleOverlap,
} from '@/lib/5amem/word-guard';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface StepExpressionReviewStoryProps {
  review: DailyExpressionReview;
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

export default function StepExpressionReviewStory({
  review,
  bannerImageUrl = '/images/5amem/step1-expression.jpg',
  onSolved,
}: StepExpressionReviewStoryProps) {
  const isEn = review.language === 'en';
  const segments = review.segments || [];
  const slotCount = segments.length;

  const [bannerSrc, setBannerSrc] = useState(
    bannerImageUrl || '/images/5amem/step1-expression.jpg'
  );
  const [placedPhrases, setPlacedPhrases] = useState<Array<string | null>>(() =>
    new Array(slotCount).fill(null)
  );
  const [lockedSlots, setLockedSlots] = useState<number[]>([]);
  const [wrongSlots, setWrongSlots] = useState<number[]>([]);
  const [activeSlot, setActiveSlot] = useState<number | null>(0);
  const [wrongChecks, setWrongChecks] = useState(0);
  const wrongChecksRef = React.useRef(0);
  const [hasSolved, setHasSolved] = useState(false);
  const [showHints, setShowHints] = useState(false);

  const bankPhrases = useMemo(() => {
    const seen = new Set<string>();
    const all: string[] = [];
    for (const seg of segments) {
      const key = canonicalizeExpressionPhraseKey(seg.expectedPhrase);
      if (key && !seen.has(key)) {
        seen.add(key);
        all.push(seg.expectedPhrase);
      }
    }
    for (const d of review.distractorPhrases || []) {
      const key = canonicalizeExpressionPhraseKey(d);
      if (d && key && !seen.has(key)) {
        seen.add(key);
        all.push(d);
      }
    }
    const shuffled = deterministicShuffleStrings(
      all,
      `${review.capsuleNumber}|${review.language}|${review.storyTitle}|${all.join('|')}`
    );
    // Éviter que les premières expressions apparaissent exactement dans l'ordre 1..N
    if (
      shuffled.length >= 2 &&
      segments.every((seg, i) => shuffled[i] === seg.expectedPhrase)
    ) {
      [shuffled[0], shuffled[shuffled.length - 1]] = [
        shuffled[shuffled.length - 1],
        shuffled[0],
      ];
    }
    return shuffled;
  }, [segments, review.distractorPhrases, review.capsuleNumber, review.language, review.storyTitle]);

  const meaningsWithPhrase = useMemo(() => {
    const byPhrase = new Map<string, string>();
    for (const seg of segments) {
      if (seg.meaning) byPhrase.set(seg.expectedPhrase, seg.meaning);
    }
    return bankPhrases
      .map((phrase) => ({ phrase, meaning: byPhrase.get(phrase) || '' }))
      .filter((entry) => entry.meaning.length > 0);
  }, [segments, bankPhrases]);

  const filledCount = placedPhrases.filter(Boolean).length;
  const allFilled = filledCount === slotCount;

  const findNextEmptyUnlockedSlot = (
    nextPlaced: Array<string | null>,
    fromIndex: number
  ): number | null => {
    for (let offset = 1; offset <= slotCount; offset++) {
      const idx = (fromIndex + offset) % slotCount;
      if (!lockedSlots.includes(idx) && !nextPlaced[idx]) {
        return idx;
      }
    }
    return null;
  };

  const handleSlotTap = (idx: number) => {
    if (hasSolved || lockedSlots.includes(idx)) return;
    soundFX.playTileClick();

    if (placedPhrases[idx]) {
      const next = [...placedPhrases];
      next[idx] = null;
      setPlacedPhrases(next);
      setWrongSlots((prev) => prev.filter((x) => x !== idx));
      setActiveSlot(idx);
    } else {
      setActiveSlot(idx);
    }
  };

  const handleBankChipTap = (phrase: string) => {
    if (hasSolved) return;
    const placedIdx = placedPhrases.findIndex((p) => p === phrase);

    // Si déjà placée dans un trou non verrouillé, la retirer simplement
    if (placedIdx !== -1) {
      if (lockedSlots.includes(placedIdx)) return;
      soundFX.playTileClick();
      const next = [...placedPhrases];
      next[placedIdx] = null;
      setPlacedPhrases(next);
      setWrongSlots((prev) => prev.filter((x) => x !== placedIdx));
      setActiveSlot(placedIdx);
      return;
    }

    // Trouver le trou cible : activeSlot (si libre & déverrouillé) sinon prochain trou vide
    let targetIdx = activeSlot;
    if (
      targetIdx === null ||
      targetIdx < 0 ||
      targetIdx >= slotCount ||
      lockedSlots.includes(targetIdx) ||
      Boolean(placedPhrases[targetIdx])
    ) {
      targetIdx = placedPhrases.findIndex(
        (p, idx) => !p && !lockedSlots.includes(idx)
      );
    }
    if (targetIdx === -1) return;

    soundFX.playTileClick();
    const next = [...placedPhrases];
    next[targetIdx] = phrase;
    setPlacedPhrases(next);
    setWrongSlots((prev) => prev.filter((x) => x !== targetIdx));
    setActiveSlot(findNextEmptyUnlockedSlot(next, targetIdx));
  };

  const handleVerifyStory = () => {
    if (!allFilled || hasSolved) return;

    const nextLocked = new Set(lockedSlots);
    const nextWrong: number[] = [];

    segments.forEach((seg, idx) => {
      if (nextLocked.has(idx)) return;
      if (placedPhrases[idx] === seg.expectedPhrase) {
        nextLocked.add(idx);
      } else {
        nextWrong.push(idx);
      }
    });

    if (nextWrong.length === 0 && nextLocked.size === slotCount) {
      setLockedSlots(Array.from(nextLocked));
      setWrongSlots([]);
      setActiveSlot(null);
      setHasSolved(true);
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
    if (hasSolved) return;
    soundFX.playTileClick();
    const next = placedPhrases.map((val, idx) =>
      lockedSlots.includes(idx) ? val : null
    );
    setPlacedPhrases(next);
    setWrongSlots([]);
    const firstOpen = next.findIndex((v, i) => !v && !lockedSlots.includes(i));
    setActiveSlot(firstOpen === -1 ? null : firstOpen);
  };

  return (
    <div className="space-y-3">
      {/* En-tête Défi 10e Capsule */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Badge className="bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/30 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Globe className="h-3 w-3" />
          <span>
            {isEn
              ? `EN • Capsule #${review.capsuleNumber} Review`
              : `FR • Capsule n°${review.capsuleNumber} Révision`}
          </span>
          <span className="opacity-75">
            • {filledCount}/{slotCount}
          </span>
        </Badge>

        {meaningsWithPhrase.length > 0 && !hasSolved && (
          <button
            type="button"
            onClick={() => setShowHints((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/15 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-500/10 cursor-pointer transition-colors"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>
              {showHints
                ? isEn
                  ? 'Hide hints'
                  : 'Masquer les sens'
                : isEn
                  ? 'Meaning hints'
                  : 'Rappel des sens'}
            </span>
          </button>
        )}
      </div>

      <Card className="rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-white/85 dark:border-white/15 shadow-[0_8px_32px_rgba(14,165,233,0.1)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden">
        {/* Bannière */}
        <div className="relative h-20 sm:h-24 w-full overflow-hidden">
          <img
            src={bannerSrc}
            alt={review.storyTitle}
            onError={() => setBannerSrc('/images/5amem/step1-expression.jpg')}
            className="w-full h-full object-cover object-center opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/35 to-transparent dark:from-slate-900/95 dark:via-slate-900/35" />
          <div className="absolute bottom-2 left-4 right-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-800 dark:text-slate-100 truncate">
              <BookOpen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">{review.storyTitle}</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-500/30 shrink-0">
              {isEn ? 'Memory Story' : 'Histoire à trous'}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 pt-2 space-y-3.5">
          {review.storyContext && (
            <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300 bg-sky-500/[0.07] border border-sky-500/20 rounded-2xl px-3 py-2">
              {review.storyContext}
            </p>
          )}

          {/* Histoire continue (Format B) avec emplacements interactifs */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/10 font-serif text-xs sm:text-sm leading-loose text-slate-800 dark:text-slate-100">
            {segments.map((seg, idx) => {
              const placed = placedPhrases[idx];
              const isLocked = lockedSlots.includes(idx);
              const isWrong = wrongSlots.includes(idx);
              const isActive = activeSlot === idx && !hasSolved;

              return (
                <React.Fragment key={`seg_${idx}`}>
                  <span>{seg.textBefore}</span>
                  <button
                    type="button"
                    disabled={isLocked || hasSolved}
                    onClick={() => handleSlotTap(idx)}
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-0.5 mx-1 rounded-xl font-sans font-bold text-xs align-baseline transition-all border',
                      isLocked
                        ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-800 dark:text-emerald-200 cursor-default'
                        : isWrong
                          ? 'bg-rose-500/15 border-rose-500/60 text-rose-700 dark:text-rose-200 ring-2 ring-rose-500/25 cursor-pointer'
                          : placed
                            ? 'bg-indigo-500/15 border-indigo-500/45 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-500/25 cursor-pointer'
                            : isActive
                              ? 'bg-sky-500/15 border-sky-500 text-sky-800 dark:text-sky-200 ring-2 ring-sky-500/30 border-dashed cursor-pointer animate-pulse'
                              : 'bg-white/75 dark:bg-white/5 border-dashed border-slate-400/60 dark:border-white/25 text-slate-500 dark:text-slate-300 hover:border-sky-500/60 cursor-pointer'
                    )}
                    title={
                      isLocked
                        ? seg.expectedPhrase
                        : placed
                          ? isEn
                            ? 'Tap to remove'
                            : 'Touchez pour retirer'
                          : isEn
                            ? `Select blank #${idx + 1}`
                            : `Sélectionner le trou n°${idx + 1}`
                    }
                  >
                    {isLocked && <Check className="h-3 w-3 shrink-0" />}
                    {isWrong && <X className="h-3 w-3 shrink-0" />}
                    <span>
                      {isLocked
                        ? sanitizeBlankArticleOverlap(
                            seg.textBefore,
                            seg.insertedForm || seg.expectedPhrase
                          ).insertedPhrase
                        : placed
                          ? sanitizeBlankArticleOverlap(seg.textBefore, placed).insertedPhrase
                          : `[ ${idx + 1} ]`}
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
            <span>{review.endingText}</span>
          </div>

          {/* Feedback intermédiaire si des trous sont à corriger */}
          {!hasSolved && wrongSlots.length > 0 && (
            <p className="text-[11px] font-semibold text-center text-rose-600 dark:text-rose-300">
              {isEn
                ? `${lockedSlots.length}/${slotCount} right! Tap the red slots to swap those expressions.`
                : `${lockedSlots.length}/${slotCount} bien placées ! Touchez les emplacements rouges pour ajuster.`}
            </p>
          )}

          {/* Tiroir optionnel de rappel des significations */}
          <AnimatePresence>
            {showHints && !hasSolved && meaningsWithPhrase.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="p-3 rounded-2xl bg-blue-500/[0.07] border border-blue-500/20 space-y-1.5 text-[11px]">
                  <p className="font-bold text-blue-800 dark:text-blue-200 uppercase tracking-wider text-[10px]">
                    {isEn ? 'Reminder from your Notebook' : 'Rappel de votre Carnet'}
                  </p>
                  {meaningsWithPhrase.map((item) => (
                    <p key={item.phrase} className="text-slate-700 dark:text-slate-200 leading-snug">
                      <span className="font-bold text-slate-900 dark:text-white">
                        « {item.phrase} »
                      </span>{' '}
                      — {item.meaning}
                    </p>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Banque d'expressions apprises OU récapitulatif final */}
          {!hasSolved ? (
            <div className="space-y-2.5 pt-2 border-t border-slate-900/10 dark:border-white/10">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {isEn
                    ? `Place your learned idioms (${review.distractorPhrases?.length ? 'watch for decoys!' : 'tap to fill active slot'}):`
                    : `Replacez vos expressions apprises (${review.distractorPhrases?.length ? 'attention aux leurres !' : 'touchez pour remplir le trou actif'}) :`}
                </p>
                {filledCount > lockedSlots.length && (
                  <button
                    type="button"
                    onClick={handleResetUnlocked}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{isEn ? 'Clear' : 'Effacer'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 justify-center">
                {bankPhrases.map((phrase) => {
                  const placedIndex = placedPhrases.findIndex((p) => p === phrase);
                  const isPlaced = placedIndex !== -1;
                  const isPlacedAndLocked =
                    isPlaced && lockedSlots.includes(placedIndex);

                  return (
                    <motion.button
                      key={phrase}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      disabled={isPlacedAndLocked}
                      onClick={() => handleBankChipTap(phrase)}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all inline-flex items-center gap-1.5',
                        isPlacedAndLocked
                          ? 'opacity-35 bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 cursor-default'
                          : isPlaced
                            ? 'bg-indigo-500/10 border-indigo-500/35 text-indigo-700 dark:text-indigo-200 cursor-pointer'
                            : 'bg-white/85 dark:bg-white/[0.08] hover:bg-sky-500/15 border-slate-200/80 dark:border-white/15 hover:border-sky-500/50 text-slate-900 dark:text-white shadow-xs cursor-pointer'
                      )}
                    >
                      <span>{phrase}</span>
                      {isPlaced && (
                        <span className="text-[10px] px-1.5 py-0 rounded-full bg-slate-900/10 dark:bg-white/15 font-mono">
                          #{placedIndex + 1}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              <Button
                type="button"
                disabled={!allFilled}
                onClick={handleVerifyStory}
                className={cn(
                  'w-full h-10 rounded-xl text-xs font-bold gap-2 transition-all cursor-pointer',
                  allFilled
                    ? 'bg-gradient-to-r from-sky-600 to-indigo-600 hover:brightness-110 text-white shadow-sm'
                    : 'bg-slate-200/80 dark:bg-white/10 text-slate-400 dark:text-slate-500'
                )}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {allFilled
                    ? isEn
                      ? 'Check my story'
                      : 'Vérifier mon histoire'
                    : isEn
                      ? `Fill ${slotCount - filledCount} more slot${slotCount - filledCount > 1 ? 's' : ''}`
                      : `Encore ${slotCount - filledCount} expression${slotCount - filledCount > 1 ? 's' : ''} à placer`}
                </span>
              </Button>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-2"
            >
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {review.recapNote ||
                    (isEn
                      ? `Bravo! Capsule #${review.capsuleNumber} milestone story completed.`
                      : `Bravo ! Histoire de révision n°${review.capsuleNumber} réussie.`)}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {segments.map((seg) => (
                  <span
                    key={seg.expectedPhrase}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/10 border border-emerald-500/25 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                    title={seg.meaning}
                  >
                    <Sparkles className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{seg.expectedPhrase}</span>
                  </span>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      </Card>
    </div>
  );
}
