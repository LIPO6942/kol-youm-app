'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, X, Sparkles, CheckCircle2, XCircle, Zap, ArrowRight } from 'lucide-react';
import type { DailyFlashQuiz, SwipeCardItem, ExpressionLanguage } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface StepSwipeQuizProps {
  flashQuiz: DailyFlashQuiz;
  language?: ExpressionLanguage;
  onAllSwiped: (scoreCount: number, totalCount: number) => void;
}

export default function StepSwipeQuiz({
  flashQuiz,
  language = 'fr',
  onAllSwiped,
}: StepSwipeQuizProps) {
  const isEn = language === 'en';

  const cards: SwipeCardItem[] = useMemo(() => {
    if (flashQuiz.swipeCards && flashQuiz.swipeCards.length > 0) {
      return flashQuiz.swipeCards;
    }
    const rightAns = flashQuiz.options[flashQuiz.correctIndex] || '';
    const wrongAns = flashQuiz.options.find((_, i) => i !== flashQuiz.correctIndex) || '';
    return [
      {
        statement: `${flashQuiz.question} → « ${rightAns} »`,
        isTrue: true,
        feedback: flashQuiz.explanation,
      },
      {
        statement: `${flashQuiz.question} → « ${wrongAns} »`,
        isTrue: false,
        feedback: flashQuiz.explanation,
      },
    ];
  }, [flashQuiz]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<
    Array<{ statement: string; correctIsTrue: boolean; isCorrect: boolean; feedback: string }>
  >([]);
  const [lastFeedback, setLastFeedback] = useState<{
    isCorrect: boolean;
    correctIsTrue: boolean;
    statement: string;
    text: string;
  } | null>(null);

  const dragX = useMotionValue(0);
  const rotate = useTransform(dragX, [-160, 160], [-14, 14]);
  const trueOpacity = useTransform(dragX, [25, 110], [0, 1]);
  const falseOpacity = useTransform(dragX, [-110, -25], [1, 0]);

  const isFinished = currentIndex >= cards.length;
  const activeCard = cards[currentIndex];

  const handleVote = (votedTrue: boolean) => {
    if (isFinished || lastFeedback) return;
    const isCorrect = votedTrue === activeCard.isTrue;

    if (isCorrect) soundFX.playSuccess();
    else soundFX.playError();

    const nextResults = [
      ...results,
      {
        statement: activeCard.statement,
        correctIsTrue: activeCard.isTrue,
        isCorrect,
        feedback: activeCard.feedback,
      },
    ];
    setResults(nextResults);
    dragX.set(0);
    setLastFeedback({
      isCorrect,
      correctIsTrue: activeCard.isTrue,
      statement: activeCard.statement,
      text: activeCard.feedback,
    });
  };

  const handleAdvanceCard = () => {
    if (!lastFeedback) return;
    setLastFeedback(null);
    dragX.set(0);
    const nextIdx = currentIndex + 1;
    setCurrentIndex(nextIdx);

    if (nextIdx >= cards.length) {
      const correctTotal = results.filter((r) => r.isCorrect).length;
      onAllSwiped(correctTotal, cards.length);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/25 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Zap className="h-3 w-3" />
          <span>{isEn ? 'Reflex • Swipe True or Trap' : 'Réflexe • Glissez Vrai ou Piège'}</span>
        </Badge>

        <div className="flex items-center gap-1.5">
          {cards.map((_, idx) => {
            const res = results[idx];
            return (
              <span
                key={idx}
                className={cn(
                  'w-2.5 h-2.5 rounded-full transition-all',
                  res
                    ? res.isCorrect
                      ? 'bg-emerald-500 scale-110'
                      : 'bg-rose-500 scale-110'
                    : idx === currentIndex
                    ? 'bg-violet-600 dark:bg-violet-400 animate-pulse w-5'
                    : 'bg-slate-300 dark:bg-white/20'
                )}
              />
            );
          })}
        </div>
      </div>

      {!isFinished && activeCard ? (
        <div className="space-y-3.5">
          <div className="relative min-h-[250px] flex items-center justify-center">
            {currentIndex + 1 < cards.length && !lastFeedback && (
              <div className="absolute inset-x-3 top-3 bottom-0 rounded-3xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 backdrop-blur-md scale-[0.94] opacity-70 pointer-events-none" />
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={`swipe_${currentIndex}`}
                style={{ x: dragX, rotate }}
                drag={lastFeedback ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.65}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 85) {
                    handleVote(true);
                  } else if (info.offset.x < -85) {
                    handleVote(false);
                  }
                }}
                initial={{ scale: 0.94, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.22 }}
                className={cn(
                  'w-full min-h-[250px] touch-pan-y',
                  lastFeedback ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
                )}
              >
                <Card
                  className={cn(
                    'w-full min-h-[250px] rounded-3xl border shadow-[0_8px_32px_rgba(109,40,217,0.1)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] flex flex-col justify-between relative overflow-hidden transition-colors backdrop-blur-2xl',
                    lastFeedback
                      ? lastFeedback.isCorrect
                        ? 'border-emerald-500/60 bg-emerald-500/10 dark:bg-emerald-950/50'
                        : 'border-rose-500/60 bg-rose-500/10 dark:bg-rose-950/50'
                      : 'border-white/80 dark:border-white/15 bg-white/75 dark:bg-slate-900/65 select-none'
                  )}
                >
                  <div className="relative h-14 w-full overflow-hidden shrink-0">
                    <img
                      src="/images/5amem/step4-swipe.jpg"
                      alt={isEn ? 'Reflex swipe test' : 'Test réflexe'}
                      className="w-full h-full object-cover object-center opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/25 to-transparent dark:from-slate-900/95 dark:via-slate-900/25" />
                  </div>

                  <motion.div
                    style={{ opacity: trueOpacity }}
                    className="absolute top-14 left-4 px-3 py-1 rounded-xl border-2 border-emerald-500 text-emerald-700 dark:text-emerald-300 bg-white/80 dark:bg-slate-900/80 font-black text-xs uppercase -rotate-12 pointer-events-none z-10"
                  >
                    {isEn ? 'TRUE' : 'VRAI'}
                  </motion.div>
                  <motion.div
                    style={{ opacity: falseOpacity }}
                    className="absolute top-14 right-4 px-3 py-1 rounded-xl border-2 border-rose-500 text-rose-700 dark:text-rose-300 bg-white/80 dark:bg-slate-900/80 font-black text-xs uppercase rotate-12 pointer-events-none z-10"
                  >
                    {isEn ? 'TRAP' : 'PIÈGE'}
                  </motion.div>

                  <div className="flex-1 px-5 py-3 pb-4 flex flex-col items-center justify-center text-center">
                    {!lastFeedback ? (
                      <div className="space-y-2.5">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 dark:text-slate-400">
                          {isEn ? 'Statement' : 'Affirmation'} {currentIndex + 1} / {cards.length}
                        </span>
                        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                          {activeCard.statement}
                        </p>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block pt-1">
                          {isEn
                            ? 'Swipe left (Trap) or right (True)'
                            : 'Glissez à gauche (Piège) ou à droite (Vrai)'}
                        </span>
                      </div>
                    ) : (
                      <motion.div
                        initial={{ scale: 0.94, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="space-y-2.5 w-full"
                      >
                        <div className="flex items-center justify-center gap-2 flex-wrap">
                          {lastFeedback.isCorrect ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
                          )}
                          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-900 dark:text-slate-100">
                            {lastFeedback.isCorrect
                              ? isEn
                                ? 'Well spotted!'
                                : 'Bien vu !'
                              : isEn
                                ? 'Missed!'
                                : 'Piégé !'}
                          </span>
                          <Badge
                            className={cn(
                              'text-[10px] font-black uppercase px-2.5 py-0.5',
                              lastFeedback.correctIsTrue
                                ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-500/40'
                                : 'bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-500/40'
                            )}
                          >
                            {isEn
                              ? `Exact answer: ${lastFeedback.correctIsTrue ? 'TRUE' : 'FALSE (Trap)'}`
                              : `Réponse exacte : ${lastFeedback.correctIsTrue ? 'VRAI' : 'FAUX (Piège)'}`}
                          </Badge>
                        </div>

                        <p className="text-[11px] italic text-slate-500 dark:text-slate-400 line-clamp-2 px-1">
                          « {lastFeedback.statement} »
                        </p>

                        <p className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                          {lastFeedback.text}
                        </p>
                      </motion.div>
                    )}
                  </div>
                </Card>
              </motion.div>
            </AnimatePresence>
          </div>

          {!lastFeedback ? (
            <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleVote(false)}
                className="h-11 rounded-2xl border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold text-xs gap-1.5 backdrop-blur-md"
              >
                <X className="h-4 w-4" />
                <span>{isEn ? 'Trap' : 'Piège'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleVote(true)}
                className="h-11 rounded-2xl border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs gap-1.5 backdrop-blur-md"
              >
                <Check className="h-4 w-4" />
                <span>{isEn ? 'True' : 'Vrai'}</span>
              </Button>
            </div>
          ) : (
            <div className="max-w-xs mx-auto">
              <Button
                type="button"
                onClick={handleAdvanceCard}
                className="w-full h-11 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white font-bold text-xs gap-2 shadow-md shadow-violet-500/25 cursor-pointer"
              >
                <span>
                  {currentIndex + 1 >= cards.length
                    ? isEn
                      ? 'See reflex summary'
                      : 'Voir le bilan'
                    : isEn
                      ? 'Next statement'
                      : 'Carte suivante'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="p-4 sm:p-5 rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-emerald-500/35 space-y-3 shadow-xl">
            <div className="text-center space-y-1.5">
              <Sparkles className="h-6 w-6 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h3 className="text-base sm:text-lg font-headline font-black text-slate-900 dark:text-slate-100">
                {isEn ? 'Reflex Round Complete' : 'Test Réflexe Terminé'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Score :{' '}
                <strong className="text-emerald-700 dark:text-emerald-300">
                  {results.filter((r) => r.isCorrect).length} / {cards.length}
                </strong>{' '}
                {isEn ? 'correct. Time for the final story.' : 'bonnes réponses. Place au dénouement final.'}
              </p>
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-900/10 dark:border-white/10">
              {results.map((item, idx) => (
                <div
                  key={idx}
                  className={cn(
                    'rounded-2xl p-2.5 text-left border text-xs space-y-1',
                    item.isCorrect
                      ? 'bg-emerald-500/8 border-emerald-500/25'
                      : 'bg-rose-500/8 border-rose-500/25'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100 line-clamp-1">
                      {idx + 1}. {item.statement}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        'shrink-0 text-[9px] font-black uppercase px-2 py-0',
                        item.correctIsTrue
                          ? 'text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                          : 'text-rose-700 dark:text-rose-300 border-rose-500/40'
                      )}
                    >
                      {isEn
                        ? item.correctIsTrue
                          ? 'True'
                          : 'False'
                        : item.correctIsTrue
                          ? 'Vrai'
                          : 'Piège'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    {item.feedback}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
