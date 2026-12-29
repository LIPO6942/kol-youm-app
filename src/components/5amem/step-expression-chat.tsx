'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Volume2,
  CheckCircle2,
  Sparkles,
  MessageCircle,
  Globe,
  Lightbulb,
  RotateCcw,
  Quote,
} from 'lucide-react';
import type { DailyExpression, Step1Variant } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';
import WordRevealText from './word-reveal-text';

interface StepExpressionChatProps {
  expression: DailyExpression;
  variant?: Step1Variant;
  bannerImageUrl?: string;
  isSpeaking: boolean;
  onPronounce: () => void;
  onSolved: (firstTry: boolean, mistakesCount?: number) => void;
}

export default function StepExpressionChat({
  expression,
  variant = 'fill_blank',
  bannerImageUrl = '/images/5amem/step1-expression.jpg',
  isSpeaking,
  onPronounce,
  onSolved,
}: StepExpressionChatProps) {
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState<string[]>([]);
  const [showFrenchHint, setShowFrenchHint] = useState(false);
  const [bannerSrc, setBannerSrc] = useState(bannerImageUrl || '/images/5amem/step1-expression.jpg');

  const isEn = expression.language === 'en';
  const targetInDialogue = expression.dialogueTarget || expression.expression;
  const revealedMeaning = isEn ? expression.meaningEN || expression.meaningFR : expression.meaningFR;
  const targetWordTokens = useMemo(
    () => targetInDialogue.trim().split(/\s+/).filter(Boolean),
    [targetInDialogue]
  );
  const hasMeaningDistractors =
    Array.isArray(expression.meaningDistractors) && expression.meaningDistractors.length >= 1;
  const activeMode: Step1Variant =
    variant === 'word_order' && targetWordTokens.length >= 2
      ? 'word_order'
      : variant === 'decode_situation' && hasMeaningDistractors
        ? 'decode_situation'
        : 'fill_blank';

  const [pickedWordIndices, setPickedWordIndices] = useState<number[]>([]);
  const [wordOrderMistakes, setWordOrderMistakes] = useState(0);
  const wordOrderMistakesRef = React.useRef(0);
  const wrongAttemptsRef = React.useRef<string[]>([]);

  const shuffledTokens = useMemo(() => {
    const tagged = targetWordTokens.map((text, origIdx) => ({ text, origIdx }));
    const copy = [...tagged];
    let seed = targetInDialogue.length * 7 + 3;
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (seed * 31 + 17) % 997;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.length >= 2 && copy.every((item, idx) => item.origIdx === idx)) {
      [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
    }
    return copy;
  }, [targetWordTokens, targetInDialogue]);

  const correctAnswerValue = activeMode === 'decode_situation' ? revealedMeaning : targetInDialogue;
  const isSolved = selectedChoice === correctAnswerValue;

  const choices = useMemo(() => {
    const distractors =
      activeMode === 'decode_situation'
        ? (expression.meaningDistractors || []).slice(0, 2)
        : expression.distractorExpressions && expression.distractorExpressions.length > 0
          ? expression.distractorExpressions.slice(0, 2)
          : isEn
            ? ['missed the point', 'took the easy way out']
            : ['prends la poudre d’escampette', 'fais la sourde oreille'];

    const pool = [correctAnswerValue, ...distractors];
    let hash = 0;
    for (let i = 0; i < correctAnswerValue.length; i++) {
      hash = (hash << 5) - hash + correctAnswerValue.charCodeAt(i);
    }
    return [...pool].sort((a, b) => {
      const ha = (a.charCodeAt(0) + Math.abs(hash)) % 17;
      const hb = (b.charCodeAt(0) + Math.abs(hash)) % 17;
      return ha - hb;
    });
  }, [expression, correctAnswerValue, activeMode, isEn]);

  const { beforeBlank, afterBlank } = useMemo(() => {
    const b = expression.howToUse.dialogue.speakerB;
    if (b.beforeBlank !== undefined) {
      return { beforeBlank: b.beforeBlank, afterBlank: b.afterBlank || '' };
    }
    const candidates = [targetInDialogue, expression.expression];
    for (const candidate of candidates) {
      const idx = b.text.toLowerCase().indexOf(candidate.toLowerCase());
      if (idx !== -1) {
        return {
          beforeBlank: b.text.slice(0, idx),
          afterBlank: b.text.slice(idx + candidate.length),
        };
      }
    }
    return { beforeBlank: b.text + ' ', afterBlank: '' };
  }, [expression, targetInDialogue]);

  const handlePickChoice = (choice: string) => {
    if (isSolved) return;
    if (choice === correctAnswerValue) {
      setSelectedChoice(choice);
      soundFX.playSuccess();
      const mistakes = wrongAttemptsRef.current.length;
      onSolved(mistakes === 0, mistakes);
    } else {
      soundFX.playError();
      if (!wrongAttemptsRef.current.includes(choice)) {
        wrongAttemptsRef.current = [...wrongAttemptsRef.current, choice];
        setWrongAttempts(wrongAttemptsRef.current);
      }
    }
  };

  const handlePickToken = (shuffledIdx: number) => {
    if (isSolved || pickedWordIndices.includes(shuffledIdx)) return;
    soundFX.playTileClick();
    const nextPicked = [...pickedWordIndices, shuffledIdx];
    setPickedWordIndices(nextPicked);

    if (nextPicked.length === shuffledTokens.length) {
      const assembled = nextPicked.map((idx) => shuffledTokens[idx].text).join(' ');
      if (assembled.toLowerCase() === targetInDialogue.trim().toLowerCase()) {
        setSelectedChoice(correctAnswerValue);
        soundFX.playSuccess();
        const mistakes = wordOrderMistakesRef.current;
        onSolved(mistakes === 0, mistakes);
      } else {
        wordOrderMistakesRef.current += 1;
        setWordOrderMistakes(wordOrderMistakesRef.current);
        soundFX.playError();
        setTimeout(() => setPickedWordIndices([]), 500);
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Globe className="h-3 w-3" />
          <span>{isEn ? 'EN • Idiom' : 'FR • Expression'}</span>
          <span className="opacity-70">• {expression.categoryLabel}</span>
        </Badge>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onPronounce}
          className="h-7 px-2.5 gap-1.5 text-[11px] rounded-full bg-white/60 dark:bg-white/5 backdrop-blur-md border-slate-200/80 dark:border-white/15 hover:bg-sky-500/10"
        >
          {isSpeaking ? (
            <div className="flex items-end gap-0.5 h-3">
              {[0.5, 1, 0.7, 0.9].map((scale, i) => (
                <motion.span
                  key={i}
                  animate={{ height: ['25%', `${scale * 100}%`, '30%'] }}
                  transition={{ duration: 0.45, repeat: Infinity, delay: i * 0.1 }}
                  className="w-0.5 bg-sky-500 rounded-full"
                />
              ))}
            </div>
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
          )}
          <span>{isEn ? 'Listen' : 'Écouter'}</span>
        </Button>
      </div>

      <Card className="rounded-3xl bg-white/70 dark:bg-slate-900/60 backdrop-blur-2xl border border-white/80 dark:border-white/10 shadow-[0_8px_32px_rgba(15,23,42,0.08)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.4)] overflow-hidden">
        <div className="relative h-20 sm:h-24 w-full overflow-hidden">
          <img
            src={bannerSrc}
            alt={isEn ? 'Dialogue and idiom' : 'Dialogue et expression'}
            onError={() => setBannerSrc('/images/5amem/step1-expression.jpg')}
            className="w-full h-full object-cover object-center opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent dark:from-slate-900/95 dark:via-slate-900/35" />
          <div className="absolute bottom-2 left-4 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-700 dark:text-slate-200">
            <MessageCircle className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span>
              {activeMode === 'word_order'
                ? isEn
                  ? 'Rebuild the idiom in order'
                  : 'Reconstruisez l’expression dans l’ordre'
                : activeMode === 'decode_situation'
                  ? isEn
                    ? 'Decode the meaning in context'
                    : 'Trouvez le vrai sens dans le dialogue'
                  : isEn
                    ? 'Complete the line in context'
                    : 'Complétez la réplique en contexte'}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 pt-2 space-y-3.5">
          <div className="space-y-2.5">
            <div className="flex items-end gap-2 max-w-[88%]">
              <div className="w-7 h-7 rounded-full bg-slate-200/80 dark:bg-slate-800/80 border border-white/70 dark:border-white/10 flex items-center justify-center text-[11px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                {expression.howToUse.dialogue.speakerA.name.charAt(0)}
              </div>
              <div className="rounded-2xl rounded-bl-sm bg-slate-900/[0.04] dark:bg-white/[0.06] backdrop-blur-md border border-slate-900/[0.08] dark:border-white/10 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-0.5">
                  {expression.howToUse.dialogue.speakerA.name}
                </span>
                {expression.howToUse.dialogue.speakerA.text}
              </div>
            </div>

            <div className="flex items-end justify-end gap-2 ml-auto max-w-[92%]">
              <div className="rounded-2xl rounded-br-sm bg-sky-500/10 border border-sky-500/25 backdrop-blur-md px-3.5 py-2.5 text-xs leading-relaxed text-right text-slate-900 dark:text-slate-100">
                <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 block mb-0.5">
                  {expression.howToUse.dialogue.speakerB.name}
                </span>
                <span>{beforeBlank}</span>
                {activeMode === 'decode_situation' || isSolved ? (
                  <motion.span
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={cn(
                      'inline-block px-2 py-0.5 mx-0.5 rounded-lg font-bold border',
                      isSolved
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                        : 'bg-sky-500/20 border-sky-500/45 text-sky-800 dark:text-sky-200'
                    )}
                  >
                    {targetInDialogue}
                  </motion.span>
                ) : activeMode === 'word_order' && pickedWordIndices.length > 0 ? (
                  <span className="inline-block px-2 py-0.5 mx-0.5 rounded-lg border border-sky-500/45 bg-sky-500/10 text-sky-800 dark:text-sky-200 font-bold">
                    {pickedWordIndices.map((idx) => shuffledTokens[idx].text).join(' ')} ...
                  </span>
                ) : (
                  <span className="inline-block px-2.5 py-0.5 mx-0.5 rounded-lg border border-dashed border-sky-500/60 bg-sky-500/10 text-sky-700 dark:text-sky-300 font-bold animate-pulse">
                    [ ? ]
                  </span>
                )}
                <span>{afterBlank}</span>
              </div>
              <div className="w-7 h-7 rounded-full bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-[11px] font-bold text-sky-700 dark:text-sky-200 shrink-0">
                {expression.howToUse.dialogue.speakerB.name.charAt(0)}
              </div>
            </div>
          </div>

          {!isSolved ? (
            <div className="pt-2 space-y-2 border-t border-slate-900/10 dark:border-white/10">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-[11px] text-slate-600 dark:text-slate-400 text-center flex-1">
                  {activeMode === 'word_order'
                    ? isEn
                      ? 'Tap the words in the right order to complete the reply:'
                      : 'Touchez les mots dans le bon ordre pour compléter :'
                    : activeMode === 'decode_situation'
                      ? isEn
                        ? `What does "${expression.expression}" mean here?`
                        : `Que signifie « ${expression.expression} » dans cette réplique ?`
                      : isEn
                        ? 'Which expression naturally fits this reply?'
                        : 'Quelle expression complète naturellement cette phrase ?'}
                </p>
                {isEn && expression.meaningFR && (
                  <button
                    type="button"
                    onClick={() => setShowFrenchHint((v) => !v)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/25 cursor-pointer"
                  >
                    {showFrenchHint ? 'Hide FR' : 'Aide FR'}
                  </button>
                )}
              </div>
              {isEn && showFrenchHint && expression.meaningFR && (
                <p className="text-[11px] text-center text-blue-800 dark:text-blue-200 bg-blue-500/10 rounded-xl px-2.5 py-1.5">
                  FR : {expression.meaningFR}
                </p>
              )}

              {(activeMode === 'word_order' ? wordOrderMistakes : wrongAttempts.length) > 0 && (
                <p className="text-[11px] font-semibold text-center text-rose-600 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-2.5 py-1">
                  {isEn
                    ? `${activeMode === 'word_order' ? wordOrderMistakes : wrongAttempts.length} wrong attempt${(activeMode === 'word_order' ? wordOrderMistakes : wrongAttempts.length) > 1 ? 's' : ''} — try again!`
                    : `${activeMode === 'word_order' ? wordOrderMistakes : wrongAttempts.length} tentative${(activeMode === 'word_order' ? wordOrderMistakes : wrongAttempts.length) > 1 ? 's' : ''} incorrecte${(activeMode === 'word_order' ? wordOrderMistakes : wrongAttempts.length) > 1 ? 's' : ''} — réessayez !`}
                </p>
              )}

              {activeMode === 'word_order' ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap justify-center gap-2">
                    {shuffledTokens.map((tok, sIdx) => {
                      const isPicked = pickedWordIndices.includes(sIdx);
                      return (
                        <button
                          key={`${tok.text}_${sIdx}`}
                          type="button"
                          disabled={isPicked}
                          onClick={() => handlePickToken(sIdx)}
                          className={cn(
                            'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all',
                            isPicked
                              ? 'opacity-30 bg-slate-200/60 dark:bg-white/5 border-slate-300 dark:border-white/10 cursor-default'
                              : 'bg-white/85 dark:bg-white/[0.08] hover:bg-sky-500/15 border-slate-200/80 dark:border-white/15 hover:border-sky-500/50 text-slate-900 dark:text-white cursor-pointer shadow-xs'
                          )}
                        >
                          {tok.text}
                        </button>
                      );
                    })}
                  </div>
                  {pickedWordIndices.length > 0 && (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={() => setPickedWordIndices([])}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{isEn ? 'Reset order' : 'Recommencer'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={cn(
                    'flex flex-wrap justify-center gap-2',
                    activeMode === 'decode_situation' && 'flex-col'
                  )}
                >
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
                          'px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer backdrop-blur-md',
                          activeMode === 'decode_situation' && 'text-left font-medium',
                          isWrong
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-600/60 dark:text-rose-400/60 line-through cursor-not-allowed'
                            : 'bg-white/75 dark:bg-white/[0.06] hover:bg-sky-500/15 border-slate-200/80 dark:border-white/15 hover:border-sky-500/45 text-slate-800 dark:text-slate-100 shadow-xs'
                        )}
                      >
                        {choice}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <AnimatePresence>
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="pt-3 border-t border-emerald-500/25 space-y-3"
              >
                {/* Carte vedette de l'expression du jour (style enrichi inspiré des fallbacks) */}
                <div className="relative rounded-2xl p-4 bg-gradient-to-br from-sky-500/12 via-blue-500/[0.06] to-emerald-500/10 dark:from-sky-500/18 dark:via-slate-900/50 dark:to-emerald-500/15 border border-sky-500/35 shadow-sm overflow-hidden space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/18 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200 text-[10px] font-black uppercase tracking-wider">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{isEn ? 'Expression of the Day' : 'Expression du Jour'}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {expression.categoryLabel && (
                        <span className="px-2 py-0.5 rounded-full bg-white/75 dark:bg-white/10 border border-sky-500/25 text-[10px] font-bold text-sky-800 dark:text-sky-200">
                          {expression.categoryLabel}
                        </span>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onPronounce}
                        className="h-6 px-2 text-[10px] font-bold rounded-full bg-white/85 dark:bg-white/10 border-sky-500/30 text-sky-700 dark:text-sky-200 hover:bg-sky-500/15 gap-1 cursor-pointer"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>{isEn ? 'Listen' : 'Écouter'}</span>
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1 text-center py-0.5">
                    <h4 className="text-base sm:text-lg font-headline font-black text-slate-900 dark:text-white leading-snug inline-flex items-center justify-center gap-1.5 flex-wrap">
                      <Quote className="h-3.5 w-3.5 text-sky-500/60 rotate-180 shrink-0" />
                      <span>{expression.expression}</span>
                      <Quote className="h-3.5 w-3.5 text-sky-500/60 shrink-0" />
                    </h4>
                    {expression.pronunciation && (
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {expression.pronunciation}
                      </p>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-950/45 border border-white/80 dark:border-white/10 text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed text-center font-medium">
                    <WordRevealText text={revealedMeaning} wordDelayMs={30} />
                  </div>

                  {(isEn ? expression.meaningFR : expression.equivalentEN) && (
                    <p className="text-center text-[11px] text-slate-700 dark:text-slate-200">
                      <span className="font-semibold text-sky-700 dark:text-sky-300">
                        ≈ {isEn ? 'FR' : 'EN'} :
                      </span>{' '}
                      <span className="italic font-semibold">
                        {isEn ? expression.meaningFR : expression.equivalentEN}
                      </span>
                    </p>
                  )}

                  {expression.howToUse.tip && (
                    <div className="p-2.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/25 text-[11px] text-slate-700 dark:text-slate-200 flex items-start gap-2 leading-snug">
                      <Lightbulb className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <span>{expression.howToUse.tip}</span>
                    </div>
                  )}

                  {expression.howToUse.context && (
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1 text-center">
                      <Sparkles className="h-3 w-3 text-sky-500 shrink-0" />
                      <span>{expression.howToUse.context}</span>
                    </p>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </Card>
    </div>
  );
}
