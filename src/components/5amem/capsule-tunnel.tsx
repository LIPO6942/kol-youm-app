'use client';

import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  X,
  Trophy,
  Flame,
  MessageCircle,
  Gem,
  Brain,
  Zap,
  Puzzle,
} from 'lucide-react';
import type { DailyCapsule, CompletedCapsuleRecord } from '@/lib/5amem/capsule-types';
import ScrabbleBoard from './scrabble-board';
import StepExpressionChat from './step-expression-chat';
import StepRareWordCard from './step-rareword-card';
import StepBrainGymPuzzle from './step-braingym-puzzle';
import StepSwipeQuiz from './step-swipe-quiz';
import WordRevealText from './word-reveal-text';
import { soundFX } from '@/lib/5amem/sound-fx';
import { saveCompletedCapsule } from '@/lib/5amem/capsule-storage';
import { cn } from '@/lib/utils';

interface CapsuleTunnelProps {
  capsule: DailyCapsule;
  onComplete: (record: CompletedCapsuleRecord) => void;
  onClose: () => void;
}

const STEPS_META = [
  { id: 1, label: 'Expression', icon: MessageCircle, glow: 'from-cyan-500/15 via-sky-500/5 to-transparent' },
  { id: 2, label: 'Mot rare', icon: Gem, glow: 'from-amber-500/15 via-yellow-500/5 to-transparent' },
  { id: 3, label: 'Cerveau', icon: Brain, glow: 'from-indigo-500/15 via-violet-500/5 to-transparent' },
  { id: 4, label: 'Réflexe', icon: Zap, glow: 'from-rose-500/15 via-pink-500/5 to-transparent' },
  { id: 5, label: 'Climax', icon: Puzzle, glow: 'from-emerald-500/15 via-teal-500/5 to-transparent' },
];

