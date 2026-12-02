'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, X, Sparkles, CheckCircle2, XCircle, Zap } from 'lucide-react';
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
  const [results, setResults] = useState<Array<{ isCorrect: boolean; feedback: string }>>([]);
  const [lastFeedback, setLastFeedback] = useState<{ isCorrect: boolean; text: string } | null>(null);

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

    const nextResults = [...results, { isCorrect, feedback: activeCard.feedback }];
    setResults(nextResults);
    setLastFeedback({ isCorrect, text: activeCard.feedback });

    setTimeout(() => {
      setLastFeedback(null);
      dragX.set(0);
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);

      if (nextIdx >= cards.length) {
        const correctTotal = nextResults.filter((r) => r.isCorrect).length;
        onAllSwiped(correctTotal, cards.length);
      }
    }, 1050);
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
          <div className="relative h-[230px] flex items-center justify-center">
            {currentIndex + 1 < cards.length && (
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
                className="w-full h-full cursor-grab active:cursor-grabbing touch-pan-y"
              >
                <Card
                  className={cn(
                    'w-full h-full rounded-3xl border shadow-[0_8px_32px_rgba(109,40,217,0.1)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] flex flex-col justify-between relative overflow-hidden select-none transition-colors backdrop-blur-2xl',
                    lastFeedback
                      ? lastFeedback.isCorrect
                        ? 'border-emerald-500/60 bg-emerald-500/10 dark:bg-emerald-950/50'
                        : 'border-rose-500/60 bg-rose-500/10 dark:bg-rose-950/50'
                      : 'border-white/80 dark:border-white/15 bg-white/75 dark:bg-slate-900/65'
                  )}
                >
                  <div className="relative h-16 w-full overflow-hidden shrink-0">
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

                  <div className="flex-1 px-5 pb-4 flex flex-col items-center justify-center text-center">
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
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="space-y-2"
                      >
                        {lastFeedback.isCorrect ? (
                          <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                        ) : (
                          <XCircle className="h-8 w-8 text-rose-600 dark:text-rose-400 mx-auto" />
                        )}
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                          {lastFeedback.text}
                        </p>
                      </motion.div>
                    )}
                  </div>
                </Card>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
            <Button
              type="button"
              variant="outline"
              disabled={!!lastFeedback}
              onClick={() => handleVote(false)}
              className="h-11 rounded-2xl border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold text-xs gap-1.5 backdrop-blur-md"
            >
              <X className="h-4 w-4" />
              <span>{isEn ? 'Trap' : 'Piège'}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!!lastFeedback}
              onClick={() => handleVote(true)}
              className="h-11 rounded-2xl border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-xs gap-1.5 backdrop-blur-md"
            >
              <Check className="h-4 w-4" />
              <span>{isEn ? 'True' : 'Vrai'}</span>
            </Button>
          </div>
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="p-5 rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-emerald-500/35 text-center space-y-2 shadow-xl">
            <Sparkles className="h-7 w-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <h3 className="text-lg font-headline font-black text-slate-900 dark:text-slate-100">
              {isEn ? 'Reflex Round Complete' : 'Test Réflexe Terminé'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Score :{' '}
              <strong className="text-emerald-700 dark:text-emerald-300">
                {results.filter((r) => r.isCorrect).length} / {cards.length}
              </strong>{' '}
              {isEn ? 'correct. Time for the final story.' : 'bonnes réponses. Place au dénouement final.'}
            </p>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
