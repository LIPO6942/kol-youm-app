'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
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
  Compass,
  Layers,
  KeyRound,
  Timer,
  History,
} from 'lucide-react';
import SpecialBadgePill from './special-badge-pill';
import SchoolGradeStamp from './school-grade-stamp';
import { useCapsuleStoryHeroImage } from './use-capsule-story-hero-image';
import type {
  DailyCapsule,
  CompletedCapsuleRecord,
  ExpressionLanguage,
  CapsuleSessionVariants,
  SimilarUnseenSuggestion,
  CapsuleSchoolGrade,
} from '@/lib/5amem/capsule-types';
import ScrabbleBoard, { type ScrabbleSolveMetrics } from './scrabble-board';
import StepExpressionChat from './step-expression-chat';
import StepExpressionReviewStory from './step-expression-review-story';
import StepWordRecall from './step-word-recall';
import StepRareWordCard from './step-rareword-card';
import StepBrainGymPuzzle from './step-braingym-puzzle';
import StepSwipeQuiz from './step-swipe-quiz';
import StepCipherVault from './step-cipher-vault';
import StepSpeedBlitz from './step-speed-blitz';
import StepTimelineSwap from './step-timeline-swap';
import WordRevealText from './word-reveal-text';
import WatchedMovieMemoryPanel from './watched-movie-memory-panel';
import { soundFX } from '@/lib/5amem/sound-fx';
import { computeCapsuleSchoolGrade } from '@/lib/5amem/capsule-grading';
import { resolveSafeDisplayWord } from '@/lib/5amem/word-guard';
import {
  resolveStep5VariantForLanguage,
  normalizeStepOrder,
} from '@/lib/5amem/session-variants';
import { saveCompletedCapsule } from '@/lib/5amem/capsule-storage';
import { saveCompletedCapsuleToFirestore } from '@/lib/firebase/firestore';
import { useAuth } from '@/hooks/use-auth';
import { useSeasonalAtmosphere } from '@/hooks/use-seasonal-atmosphere';
import ModalFrostFrame from './modal-frost-frame';
import SeasonalAtmosphere from './seasonal-atmosphere';
import SeasonalFestiveCorners from './seasonal-festive-corners';
import { cn } from '@/lib/utils';

interface CapsuleTunnelProps {
  capsule: DailyCapsule;
  isBonus?: boolean;
  sessionVariants?: CapsuleSessionVariants;
  lastSchoolGrade?: CapsuleSchoolGrade | null;
  onComplete: (record: CompletedCapsuleRecord) => void;
  onClose: () => void;
}

const STEPS_META = [
  { id: 1, labelFr: 'Expression', labelEn: 'Idiom', icon: MessageCircle, orb: 'bg-sky-400/20' },
  { id: 2, labelFr: 'Mot rare', labelEn: 'Rare word', icon: Gem, orb: 'bg-blue-500/20' },
  { id: 3, labelFr: 'Cerveau', labelEn: 'Brain Gym', icon: Brain, orb: 'bg-indigo-500/20' },
  { id: 4, labelFr: 'Réflexe', labelEn: 'Reflex', icon: Zap, orb: 'bg-violet-500/20' },
  { id: 5, labelFr: 'Climax', labelEn: 'Climax', icon: Puzzle, orb: 'bg-emerald-400/20' },
  { id: 6, labelFr: 'Mémoire', labelEn: 'Recall', icon: Layers, orb: 'bg-amber-400/20' },
  { id: 7, labelFr: 'Coffre', labelEn: 'Vault', icon: KeyRound, orb: 'bg-cyan-400/20' },
  { id: 8, labelFr: 'Chrono', labelEn: 'Blitz', icon: Timer, orb: 'bg-amber-400/20' },
  { id: 9, labelFr: 'Frise', labelEn: 'Timeline', icon: History, orb: 'bg-fuchsia-400/20' },
];

