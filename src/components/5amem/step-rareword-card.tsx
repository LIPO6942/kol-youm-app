'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RotateCw, Sparkles, Compass, ChevronDown, CheckCircle2, XCircle } from 'lucide-react';
import type { DailyRareWord } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';
import WordRevealText from './word-reveal-text';

interface StepRareWordCardProps {
  rareWord: DailyRareWord;
  onSolved: (firstTry: boolean) => void;
}

export default function StepRareWordCard({ rareWord, onSolved }: StepRareWordCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedNuance, setSelectedNuance] = useState<number | null>(null);
  const [showEtymology, setShowEtymology] = useState(false);
  const [hasReported, setHasReported] = useState(false);

  const initialLetter = rareWord.word.trim().charAt(0).toUpperCase();

  const handleNuanceSelect = (idx: number) => {
    if (selectedNuance !== null) return;
    setSelectedNuance(idx);

    const isCorrect =
      rareWord.nuanceQuestion ? idx === rareWord.nuanceQuestion.correctIndex : true;

    if (isCorrect) {
      soundFX.playSuccess();
    } else {
      soundFX.playError();
    }

    if (!hasReported) {
      setHasReported(true);
      onSolved(isCorrect);
    }

    // Retourne automatiquement la carte vers la définition après un court instant
    setTimeout(() => {
      soundFX.playTileClick();
      setIsFlipped(true);
    }, 650);
  };

  const handleFlipDirect = () => {
    soundFX.playTileClick();
    setIsFlipped((prev) => !prev);
    if (!hasReported) {
      setHasReported(true);
      onSolved(true);
    }
  };

  return (
    <div className="space-y-3" style={{ perspective: 1100 }}>
      <div className="flex items-center justify-between">
        <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30 text-[10px] uppercase font-bold">
          💎 Pièce de Collection
        </Badge>
        <button
          type="button"
          onClick={handleFlipDirect}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
        >
          <RotateCw className="h-3 w-3" />
          <span>{isFlipped ? 'Voir le recto' : 'Retourner la carte'}</span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        {!isFlipped ? (
          /* ── RECTO DE LA CARTE COLLECTOR ── */
          <motion.div
            key="card-front"
            initial={{ rotateY: -90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: 90, opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            <Card className="p-5 sm:p-6 rounded-3xl border-2 border-amber-400/35 bg-gradient-to-br from-slate-900 via-card to-amber-950/30 shadow-2xl relative overflow-hidden space-y-5">
              {/* Monogramme filigrane décoratif */}
              <div
                aria-hidden
                className="pointer-events-none select-none absolute -right-4 -top-6 text-[130px] font-headline font-black text-amber-400/[0.07] leading-none"
              >
                {initialLetter}
              </div>

              {/* Halo doré subtil */}
              <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="text-center space-y-2 pt-2 relative z-10">
                <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-semibold">
                  <span>{rareWord.grammaticalType}</span>
                  {rareWord.phonetic && <span className="opacity-75">• {rareWord.phonetic}</span>}
                </div>

                <h2 className="text-3xl sm:text-4xl font-headline font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 py-1">
                  {rareWord.word}
                </h2>
              </div>

              {/* Mini-jeu d'intuition au recto */}
              {rareWord.nuanceQuestion ? (
                <div className="space-y-2.5 pt-2 border-t border-amber-500/20 relative z-10">
                  <p className="text-xs font-semibold text-center text-foreground/90">
                    {rareWord.nuanceQuestion.prompt}
                  </p>
                  <div className="space-y-1.5">
                    {rareWord.nuanceQuestion.choices.map((choice, idx) => {
                      const isPicked = selectedNuance === idx;
                      const isCorrect = idx === rareWord.nuanceQuestion!.correctIndex;
                      const answered = selectedNuance !== null;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleNuanceSelect(idx)}
                          className={cn(
                            'w-full px-3.5 py-2.5 rounded-xl text-left text-xs font-medium border transition-all flex items-center justify-between gap-2 cursor-pointer',
                            !answered &&
                              'bg-background/60 hover:bg-amber-500/15 border-border/70 hover:border-amber-400/50 active:scale-[0.98]',
                            answered && isCorrect && 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold',
                            answered && isPicked && !isCorrect && 'bg-rose-500/20 border-rose-400 text-rose-300',
                            answered && !isPicked && !isCorrect && 'opacity-45'
                          )}
                        >
                          <span>{choice}</span>
                          {answered && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                          {answered && isPicked && !isCorrect && <XCircle className="h-4 w-4 text-rose-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-center pt-2">
                  <Button
                    type="button"
                    onClick={handleFlipDirect}
                    className="rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs gap-2"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Révéler le sens caché</span>
                  </Button>
                </div>
              )}
            </Card>
          </motion.div>
        ) : (
          /* ── VERSO DE LA CARTE (DÉFINITION & USAGE) ── */
          <motion.div
            key="card-back"
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -90, opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            <Card className="p-5 rounded-3xl border-2 border-amber-400/40 bg-gradient-to-br from-card via-card to-amber-500/10 shadow-2xl space-y-3.5 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
                <h3 className="text-xl font-headline font-black text-amber-400">
                  {rareWord.word}
                </h3>
                <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-300">
                  {rareWord.grammaticalType}
                </Badge>
              </div>

              {/* Définition avec écriture mot à mot */}
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                <p className="text-[10px] uppercase font-bold text-amber-400 tracking-wider mb-1">
                  Définition
                </p>
                <p className="text-sm font-medium text-foreground leading-relaxed">
                  <WordRevealText text={rareWord.definition} wordDelayMs={38} />
                </p>
              </div>

              {/* Phrase d'exemple mise en scène */}
              <div className="p-3 rounded-2xl bg-muted/40 border border-border/50">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
                  En situation
                </p>
                <p className="text-xs sm:text-sm italic font-serif text-foreground/95 leading-relaxed">
                  « <WordRevealText text={rareWord.usageExample} wordDelayMs={34} /> »
                </p>
              </div>

              {/* Tiroir discret "Origine & Pourquoi il est stylé" */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowEtymology((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-400 hover:underline cursor-pointer"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>{showEtymology ? 'Masquer l’étymologie' : 'Étymologie & atout secret'}</span>
                  <ChevronDown
                    className={cn('h-3 w-3 transition-transform', showEtymology && 'rotate-180')}
                  />
                </button>

                {showEtymology && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-2 p-2.5 rounded-xl bg-background/60 border border-border/40 text-[11px] text-muted-foreground space-y-1.5"
                  >
                    {rareWord.etymology && <p>🧭 {rareWord.etymology}</p>}
                    <p className="text-primary/90 flex items-start gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{rareWord.whyItsCool}</span>
                    </p>
                  </motion.div>
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
