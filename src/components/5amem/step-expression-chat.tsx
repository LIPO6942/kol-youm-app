'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Volume2, CheckCircle2, ChevronDown, Sparkles, MessageCircle } from 'lucide-react';
import type { DailyExpression } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';
import WordRevealText from './word-reveal-text';

interface StepExpressionChatProps {
  expression: DailyExpression;
  isSpeaking: boolean;
  onPronounce: () => void;
  onSolved: (firstTry: boolean) => void;
}

export default function StepExpressionChat({
  expression,
  isSpeaking,
  onPronounce,
  onSolved,
}: StepExpressionChatProps) {
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState<string[]>([]);
  const [showDetails, setShowDetails] = useState(false);

  const isSolved = selectedChoice === expression.expression;

  // Prépare les choix (vraie expression + distracteurs) dans un ordre stable
  const choices = useMemo(() => {
    const distractors =
      expression.distractorExpressions && expression.distractorExpressions.length > 0
        ? expression.distractorExpressions.slice(0, 2)
        : expression.language === 'en'
        ? ['To miss the point', 'A storm in a teacup']
        : ['Prendre la poudre d’escampette', 'Faire la sourde oreille'];

    const pool = [expression.expression, ...distractors];
    // Mélange déterministe basé sur le texte
    let hash = 0;
    for (let i = 0; i < expression.expression.length; i++) {
      hash = (hash << 5) - hash + expression.expression.charCodeAt(i);
    }
    return [...pool].sort((a, b) => {
      const ha = (a.charCodeAt(0) + Math.abs(hash)) % 17;
      const hb = (b.charCodeAt(0) + Math.abs(hash)) % 17;
      return ha - hb;
    });
  }, [expression]);

  // Découpe la réplique B autour de l'expression si non fournie
  const { beforeBlank, afterBlank } = useMemo(() => {
    const b = expression.howToUse.dialogue.speakerB;
    if (b.beforeBlank !== undefined) {
      return { beforeBlank: b.beforeBlank, afterBlank: b.afterBlank || '' };
    }
    const idx = b.text.toLowerCase().indexOf(expression.expression.toLowerCase());
    if (idx !== -1) {
      return {
        beforeBlank: b.text.slice(0, idx),
        afterBlank: b.text.slice(idx + expression.expression.length),
      };
    }
    return { beforeBlank: b.text + ' ', afterBlank: '' };
  }, [expression]);

  const handlePickChoice = (choice: string) => {
    if (isSolved) return;
    if (choice === expression.expression) {
      setSelectedChoice(choice);
      soundFX.playSuccess();
      onSolved(wrongAttempts.length === 0);
    } else {
      soundFX.playError();
      if (!wrongAttempts.includes(choice)) {
        setWrongAttempts((prev) => [...prev, choice]);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header compact avec drapeau & catégorie */}
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-cyan-500/15 text-cyan-300 border-cyan-500/30 text-[10px] uppercase font-bold gap-1.5">
          <span>{expression.language === 'en' ? '🇬🇧 English Idiom' : '🇫🇷 Expression'}</span>
          <span>• {expression.categoryLabel}</span>
        </Badge>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onPronounce}
          className="h-7 px-2.5 gap-1.5 text-[11px] rounded-full border-cyan-500/30 bg-cyan-500/5 hover:bg-cyan-500/15"
        >
          {isSpeaking ? (
            <div className="flex items-end gap-0.5 h-3">
              {[0.5, 1, 0.7, 0.9].map((scale, i) => (
                <motion.span
                  key={i}
                  animate={{ height: ['25%', `${scale * 100}%`, '30%'] }}
                  transition={{ duration: 0.45, repeat: Infinity, delay: i * 0.1 }}
                  className="w-0.5 bg-cyan-400 rounded-full"
                />
              ))}
            </div>
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
          )}
          <span>Écouter</span>
        </Button>
      </div>

      {/* Scène Chat Interactive */}
      <Card className="p-4 sm:p-5 rounded-3xl border-cyan-500/25 bg-gradient-to-br from-card via-card to-cyan-950/20 shadow-xl space-y-3.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <MessageCircle className="h-3.5 w-3.5 text-cyan-400" />
          <span>Complétez la réplique en contexte</span>
        </div>

        {/* Bulles BD / Messenger */}
        <div className="space-y-2.5">
          {/* Speaker A */}
          <div className="flex items-end gap-2 max-w-[88%]">
            <div className="w-7 h-7 rounded-full bg-slate-700/80 border border-slate-500/40 flex items-center justify-center text-[11px] font-bold text-slate-200 shrink-0">
              {expression.howToUse.dialogue.speakerA.name.charAt(0)}
            </div>
            <div className="rounded-2xl rounded-bl-sm bg-muted/70 border border-border/60 px-3.5 py-2.5 text-xs leading-relaxed">
              <span className="text-[10px] font-bold text-muted-foreground block mb-0.5">
                {expression.howToUse.dialogue.speakerA.name}
              </span>
              {expression.howToUse.dialogue.speakerA.text}
            </div>
          </div>

          {/* Speaker B avec trou interactif */}
          <div className="flex items-end justify-end gap-2 ml-auto max-w-[92%]">
            <div className="rounded-2xl rounded-br-sm bg-cyan-500/10 border border-cyan-500/30 px-3.5 py-2.5 text-xs leading-relaxed text-right">
              <span className="text-[10px] font-bold text-cyan-400 block mb-0.5">
                {expression.howToUse.dialogue.speakerB.name}
              </span>
              <span>{beforeBlank}</span>
              {isSolved ? (
                <motion.span
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-block px-2 py-0.5 mx-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-300 font-bold"
                >
                  {expression.expression}
                </motion.span>
              ) : (
                <span className="inline-block px-2.5 py-0.5 mx-0.5 rounded-lg border border-dashed border-cyan-400/70 bg-cyan-500/15 text-cyan-300 font-bold animate-pulse">
                  [ ??? ]
                </span>
              )}
              <span>{afterBlank}</span>
            </div>
            <div className="w-7 h-7 rounded-full bg-cyan-500/25 border border-cyan-400/40 flex items-center justify-center text-[11px] font-bold text-cyan-300 shrink-0">
              {expression.howToUse.dialogue.speakerB.name.charAt(0)}
            </div>
          </div>
        </div>

        {/* Zone de sélection avant résolution */}
        {!isSolved ? (
          <div className="pt-2 space-y-2 border-t border-border/40">
            <p className="text-[11px] text-muted-foreground text-center">
              Quelle expression complète naturellement cette phrase ?
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {choices.map((choice) => {
                const isWrong = wrongAttempts.includes(choice);
                return (
                  <motion.button
                    key={choice}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    disabled={isWrong}
                    onClick={() => handlePickChoice(choice)}
                    className={cn(
                      'px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                      isWrong
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-400/60 line-through cursor-not-allowed'
                        : 'bg-card hover:bg-cyan-500/15 border-border/80 hover:border-cyan-400/50 text-foreground shadow-sm'
                    )}
                  >
                    {choice}
                  </motion.button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Révélation concise après pose dans la bulle */
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="pt-3 border-t border-emerald-500/25 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Expression débloquée !</span>
                </div>
                {expression.pronunciation && (
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {expression.pronunciation}
                  </span>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-muted/40 border border-border/50 text-xs sm:text-sm text-foreground/95 leading-relaxed">
                <WordRevealText text={expression.meaningFR} wordDelayMs={38} />
              </div>

              {/* Tiroir discret "En savoir +" pour garder l'écran ultra-léger */}
              {(expression.howToUse.tip || expression.equivalentFR) && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowDetails((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{showDetails ? 'Masquer les détails' : 'Origine & équivalent'}</span>
                    <ChevronDown
                      className={cn('h-3 w-3 transition-transform', showDetails && 'rotate-180')}
                    />
                  </button>

                  {showDetails && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-2 p-2.5 rounded-xl bg-background/60 border border-border/40 text-[11px] text-muted-foreground space-y-1"
                    >
                      {expression.equivalentFR && (
                        <p>
                          <strong className="text-foreground">Équivalent :</strong> {expression.equivalentFR}
                        </p>
                      )}
                      {expression.howToUse.tip && <p>💡 {expression.howToUse.tip}</p>}
                    </motion.div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </Card>
    </div>
  );
}