export default function CapsuleTunnel({ capsule, onComplete, onClose }: CapsuleTunnelProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [combo, setCombo] = useState(1);

  // Progression par étape
  const [step1Done, setStep1Done] = useState(false);
  const [step2Done, setStep2Done] = useState(false);
  const [step3Done, setStep3Done] = useState(false);
  const [step4Done, setStep4Done] = useState(false);
  const [quizSuccess, setQuizSuccess] = useState(true);
  const [isScrabbleSolved, setIsScrabbleSolved] = useState(false);
  const [imgSrc, setImgSrc] = useState(
    capsule.climax.imageUrl || '/images/5amem/anecdote-fallback.jpg'
  );

  // Prononciation audio
  const handlePronounce = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(capsule.expression.expression);
      utterance.lang = capsule.expression.language === 'fr' ? 'fr-FR' : 'en-US';
      utterance.rate = 0.9;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  }, [capsule.expression]);

  const registerStepSolved = (firstTry: boolean, setter: (v: boolean) => void) => {
    setter(true);
    if (firstTry) {
      setCombo((c) => Math.min(5, c + 1));
    }
  };

  const handleNextStep = () => {
    soundFX.playTileClick();
    if (currentStep < STEPS_META.length) {
      setCurrentStep((s) => s + 1);
    }
  };

  const handlePrevStep = () => {
    soundFX.playTileClick();
    if (currentStep > 1) {
      setCurrentStep((s) => s - 1);
    }
  };

  const handleFinalFinish = () => {
    const record = saveCompletedCapsule({
      date: capsule.date,
      completedAt: Date.now(),
      theme: capsule.theme,
      rareWord: {
        word: capsule.rareWord.word,
        definition: capsule.rareWord.definition,
      },
      expression: {
        phrase: capsule.expression.expression,
        meaning: capsule.expression.meaningFR,
        lang: capsule.expression.language,
      },
      scrabbleWord: capsule.climax.targetWord,
      quizSuccess,
      comboScore: combo,
    });

    soundFX.playSuccess();
    onComplete(record);
  };

  const currentMeta = STEPS_META[currentStep - 1];
  const canContinue =
    (currentStep === 1 && step1Done) ||
    (currentStep === 2 && step2Done) ||
    (currentStep === 3 && step3Done) ||
    (currentStep === 4 && step4Done);

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl flex flex-col justify-between overflow-hidden">
      {/* Halo ambiant dynamique selon la salle du tunnel */}
      <div
        className={cn(
          'pointer-events-none fixed inset-0 bg-gradient-to-b transition-all duration-700 opacity-80',
          currentMeta.glow
        )}
      />

      {/* ── HEADER SUPÉRIEUR : FRISE D'ICÔNES + COMBO ── */}
      <header className="relative z-10 px-3 sm:px-4 py-2.5 border-b border-border/50 max-w-2xl mx-auto w-full flex items-center justify-between gap-2 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="rounded-full text-muted-foreground hover:text-foreground h-8 w-8 shrink-0"
          title="Fermer le tunnel"
        >
          <X className="h-4 w-4" />
        </Button>

        {/* Parcours visuel 5 nœuds connectés */}
        <div className="flex-1 max-w-xs flex items-center justify-between relative px-2">
          <div className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-0.5 bg-muted-foreground/20 rounded-full" />
          <div
            className="absolute left-4 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-cyan-400 via-amber-400 to-emerald-400 rounded-full transition-all duration-500"
            style={{ width: `${((currentStep - 1) / (STEPS_META.length - 1)) * 88}%` }}
          />
          {STEPS_META.map((step) => {
            const Icon = step.icon;
            const isCompleted = step.id < currentStep;
            const isCurrent = step.id === currentStep;
            return (
              <div
                key={step.id}
                className={cn(
                  'relative z-10 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-300 border',
                  isCompleted
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : isCurrent
                    ? 'bg-amber-400 text-slate-950 border-amber-200 scale-110 shadow-md shadow-amber-500/30'
                    : 'bg-card text-muted-foreground border-border/70'
                )}
                title={step.label}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
            );
          })}
        </div>

        {/* Badge Combo */}
        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black shrink-0">
          <Flame className="h-3 w-3 text-orange-400 fill-orange-400" />
          <span>x{combo}</span>
        </div>
      </header>

      {/* ── BANDEAU THÈME SUBTIL ── */}
      <div className="relative z-10 py-1 text-center bg-background/40 border-b border-border/30 shrink-0">
        <p className="text-[10px] font-bold text-muted-foreground tracking-wider uppercase flex items-center justify-center gap-1.5">
          <Sparkles className="h-3 w-3 text-amber-400" />
          <span>{capsule.theme}</span>
        </p>
      </div>

      {/* ── CONTENU CENTRAL DÉFILANT ── */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 py-4 max-w-xl mx-auto w-full flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div
              key="step_1"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              <StepExpressionChat
                expression={capsule.expression}
                isSpeaking={isSpeaking}
                onPronounce={handlePronounce}
                onSolved={(firstTry) => registerStepSolved(firstTry, setStep1Done)}
              />
            </motion.div>
          )}

          {currentStep === 2 && (
            <motion.div
              key="step_2"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              <StepRareWordCard
                rareWord={capsule.rareWord}
                onSolved={(firstTry) => registerStepSolved(firstTry, setStep2Done)}
              />
            </motion.div>
          )}

          {currentStep === 3 && (
            <motion.div
              key="step_3"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              <StepBrainGymPuzzle
                brainGym={capsule.brainGym}
                onSolved={(firstTry) => registerStepSolved(firstTry, setStep3Done)}
              />
            </motion.div>
          )}

          {currentStep === 4 && (
            <motion.div
              key="step_4"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              <StepSwipeQuiz
                flashQuiz={capsule.flashQuiz}
                onAllSwiped={(correctCount, totalCount) => {
                  const isGood = correctCount >= Math.ceil(totalCount / 2);
                  setQuizSuccess(isGood);
                  registerStepSolved(correctCount === totalCount, setStep4Done);
                }}
              />
            </motion.div>
          )}

          {/* ── ÉTAPE 5 : ANECDOTE ILLUSTRÉE COMPACTE + MOT-SERRURE + SCRABBLE ── */}
          {currentStep === 5 && (
            <motion.div
              key="step_5"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between">
                <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30 text-[10px] uppercase font-bold">
                  🧩 Le Mot-Clé de l&apos;Histoire
                </Badge>
                <span className="text-[11px] font-headline font-bold text-foreground/80">
                  {capsule.climax.storyTitle}
                </span>
              </div>

              <Card className="rounded-3xl border-emerald-500/30 bg-gradient-to-br from-card via-card to-emerald-950/20 shadow-xl overflow-hidden">
                {/* Image d'archive compacte (max h-24/h-28 pour garder la place au Scrabble) */}
                <div className="relative h-24 sm:h-28 w-full bg-slate-900 overflow-hidden">
                  <img
                    src={imgSrc}
                    alt={capsule.climax.storyTitle}
                    onError={() => setImgSrc('/images/5amem/anecdote-fallback.jpg')}
                    className="w-full h-full object-cover object-center opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />
                  {capsule.climax.imageCaption && (
                    <span className="absolute bottom-2 left-3 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-[10px] text-slate-200 font-medium">
                      📸 {capsule.climax.imageCaption}
                    </span>
                  )}
                </div>

                <div className="p-4 space-y-3.5">
                  {/* Récit écrit mot à mot + serrure visuelle */}
                  <div className="text-xs sm:text-sm font-serif text-foreground/95 leading-relaxed">
                    <WordRevealText text={capsule.climax.storyText} wordDelayMs={36} />{' '}
                    {isScrabbleSolved ? (
                      <motion.span
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="inline-block px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400 text-emerald-300 font-headline font-black text-xs not-italic align-baseline"
                      >
                        {capsule.climax.targetWord}
                      </motion.span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded-lg border border-dashed border-amber-400/70 bg-amber-500/15 text-amber-300 font-mono font-bold text-[11px] not-italic animate-pulse align-baseline">
                        🔒 {capsule.climax.targetWord.length} LETTRES
                      </span>
                    )}
                  </div>

                  {/* Plateau Scrabble compact */}
                  <ScrabbleBoard
                    targetWord={capsule.climax.targetWord}
                    extraLetters={capsule.climax.extraLetters}
                    mysteryClue={capsule.climax.mysteryClue}
                    onSuccess={() => setIsScrabbleSolved(true)}
                  />

                  {/* Dénouement mot à mot */}
                  {isScrabbleSolved && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-foreground leading-relaxed space-y-1"
                    >
                      <span className="font-bold text-emerald-400 block text-[10px] uppercase tracking-wider">
                        ✨ Dénouement
                      </span>
                      <p>
                        <WordRevealText text={capsule.climax.storyResolution} wordDelayMs={35} />
                      </p>
                    </motion.div>
                  )}
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── BARRE INFÉRIEURE ── */}
      <footer className="relative z-10 px-4 py-3 border-t border-border/50 max-w-2xl mx-auto w-full flex items-center justify-between gap-3 shrink-0 bg-background/60 backdrop-blur-md">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrevStep}
          disabled={currentStep === 1}
          className="rounded-xl text-xs gap-1"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Précédent</span>
        </Button>

        {currentStep < STEPS_META.length ? (
          <Button
            type="button"
            onClick={handleNextStep}
            disabled={!canContinue}
            className={cn(
              'rounded-xl px-5 text-xs font-bold gap-2 text-white shadow-md transition-all',
              canContinue
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 active:scale-95'
                : 'bg-muted text-muted-foreground'
            )}
          >
            <span>
              {!canContinue
                ? 'Complétez le défi ci-dessus'
                : currentStep === 1
                ? 'Découvrir le mot rare'
                : currentStep === 2
                ? 'Passer au puzzle'
                : currentStep === 3
                ? 'Lancer le réflexe'
                : 'Ouvrir l’histoire finale'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={handleFinalFinish}
            disabled={!isScrabbleSolved}
            className="rounded-xl px-5 text-xs font-bold gap-2 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:brightness-110 text-white shadow-lg active:scale-95 transition-all"
          >
            <Trophy className="h-4 w-4" />
            <span>Valider ma Capsule</span>
          </Button>
        )}
      </footer>
    </div>
  );
}
