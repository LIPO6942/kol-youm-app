'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Timer, Check, X, Flame, Sparkles, ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import type { DailyCapsule, ExpressionLanguage } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface BlitzRound {
  id: string;
  statement: string;
  isTrue: boolean;
  feedback: string;
}

interface StepSpeedBlitzProps {
  capsule: DailyCapsule;
  skippedStepIds?: number[];
  bannerImageUrl?: string;
  language?: ExpressionLanguage;
  onSolved: (firstTry: boolean, mistakesCount: number) => void;
}

const ROUND_SECONDS = 12;

function compactText(raw?: string | null, maxLen = 110): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > maxLen * 0.6 ? cut.slice(0, sp) : cut).trim()}…`;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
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

export function buildSpeedBlitzRounds(params: {
  capsule: DailyCapsule;
  language: ExpressionLanguage;
  skippedStepIds?: number[];
}): BlitzRound[] {
  const { capsule, language, skippedStepIds = [] } = params;
  const isEn = language === 'en';
  const skipped = new Set(skippedStepIds);
  const targetLower = (capsule.climax?.targetWord || '').toLowerCase();
  const rounds: BlitzRound[] = [];
  const usedIds = new Set<string>();

  const pushRound = (r: BlitzRound) => {
    if (usedIds.has(r.id) || !r.statement.trim()) return;
    if (targetLower.length >= 4 && r.statement.toLowerCase().includes(targetLower)) return;
    usedIds.add(r.id);
    rounds.push(r);
  };

  // 1. Cartes Vrai/Piège si l'étape 4 n'a pas été tirée
  if (skipped.has(4) && Array.isArray(capsule.flashQuiz?.swipeCards)) {
    capsule.flashQuiz.swipeCards.slice(0, 2).forEach((c, idx) => {
      pushRound({
        id: `fq_${idx}`,
        statement: compactText(c.statement, 120),
        isTrue: Boolean(c.isTrue),
        feedback: compactText(c.feedback, 125),
      });
    });
  }

  // 2. Duel rapide sur le sens de l'expression du jour
  if (!capsule.expressionReview && capsule.expression?.expression) {
    const exp = capsule.expression;
    const trueMean = compactText(isEn ? exp.meaningEN || exp.meaningFR : exp.meaningFR, 84);
    const fakeMean = compactText(exp.meaningDistractors?.[0], 84);
    const useFake = Boolean(fakeMean) && (rounds.length % 2 === 1 || rounds.every((x) => x.isTrue));
    if (trueMean && (!useFake || fakeMean)) {
      pushRound({
        id: 'expr_blitz',
        statement: isEn
          ? `"${exp.expression}" means: ${useFake ? fakeMean : trueMean}`
          : `« ${exp.expression} » signifie : ${useFake ? fakeMean : trueMean}`,
        isTrue: !useFake,
        feedback: isEn
          ? `${exp.expression} actually means: ${trueMean}`
          : `Sens réel de « ${exp.expression} » : ${trueMean}`,
      });
    }
  }

  // 3. Duel rapide sur le mot rare du jour (vrai ou mot leurre échangé)
  if (capsule.rareWord?.word && capsule.rareWord.definition) {
    const rw = capsule.rareWord;
    const decoyWord = rw.distractorWords?.[0];
    const hasTrueAlready = rounds.some((r) => r.isTrue);
    const hasFalseAlready = rounds.some((r) => !r.isTrue);
    const makeTrap = Boolean(decoyWord) && hasTrueAlready && !hasFalseAlready;
    pushRound({
      id: 'rare_blitz',
      statement: isEn
        ? `"${makeTrap ? decoyWord : rw.word}" means: ${compactText(rw.definition, 84)}`
        : `« ${makeTrap ? decoyWord : rw.word} » signifie : ${compactText(rw.definition, 84)}`,
      isTrue: !makeTrap,
      feedback: isEn
        ? `That definition belongs to "${rw.word}".`
        : `Cette définition correspond bien à « ${rw.word} ».`,
    });
  }

  // 4. Compléter avec les swipeCards restantes ou l'archive lieu/époque
  if (rounds.length < 3 && Array.isArray(capsule.flashQuiz?.swipeCards)) {
    capsule.flashQuiz.swipeCards.forEach((c, idx) => {
      if (rounds.length >= 3) return;
      pushRound({
        id: `fq_extra_${idx}`,
        statement: compactText(c.statement, 120),
        isTrue: Boolean(c.isTrue),
        feedback: compactText(c.feedback, 125),
      });
    });
  }

  if (rounds.length < 3 && capsule.climax?.imageCaption && capsule.climax.storyTitle) {
    pushRound({
      id: 'archive_false',
      statement: isEn
        ? `The story "${compactText(capsule.climax.storyTitle, 44)}" took place in Reykjavík, 1882.`
        : `L’histoire « ${compactText(capsule.climax.storyTitle, 44)} » se déroule à Reykjavík, 1882.`,
      isTrue: /reykjav/i.test(capsule.climax.imageCaption),
      feedback: isEn
        ? `Actual setting: ${capsule.climax.imageCaption}.`
        : `Repère réel : ${capsule.climax.imageCaption}.`,
    });
  }

  return deterministicShuffle(rounds.slice(0, 3), `${capsule.id}:blitz:${language}`);
}

export default function StepSpeedBlitz({
  capsule,
  skippedStepIds = [],
  bannerImageUrl = '/images/5amem/step4-swipe.jpg',
  language = 'fr',
  onSolved,
}: StepSpeedBlitzProps) {
  const isEn = language === 'en';
  const [bannerSrc, setBannerSrc] = useState(bannerImageUrl || '/images/5amem/step4-swipe.jpg');

  const rounds = useMemo(
    () => buildSpeedBlitzRounds({ capsule, language, skippedStepIds }),
    [capsule, language, skippedStepIds]
  );

  const [started, setStarted] = useState(false);
  const [roundIdx, setRoundIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [roundOutcome, setRoundOutcome] = useState<{
    isCorrect: boolean;
    timedOut: boolean;
    correctIsTrue: boolean;
    feedback: string;
  } | null>(null);
  const [results, setResults] = useState<Array<{ isCorrect: boolean; statement: string; feedback: string }>>([]);
  const [blitzStreak, setBlitzStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const activeRound = rounds[roundIdx];

  useEffect(() => {
    if (!started || finished || roundOutcome || !activeRound) return;
    if (secondsLeft <= 0) {
      soundFX.playError();
      setBlitzStreak(0);
      setRoundOutcome({
        isCorrect: false,
        timedOut: true,
        correctIsTrue: activeRound.isTrue,
        feedback: activeRound.feedback,
      });
      setResults((r) => [
        ...r,
        { isCorrect: false, statement: activeRound.statement, feedback: activeRound.feedback },
      ]);
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [started, finished, roundOutcome, activeRound, secondsLeft]);

  const handleAnswer = (votedTrue: boolean) => {
    if (!activeRound || roundOutcome || finished) return;
    const isCorrect = votedTrue === activeRound.isTrue;
    if (isCorrect) {
      soundFX.playSuccess();
      setBlitzStreak((s) => s + 1);
    } else {
      soundFX.playError();
      setBlitzStreak(0);
    }
    setRoundOutcome({
      isCorrect,
      timedOut: false,
      correctIsTrue: activeRound.isTrue,
      feedback: activeRound.feedback,
    });
    setResults((r) => [
      ...r,
      { isCorrect, statement: activeRound.statement, feedback: activeRound.feedback },
    ]);
  };

  const handleNext = () => {
    setRoundOutcome(null);
    if (roundIdx + 1 >= rounds.length) {
      setFinished(true);
      const mistakes = results.filter((r) => !r.isCorrect).length;
      onSolved(mistakes === 0, mistakes);
    } else {
      setRoundIdx((i) => i + 1);
      setSecondsLeft(ROUND_SECONDS);
    }
  };

  const timerPct = Math.max(0, Math.min(100, (secondsLeft / ROUND_SECONDS) * 100));

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Timer className="h-3 w-3" />
          <span>{isEn ? 'Speed Blitz • 12s per round' : 'Chrono-Flash • 12s par duel'}</span>
        </Badge>
        {started && !finished && blitzStreak > 0 && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-700 dark:text-orange-300 text-[10px] font-black">
            <Flame className="h-3 w-3" />
            <span>x{blitzStreak}</span>
          </span>
        )}
      </div>

      <Card className="rounded-3xl border border-white/80 dark:border-white/15 bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl shadow-[0_10px_34px_rgba(245,158,11,0.12)] overflow-hidden">
        <div className="relative h-16 w-full overflow-hidden">
          <img
            src={bannerSrc}
            alt={isEn ? 'Speed Blitz' : 'Chrono-Flash'}
            onError={() => setBannerSrc('/images/5amem/step4-swipe.jpg')}
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent dark:from-slate-900/95 dark:via-slate-900/30" />
          <span className="absolute bottom-1.5 left-4 text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-200">
            {!started
              ? isEn
                ? 'Ready when you are'
                : 'Prêt quand tu l’es'
              : finished
                ? isEn
                  ? 'Blitz complete'
                  : 'Chrono terminé'
                : `${isEn ? 'Round' : 'Duel'} ${roundIdx + 1} / ${rounds.length}`}
          </span>
        </div>

        {/* Barre de progression du chrono */}
        {started && !finished && (
          <div className="h-1.5 w-full bg-slate-200/70 dark:bg-white/10 overflow-hidden">
            <div
              className={cn(
                'h-full transition-all duration-700 ease-linear',
                secondsLeft <= 4
                  ? 'bg-gradient-to-r from-rose-500 to-orange-500'
                  : 'bg-gradient-to-r from-amber-500 to-emerald-500'
              )}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}

        <div className="p-4 sm:p-5 space-y-3.5">
          {!started ? (
            <div className="text-center space-y-3 py-2">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center mx-auto shadow-md shadow-amber-500/25">
                <Timer className="h-6 w-6 text-white" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-headline font-black text-slate-900 dark:text-white">
                  {isEn ? '3 Lightning Verdicts' : '3 verdicts éclair'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-xs mx-auto">
                  {isEn
                    ? `You get ${ROUND_SECONDS} seconds per statement to tap True or Trap. Start whenever you’re ready!`
                    : `Tu as ${ROUND_SECONDS} secondes par affirmation pour trancher Vrai ou Piège. Lance le chrono quand tu es prêt !`}
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  soundFX.playTileClick();
                  setStarted(true);
                  setSecondsLeft(ROUND_SECONDS);
                }}
                className="h-11 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-white font-bold text-xs gap-2 shadow-md cursor-pointer"
              >
                <Timer className="h-4 w-4" />
                <span>{isEn ? 'Start timer' : 'Lancer le chrono'}</span>
              </Button>
            </div>
          ) : !finished && activeRound ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeRound.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="space-y-3.5"
              >
                <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                  <span>{isEn ? 'True or Trap?' : 'Vrai ou Piège ?'}</span>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full border',
                      secondsLeft <= 4
                        ? 'text-rose-600 dark:text-rose-300 border-rose-500/40 bg-rose-500/10 animate-pulse'
                        : 'text-amber-700 dark:text-amber-300 border-amber-500/30 bg-amber-500/10'
                    )}
                  >
                    {secondsLeft}s
                  </span>
                </div>

                <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-relaxed text-center py-1">
                  {activeRound.statement}
                </p>

                {!roundOutcome ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleAnswer(false)}
                      className="h-12 rounded-2xl border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold text-xs gap-1.5 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                      <span>{isEn ? 'Trap' : 'Piège'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleAnswer(true)}
                      className="h-12 rounded-2xl border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs gap-1.5 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      <span>{isEn ? 'True' : 'Vrai'}</span>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div
                      className={cn(
                        'p-3 rounded-2xl border text-xs leading-relaxed flex items-start gap-2',
                        roundOutcome.isCorrect
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-900 dark:text-emerald-100'
                          : 'bg-rose-500/10 border-rose-500/35 text-rose-900 dark:text-rose-100'
                      )}
                    >
                      {roundOutcome.isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-bold">
                          {roundOutcome.timedOut
                            ? isEn
                              ? 'Time’s up!'
                              : 'Temps écoulé !'
                            : roundOutcome.isCorrect
                              ? isEn
                                ? 'Lightning fast!'
                                : 'Réflexe éclair !'
                              : isEn
                                ? `Actually ${roundOutcome.correctIsTrue ? 'TRUE' : 'FALSE'}!`
                                : `En réalité : ${roundOutcome.correctIsTrue ? 'VRAI' : 'FAUX'} !`}
                        </p>
                        <p className="mt-0.5">{roundOutcome.feedback}</p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={handleNext}
                      className="w-full h-10 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs gap-1.5 cursor-pointer"
                    >
                      <span>
                        {roundIdx + 1 < rounds.length
                          ? isEn
                            ? 'Next round'
                            : 'Duel suivant'
                          : isEn
                            ? 'See blitz recap'
                            : 'Voir le récapitulatif'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-3"
            >
              <div className="text-center space-y-1">
                <Sparkles className="h-6 w-6 text-amber-500 mx-auto" />
                <h3 className="text-base font-headline font-black text-slate-900 dark:text-white">
                  {isEn ? 'Speed Blitz Complete' : 'Chrono-Flash terminé'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {results.filter((r) => r.isCorrect).length} / {rounds.length}{' '}
                  {isEn ? 'nailed before the buzzer.' : 'bons réflexes dans le temps.'}
                </p>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-slate-900/10 dark:border-white/10">
                {results.map((r, i) => (
                  <div
                    key={i}
                    className={cn(
                      'rounded-2xl p-2.5 border text-[11px] leading-snug',
                      r.isCorrect
                        ? 'bg-emerald-500/[0.08] border-emerald-500/25'
                        : 'bg-rose-500/[0.08] border-rose-500/25'
                    )}
                  >
                    <p className="font-bold text-slate-900 dark:text-white">{r.statement}</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">{r.feedback}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      </Card>
    </div>
  );
}
