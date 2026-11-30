'use client';

import React, { useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Volume2,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  X,
  CheckCircle2,
  XCircle,
  BookOpen,
  Brain,
  Quote,
  Trophy,
  Compass,
  Lightbulb,
} from 'lucide-react';
import type { DailyCapsule, CompletedCapsuleRecord } from '@/lib/5amem/capsule-types';
import ScrabbleBoard from './scrabble-board';
import { soundFX } from '@/lib/5amem/sound-fx';
import { saveCompletedCapsule } from '@/lib/5amem/capsule-storage';
import { cn } from '@/lib/utils';

interface CapsuleTunnelProps {
  capsule: DailyCapsule;
  onComplete: (record: CompletedCapsuleRecord) => void;
  onClose: () => void;
}

const TOTAL_STEPS = 5;

export default function CapsuleTunnel({ capsule, onComplete, onClose }: CapsuleTunnelProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Étape 3 (Gym cérébrale) state
  const [selectedGymOption, setSelectedGymOption] = useState<number | null>(null);

  // Étape 4 (Flash quiz) state
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);

  // Étape 5 (Scrabble) state
  const [isScrabbleSolved, setIsScrabbleSolved] = useState(false);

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

  const handleNextStep = () => {
    soundFX.playTileClick();
    if (currentStep < TOTAL_STEPS) {
      setCurrentStep((s) => s + 1);
    }
  };

  const handlePrevStep = () => {
    soundFX.playTileClick();
    if (currentStep > 1) {
      setCurrentStep((s) => s - 1);
    }
  };

  // Fin du tunnel
  const handleFinalFinish = () => {
    const isQuizSuccess = selectedQuizOption === capsule.flashQuiz.correctIndex;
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
      quizSuccess: isQuizSuccess,
    });

    soundFX.playSuccess();
    onComplete(record);
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl flex flex-col justify-between overflow-hidden">
      {/* ── HEADER SUPÉRIEUR ÉLÉGANT ── */}
      <header className="px-4 py-3 border-b border-border/50 max-w-2xl mx-auto w-full flex items-center justify-between gap-3 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="rounded-full text-muted-foreground hover:text-foreground h-9 w-9"
          title="Fermer le tunnel"
        >
          <X className="h-5 w-5" />
        </Button>

        {/* Barre de progression segmentée (5 segments modernes) */}
        <div className="flex-1 max-w-xs flex gap-1.5 items-center">
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
            const stepNum = idx + 1;
            const isCompleted = stepNum < currentStep;
            const isCurrent = stepNum === currentStep;
            return (
              <div
                key={stepNum}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-all duration-300',
                  isCompleted
                    ? 'bg-primary'
                    : isCurrent
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 shadow-sm shadow-amber-500/50 scale-y-125'
                    : 'bg-muted-foreground/20'
                )}
              />
            );
          })}
        </div>

        {/* Badge étape */}
        <div className="text-right">
          <span className="text-[11px] font-bold text-muted-foreground">
            {currentStep}/{TOTAL_STEPS}
          </span>
        </div>
      </header>

      {/* ── THÈME DU JOUR BANDEAU SUBTIL ── */}
      <div className="py-1 text-center bg-primary/5 border-b border-primary/10 shrink-0">
        <p className="text-[11px] font-bold text-primary tracking-wider uppercase flex items-center justify-center gap-1.5">
          <Sparkles className="h-3 w-3 text-amber-400" />
          <span>{capsule.theme}</span>
        </p>
      </div>

      {/* ── CONTENU CENTRAL DÉFILANT AVEC TRANSITIONS ── */}
      <main className="flex-1 overflow-y-auto px-4 py-6 max-w-xl mx-auto w-full flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {/* ═════════════════════════════════════════════════════════════════
              ÉTAPE 1 : L'EXPRESSION DU JOUR
          ═════════════════════════════════════════════════════════════════ */}
          {currentStep === 1 && (
            <motion.div
              key="step_1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="space-y-5"
            >
              <div className="text-center space-y-2">
                <Badge variant="outline" className="text-xs border-primary/30 text-primary">
                  Étape 1 sur 5 • L'Étincelle du Jour
                </Badge>
                <p className="text-xs text-muted-foreground">{capsule.tagline}</p>
              </div>

              <Card className="p-5 sm:p-6 rounded-3xl border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-2xl pointer-events-none" />

                <div className="flex items-start justify-between gap-3 mb-3">
                  <Badge className="bg-primary/15 text-primary border-primary/30 text-[10px] uppercase font-bold">
                    {capsule.expression.categoryLabel}
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handlePronounce}
                    className="h-8 gap-1.5 text-xs rounded-full border-border/80"
                  >
                    <Volume2 className={cn('h-3.5 w-3.5', isSpeaking && 'text-primary animate-pulse')} />
                    <span>Écouter</span>
                  </Button>
                </div>

                <div className="text-center py-2 space-y-1">
                  <h2 className="text-2xl sm:text-3xl font-headline font-black text-foreground tracking-tight">
                    « {capsule.expression.expression} »
                  </h2>
                  {capsule.expression.pronunciation && (
                    <p className="text-xs text-muted-foreground font-mono">
                      {capsule.expression.pronunciation}
                    </p>
                  )}
                </div>

                {/* Définition */}
                <div className="my-4 p-3.5 rounded-2xl bg-muted/50 border border-border/60">
                  <p className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
                    Ce que cela signifie :
                  </p>
                  <p className="text-sm font-medium text-foreground leading-relaxed">
                    {capsule.expression.meaningFR}
                  </p>
                  {capsule.expression.equivalentFR && (
                    <p className="text-xs text-muted-foreground mt-2 italic">
                      Équivalent : {capsule.expression.equivalentFR}
                    </p>
                  )}
                </div>

                {/* Dialogue en situation réelle */}
                <div className="space-y-2 pt-1 border-t border-border/50">
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <Quote className="h-3 w-3 text-primary" />
                    <span>En situation réelle :</span>
                  </p>
                  <div className="space-y-1.5 text-xs leading-relaxed bg-background/50 p-3 rounded-2xl border border-border/40">
                    <p>
                      <strong className="text-primary">{capsule.expression.howToUse.dialogue.speakerA.name} :</strong>{' '}
                      « {capsule.expression.howToUse.dialogue.speakerA.text} »
                    </p>
                    <p>
                      <strong className="text-amber-500">{capsule.expression.howToUse.dialogue.speakerB.name} :</strong>{' '}
                      « {capsule.expression.howToUse.dialogue.speakerB.text} »
                    </p>
                  </div>
                </div>

                {/* Petit tip historique */}
                {capsule.expression.howToUse.tip && (
                  <p className="text-[11px] text-muted-foreground/80 italic mt-3 text-center">
                    💡 {capsule.expression.howToUse.tip}
                  </p>
                )}
              </Card>
            </motion.div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              ÉTAPE 2 : LE MOT RARE DU JOUR
          ═════════════════════════════════════════════════════════════════ */}
          {currentStep === 2 && (
            <motion.div
              key="step_2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="space-y-5"
            >
              <div className="text-center space-y-2">
                <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-500">
                  Étape 2 sur 5 • L'Élégance du Vocabulaire
                </Badge>
                <p className="text-xs text-muted-foreground">Un mot rare et précis pour briller avec finesse.</p>
              </div>

              <Card className="p-5 sm:p-6 rounded-3xl border-amber-500/25 bg-gradient-to-br from-card via-card to-amber-500/5 shadow-xl relative overflow-hidden">
                <div className="text-center py-3 space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-semibold">
                    <span>{capsule.rareWord.grammaticalType}</span>
                    {capsule.rareWord.phonetic && <span>• {capsule.rareWord.phonetic}</span>}
                  </div>

                  <h2 className="text-3xl sm:text-4xl font-headline font-black text-foreground tracking-tight py-1 text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500">
                    {capsule.rareWord.word}
                  </h2>
                </div>

                {/* Définition percutante */}
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 my-3">
                  <p className="text-xs uppercase font-bold text-amber-400 tracking-wider mb-1">
                    Définition :
                  </p>
                  <p className="text-sm font-semibold text-foreground leading-relaxed">
                    {capsule.rareWord.definition}
                  </p>
                </div>

                {/* Exemple d'usage */}
                <div className="space-y-3 pt-2 text-xs leading-relaxed">
                  <div className="p-3 rounded-2xl bg-muted/40 border border-border/50">
                    <p className="font-bold text-muted-foreground uppercase text-[10px] tracking-widest mb-1">
                      Exemple dans une phrase :
                    </p>
                    <p className="text-foreground italic font-serif text-sm">
                      « {capsule.rareWord.usageExample} »
                    </p>
                  </div>

                  {capsule.rareWord.etymology && (
                    <div className="flex items-start gap-2 text-muted-foreground text-[11.5px]">
                      <Compass className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>{capsule.rareWord.etymology}</span>
                    </div>
                  )}

                  <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 text-xs text-primary font-medium flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary shrink-0" />
                    <span>{capsule.rareWord.whyItsCool}</span>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              ÉTAPE 3 : GYM CÉRÉBRALE
          ═════════════════════════════════════════════════════════════════ */}
          {currentStep === 3 && (
            <motion.div
              key="step_3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="space-y-5"
            >
              <div className="text-center space-y-2">
                <Badge variant="outline" className="text-xs border-indigo-500/30 text-indigo-400">
                  Étape 3 sur 5 • Gym Cérébrale
                </Badge>
                <h3 className="text-lg font-headline font-bold text-foreground">
                  {capsule.brainGym.title}
                </h3>
              </div>

              <Card className="p-5 rounded-3xl border-border/70 bg-card/70 shadow-lg space-y-4">
                <p className="text-sm font-medium text-foreground/90 leading-relaxed">
                  {capsule.brainGym.prompt}
                </p>

                {/* Options de réponses */}
                <div className="space-y-2">
                  {capsule.brainGym.options.map((opt, idx) => {
                    const isSelected = selectedGymOption === idx;
                    const isCorrect = idx === capsule.brainGym.correctIndex;
                    const hasAnswered = selectedGymOption !== null;

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (hasAnswered) return;
                          setSelectedGymOption(idx);
                          if (isCorrect) soundFX.playSuccess();
                          else soundFX.playError();
                        }}
                        className={cn(
                          'w-full p-3.5 rounded-2xl text-left text-xs font-medium transition-all duration-200 border cursor-pointer flex items-center justify-between gap-3',
                          !hasAnswered && 'bg-card hover:bg-muted/70 border-border/70 active:scale-[0.98]',
                          hasAnswered && isCorrect && 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 font-bold',
                          hasAnswered && isSelected && !isCorrect && 'bg-rose-500/15 border-rose-500/50 text-rose-300 font-bold',
                          hasAnswered && !isSelected && !isCorrect && 'opacity-50 border-border/30'
                        )}
                      >
                        <span>{opt}</span>
                        {hasAnswered && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                        {hasAnswered && isSelected && !isCorrect && <XCircle className="h-4 w-4 text-rose-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Explication après réponse */}
                {selectedGymOption !== null && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3.5 rounded-2xl bg-muted/60 border border-border/60 text-xs leading-relaxed space-y-1"
                  >
                    <span className="font-bold text-foreground block">
                      {selectedGymOption === capsule.brainGym.correctIndex ? '🎉 Exactement !' : '💡 Explication :'}
                    </span>
                    <p className="text-muted-foreground">{capsule.brainGym.explanation}</p>
                  </motion.div>
                )}
              </Card>
            </motion.div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              ÉTAPE 4 : FLASH QUIZ D'ANCRAGE
          ═════════════════════════════════════════════════════════════════ */}
          {currentStep === 4 && (
            <motion.div
              key="step_4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="space-y-5"
            >
              <div className="text-center space-y-2">
                <Badge variant="outline" className="text-xs border-purple-500/30 text-purple-400">
                  Étape 4 sur 5 • Le Test Réflexe
                </Badge>
                <h3 className="text-lg font-headline font-bold text-foreground">
                  Ancrer ce que vous venez d'apprendre
                </h3>
              </div>

              <Card className="p-5 rounded-3xl border-border/70 bg-card/70 shadow-lg space-y-4">
                <div className="p-3.5 rounded-2xl bg-primary/10 border border-primary/20 text-sm font-semibold text-foreground leading-relaxed">
                  {capsule.flashQuiz.question}
                </div>

                {/* Options */}
                <div className="space-y-2">
                  {capsule.flashQuiz.options.map((opt, idx) => {
                    const isSelected = selectedQuizOption === idx;
                    const isCorrect = idx === capsule.flashQuiz.correctIndex;
                    const hasAnswered = selectedQuizOption !== null;

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (hasAnswered) return;
                          setSelectedQuizOption(idx);
                          if (isCorrect) soundFX.playSuccess();
                          else soundFX.playError();
                        }}
                        className={cn(
                          'w-full p-3.5 rounded-2xl text-left text-xs font-medium transition-all duration-200 border cursor-pointer flex items-center justify-between gap-3',
                          !hasAnswered && 'bg-card hover:bg-muted/70 border-border/70 active:scale-[0.98]',
                          hasAnswered && isCorrect && 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 font-bold',
                          hasAnswered && isSelected && !isCorrect && 'bg-rose-500/15 border-rose-500/50 text-rose-300 font-bold',
                          hasAnswered && !isSelected && !isCorrect && 'opacity-50 border-border/30'
                        )}
                      >
                        <span>{opt}</span>
                        {hasAnswered && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                        {hasAnswered && isSelected && !isCorrect && <XCircle className="h-4 w-4 text-rose-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {selectedQuizOption !== null && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 rounded-2xl bg-muted/60 text-xs text-muted-foreground leading-relaxed"
                  >
                    {capsule.flashQuiz.explanation}
                  </motion.div>
                )}
              </Card>
            </motion.div>
          )}

          {/* ═════════════════════════════════════════════════════════════════
              ÉTAPE 5 : ANECDOTE & LE CLIMAX SCRABBLE
          ═════════════════════════════════════════════════════════════════ */}
          {currentStep === 5 && (
            <motion.div
              key="step_5"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="space-y-4"
            >
              <div className="text-center space-y-1">
                <Badge variant="outline" className="text-xs border-amber-500/40 text-amber-400 font-bold">
                  Étape Finale • L'Histoire & Le Mot Clé
                </Badge>
                <h3 className="text-xl font-headline font-black text-foreground">
                  {capsule.climax.storyTitle}
                </h3>
              </div>

              {/* Récit de l'anecdote */}
              <Card className="p-4 sm:p-5 rounded-3xl border-amber-500/30 bg-gradient-to-br from-card via-card to-amber-950/20 shadow-xl space-y-3">
                <p className="text-xs sm:text-sm font-serif italic text-foreground/90 leading-relaxed">
                  « {capsule.climax.storyText} »
                </p>

                {/* Jeu de Scrabble interactif */}
                <ScrabbleBoard
                  targetWord={capsule.climax.targetWord}
                  extraLetters={capsule.climax.extraLetters}
                  mysteryClue={capsule.climax.mysteryClue}
                  onSuccess={() => setIsScrabbleSolved(true)}
                />

                {/* Conclusion de l'histoire débloquée après Scrabble */}
                {isScrabbleSolved && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-xs sm:text-sm text-foreground leading-relaxed space-y-2 mt-4"
                  >
                    <span className="font-bold text-emerald-400 block text-xs uppercase tracking-wider">
                      ✨ Le dénouement de l'Histoire :
                    </span>
                    <p>{capsule.climax.storyResolution}</p>
                  </motion.div>
                )}
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── BARRE INFÉRIEURE D'ACTIONS (SUIVANT / VALIDER) ── */}
      <footer className="p-4 border-t border-border/50 max-w-2xl mx-auto w-full flex items-center justify-between gap-3 shrink-0">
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

        {currentStep < TOTAL_STEPS ? (
          <Button
            type="button"
            onClick={handleNextStep}
            disabled={
              (currentStep === 3 && selectedGymOption === null) ||
              (currentStep === 4 && selectedQuizOption === null)
            }
            className="rounded-xl px-5 text-xs font-bold gap-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-md active:scale-95 transition-all"
          >
            <span>
              {currentStep === 1 && 'Continuer vers le mot rare'}
              {currentStep === 2 && 'Passer au casse-tête'}
              {currentStep === 3 && 'Valider et continuer'}
              {currentStep === 4 && 'Passer à l\'histoire finale'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={handleFinalFinish}
            disabled={!isScrabbleSolved}
            className="rounded-xl px-6 text-xs font-bold gap-2 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:brightness-110 text-white shadow-lg active:scale-95 transition-all animate-pulse"
          >
            <Trophy className="h-4 w-4" />
            <span>Valider ma Capsule du Jour</span>
          </Button>
        )}
      </footer>
    </div>
  );
}
