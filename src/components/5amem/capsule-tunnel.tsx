'use client';

import React, { useState, useCallback, useEffect } from 'react';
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
  Camera,
  Lock,
  ExternalLink,
  BookOpen,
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
  isBonus?: boolean;
  onComplete: (record: CompletedCapsuleRecord) => void;
  onClose: () => void;
}

const STEPS_META = [
  { id: 1, label: 'Expression', icon: MessageCircle, orb: 'bg-sky-400/20' },
  { id: 2, label: 'Mot rare', icon: Gem, orb: 'bg-blue-500/20' },
  { id: 3, label: 'Cerveau', icon: Brain, orb: 'bg-indigo-500/20' },
  { id: 4, label: 'Réflexe', icon: Zap, orb: 'bg-violet-500/20' },
  { id: 5, label: 'Climax', icon: Puzzle, orb: 'bg-emerald-400/20' },
];

export default function CapsuleTunnel({ capsule, isBonus = false, onComplete, onClose }: CapsuleTunnelProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [combo, setCombo] = useState(1);

  const [step1Done, setStep1Done] = useState(false);
  const [step2Done, setStep2Done] = useState(false);
  const [step3Done, setStep3Done] = useState(false);
  const [step4Done, setStep4Done] = useState(false);
  const [quizSuccess, setQuizSuccess] = useState(true);
  const [isScrabbleSolved, setIsScrabbleSolved] = useState(false);
  const [imgSrc, setImgSrc] = useState(
    capsule.climax.imageUrl || '/images/5amem/anecdote-fallback.jpg'
  );

  useEffect(() => {
    setImgSrc(capsule.climax.imageUrl || '/images/5amem/anecdote-fallback.jpg');
  }, [capsule.climax.imageUrl]);

  const wikipediaUrl =
    capsule.climax.storyUrl ||
    `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(
      capsule.climax.wikiSearchTerm || capsule.climax.storyTitle
    )}`;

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
      storyTitle: capsule.climax.storyTitle,
      storyUrl: wikipediaUrl,
      isBonus,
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
    <div className="fixed inset-0 z-50 bg-slate-100/80 dark:bg-slate-950/85 backdrop-blur-2xl flex flex-col justify-between overflow-hidden">
      {/* Orbes lumineuses diffuses en arrière-plan pour renforcer le glassmorphisme */}
      <div
        className={cn(
          'pointer-events-none fixed -top-24 -left-24 w-96 h-96 rounded-full blur-3xl transition-colors duration-700',
          currentMeta.orb
        )}
      />
      <div className="pointer-events-none fixed -bottom-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/15 blur-3xl" />

      {/* ── HEADER GLASSMORPHISME ── */}
      <header className="relative z-10 px-3 sm:px-4 py-2.5 border-b border-slate-900/10 dark:border-white/10 bg-white/50 dark:bg-slate-900/40 backdrop-blur-xl max-w-2xl mx-auto w-full flex items-center justify-between gap-2 shrink-0 sm:rounded-b-2xl">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 h-8 w-8 shrink-0"
          title="Fermer le tunnel"
        >
          <X className="h-4 w-4" />
        </Button>

        {/* Parcours 5 nœuds connectés */}
        <div className="flex-1 max-w-xs flex items-center justify-between relative px-2">
          <div className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-0.5 bg-slate-300/70 dark:bg-white/15 rounded-full" />
          <div
            className="absolute left-4 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-sky-500 via-blue-600 to-emerald-500 rounded-full transition-all duration-500"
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
                  'relative z-10 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-300 border backdrop-blur-md',
                  isCompleted
                    ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                    : isCurrent
                      ? 'bg-gradient-to-tr from-blue-600 to-indigo-600 text-white border-white/80 scale-110 shadow-md shadow-blue-500/30'
                      : 'bg-white/80 dark:bg-slate-900/80 text-slate-400 border-slate-200 dark:border-white/15'
                )}
                title={step.label}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
            );
          })}
        </div>

        {/* Badge Combo */}
        <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-700 dark:text-blue-300 text-[10px] font-black shrink-0 backdrop-blur-md">
          <Flame className="h-3 w-3 text-blue-600 dark:text-blue-400" />
          <span>x{combo}</span>
        </div>
      </header>

      {/* ── BANDEAU THÈME SUBTIL ── */}
      <div className="relative z-10 py-1 text-center shrink-0">
        <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wider uppercase flex items-center justify-center gap-1.5">
          <Sparkles className="h-3 w-3 text-blue-600 dark:text-blue-400" />
          <span>{isBonus ? `Capsule Bonus • ${capsule.theme}` : capsule.theme}</span>
        </p>
      </div>

      {/* ── CONTENU CENTRAL ── */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 py-3 max-w-xl mx-auto w-full flex flex-col justify-center">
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

          {/* ── ÉTAPE 5 : ANECDOTE ILLUSTRÉE + SCRABBLE + LIEN WIKIPÉDIA ── */}
          {currentStep === 5 && (
            <motion.div
              key="step_5"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
                  <Puzzle className="h-3 w-3" />
                  <span>Mot-Clé de l&apos;Histoire</span>
                </Badge>
                <span className="text-[11px] font-headline font-bold text-slate-700 dark:text-slate-200 truncate">
                  {capsule.climax.storyTitle}
                </span>
              </div>

              <Card className="rounded-3xl bg-white/70 dark:bg-slate-900/60 backdrop-blur-2xl border border-white/80 dark:border-white/10 shadow-[0_8px_32px_rgba(16,185,129,0.08)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden">
                {/* Image d'archive compacte */}
                <div className="relative h-24 sm:h-28 w-full bg-slate-900 overflow-hidden">
                  <img
                    src={imgSrc}
                    alt={capsule.climax.storyTitle}
                    onError={() => setImgSrc('/images/5amem/anecdote-fallback.jpg')}
                    className="w-full h-full object-cover object-center opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/25 to-transparent dark:from-slate-900/95 dark:via-slate-900/25" />
                  {capsule.climax.imageCaption && (
                    <span className="absolute bottom-2 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/75 dark:bg-slate-900/75 backdrop-blur-md border border-white/60 dark:border-white/10 text-[10px] text-slate-800 dark:text-slate-200 font-medium">
                      <Camera className="h-2.5 w-2.5" />
                      <span>{capsule.climax.imageCaption}</span>
                    </span>
                  )}
                </div>

                <div className="p-4 pt-2 space-y-3.5">
                  {/* Récit écrit mot à mot + serrure visuelle */}
                  <div className="text-xs sm:text-sm font-serif text-slate-800 dark:text-slate-100 leading-relaxed">
                    <WordRevealText text={capsule.climax.storyText} wordDelayMs={36} />{' '}
                    {isScrabbleSolved ? (
                      <motion.span
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="inline-block px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-headline font-black text-xs not-italic align-baseline"
                      >
                        {capsule.climax.targetWord}
                      </motion.span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-dashed border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-300 font-mono font-bold text-[10px] not-italic animate-pulse align-baseline">
                        <Lock className="h-2.5 w-2.5" />
                        <span>{capsule.climax.targetWord.length} LETTRES</span>
                      </span>
                    )}
                  </div>

                  {/* Plateau Scrabble */}
                  <ScrabbleBoard
                    targetWord={capsule.climax.targetWord}
                    extraLetters={capsule.climax.extraLetters}
                    mysteryClue={capsule.climax.mysteryClue}
                    onSuccess={() => setIsScrabbleSolved(true)}
                  />

                  {/* Dénouement mot à mot + Lien Wikipédia */}
                  {isScrabbleSolved && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-slate-800 dark:text-slate-100 leading-relaxed space-y-2.5 backdrop-blur-md"
                    >
                      <div className="space-y-1">
                        <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 text-[10px] uppercase tracking-wider">
                          <Sparkles className="h-3 w-3" />
                          <span>Dénouement</span>
                        </span>
                        <p>
                          <WordRevealText text={capsule.climax.storyResolution} wordDelayMs={35} />
                        </p>
                      </div>

                      <div className="pt-2 border-t border-emerald-500/20 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-600 dark:text-slate-300">
                          Envie d&apos;aller plus loin ?
                        </span>
                        <a
                          href={wikipediaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold transition-all shadow-xs"
                        >
                          <BookOpen className="h-3 w-3" />
                          <span>Continuer sur Wikipédia</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </motion.div>
                  )}
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── BARRE INFÉRIEURE GLASSMORPHISME ── */}
      <footer className="relative z-10 px-4 py-3 border-t border-slate-900/10 dark:border-white/10 max-w-2xl mx-auto w-full flex items-center justify-between gap-3 shrink-0 bg-white/55 dark:bg-slate-900/55 backdrop-blur-xl sm:rounded-t-2xl">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrevStep}
          disabled={currentStep === 1}
          className="rounded-xl text-xs gap-1 bg-white/60 dark:bg-white/5 border-slate-200 dark:border-white/15"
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
              'rounded-xl px-5 text-xs font-bold gap-2 shadow-md transition-all',
              canContinue
                ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-110 text-white active:scale-95'
                : 'bg-slate-200/80 dark:bg-white/10 text-slate-400 dark:text-slate-500'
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
            className="rounded-xl px-5 text-xs font-bold gap-2 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:brightness-110 text-white shadow-lg active:scale-95 transition-all"
          >
            <Trophy className="h-4 w-4" />
            <span>Valider ma Capsule</span>
          </Button>
        )}
      </footer>
    </div>
  );
}
