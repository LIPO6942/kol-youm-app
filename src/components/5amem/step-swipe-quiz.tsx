'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, X, Sparkles, CheckCircle2, XCircle } from 'lucide-react';
import type { DailyFlashQuiz, SwipeCardItem } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface StepSwipeQuizProps {
  flashQuiz: DailyFlashQuiz;
  onAllSwiped: (scoreCount: number, totalCount: number) => void;
}

export default function StepSwipeQuiz({ flashQuiz, onAllSwiped }: StepSwipeQuizProps) {
  // Construit les cartes à swiper (ou fallback automatique depuis question/options si ancienne structure)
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
    <div className="space-y-4">
      {/* Header avec dots de progression des cartes */}
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-rose-500/15 text-rose-300 border-rose-500/30 text-[10px] uppercase font-bold">
          ⚡ Réflexe • Glissez Vrai ou Piège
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
                      ? 'bg-emerald-400 scale-110'
                      : 'bg-rose-400 scale-110'
                    : idx === currentIndex
                    ? 'bg-amber-400 animate-pulse w-5'
                    : 'bg-muted-foreground/30'
                )}
              />
            );
          })}
        </div>
      </div>

      {!isFinished && activeCard ? (
        <div className="space-y-4">
          {/* Pile de cartes draggable */}
          <div className="relative h-[225px] flex items-center justify-center">
            {/* Carte suivante en arrière-plan (profondeur) */}
            {currentIndex + 1 < cards.length && (
              <div className="absolute inset-x-3 top-3 bottom-0 rounded-3xl bg-muted/40 border border-border/50 scale-[0.94] opacity-60 pointer-events-none" />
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
                    'w-full h-full p-5 rounded-3xl border-2 shadow-2xl flex flex-col items-center justify-center text-center relative overflow-hidden select-none transition-colors',
                    lastFeedback
                      ? lastFeedback.isCorrect
                        ? 'border-emerald-400 bg-emerald-950/30'
                        : 'border-rose-400 bg-rose-950/30'
                      : 'border-rose-500/30 bg-gradient-to-br from-card via-card to-rose-950/20'
                  )}
                >
                  {/* Tampons visuels au glissement */}
                  <motion.div
                    style={{ opacity: trueOpacity }}
                    className="absolute top-4 left-4 px-3 py-1 rounded-xl border-2 border-emerald-400 text-emerald-300 font-black text-xs uppercase -rotate-12 pointer-events-none"
                  >
                    ✓ VRAI
                  </motion.div>
                  <motion.div
                    style={{ opacity: falseOpacity }}
                    className="absolute top-4 right-4 px-3 py-1 rounded-xl border-2 border-rose-400 text-rose-300 font-black text-xs uppercase rotate-12 pointer-events-none"
                  >
                    ✗ PIÈGE
                  </motion.div>

                  {!lastFeedback ? (
                    <div className="space-y-3">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                        Affirmation {currentIndex + 1} / {cards.length}
                      </span>
                      <p className="text-sm sm:text-base font-semibold text-foreground leading-relaxed px-2">
                        {activeCard.statement}
                      </p>
                      <span className="text-[10px] text-muted-foreground/70 block pt-1">
                        ← Glissez à gauche (Piège) ou à droite (Vrai) →
                      </span>
                    </div>
                  ) : (
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="space-y-2 px-2"
                    >
                      {lastFeedback.isCorrect ? (
                        <CheckCircle2 className="h-9 w-9 text-emerald-400 mx-auto" />
                      ) : (
                        <XCircle className="h-9 w-9 text-rose-400 mx-auto" />
                      )}
                      <p className="text-xs sm:text-sm font-bold text-foreground">
                        {lastFeedback.text}
                      </p>
                    </motion.div>
                  )}
                </Card>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Boutons rapides accessibles d'un tap */}
          <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
            <Button
              type="button"
              variant="outline"
              disabled={!!lastFeedback}
              onClick={() => handleVote(false)}
              className="h-11 rounded-2xl border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-bold text-xs gap-1.5"
            >
              <X className="h-4 w-4" />
              <span>Piège</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!!lastFeedback}
              onClick={() => handleVote(true)}
              className="h-11 rounded-2xl border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-bold text-xs gap-1.5"
            >
              <Check className="h-4 w-4" />
              <span>Vrai</span>
            </Button>
          </div>
        </div>
      ) : (
        /* Bilan rapide du round Swipe */
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <Card className="p-5 rounded-3xl border-emerald-500/35 bg-gradient-to-br from-card to-emerald-950/20 text-center space-y-2.5">
            <Sparkles className="h-7 w-7 text-amber-400 mx-auto" />
            <h3 className="text-lg font-headline font-black text-foreground">
              Test Réflexe Terminé !
            </h3>
            <p className="text-xs text-muted-foreground">
              Score :{' '}
              <strong className="text-emerald-400">
                {results.filter((r) => r.isCorrect).length} / {cards.length}
              </strong>{' '}
              bonnes réponses. Place au dénouement final !
            </p>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