function sanitizePrologueContext(rawContext?: string | null, targetWord?: string | null): string {
  const clean = String(rawContext || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const target = String(targetWord || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '');
  if (target.length < 4) return clean;
  const rx = new RegExp(`\\b${target}\\b`, 'gi');
  return clean.replace(rx, '•••');
}

function normPrologueCmp(raw?: string | null): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Découpe proprement `climax.storyText` en deux moitiés complémentaires :
 * - `prologueLead` : début du récit affiché dans le Prologue (Slide 2)
 * - `climaxTail` : uniquement la suite NON divulguée affichée au Climax (Étape 5)
 * Évite toute répétition entre la carte de lancement, le Prologue et l'étape finale.
 */
function splitStoryForPrologueAndClimax(params: {
  storyText?: string | null;
  storyContext?: string | null;
  expressionContext?: string | null;
  targetWord?: string | null;
}): {
  prologueBody: string;
  isShowingContinuation: boolean;
  climaxStoryText: string;
  wasSplitFromStory: boolean;
} {
  const { storyText, storyContext, expressionContext, targetWord } = params;
  const contextCmp = normPrologueCmp(storyContext);
  const fullStory = sanitizePrologueContext(storyText, targetWord);

  if (fullStory && fullStory.length >= 65 && normPrologueCmp(fullStory) !== contextCmp) {
    const len = fullStory.length;
    const minIdx = Math.floor(len * 0.30);
    const maxIdx = Math.floor(len * 0.70);
    let splitAt = -1;

    // 1. Priorité à une fin de phrase (. ! ?)
    const sentenceMatches = Array.from(fullStory.matchAll(/[.!?]\s+/g));
    for (const m of sentenceMatches) {
      const idx = (m.index ?? -1) + m[0].length;
      if (idx >= minIdx && idx <= maxIdx) {
        splitAt = idx;
        break;
      }
    }

    // 2. Sinon une coupure naturelle de proposition (, ; : —)
    if (splitAt === -1) {
      const clauseMatches = Array.from(fullStory.matchAll(/[,;:—–]\s+/g));
      const mid = Math.floor(len * 0.48);
      let bestDist = Infinity;
      for (const m of clauseMatches) {
        const idx = (m.index ?? -1) + m[0].length;
        if (idx >= Math.floor(len * 0.32) && idx <= Math.floor(len * 0.68)) {
          const dist = Math.abs(idx - mid);
          if (dist < bestDist) {
            bestDist = dist;
            splitAt = idx;
          }
        }
      }
    }

    // 3. Sinon sur un espace près du milieu
    if (splitAt === -1) {
      const mid = Math.floor(len * 0.48);
      const nextSpace = fullStory.indexOf(' ', mid);
      const prevSpace = fullStory.lastIndexOf(' ', mid);
      splitAt =
        nextSpace !== -1 && nextSpace < maxIdx
          ? nextSpace + 1
          : prevSpace > minIdx
            ? prevSpace + 1
            : -1;
    }

    if (splitAt !== -1) {
      const leadRaw = fullStory.slice(0, splitAt).trim().replace(/[,;:—–]+$/, '');
      const tailRaw = fullStory.slice(splitAt).trim();
      if (leadRaw.length >= 24 && tailRaw.length >= 24) {
        const leadEndsSentence = /[.!?…]$/.test(leadRaw);
        return {
          prologueBody: leadEndsSentence ? leadRaw : `${leadRaw}…`,
          isShowingContinuation: true,
          climaxStoryText: leadEndsSentence ? tailRaw : `… ${tailRaw}`,
          wasSplitFromStory: true,
        };
      }
    }
  }

  // Repli si storyText est trop court pour être coupé proprement : Prologue = contexte d'usage, Climax = storyText intégral
  const exprHook = sanitizePrologueContext(expressionContext, targetWord);
  if (exprHook && exprHook.length >= 18 && normPrologueCmp(exprHook) !== contextCmp) {
    return {
      prologueBody: exprHook,
      isShowingContinuation: true,
      climaxStoryText: fullStory || sanitizePrologueContext(storyText, targetWord),
      wasSplitFromStory: false,
    };
  }

  return {
    prologueBody: String(storyContext || '').trim(),
    isShowingContinuation: false,
    climaxStoryText: fullStory || sanitizePrologueContext(storyText, targetWord),
    wasSplitFromStory: false,
  };
}

export default function CapsuleTunnel({
  capsule,
  isBonus = false,
  sessionVariants,
  lastSchoolGrade = null,
  onComplete,
  onClose,
}: CapsuleTunnelProps) {
  const { user, userProfile } = useAuth();
  const { activeSeason, prefersReducedMotion } = useSeasonalAtmosphere();
  const lang: ExpressionLanguage = capsule.language || capsule.expression.language || 'fr';
  const isEn = lang === 'en';
  const variants: CapsuleSessionVariants = sessionVariants || {
    step1: 'fill_blank',
    step2: 'guess_nuance',
    step3: 'classic',
    step4: 'swipe_cards',
    step5: 'classic_scrabble',
    stepOrder: [1, 2, 3, 4, 5],
  };

  const hasWordRecall = Boolean(capsule.wordRecall);
  const rawStepOrder =
    Array.isArray(capsule.generatedStepIds) && capsule.generatedStepIds.length > 0
      ? capsule.generatedStepIds
      : variants.stepOrder;
  const orderedStepIds = normalizeStepOrder(rawStepOrder, {
    includeRecall: hasWordRecall,
    requireStep1: true,
  });
  const totalSteps = orderedStepIds.length;
  const skippedStepIds = [1, 2, 3, 4, ...(hasWordRecall ? [6] : [])].filter(
    (id) => !orderedStepIds.includes(id)
  );
  const prologueContext = sanitizePrologueContext(
    capsule.climax.storyContext || capsule.expression?.howToUse?.context || capsule.tagline,
    capsule.climax.targetWord
  );
  const {
    prologueBody,
    isShowingContinuation,
    climaxStoryText,
    wasSplitFromStory,
  } = splitStoryForPrologueAndClimax({
    storyText: capsule.climax.storyText,
    storyContext: prologueContext,
    expressionContext: capsule.expression?.howToUse?.context,
    targetWord: capsule.climax.targetWord,
  });
  const prologueTitle =
    capsule.climax.storyTitle &&
    (!capsule.climax.targetWord ||
      capsule.climax.targetWord.length < 4 ||
      !capsule.climax.storyTitle.toLowerCase().includes(capsule.climax.targetWord.toLowerCase()))
      ? capsule.climax.storyTitle
      : capsule.theme;
  const getStepMeta = (id: number) => {
    const base = STEPS_META.find((s) => s.id === id) || STEPS_META[0];
    if (id === 1 && capsule.expressionReview) {
      return { ...base, labelFr: 'Révision', labelEn: 'Review' };
    }
    if (id === 6 && capsule.wordRecall) {
      return capsule.wordRecall.mode === 'place_in_context'
        ? { ...base, labelFr: 'Placer mots', labelEn: 'Word Slot' }
        : capsule.wordRecall.mode === 'find_definition'
          ? { ...base, labelFr: 'Définition', labelEn: 'Meaning' }
          : { ...base, labelFr: 'Mot appris', labelEn: 'Recall' };
    }
    return base;
  };
  const orderedMeta = orderedStepIds.map(getStepMeta);

  // currentStep = index 1..totalSteps dans orderedStepIds (1 = 1re étape de la session)
  const [showPrologue, setShowPrologue] = useState(Boolean(prologueBody));
  const [showContextDrawer, setShowContextDrawer] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [maxStepReached, setMaxStepReached] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [combo, setCombo] = useState(1);

  const [step1Done, setStep1Done] = useState(false);
  const [step2Done, setStep2Done] = useState(false);
  const [step3Done, setStep3Done] = useState(false);
  const [step4Done, setStep4Done] = useState(false);
  const [step6Done, setStep6Done] = useState(false);
  const [step7Done, setStep7Done] = useState(false);
  const [step8Done, setStep8Done] = useState(false);
  const [step9Done, setStep9Done] = useState(false);
  const [quizSuccess, setQuizSuccess] = useState(true);
  const [isScrabbleSolved, setIsScrabbleSolved] = useState(false);
  const [showWordExplanation, setShowWordExplanation] = useState(false);
  const [showClimaxContext, setShowClimaxContext] = useState(false);
  const [similarSuggestion, setSimilarSuggestion] = useState<SimilarUnseenSuggestion | null>(null);
  const performanceRef = React.useRef({
    step1FirstTry: true,
    step1Mistakes: 0,
    step2FirstTry: true,
    step2Mistakes: 0,
    step3FirstTry: true,
    step3OrderMistakes: 0,
    step3Mistakes: 0,
    step3FiftyFiftyUsed: false,
    step6FirstTry: true,
    step6Mistakes: 0,
    step7FirstTry: true,
    step7Mistakes: 0,
    step8FirstTry: true,
    step8Mistakes: 0,
    step9FirstTry: true,
    step9Mistakes: 0,
    step9Hints: 0,
    step4CorrectCount: 3,
    step4TotalCount: 3,
    scrabbleHintsUsed: 0,
    scrabbleWrongAttempts: 0,
    scrabbleRevealedSolution: false,
  });
  const [imgSrc, setImgSrc] = useState(
    capsule.climax.imageUrl || '/images/5amem/anecdote-fallback.jpg'
  );
  const { heroSrc: storyHeroSrc } = useCapsuleStoryHeroImage(capsule);

  useEffect(() => {
    setImgSrc(capsule.climax.imageUrl || '/images/5amem/anecdote-fallback.jpg');
    setShowWordExplanation(false);
  }, [capsule.climax.imageUrl, capsule.id]);

  const wikipediaUrl =
    capsule.climax.storyUrl ||
    `https://${lang}.wikipedia.org/w/index.php?search=${encodeURIComponent(
      capsule.climax.wikiSearchTerm || capsule.climax.storyTitle
    )}`;

  const handlePronounce = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(capsule.expression.expression);
      utterance.lang = isEn ? 'en-US' : 'fr-FR';
      utterance.rate = 0.9;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  }, [capsule.expression.expression, isEn]);

  const registerStepSolved = (
    stepKey:
      | 'step1FirstTry'
      | 'step2FirstTry'
      | 'step3FirstTry'
      | 'step6FirstTry'
      | 'step7FirstTry'
      | 'step8FirstTry'
      | 'step9FirstTry'
      | 'step4',
    firstTry: boolean,
    setter: (v: boolean) => void,
    mistakesCount?: number
  ) => {
    if (stepKey !== 'step4') {
      performanceRef.current[stepKey] = firstTry;
      if (typeof mistakesCount === 'number') {
        const count = Math.max(0, Math.floor(mistakesCount));
        if (stepKey === 'step1FirstTry') performanceRef.current.step1Mistakes = count;
        if (stepKey === 'step2FirstTry') performanceRef.current.step2Mistakes = count;
        if (stepKey === 'step3FirstTry') performanceRef.current.step3Mistakes = count;
        if (stepKey === 'step6FirstTry') performanceRef.current.step6Mistakes = count;
        if (stepKey === 'step7FirstTry') performanceRef.current.step7Mistakes = count;
        if (stepKey === 'step8FirstTry') performanceRef.current.step8Mistakes = count;
        if (stepKey === 'step9FirstTry') performanceRef.current.step9Mistakes = count;
      } else if (!firstTry) {
        if (stepKey === 'step1FirstTry') performanceRef.current.step1Mistakes = Math.max(1, performanceRef.current.step1Mistakes);
        if (stepKey === 'step2FirstTry') performanceRef.current.step2Mistakes = Math.max(1, performanceRef.current.step2Mistakes);
        if (stepKey === 'step3FirstTry') performanceRef.current.step3Mistakes = Math.max(1, performanceRef.current.step3Mistakes);
        if (stepKey === 'step6FirstTry') performanceRef.current.step6Mistakes = Math.max(1, performanceRef.current.step6Mistakes);
        if (stepKey === 'step7FirstTry') performanceRef.current.step7Mistakes = Math.max(1, performanceRef.current.step7Mistakes);
        if (stepKey === 'step8FirstTry') performanceRef.current.step8Mistakes = Math.max(1, performanceRef.current.step8Mistakes);
        if (stepKey === 'step9FirstTry') performanceRef.current.step9Mistakes = Math.max(1, performanceRef.current.step9Mistakes);
      }
    }
    setter(true);
    if (firstTry) {
      setCombo((c) => Math.min(5, c + 1));
    }
  };

  const handleScrabbleSolved = useCallback((metrics?: ScrabbleSolveMetrics) => {
    if (metrics) {
      performanceRef.current.scrabbleHintsUsed = metrics.hintsUsed;
      performanceRef.current.scrabbleWrongAttempts = metrics.wrongAttempts ?? 0;
      performanceRef.current.scrabbleRevealedSolution = metrics.revealedSolution;
    }
    setIsScrabbleSolved(true);
    try {
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.65 },
        colors: ['#2563eb', '#4f46e5', '#06b6d4', '#10b981', '#e2e8f0'],
      });
    } catch { }
  }, []);

  const handleNextStep = () => {
    soundFX.playTileClick();
    if (currentStep < totalSteps) {
      const next = currentStep + 1;
      setCurrentStep(next);
      setMaxStepReached((m) => Math.max(m, next));
    }
  };

  const handlePrevStep = () => {
    soundFX.playTileClick();
    if (currentStep > 1) {
      setCurrentStep((s) => s - 1);
    }
  };

  const handleJumpToStep = (stepId: number) => {
    if (stepId <= maxStepReached && stepId !== currentStep) {
      soundFX.playTileClick();
      setCurrentStep(stepId);
    }
  };

  const handleFinalFinish = () => {
    const review = capsule.expressionReview;
    const perf = performanceRef.current;
    const schoolGrade = computeCapsuleSchoolGrade({
      language: lang,
      step1FirstTry: perf.step1FirstTry,
      step1Mistakes: perf.step1Mistakes,
      hasRareWord: orderedStepIds.includes(2),
      step2FirstTry: perf.step2FirstTry,
      step2Mistakes: perf.step2Mistakes,
      hasBrainGym: orderedStepIds.includes(3),
      step3FirstTry: perf.step3FirstTry,
      step3OrderMistakes: perf.step3OrderMistakes,
      step3Mistakes: perf.step3Mistakes,
      step3FiftyFiftyUsed: perf.step3FiftyFiftyUsed,
      hasFlashQuiz: orderedStepIds.includes(4),
      step4CorrectCount: perf.step4CorrectCount,
      step4TotalCount: perf.step4TotalCount,
      hasWordRecall: orderedStepIds.includes(6) && Boolean(capsule.wordRecall),
      step6FirstTry: perf.step6FirstTry,
      step6Mistakes: perf.step6Mistakes,
      hasMatchingPairs: orderedStepIds.includes(7),
      step7FirstTry: perf.step7FirstTry,
      step7Mistakes: perf.step7Mistakes,
      hasSpeedBlitz: orderedStepIds.includes(8),
      step8FirstTry: perf.step8FirstTry,
      step8Mistakes: perf.step8Mistakes,
      hasWordSearch: orderedStepIds.includes(9),
      step9FirstTry: perf.step9FirstTry,
      step9Mistakes: perf.step9Mistakes,
      step9Hints: perf.step9Hints,
      scrabbleHintsUsed: perf.scrabbleHintsUsed,
      scrabbleWrongAttempts: perf.scrabbleWrongAttempts,
      scrabbleRevealedSolution: perf.scrabbleRevealedSolution,
      remarkSeed: `${capsule.id}_${capsule.date}_${lang}_${perf.step1Mistakes}_${perf.step2Mistakes}_${perf.step3OrderMistakes}_${perf.scrabbleWrongAttempts}`,
      userName:
        user?.displayName ||
        userProfile?.email?.split('@')[0] ||
        user?.email?.split('@')[0] ||
        undefined,
    });

    const hasRareWordStep = orderedStepIds.includes(2) && Boolean(capsule.rareWord?.word?.trim());
    const safeRareWord = hasRareWordStep
      ? resolveSafeDisplayWord(capsule.rareWord.word, capsule.climax.targetWord)
      : '';
    const safeTargetWord = resolveSafeDisplayWord(capsule.climax.targetWord, capsule.rareWord?.word);

    const record = saveCompletedCapsule({
      date: capsule.date,
      completedAt: Date.now(),
      language: lang,
      theme: capsule.theme,
      tagline: capsule.tagline?.trim() || capsule.climax.storyTitle,
      rareWord: {
        word: safeRareWord,
        definition: hasRareWordStep ? capsule.rareWord.definition : '',
      },
      expression: review
        ? {
          phrase: isEn
            ? `Capsule #${review.capsuleNumber} Story Review (${review.targetPhrases.length} idioms)`
            : `Révision n°${review.capsuleNumber} (${review.targetPhrases.length} expressions)`,
          meaning: review.targetPhrases.join(' • '),
          lang,
        }
        : {
          phrase: capsule.expression.expression,
          meaning: isEn
            ? capsule.expression.meaningEN || capsule.expression.meaningFR
            : capsule.expression.meaningFR,
          lang,
        },
      scrabbleWord: safeTargetWord || capsule.climax.targetWord,
      quizSuccess,
      comboScore: combo,
      schoolGrade,
      difficultyLevel: capsule.difficultyLevel,
      ...(capsule.universe ? { universe: capsule.universe } : {}),
      storyTitle: capsule.climax.storyTitle,
      storyUrl: wikipediaUrl,
      ...(capsule.climax.wikiSearchTerm ? { wikiSearchTerm: capsule.climax.wikiSearchTerm } : {}),
      ...(capsule.heroSearchTerm ? { heroSearchTerm: capsule.heroSearchTerm } : {}),
      isBonus,
      isExpressionReview: Boolean(review),
      specialKind: capsule.specialBadge?.kind,
      specialReference: capsule.specialBadge?.highlight,
      ...(capsule.watchedMemory ? { watchedMemory: capsule.watchedMemory } : {}),
      ...(similarSuggestion ? { similarSuggestion } : {}),
    });

    if (user?.uid) {
      // Sauvegarde Cloud asynchrone sans bloquer la transition UI
      saveCompletedCapsuleToFirestore(user.uid, record).catch(() => { });
    }

    soundFX.playSuccess();
    onComplete(record);
  };

  const activeGameId = orderedStepIds[currentStep - 1] ?? 5;
  const nextGameId = orderedStepIds[currentStep];
  const nextGameMeta = nextGameId !== undefined ? getStepMeta(nextGameId) : undefined;
  const currentMeta = orderedMeta[currentStep - 1] || getStepMeta(1);
  const canContinue =
    showPrologue ||
    (activeGameId === 1 && step1Done) ||
    (activeGameId === 2 && step2Done) ||
    (activeGameId === 3 && step3Done) ||
    (activeGameId === 4 && step4Done) ||
    (activeGameId === 6 && step6Done) ||
    (activeGameId === 7 && step7Done) ||
    (activeGameId === 8 && step8Done) ||
    (activeGameId === 9 && step9Done);

  return (
    <div className="fixed inset-0 top-0 left-0 right-0 bottom-0 !m-0 !mt-0 z-[100] bg-gradient-to-b from-sky-50 via-slate-50 to-indigo-50 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 flex flex-col justify-between overflow-hidden">
      {/* Habillage givré hivernal + neige subtile (désactivé par le bouton saisonnier unique) */}
      <ModalFrostFrame variant="fullscreen" />
      <SeasonalAtmosphere
        season={activeSeason === 'winter' ? activeSeason : null}
        prefersReducedMotion={prefersReducedMotion}
        zIndexClass="z-[105]"
        density="subtle"
      />
      <SeasonalFestiveCorners zIndexClass="z-[106]" compact />
      {/* Orbes lumineuses diffuses en arrière-plan */}
      <div
        className={cn(
          'pointer-events-none fixed -top-24 -left-24 w-96 h-96 rounded-full blur-3xl transition-colors duration-700',
          currentMeta.orb
        )}
      />
      <div className="pointer-events-none fixed -bottom-24 -right-24 w-96 h-96 rounded-full bg-indigo-500/15 blur-3xl" />

      {/* ── HEADER OPAQUE NET (évite tout voile blanc/bleed du header principal) ── */}
      <header className="relative z-10 px-2.5 sm:px-5 pt-3.5 sm:pt-3 pb-2 border-b border-slate-900/10 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl max-w-2xl mx-auto w-full flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 sm:rounded-b-2xl">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 h-7 w-7 sm:h-9 sm:w-9 shrink-0"
          title={isEn ? 'Close tunnel' : 'Fermer le tunnel'}
        >
          <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </Button>

        {/* Parcours nœuds interactifs (5 ou 6 étapes, ajusté pour petits écrans) */}
        <div className="flex-1 min-w-0 max-w-[240px] sm:max-w-xs flex items-center justify-between relative px-0.5 sm:px-2">
          <div className="absolute left-3 right-3 top-1/2 -translate-y-1/2 h-0.5 bg-slate-300/70 dark:bg-white/15 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 via-blue-600 to-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${((currentStep - 1) / Math.max(1, totalSteps - 1)) * 100}%` }}
            />
          </div>
          {orderedMeta.map((step, posIdx) => {
            const positionNumber = posIdx + 1;
            const Icon = step.icon;
            const isCompleted = positionNumber < currentStep;
            const isCurrent = positionNumber === currentStep;
            const isUnlocked = positionNumber <= maxStepReached;
            return (
              <button
                key={`${step.id}_${positionNumber}`}
                type="button"
                disabled={!isUnlocked}
                onClick={() => handleJumpToStep(positionNumber)}
                className={cn(
                  'relative z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 border backdrop-blur-md',
                  isCompleted
                    ? 'bg-blue-600 text-white border-blue-400 shadow-sm cursor-pointer hover:scale-105'
                    : isCurrent
                      ? 'bg-gradient-to-tr from-blue-600 to-indigo-600 text-white border-white/80 scale-105 sm:scale-110 shadow-md shadow-blue-500/30'
                      : isUnlocked
                        ? 'bg-white/90 dark:bg-slate-800 text-blue-600 border-blue-400/50 cursor-pointer'
                        : 'bg-white/80 dark:bg-slate-900/80 text-slate-400 border-slate-200 dark:border-white/15 cursor-default'
                )}
                title={isEn ? step.labelEn : step.labelFr}
              >
                <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </button>
            );
          })}
        </div>

        {/* Badge Langue + Combo */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/15 text-[9px] sm:text-[10px] font-black text-slate-700 dark:text-slate-200 uppercase">
            {lang}
          </span>
          <div className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-700 dark:text-blue-300 text-[9px] sm:text-[10px] font-black backdrop-blur-md">
            <Flame className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-blue-600 dark:text-blue-400" />
            <span>x{combo}</span>
          </div>
        </div>
      </header>

      {/* ── BANDEAU THÈME + RAPPEL CONTEXTE ── */}
      <div className="relative z-10 py-1 px-4 text-center shrink-0 flex flex-col items-center gap-0.5">
        {capsule.specialBadge && <SpecialBadgePill badge={capsule.specialBadge} compact />}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tracking-wider uppercase flex items-center justify-center gap-1.5">
            <Sparkles className="h-3 w-3 text-blue-600 dark:text-blue-400" />
            <span>{isBonus ? `${isEn ? 'Bonus Capsule' : 'Capsule Bonus'} • ${capsule.theme}` : capsule.theme}</span>
          </p>
          {!showPrologue && prologueContext && (
            <button
              type="button"
              onClick={() => setShowContextDrawer((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-[9.5px] font-bold text-emerald-800 dark:text-emerald-200 cursor-pointer transition-colors"
            >
              <Compass className="h-2.5 w-2.5" />
              <span>{showContextDrawer ? (isEn ? 'Hide context' : 'Fermer') : (isEn ? 'Context' : 'Contexte')}</span>
            </button>
          )}
        </div>
        {capsule.tagline && (
          <p className="text-[11px] italic font-serif text-slate-500 dark:text-slate-300 line-clamp-1">
            « {capsule.tagline} »
          </p>
        )}
        {lastSchoolGrade && (
          <div className="inline-flex items-center gap-1.5 mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Last grade:' : 'Dernière note :'}</span>
            <SchoolGradeStamp grade={lastSchoolGrade} language={lang} compact mini />
          </div>
        )}
        <AnimatePresence>
          {!showPrologue && showContextDrawer && prologueContext && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="w-full max-w-md overflow-hidden mt-1"
            >
              <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-left text-[11px] leading-snug text-slate-800 dark:text-slate-100 backdrop-blur-md">
                <p className="font-bold text-emerald-800 dark:text-emerald-200 text-[10px] uppercase tracking-wider mb-0.5">
                  {prologueTitle}
                  {capsule.climax.imageCaption ? ` • ${capsule.climax.imageCaption}` : ''}
                </p>
                <p>{prologueContext}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── CONTENU CENTRAL ── */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-4 py-3 max-w-xl mx-auto w-full flex flex-col">
        <div className="w-full my-auto py-1">
          <AnimatePresence mode="wait">
            {showPrologue && (
              <motion.div
                key="prologue"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.24 }}
                className="space-y-3"
              >
                <div className="flex items-center justify-center">
                  <Badge className="bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border-emerald-500/30 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
                    <Compass className="h-3 w-3" />
                    <span>
                      {isShowingContinuation
                        ? isEn
                          ? 'Prologue • Story Teaser'
                          : 'Prologue • La suite du récit'
                        : isEn
                          ? 'Prologue • Story Context'
                          : 'Prologue • Mise en contexte'}
                    </span>
                  </Badge>
                </div>

                <Card className="rounded-3xl bg-white/80 dark:bg-slate-900/70 backdrop-blur-2xl border border-white/85 dark:border-white/15 shadow-[0_12px_36px_rgba(16,185,129,0.12)] overflow-hidden">
                  <div className="relative h-32 sm:h-36 w-full bg-slate-900 overflow-hidden">
                    <img
                      src={storyHeroSrc || capsule.heroImageUrl || imgSrc}
                      alt={prologueTitle}
                      onError={() => setImgSrc('/images/5amem/hero-library-mystery.jpg')}
                      className="w-full h-full object-cover object-center opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent dark:from-slate-900/95 dark:via-slate-900/35" />
                    {capsule.climax.imageCaption && (
                      <span className="absolute bottom-2 left-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-white/60 dark:border-white/10 text-[10px] text-slate-800 dark:text-slate-200 font-semibold">
                        <Camera className="h-2.5 w-2.5" />
                        <span>{capsule.climax.imageCaption}</span>
                      </span>
                    )}
                  </div>

                  <div className="p-4 sm:p-5 pt-2 space-y-3 text-center">
                    <div className="space-y-1">
                      <h3 className="text-lg sm:text-xl font-headline font-black text-slate-900 dark:text-white leading-snug">
                        {prologueTitle}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed text-left bg-emerald-500/[0.07] border border-emerald-500/20 rounded-2xl p-3 font-serif">
                        {prologueBody}
                      </p>
                    </div>

                    <div className="flex items-center justify-center gap-1.5 flex-wrap pt-0.5">
                      {orderedMeta.map((step, i) => {
                        const Icon = step.icon;
                        return (
                          <span
                            key={`intro_${step.id}_${i}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.07] border border-slate-900/[0.08] dark:border-white/10 text-[10px] font-bold text-slate-700 dark:text-slate-200"
                          >
                            <Icon className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                            <span>{isEn ? step.labelEn : step.labelFr}</span>
                          </span>
                        );
                      })}
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isEn
                        ? 'Keep this backdrop in mind — you can re-open it anytime using the Context button above.'
                        : 'Garde ce décor en tête : tu pourras le rouvrir à tout moment avec le bouton Contexte.'}
                    </p>
                  </div>
                </Card>
              </motion.div>
            )}

            {!showPrologue && activeGameId === 1 && (
              <motion.div
                key="step_1"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
              >
                {capsule.expressionReview ? (
                  <StepExpressionReviewStory
                    review={capsule.expressionReview}
                    bannerImageUrl={capsule.stepImages?.step1}
                    onSolved={(firstTry, mistakesCount) =>
                      registerStepSolved('step1FirstTry', firstTry, setStep1Done, mistakesCount)
                    }
                  />
                ) : (
                  <StepExpressionChat
                    expression={capsule.expression}
                    variant={variants.step1}
                    bannerImageUrl={capsule.stepImages?.step1}
                    isSpeaking={isSpeaking}
                    onPronounce={handlePronounce}
                    onSolved={(firstTry, mistakesCount) =>
                      registerStepSolved('step1FirstTry', firstTry, setStep1Done, mistakesCount)
                    }
                  />
                )}
              </motion.div>
            )}

            {!showPrologue && activeGameId === 2 && (
              <motion.div
                key="step_2"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
              >
                <StepRareWordCard
                  rareWord={capsule.rareWord}
                  variant={variants.step2}
                  bannerImageUrl={capsule.stepImages?.step2}
                  language={lang}
                  onSolved={(firstTry, mistakesCount) =>
                    registerStepSolved('step2FirstTry', firstTry, setStep2Done, mistakesCount)
                  }
                />
              </motion.div>
            )}

            {!showPrologue && activeGameId === 3 && (
              <motion.div
                key="step_3"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
              >
                <StepBrainGymPuzzle
                  brainGym={capsule.brainGym}
                  variant={variants.step3}
                  bannerImageUrl={capsule.stepImages?.step3}
                  language={lang}
                  onSolved={(firstTry, orderMistakesCount, gridMistakesCount, usedFiftyFifty) => {
                    if (typeof orderMistakesCount === 'number') {
                      performanceRef.current.step3OrderMistakes = orderMistakesCount;
                    }
                    if (usedFiftyFifty) {
                      performanceRef.current.step3FiftyFiftyUsed = true;
                    }
                    registerStepSolved('step3FirstTry', firstTry, setStep3Done, gridMistakesCount);
                  }}
                />
              </motion.div>
            )}

            {!showPrologue && activeGameId === 4 && (
              <motion.div
                key="step_4"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
              >
                <StepSwipeQuiz
                  flashQuiz={capsule.flashQuiz}
                  capsule={capsule}
                  variant={variants.step4}
                  bannerImageUrl={capsule.stepImages?.step4}
                  language={lang}
                  onAllSwiped={(correctCount, totalCount) => {
                    const isGood = correctCount >= Math.ceil(totalCount / 2);
                    performanceRef.current.step4CorrectCount = correctCount;
                    performanceRef.current.step4TotalCount = totalCount;
                    setQuizSuccess(isGood);
                    registerStepSolved('step4', correctCount === totalCount, setStep4Done);
                  }}
                />
              </motion.div>
            )}

            {!showPrologue && activeGameId === 6 && capsule.wordRecall && (
              <motion.div
                key="step_6"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
              >
                <StepWordRecall
                  key={`${capsule.id}_wr_${lang}`}
                  wordRecall={capsule.wordRecall}
                  bannerImageUrl={capsule.stepImages?.step2}
                  onSolved={(firstTry, mistakesCount) =>
                    registerStepSolved('step6FirstTry', firstTry, setStep6Done, mistakesCount)
                  }
                />
              </motion.div>
            )}

            {!showPrologue && activeGameId === 7 && (
              <motion.div
                key="step_7"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
              >
                <StepCipherVault
                  key={`${capsule.id}_vault_${lang}`}
                  capsule={capsule}
                  skippedStepIds={skippedStepIds}
                  bannerImageUrl={capsule.stepImages?.step3}
                  language={lang}
                  onSolved={(firstTry, mistakesCount) =>
                    registerStepSolved('step7FirstTry', firstTry, setStep7Done, mistakesCount)
                  }
                />
              </motion.div>
            )}

            {!showPrologue && activeGameId === 8 && (
              <motion.div
                key="step_8"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
              >
                <StepSpeedBlitz
                  key={`${capsule.id}_blitz_${lang}`}
                  capsule={capsule}
                  skippedStepIds={skippedStepIds}
                  bannerImageUrl={capsule.stepImages?.step4}
                  language={lang}
                  onSolved={(firstTry, mistakesCount) =>
                    registerStepSolved('step8FirstTry', firstTry, setStep8Done, mistakesCount)
                  }
                />
              </motion.div>
            )}

            {!showPrologue && activeGameId === 9 && (
              <motion.div
                key="step_9"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
              >
                <StepTimelineSwap
                  key={`${capsule.id}_timeline_${lang}`}
                  capsule={capsule}
                  bannerImageUrl={capsule.stepImages?.step2}
                  language={lang}
                  onSolved={(firstTry, mistakesCount, hintsCount) => {
                    performanceRef.current.step9Hints = Math.max(0, Math.floor(hintsCount || 0));
                    registerStepSolved('step9FirstTry', firstTry, setStep9Done, mistakesCount);
                  }}
                />
              </motion.div>
            )}

            {!showPrologue && activeGameId === 5 && (
              <motion.div
                key="step_5"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.24 }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
                    <Puzzle className="h-3 w-3" />
                    <span>{isEn ? 'Story Key Word' : 'Mot-Clé de l’Histoire'}</span>
                  </Badge>
                  <span className="text-[11px] font-headline font-bold text-slate-700 dark:text-slate-200 truncate">
                    {capsule.climax.storyTitle}
                  </span>
                </div>

                <Card className="rounded-3xl bg-white/70 dark:bg-slate-900/60 backdrop-blur-2xl border border-white/80 dark:border-white/10 shadow-[0_8px_32px_rgba(16,185,129,0.08)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden">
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
                    {/* Bouton pour afficher / masquer les contextes du début dans l'énigme finale */}
                    {(prologueContext || (wasSplitFromStory && prologueBody)) && (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => setShowClimaxContext((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 hover:bg-emerald-500/18 border border-emerald-500/25 text-[10.5px] font-bold text-emerald-800 dark:text-emerald-200 transition-colors cursor-pointer"
                        >
                          <Compass className="h-3 w-3 shrink-0" />
                          <span>
                            {showClimaxContext
                              ? isEn
                                ? 'Hide opening context'
                                : 'Masquer le contexte du début'
                              : isEn
                                ? 'Show opening context'
                                : 'Afficher le contexte du début'}
                          </span>
                        </button>
                        <AnimatePresence>
                          {showClimaxContext && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="p-2.5 rounded-2xl bg-emerald-500/[0.07] border border-emerald-500/20 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200 space-y-1.5">
                                {prologueContext && <p>{prologueContext}</p>}
                                {wasSplitFromStory && prologueBody && (
                                  <p className="font-serif italic text-slate-600 dark:text-slate-300 border-t border-emerald-500/15 pt-1.5">
                                    {prologueBody}
                                  </p>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    {/* Affiche par défaut uniquement la suite non divulguée */}
                    <div className="text-xs sm:text-sm font-serif text-slate-800 dark:text-slate-100 leading-relaxed">
                      <span className="inline-flex items-center gap-1 mr-1.5 px-1.5 py-0.5 rounded-md bg-emerald-500/12 border border-emerald-500/25 text-[9.5px] font-sans font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 align-baseline">
                        {wasSplitFromStory
                          ? isEn
                            ? 'Continuation'
                            : 'La suite'
                          : isEn
                            ? 'Final twist'
                            : 'Dénouement'}
                      </span>
                      <WordRevealText text={climaxStoryText} wordDelayMs={34} />{' '}
                      {isScrabbleSolved ? (
                        <motion.button
                          type="button"
                          onClick={() => setShowWordExplanation((prev) => !prev)}
                          initial={{ scale: 0.85, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          title={
                            isEn
                              ? 'Tap this word to read its explanation'
                              : 'Touchez ce mot pour voir son explication'
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-800 dark:text-emerald-200 font-headline font-black text-xs not-italic align-baseline underline decoration-dotted underline-offset-2 cursor-pointer transition-colors"
                        >
                          <span>{capsule.climax.targetWord}</span>
                          <BookOpen className="h-3 w-3 shrink-0" />
                        </motion.button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-dashed border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-300 font-mono font-bold text-[10px] not-italic animate-pulse align-baseline">
                          <Lock className="h-2.5 w-2.5" />
                          <span>
                            {capsule.climax.targetWord.length} {isEn ? 'LETTERS' : 'LETTRES'}
                          </span>
                        </span>
                      )}
                    </div>

                    {isScrabbleSolved && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => setShowWordExplanation((prev) => !prev)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline cursor-pointer"
                        >
                          <BookOpen className="h-3 w-3 shrink-0" />
                          <span>
                            {showWordExplanation
                              ? isEn
                                ? `Hide explanation for "${capsule.climax.targetWord}"`
                                : `Masquer l’explication de « ${capsule.climax.targetWord} »`
                              : isEn
                                ? `Tap "${capsule.climax.targetWord}" above (or on the green tiles) to read its meaning`
                                : `Touchez le mot « ${capsule.climax.targetWord} » ci-dessus (ou sur les tuiles vertes) pour lire son explication`}
                          </span>
                        </button>

                        <AnimatePresence>
                          {showWordExplanation && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="p-3 rounded-2xl bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/30 text-xs text-slate-800 dark:text-slate-100 leading-relaxed space-y-1">
                                <span className="font-headline font-black text-blue-700 dark:text-blue-300 uppercase tracking-wide text-[11px] flex items-center gap-1.5">
                                  <BookOpen className="h-3.5 w-3.5" />
                                  <span>{capsule.climax.targetWord}</span>
                                </span>
                                <p>
                                  {capsule.climax.wordExplanation ||
                                    `${capsule.climax.mysteryClue}${capsule.climax.storyResolution
                                      ? ` — ${capsule.climax.storyResolution}`
                                      : ''
                                    }`}
                                </p>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    <ScrabbleBoard
                      key={`${capsule.id}_${variants.step5}`}
                      targetWord={capsule.climax.targetWord}
                      extraLetters={capsule.climax.extraLetters}
                      mysteryClue={capsule.climax.mysteryClue}
                      secondaryClue={capsule.climax.secondaryClue}
                      variant={resolveStep5VariantForLanguage(variants.step5, lang)}
                      language={lang}
                      onSuccess={handleScrabbleSolved}
                      onWordTap={() => setShowWordExplanation((prev) => !prev)}
                    />

                    {isScrabbleSolved && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-slate-800 dark:text-slate-100 leading-relaxed space-y-2.5 backdrop-blur-md"
                      >
                        <div className="space-y-1">
                          <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 text-[10px] uppercase tracking-wider">
                            <Sparkles className="h-3 w-3" />
                            <span>{isEn ? 'Resolution' : 'Dénouement'}</span>
                          </span>
                          <p>
                            <WordRevealText text={capsule.climax.storyResolution} wordDelayMs={34} />
                          </p>
                        </div>

                        {(capsule.specialBadge?.kind === 'cine_climax' ||
                          capsule.specialBadge?.kind === 'serie_climax' ||
                          capsule.watchedMemory) &&
                          (capsule.specialBadge?.highlight || capsule.watchedMemory?.title) && (
                            <WatchedMovieMemoryPanel
                              title={
                                capsule.watchedMemory?.title ||
                                capsule.specialBadge?.highlight ||
                                ''
                              }
                              mediaType={
                                capsule.specialBadge?.kind === 'serie_climax' ? 'tv' : 'movie'
                              }
                              language={lang}
                              watchedMemory={capsule.watchedMemory}
                              initialSuggestion={similarSuggestion}
                              onSuggestionFound={(sugg) => setSimilarSuggestion(sugg)}
                              onAddedToWatchlist={(sugg) => setSimilarSuggestion(sugg)}
                              compact
                            />
                          )}

                        <div className="pt-2 border-t border-emerald-500/20 flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[11px] text-slate-600 dark:text-slate-300">
                            {isEn ? 'Want the full story?' : 'Envie d’aller plus loin ?'}
                          </span>
                          <a
                            href={wikipediaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold transition-all shadow-xs"
                          >
                            <BookOpen className="h-3 w-3" />
                            <span>{isEn ? 'Continue on Wikipedia' : 'Continuer sur Wikipédia'}</span>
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
        </div>
      </main>

      {/* ── BARRE INFÉRIEURE TACTILE (THUMB-ZONE) ── */}
      <footer className="relative z-10 px-4 sm:px-6 pt-2.5 pb-6 sm:pb-5 border-t border-slate-900/10 dark:border-white/10 max-w-2xl mx-auto w-full flex items-center justify-between gap-3 shrink-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl sm:rounded-t-2xl">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrevStep}
          disabled={showPrologue || currentStep === 1}
          className="h-11 rounded-2xl text-xs gap-1 bg-white/70 dark:bg-white/5 border-slate-200 dark:border-white/15 px-3.5"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">{isEn ? 'Back' : 'Précédent'}</span>
        </Button>

        {showPrologue ? (
          <Button
            type="button"
            onClick={() => {
              soundFX.playTileClick();
              setShowPrologue(false);
            }}
            className="h-11 flex-1 sm:flex-initial rounded-2xl px-6 text-xs font-bold gap-2 bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 hover:brightness-110 text-white shadow-md active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>{isEn ? 'Let’s play' : 'C’est parti'}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : currentStep < totalSteps ? (
          <Button
            type="button"
            onClick={handleNextStep}
            disabled={!canContinue}
            className={cn(
              'h-11 flex-1 sm:flex-initial rounded-2xl px-6 text-xs font-bold gap-2 shadow-md transition-all',
              canContinue
                ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-110 text-white active:scale-[0.98]'
                : 'bg-slate-200/80 dark:bg-white/10 text-slate-400 dark:text-slate-500'
            )}
          >
            <span>
              {!canContinue
                ? isEn
                  ? 'Complete the challenge above'
                  : 'Complétez le défi ci-dessus'
                : nextGameId === 5
                  ? isEn
                    ? 'Open final story'
                    : 'Ouvrir l’histoire finale'
                  : isEn
                    ? `Next: ${nextGameMeta?.labelEn || 'Challenge'}`
                    : `Suivant : ${nextGameMeta?.labelFr || 'Défi'}`}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={handleFinalFinish}
            disabled={!isScrabbleSolved}
            className="h-11 flex-1 sm:flex-initial rounded-2xl px-6 text-xs font-bold gap-2 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:brightness-110 text-white shadow-lg active:scale-[0.98] transition-all"
          >
            <Trophy className="h-4 w-4" />
            <span>{isEn ? 'Complete Capsule' : 'Valider ma Capsule'}</span>
          </Button>
        )}
      </footer>
    </div>
  );
}
