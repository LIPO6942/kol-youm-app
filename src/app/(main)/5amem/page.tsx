'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Flame,
  Play,
  BookOpen,
  Loader2,
  MessageCircle,
  Gem,
  Brain,
  Zap,
  Puzzle,
  Sparkles,
  CheckCircle2,
  Globe,
  Cloud,
  Layers,
  Wind,
  KeyRound,
  Timer,
  History,
} from 'lucide-react';
import SpecialBadgePill from '@/components/5amem/special-badge-pill';
import type {
  DailyCapsule,
  CompletedCapsuleRecord,
  ExpressionLanguage,
  LetterReserveState,
  CapsuleSessionVariants,
  ReserveChallengeKind,
  UnlockedReserveReward,
  SimilarUnseenSuggestion,
  CineMindState,
} from '@/lib/5amem/capsule-types';
import {
  createEmptyCineMindState,
  loadLocalCineMindState,
  saveLocalCineMindState,
  mergeCineMindStates,
  getCanonicalPairCompletionId,
  recordCapsuleCompletionForCineMind,
  attachGeneratedCineMindChallenge,
  attachCineMindSimilarSuggestion,
  submitCineMindAnswer,
  dismissAnsweredCineMindChallenge,
  computeAdaptiveDifficulty,
  extractTfarrejCineMindWorks,
  buildLocalMetadataFallbackChallenge,
} from '@/lib/5amem/cinemind-challenge';
import {
  loadAndRotateSessionVariants,
  describeSessionVariants,
  resolveStep5VariantForLanguage,
  normalizeStepOrder,
} from '@/lib/5amem/session-variants';
import {
  getTodayDateString,
  getTodayCompletedRecord,
  getDraftCapsuleFromLocal,
  saveDraftCapsuleToLocal,
  clearDraftCapsuleFromLocal,
  getAiCooldownRemainingSeconds,
  setAiCooldownForDraft,
  clearAiCooldownForDraft,
  hasCompletedBothLanguagesForDate,
  isBonusCapsuleCompletedToday,
  getTodayBonusRecord,
  isBonusUnlockedForStreak,
  calculateCurrentStreak,
  getExcludedVocabularyForLanguage,
  getExcludedCapsuleSignatures,
  getCompletedCapsules,
  mergeCompletedCapsules,
  mergeAndPersistCapsulesLocally,
  attachRevealedRewardToCompletedCapsule,
  attachSimilarSuggestionToCompletedCapsule,
} from '@/lib/5amem/capsule-storage';
import {
  getDifficultyLevelForLanguage,
  getCapsuleDifficultySpec,
} from '@/lib/5amem/capsule-difficulty';
import SchoolGradeStamp from '@/components/5amem/school-grade-stamp';
import {
  selectSpecialCapsuleContext,
  extractVisitedCountries,
} from '@/lib/5amem/special-capsule-selector';
import {
  selectExpressionReviewContext,
  buildLocalFallbackExpressionReview,
} from '@/lib/5amem/expression-review';
import {
  selectWordRecallContext,
  buildLocalFallbackWordRecall,
} from '@/lib/5amem/word-recall';
import {
  createEmptyLetterReserveState,
  loadLocalLetterReserveState,
  saveLocalLetterReserveState,
  mergeLetterReserveStates,
  selectNextReserveTarget,
  computeReserveHintLetters,
  buildReserveBridgeForTarget,
  accumulateLettersOnCapsuleFinish,
  completePendingReserveReward,
  buildExcludedMovieSet,
  type ExternalTmdbReserveCandidate,
} from '@/lib/5amem/letter-reserve';
import { useAuth } from '@/hooks/use-auth';
import {
  sync5amemCapsulesToFirestore,
  saveLetterReserveToFirestore,
  saveCompletedCapsuleToFirestore,
  saveCineMindStateToFirestore,
  normalizeWatchlistSourceKey,
} from '@/lib/firebase/firestore';
import { generateDailyCapsuleAction } from '@/app/actions/generate-daily-capsule';
import { findUnplayedFallbackCapsule } from '@/lib/5amem/capsule-fallback-db';
import { isCapsuleAlreadyPlayed } from '@/lib/5amem/word-guard';
import { useToast } from '@/hooks/use-toast';
import CapsuleTunnel from '@/components/5amem/capsule-tunnel';
import CapsuleCompletedView from '@/components/5amem/capsule-completed-view';
import CarnetSavoirsModal from '@/components/5amem/carnet-savoirs-modal';
import LetterReserveCard from '@/components/5amem/letter-reserve-card';
import CineMindMysteryCard from '@/components/5amem/cinemind-mystery-card';
import { useCapsuleStoryHeroImage } from '@/components/5amem/use-capsule-story-hero-image';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import SeasonalAtmosphere from '@/components/5amem/seasonal-atmosphere';
import SeasonalControl from '@/components/5amem/seasonal-control';
import SeasonalFestiveCorners from '@/components/5amem/seasonal-festive-corners';
import { useSeasonalAtmosphere } from '@/hooks/use-seasonal-atmosphere';
import { SEASON_META, dispatchSnowShake } from '@/lib/season-utils';

export default function AmemPage() {
  const { user, userProfile, loading: authLoading, updateUserProfile } = useAuth();
  const { toast } = useToast();
  const {
    enabled: seasonalEnabled,
    toggle: toggleSeasonal,
    currentSeason,
    activeSeason,
    prefersReducedMotion,
  } = useSeasonalAtmosphere();
  const [todayDate, setTodayDate] = useState(() => getTodayDateString());
  const [selectedLang, setSelectedLang] = useState<ExpressionLanguage>('fr');
  const [cloudSynced, setCloudSynced] = useState(false);

  const [completedByLang, setCompletedByLang] = useState<{
    fr: CompletedCapsuleRecord | null;
    en: CompletedCapsuleRecord | null;
  }>({ fr: null, en: null });

  const [bonusRecord, setBonusRecord] = useState<CompletedCapsuleRecord | null>(null);
  const [streak, setStreak] = useState(0);

  const [capsulesByLang, setCapsulesByLang] = useState<{
    fr: DailyCapsule | null;
    en: DailyCapsule | null;
  }>({ fr: null, en: null });

  const [loadingLang, setLoadingLang] = useState<ExpressionLanguage | null>('fr');
  const [capsuleMetaByLang, setCapsuleMetaByLang] = useState<{
    fr: { isAiGenerated?: boolean; aiModelUsed?: string; fallbackReason?: string } | null;
    en: { isAiGenerated?: boolean; aiModelUsed?: string; fallbackReason?: string } | null;
  }>({ fr: null, en: null });
  const [generationErrorByLang, setGenerationErrorByLang] = useState<{
    fr: string | null;
    en: string | null;
  }>({ fr: null, en: null });
  const [aiCooldownUntilByLang, setAiCooldownUntilByLang] = useState<{
    fr: number;
    en: number;
  }>({ fr: 0, en: 0 });
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [profileWaitExpired, setProfileWaitExpired] = useState(false);
  const playerSeedRef = useRef<string>('');
  const inFlightLangRef = useRef<{ fr: boolean; en: boolean }>({ fr: false, en: false });
  const autoRetriedLangRef = useRef<{ fr: boolean; en: boolean }>({ fr: false, en: false });
  const pageAliveRef = useRef(true);
  useEffect(() => {
    pageAliveRef.current = true;
    return () => {
      pageAliveRef.current = false;
    };
  }, []);
  useEffect(() => {
    const activeUntil = Math.max(aiCooldownUntilByLang.fr, aiCooldownUntilByLang.en);
    if (activeUntil <= Date.now()) return;
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [aiCooldownUntilByLang.fr, aiCooldownUntilByLang.en]);
  const [bonusCapsule, setBonusCapsule] = useState<DailyCapsule | null>(null);
  const [isLoadingBonus, setIsLoadingBonus] = useState(false);
  const [isTunnelOpen, setIsTunnelOpen] = useState(false);
  const [isBonusTunnelOpen, setIsBonusTunnelOpen] = useState(false);
  const [isCarnetOpen, setIsCarnetOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState<Record<string, boolean>>({});
  const [reserveState, setReserveState] = useState<LetterReserveState>(() =>
    createEmptyLetterReserveState()
  );
  const [cineMindState, setCineMindState] = useState<CineMindState>(() =>
    createEmptyCineMindState()
  );
  const [isGeneratingCineMind, setIsGeneratingCineMind] = useState(false);
  const cineMindGeneratingTriggerRef = useRef<string | null>(null);
  const [variantsReady, setVariantsReady] = useState(false);
  const [sessionVariants, setSessionVariants] = useState<CapsuleSessionVariants>({
    step1: 'fill_blank',
    step2: 'guess_nuance',
    step3: 'classic',
    step4: 'swipe_cards',
    step5: 'classic_scrabble',
    stepOrder: [1, 2, 3, 4, 5],
  });
  const sessionVariantsRef = useRef(sessionVariants);
  sessionVariantsRef.current = sessionVariants;
  const tmdbFetchedCycleKeyRef = useRef<string | null>(null);
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;

  const fetchUnseenTmdbTarget = useCallback(
    async (
      kind: ReserveChallengeKind,
      completedHistory?: LetterReserveState['completedHistory']
    ): Promise<ExternalTmdbReserveCandidate | null> => {
      if (kind === 'dish') return null;
      try {
        const latestReserve = loadLocalLetterReserveState();
        const historyToUse = completedHistory ?? latestReserve.completedHistory;
        const excluded = Array.from(
          buildExcludedMovieSet(userProfileRef.current, historyToUse)
        );
        const visitedCountries = extractVisitedCountries(userProfileRef.current);
        const res = await fetch('/api/tmdb-reserve-movie', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind,
            excludedTitles: excluded.slice(0, 200),
            visitedCountries: visitedCountries.slice(0, 40),
          }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data?.target || data?.movie || null;
      } catch {
        return null;
      }
    },
    []
  );

  // État local initial + synchronisation changement de jour / autre onglet
  useEffect(() => {
    const syncLocalState = () => {
      const latestDate = getTodayDateString();
      setTodayDate((prev) => {
        if (prev !== latestDate) {
          setCapsulesByLang({ fr: null, en: null });
          setBonusCapsule(null);
          return latestDate;
        }
        return prev;
      });
      const doneFr = getTodayCompletedRecord('fr');
      const doneEn = getTodayCompletedRecord('en');
      setCompletedByLang({ fr: doneFr, en: doneEn });
      setBonusRecord(isBonusCapsuleCompletedToday() ? getTodayBonusRecord() : null);
      setStreak(calculateCurrentStreak());
      setReserveState(loadLocalLetterReserveState());
      setCineMindState(
        mergeCineMindStates(loadLocalCineMindState(), userProfileRef.current?.cineMindState)
      );
      setCapsulesByLang((prev) => ({
        fr: doneFr ? null : prev.fr,
        en: doneEn ? null : prev.en,
      }));
    };

    syncLocalState();
    const rotated = loadAndRotateSessionVariants();
    sessionVariantsRef.current = rotated;
    setSessionVariants(rotated);
    setVariantsReady(true);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncLocalState();
    };
    window.addEventListener('storage', syncLocalState);
    window.addEventListener('kolyoum_5amem_updated', syncLocalState);
    window.addEventListener('kolyoum_cinemind_updated', syncLocalState);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('storage', syncLocalState);
      window.removeEventListener('kolyoum_5amem_updated', syncLocalState);
      window.removeEventListener('kolyoum_cinemind_updated', syncLocalState);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const generateAndAttachCineMindChallenge = useCallback(
    async (baseState?: CineMindState) => {
      const currentLatest =
        baseState ||
        mergeCineMindStates(loadLocalCineMindState(), userProfileRef.current?.cineMindState);
      const pending = currentLatest.pendingTrigger;
      if (!pending || currentLatest.activeChallenge) return;

      const triggerKey = `${pending.cycleNumber}_${pending.triggerCapsuleId}`;
      if (cineMindGeneratingTriggerRef.current === triggerKey) return;
      cineMindGeneratingTriggerRef.current = triggerKey;
      setIsGeneratingCineMind(true);

      try {
        const latestProfile = userProfileRef.current;
        const { watched, watchlist } = extractTfarrejCineMindWorks(latestProfile);
        const difficulty = computeAdaptiveDifficulty(currentLatest);
        const lastMediaType = currentLatest.history?.[0]?.answerMediaType ?? null;
        const clientGroqKey =
          typeof window !== 'undefined'
            ? localStorage.getItem('kolyoum_groq_api_key') || undefined
            : undefined;

        let challenge = null;
        try {
          const res = await fetch('/api/cinemind-challenge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              cycleNumber: pending.cycleNumber,
              triggerCapsuleId: pending.triggerCapsuleId,
              difficulty,
              watchedWorks: watched.slice(0, 80),
              watchlistWorks: watchlist.slice(0, 30),
              usedExpressionHashes: currentLatest.usedExpressionHashes.slice(-150),
              usedWorkKeys: currentLatest.usedWorkKeys.slice(-150),
              lastMediaType,
              clientGroqKey,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.success && data?.challenge) {
              challenge = data.challenge;
            }
          }
        } catch {
          // Fallback local vérifié juste en dessous
        }

        if (!challenge) {
          challenge = buildLocalMetadataFallbackChallenge({
            cycleNumber: pending.cycleNumber,
            triggerCapsuleId: pending.triggerCapsuleId,
            difficulty,
            userProfile: latestProfile,
            usedWorkKeys: currentLatest.usedWorkKeys,
          });
        }

        const freshest = mergeCineMindStates(
          loadLocalCineMindState(),
          userProfileRef.current?.cineMindState
        );
        const updated = attachGeneratedCineMindChallenge(freshest, challenge);
        saveLocalCineMindState(updated);
        setCineMindState(updated);
        if (user?.uid && user.uid !== 'guest') {
          saveCineMindStateToFirestore(user.uid, updated).catch(() => { });
        }
      } finally {
        setIsGeneratingCineMind(false);
        cineMindGeneratingTriggerRef.current = null;
      }
    },
    [user?.uid]
  );

  // Synchro Cloud Firestore bidirectionnelle pour CinéMind (compteur 3 capsules + défis + historique)
  useEffect(() => {
    if (authLoading) return;

    const mergedCineMind = mergeCineMindStates(
      loadLocalCineMindState(),
      userProfileRef.current?.cineMindState
    );
    saveLocalCineMindState(mergedCineMind);
    setCineMindState((prev) => {
      const prevSig = `${prev.updatedAt}|${prev.capsulesInCycle}|${prev.totalPoints}|${prev.activeChallenge?.id || ''}|${prev.activeChallenge?.answeredAt || ''}|${prev.pendingTrigger?.cycleNumber || ''}|${prev.history.length}`;
      const nextSig = `${mergedCineMind.updatedAt}|${mergedCineMind.capsulesInCycle}|${mergedCineMind.totalPoints}|${mergedCineMind.activeChallenge?.id || ''}|${mergedCineMind.activeChallenge?.answeredAt || ''}|${mergedCineMind.pendingTrigger?.cycleNumber || ''}|${mergedCineMind.history.length}`;
      return prevSig === nextSig ? prev : mergedCineMind;
    });

    if (mergedCineMind.pendingTrigger && !mergedCineMind.activeChallenge) {
      generateAndAttachCineMindChallenge(mergedCineMind);
    }
  }, [authLoading, user?.uid, userProfile?.cineMindState, generateAndAttachCineMindChallenge]);

  // Synchro Cloud Firestore bidirectionnelle + initialisation Réserve de lettres (6/7/8 capsules)
  useEffect(() => {
    if (authLoading) return;

    const latestProfile = userProfileRef.current;
    const mergedReserve = mergeLetterReserveStates(
      loadLocalLetterReserveState(),
      latestProfile?.letterReserveState
    );
    const initializedReserve =
      mergedReserve.currentTarget || mergedReserve.pendingReward
        ? mergedReserve
        : {
          ...mergedReserve,
          currentTarget: selectNextReserveTarget({
            userProfile: latestProfile,
            completedHistory: mergedReserve.completedHistory,
          }),
          updatedAt: Date.now(),
        };

    saveLocalLetterReserveState(initializedReserve);
    setReserveState((prev) => {
      const prevSig = `${prev.updatedAt}|${prev.capsulesInCycle}|${prev.currentTarget?.id || ''}|${prev.pendingReward?.id || ''}|${prev.letterBank.join('')}|${prev.completedHistory.length}`;
      const nextSig = `${initializedReserve.updatedAt}|${initializedReserve.capsulesInCycle}|${initializedReserve.currentTarget?.id || ''}|${initializedReserve.pendingReward?.id || ''}|${initializedReserve.letterBank.join('')}|${initializedReserve.completedHistory.length}`;
      return prevSig === nextSig ? prev : initializedReserve;
    });

    const targetKind = initializedReserve.currentTarget?.kind;
    const cycleKey = `cycle_${initializedReserve.completedHistory.length}_${initializedReserve.capsulesInCycle}_${targetKind || ''}`;
    if (
      initializedReserve.capsulesInCycle === 0 &&
      !initializedReserve.pendingReward &&
      targetKind &&
      targetKind !== 'dish' &&
      tmdbFetchedCycleKeyRef.current !== cycleKey
    ) {
      tmdbFetchedCycleKeyRef.current = cycleKey;
      fetchUnseenTmdbTarget(targetKind, initializedReserve.completedHistory).then((tmdbCandidate) => {
        if (!tmdbCandidate) return;
        const currentLatest = loadLocalLetterReserveState();
        if (currentLatest.capsulesInCycle > 0 || currentLatest.pendingReward) return;
        const upgradedTarget = selectNextReserveTarget({
          userProfile: userProfileRef.current,
          completedHistory: currentLatest.completedHistory,
          preferredKind: targetKind,
          tmdbCandidate,
        });
        const nextReserve: LetterReserveState = {
          ...currentLatest,
          currentTarget: upgradedTarget,
          updatedAt: Date.now(),
        };
        saveLocalLetterReserveState(nextReserve);
        setReserveState(nextReserve);
        if (user?.uid && user.uid !== 'guest') {
          saveLetterReserveToFirestore(user.uid, nextReserve).catch(() => { });
        }
        // Ne pas écraser une capsule IA déjà générée ou en cours de chargement (évite un double appel Groq/429).
      });
    }
  }, [authLoading, user?.uid, userProfile?.letterReserveState, fetchUnseenTmdbTarget]);

  useEffect(() => {
    if (!user?.uid || !userProfile) return;

    const { mergedCapsules, mergedFavorites, needsCloudUpload } = mergeAndPersistCapsulesLocally(
      userProfile.completedCapsules,
      userProfile.favoritesSavoir
    );

    // Mettre à jour l'état visuel immédiatement après fusion Cloud <-> Local
    const doneFr = getTodayCompletedRecord('fr');
    const doneEn = getTodayCompletedRecord('en');
    setCompletedByLang({
      fr: doneFr,
      en: doneEn,
    });
    setBonusRecord(isBonusCapsuleCompletedToday() ? getTodayBonusRecord() : null);
    setStreak(calculateCurrentStreak());

    // Ne jamais laisser en cache une capsule déjà jouée (aujourd'hui OU dans l'historique), obsolète face à une révision #10 ou d'un mauvais palier adaptatif
    const shouldBeReviewFr = Boolean(
      !doneFr && selectExpressionReviewContext({ completedCapsules: mergedCapsules, language: 'fr' })
    );
    const shouldBeReviewEn = Boolean(
      !doneEn && selectExpressionReviewContext({ completedCapsules: mergedCapsules, language: 'en' })
    );
    const expectedDiffFr = getDifficultyLevelForLanguage(mergedCapsules, 'fr');
    const expectedDiffEn = getDifficultyLevelForLanguage(mergedCapsules, 'en');
    setCapsulesByLang((prev) => {
      const frReplayed = Boolean(
        prev.fr && isCapsuleAlreadyPlayed(prev.fr, mergedCapsules).hasCollision
      );
      const enReplayed = Boolean(
        prev.en && isCapsuleAlreadyPlayed(prev.en, mergedCapsules).hasCollision
      );
      const clearFr =
        Boolean(doneFr && prev.fr) ||
        frReplayed ||
        Boolean(shouldBeReviewFr && prev.fr && !prev.fr.expressionReview) ||
        Boolean(!doneFr && prev.fr && prev.fr.difficultyLevel !== expectedDiffFr);
      const clearEn =
        Boolean(doneEn && prev.en) ||
        enReplayed ||
        Boolean(shouldBeReviewEn && prev.en && !prev.en.expressionReview) ||
        Boolean(!doneEn && prev.en && prev.en.difficultyLevel !== expectedDiffEn);
      if (clearFr) clearDraftCapsuleFromLocal(todayDate, 'fr');
      if (clearEn) clearDraftCapsuleFromLocal(todayDate, 'en');
      if (!clearFr && !clearEn) return prev;
      return {
        fr: clearFr ? null : prev.fr,
        en: clearEn ? null : prev.en,
      };
    });

    if (needsCloudUpload) {
      sync5amemCapsulesToFirestore(user.uid, mergedCapsules, mergedFavorites)
        .then((res) => {
          if (res) setCloudSynced(true);
        })
        .catch(() => { });
    } else {
      setCloudSynced(true);
    }
  }, [user?.uid, userProfile?.completedCapsules, userProfile?.favoritesSavoir]);

  const getOrCreatePlayerSeed = useCallback((): string => {
    if (user?.uid && user.uid !== 'guest') return user.uid;
    if (playerSeedRef.current) return playerSeedRef.current;
    if (typeof window !== 'undefined') {
      try {
        const key = 'kolyoum_5amem_player_seed_v1';
        let existing = localStorage.getItem(key);
        if (!existing) {
          existing = `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
          localStorage.setItem(key, existing);
        }
        playerSeedRef.current = existing;
        return existing;
      } catch {}
    }
    playerSeedRef.current = `anon_${Math.random().toString(36).slice(2, 10)}`;
    return playerSeedRef.current;
  }, [user?.uid]);

  // Synchroniser le cooldown IA persisté dans localStorage dès le montage / changement de jour ou de langue
  useEffect(() => {
    const seed = getOrCreatePlayerSeed();
    const frSec = getAiCooldownRemainingSeconds(todayDate, 'fr', seed);
    const enSec = getAiCooldownRemainingSeconds(todayDate, 'en', seed);
    const now = Date.now();
    setNowTick(now);
    setAiCooldownUntilByLang((prev) => {
      const nextFr = frSec > 0 ? now + frSec * 1000 : 0;
      const nextEn = enSec > 0 ? now + enSec * 1000 : 0;
      if (prev.fr === nextFr && prev.en === nextEn) return prev;
      return { fr: nextFr, en: nextEn };
    });
  }, [todayDate, selectedLang, getOrCreatePlayerSeed]);

  const handleRetryCapsule = useCallback(
    (lang: ExpressionLanguage) => {
      if (inFlightLangRef.current[lang]) return;
      const seed = getOrCreatePlayerSeed();
      const liveCooldownSec = getAiCooldownRemainingSeconds(todayDate, lang, seed);
      const now = Date.now();
      setNowTick(now);
      if (liveCooldownSec > 0) {
        setAiCooldownUntilByLang((prev) => ({
          ...prev,
          [lang]: now + liveCooldownSec * 1000,
        }));
        toast({
          title: lang === 'en' ? 'Short pause' : 'Courte pause automatique',
          description:
            lang === 'en'
              ? `Please wait ${liveCooldownSec}s before requesting a new AI capsule.`
              : `Veuillez patienter ${liveCooldownSec}s avant de relancer une capsule inédite.`,
        });
        return;
      }
      clearDraftCapsuleFromLocal(todayDate, lang, seed);
      clearAiCooldownForDraft(todayDate, lang, seed);
      setAiCooldownUntilByLang((prev) => ({ ...prev, [lang]: 0 }));
      setLoadingLang(lang);
      setCapsulesByLang((prev) => ({ ...prev, [lang]: null }));
      setCapsuleMetaByLang((prev) => ({ ...prev, [lang]: null }));
      setGenerationErrorByLang((prev) => ({ ...prev, [lang]: null }));
    },
    [todayDate, getOrCreatePlayerSeed, toast]
  );

  // Garde-fou court (1.8s max) : démarrer rapidement la génération IA sans bloquer 5s
  useEffect(() => {
    if (!user?.uid || user.uid === 'guest' || userProfile) {
      setProfileWaitExpired(true);
      return;
    }
    setProfileWaitExpired(false);
    const t = setTimeout(() => setProfileWaitExpired(true), 1800);
    return () => clearTimeout(t);
  }, [user?.uid, userProfile]);

  const hasLoadedProfile = Boolean(userProfile);

  // Charger la capsule de la langue sélectionnée (jamais si déjà jouée aujourd'hui ou proche d'une ancienne capsule)
  useEffect(() => {
    if (authLoading || !variantsReady) return;
    if (user?.uid && user.uid !== 'guest' && !hasLoadedProfile && !profileWaitExpired) {
      setLoadingLang(selectedLang);
      return;
    }

    if (completedByLang[selectedLang]) {
      setLoadingLang(null);
      return;
    }

    if (capsulesByLang[selectedLang]) {
      setLoadingLang(null);
      return;
    }

    if (generationErrorByLang[selectedLang]) {
      setLoadingLang(null);
      return;
    }

    if (inFlightLangRef.current[selectedLang]) {
      setLoadingLang(selectedLang);
      return;
    }

    async function loadCapsuleForLang(lang: ExpressionLanguage) {
      inFlightLangRef.current[lang] = true;
      setLoadingLang(lang);
      const latestProfile = userProfileRef.current;
      const allCompleted = mergeCompletedCapsules(
        getCompletedCapsules(),
        latestProfile?.completedCapsules
      );

      // Double sécurité : si la capsule du jour dans cette langue est déjà réalisée, l'effacer et ne pas la régénérer
      const alreadyCompletedToday = allCompleted.find(
        (c) => c.date === todayDate && !c.isBonus && (c.language || c.expression?.lang || 'fr') === lang
      );
      if (alreadyCompletedToday) {
        clearDraftCapsuleFromLocal(todayDate, lang);
        inFlightLangRef.current[lang] = false;
        if (pageAliveRef.current) {
          setCompletedByLang((prev) => ({ ...prev, [lang]: alreadyCompletedToday }));
          setCapsulesByLang((prev) => ({ ...prev, [lang]: null }));
          setCapsuleMetaByLang((prev) => ({ ...prev, [lang]: null }));
          setGenerationErrorByLang((prev) => ({ ...prev, [lang]: null }));
          setLoadingLang(null);
        }
        return;
      }

      const excludedVocabulary = getExcludedVocabularyForLanguage(lang, allCompleted);
      const excludedSignatures = getExcludedCapsuleSignatures(lang, allCompleted);
      const difficultyLevel = getDifficultyLevelForLanguage(allCompleted, lang);
      const playerSeed = getOrCreatePlayerSeed();
      const expressionReviewContext = selectExpressionReviewContext({
        completedCapsules: allCompleted,
        language: lang,
      });

      // Restaurer une capsule IA non encore jouée générée plus tôt aujourd'hui (évite de brûler un appel Groq à chaque refresh)
      const cachedDraft = getDraftCapsuleFromLocal({
        date: todayDate,
        language: lang,
        ownerSeed: playerSeed,
        difficultyLevel,
        hasExpressionReview: Boolean(expressionReviewContext),
        completedCapsules: allCompleted,
      });
      if (cachedDraft) {
        inFlightLangRef.current[lang] = false;
        if (pageAliveRef.current) {
          if (Array.isArray(cachedDraft.selectedStepIds) && cachedDraft.selectedStepIds.length > 0) {
            setSessionVariants((prev) => ({
              ...prev,
              stepOrder: cachedDraft.selectedStepIds!,
            }));
          }
          setCapsulesByLang((prev) => ({ ...prev, [lang]: cachedDraft.capsule }));
          setCapsuleMetaByLang((prev) => ({
            ...prev,
            [lang]: { isAiGenerated: true, aiModelUsed: cachedDraft.aiModelUsed },
          }));
          setGenerationErrorByLang((prev) => ({ ...prev, [lang]: null }));
          setLoadingLang(null);
        }
        return;
      }

      const specialContext = selectSpecialCapsuleContext({
        completedCapsules: allCompleted,
        userProfile: latestProfile,
      });
      const wordRecallContext = selectWordRecallContext({
        completedCapsules: allCompleted,
        language: lang,
        preferredMode: sessionVariantsRef.current.wordRecallMode,
        isExpressionReview: Boolean(expressionReviewContext),
      });
      const plannedStepIds = normalizeStepOrder(sessionVariantsRef.current.stepOrder, {
        includeRecall: Boolean(wordRecallContext),
        requireStep1: true,
      });

      const baseReserve = mergeLetterReserveStates(
        loadLocalLetterReserveState(),
        latestProfile?.letterReserveState
      );
      const ensuredReserve =
        baseReserve.currentTarget || baseReserve.pendingReward
          ? baseReserve
          : {
            ...baseReserve,
            currentTarget: selectNextReserveTarget({
              userProfile: latestProfile,
              completedHistory: baseReserve.completedHistory,
            }),
            updatedAt: Date.now(),
          };
      const reserveHints = computeReserveHintLetters(ensuredReserve);
      // Ne jamais mélanger un pont thématique de la Réserve (ex: plat tunisien) dans une capsule spéciale (ex: film "Big")
      const reserveBridge = specialContext
        ? undefined
        : buildReserveBridgeForTarget(ensuredReserve.currentTarget, latestProfile);

      const buildFallbackWithExtras = (): DailyCapsule | null => {
        const fb = findUnplayedFallbackCapsule(
          todayDate,
          lang,
          excludedVocabulary,
          excludedSignatures,
          difficultyLevel,
          playerSeed
        );
        if (!fb) return null;
        return {
          ...fb,
          ...(expressionReviewContext
            ? {
              expressionReview: buildLocalFallbackExpressionReview(
                expressionReviewContext,
                fb.theme
              ),
            }
            : {}),
          ...(wordRecallContext
            ? { wordRecall: buildLocalFallbackWordRecall(wordRecallContext) }
            : {}),
        };
      };

      const unavailableMessage =
        lang === 'en'
          ? 'Unable to generate a brand-new unseen capsule right now (we never replay an already-played topic). Please tap Retry.'
          : 'Impossible de générer une capsule totalement inédite pour le moment (nous ne rejouons jamais un sujet déjà fait). Appuyez sur Réessayer.';

      // Respecter le cooldown local (après 429 / panne) : servir le Standard localement sans rappeler Groq !
      const localCooldownSec = getAiCooldownRemainingSeconds(todayDate, lang, playerSeed);
      if (localCooldownSec > 0) {
        const safeFallback = buildFallbackWithExtras();
        inFlightLangRef.current[lang] = false;
        if (pageAliveRef.current) {
          const now = Date.now();
          setNowTick(now);
          setAiCooldownUntilByLang((prev) => ({
            ...prev,
            [lang]: now + localCooldownSec * 1000,
          }));
          if (safeFallback && !isCapsuleAlreadyPlayed(safeFallback, allCompleted).hasCollision) {
            setCapsulesByLang((prev) => ({ ...prev, [lang]: safeFallback }));
            setCapsuleMetaByLang((prev) => ({
              ...prev,
              [lang]: { isAiGenerated: false, fallbackReason: `cooldown_${localCooldownSec}s` },
            }));
            setGenerationErrorByLang((prev) => ({ ...prev, [lang]: null }));
          } else {
            setCapsulesByLang((prev) => ({ ...prev, [lang]: null }));
            setGenerationErrorByLang((prev) => ({ ...prev, [lang]: unavailableMessage }));
          }
          setLoadingLang(null);
        }
        return;
      }

      try {
        const clientGroqKey =
          typeof window !== 'undefined'
            ? localStorage.getItem('kolyoum_groq_api_key') || undefined
            : undefined;

        const res = await generateDailyCapsuleAction(
          todayDate,
          excludedVocabulary,
          clientGroqKey,
          lang,
          specialContext,
          reserveHints,
          reserveBridge,
          expressionReviewContext,
          wordRecallContext,
          excludedSignatures,
          difficultyLevel,
          playerSeed,
          plannedStepIds
        );
        if (!pageAliveRef.current) return;

        let loaded: DailyCapsule | null = res.success && res.capsule ? res.capsule : null;
        let isFromAi = Boolean(res.isAiGenerated && loaded);
        let fallbackReason = res.fallbackReason;
        if (loaded && isCapsuleAlreadyPlayed(loaded, allCompleted).hasCollision) {
          loaded = null;
          isFromAi = false;
          fallbackReason = 'collision_rejected';
        }
        if (!loaded) {
          const safeFallback = buildFallbackWithExtras();
          if (safeFallback && !isCapsuleAlreadyPlayed(safeFallback, allCompleted).hasCollision) {
            loaded = safeFallback;
            isFromAi = false;
          }
        }

        if (loaded) {
          if (isFromAi) {
            clearAiCooldownForDraft(todayDate, lang, playerSeed);
            setAiCooldownUntilByLang((prev) => ({ ...prev, [lang]: 0 }));
            saveDraftCapsuleToLocal({
              date: todayDate,
              language: lang,
              ownerSeed: playerSeed,
              difficultyLevel,
              selectedStepIds: loaded.generatedStepIds || plannedStepIds,
              capsule: loaded,
              isAiGenerated: true,
              aiModelUsed: res.aiModelUsed,
            });
          } else {
            const waitSec = res.retryAfterSeconds && res.retryAfterSeconds > 0 ? res.retryAfterSeconds : 30;
            const now = Date.now();
            setAiCooldownForDraft(todayDate, lang, playerSeed, waitSec);
            setNowTick(now);
            setAiCooldownUntilByLang((prev) => ({
              ...prev,
              [lang]: now + waitSec * 1000,
            }));
            console.warn(`[5amem] Capsule ${lang} servie en secours (raison: ${fallbackReason || 'inconnue'}, cooldown: ${waitSec}s).`);
          }
          setCapsulesByLang((prev) => ({ ...prev, [lang]: loaded }));
          setCapsuleMetaByLang((prev) => ({
            ...prev,
            [lang]: {
              isAiGenerated: isFromAi,
              aiModelUsed: res.aiModelUsed,
              fallbackReason: isFromAi ? undefined : fallbackReason,
            },
          }));
          setGenerationErrorByLang((prev) => ({ ...prev, [lang]: null }));
        } else {
          const waitSec = res.retryAfterSeconds && res.retryAfterSeconds > 0 ? res.retryAfterSeconds : 30;
          const now = Date.now();
          setAiCooldownForDraft(todayDate, lang, playerSeed, waitSec);
          setNowTick(now);
          setAiCooldownUntilByLang((prev) => ({
            ...prev,
            [lang]: now + waitSec * 1000,
          }));
          setCapsulesByLang((prev) => ({ ...prev, [lang]: null }));
          setCapsuleMetaByLang((prev) => ({
            ...prev,
            [lang]: { isAiGenerated: false, fallbackReason },
          }));
          setGenerationErrorByLang((prev) => ({
            ...prev,
            [lang]: res.error || unavailableMessage,
          }));
        }
      } catch {
        if (!pageAliveRef.current) return;
        const now = Date.now();
        setAiCooldownForDraft(todayDate, lang, playerSeed, 30);
        setNowTick(now);
        setAiCooldownUntilByLang((prev) => ({
          ...prev,
          [lang]: now + 30_000,
        }));
        const safeFallback = buildFallbackWithExtras();
        if (safeFallback && !isCapsuleAlreadyPlayed(safeFallback, allCompleted).hasCollision) {
          setCapsulesByLang((prev) => ({ ...prev, [lang]: safeFallback }));
          setCapsuleMetaByLang((prev) => ({
            ...prev,
            [lang]: { isAiGenerated: false, fallbackReason: 'client_exception' },
          }));
          setGenerationErrorByLang((prev) => ({ ...prev, [lang]: null }));
        } else {
          setCapsulesByLang((prev) => ({ ...prev, [lang]: null }));
          setCapsuleMetaByLang((prev) => ({
            ...prev,
            [lang]: { isAiGenerated: false, fallbackReason: 'client_exception' },
          }));
          setGenerationErrorByLang((prev) => ({ ...prev, [lang]: unavailableMessage }));
        }
      } finally {
        inFlightLangRef.current[lang] = false;
        if (pageAliveRef.current) setLoadingLang(null);
      }
    }

    loadCapsuleForLang(selectedLang);
  }, [authLoading, variantsReady, user?.uid, hasLoadedProfile, profileWaitExpired, todayDate, selectedLang, capsulesByLang, completedByLang, generationErrorByLang, sessionVariants.wordRecallMode, getOrCreatePlayerSeed]);

  // Une seule relance automatique silencieuse si le premier chargement est tombé en Standard
  // suite à un timeout ou rejet passager (évite à l'utilisateur de devoir actualiser manuellement).
  useEffect(() => {
    if (isTunnelOpen || isBonusTunnelOpen || completedByLang[selectedLang]) return;
    if (autoRetriedLangRef.current[selectedLang]) return;
    const meta = capsuleMetaByLang[selectedLang];
    if (!meta || meta.isAiGenerated || !meta.fallbackReason) return;
    const isTransient =
      meta.fallbackReason.includes('validation_error') ||
      meta.fallbackReason.includes('timeout') ||
      meta.fallbackReason.includes('network_error') ||
      meta.fallbackReason.includes('collision_rejected');
    if (!isTransient) return;

    const remainingMs = Math.max(0, aiCooldownUntilByLang[selectedLang] - Date.now());
    const timer = setTimeout(() => {
      if (!pageAliveRef.current || isTunnelOpen || isBonusTunnelOpen) return;
      if (completedByLang[selectedLang] || autoRetriedLangRef.current[selectedLang]) return;
      autoRetriedLangRef.current[selectedLang] = true;
      const seed = getOrCreatePlayerSeed();
      clearAiCooldownForDraft(todayDate, selectedLang, seed);
      setAiCooldownUntilByLang((prev) => ({ ...prev, [selectedLang]: 0 }));
      setCapsulesByLang((prev) => ({ ...prev, [selectedLang]: null }));
      setCapsuleMetaByLang((prev) => ({ ...prev, [selectedLang]: null }));
      setGenerationErrorByLang((prev) => ({ ...prev, [selectedLang]: null }));
    }, Math.min(22000, remainingMs + 400));
    return () => clearTimeout(timer);
  }, [selectedLang, capsuleMetaByLang, aiCooldownUntilByLang, isTunnelOpen, isBonusTunnelOpen, completedByLang, todayDate, getOrCreatePlayerSeed]);

  const invalidateUncompletedIfNextIsSpecial = useCallback(() => {
    const allCompleted = mergeCompletedCapsules(
      getCompletedCapsules(),
      userProfile?.completedCapsules
    );
    const nextSpecial = selectSpecialCapsuleContext({
      completedCapsules: allCompleted,
      userProfile,
    });
    const nextReviewFr = selectExpressionReviewContext({
      completedCapsules: allCompleted,
      language: 'fr',
    });
    const nextReviewEn = selectExpressionReviewContext({
      completedCapsules: allCompleted,
      language: 'en',
    });
    if (nextSpecial || nextReviewFr || nextReviewEn) {
      setCapsulesByLang((prev) => ({
        fr: completedByLang.fr ? prev.fr : null,
        en: completedByLang.en ? prev.en : null,
      }));
    }
  }, [userProfile, completedByLang]);

  const recordLettersFromFinishedCapsule = useCallback(
    (finishedCapsule?: DailyCapsule | null, completedRecord?: CompletedCapsuleRecord | null) => {
      const extras = Array.isArray(finishedCapsule?.climax?.extraLetters)
        ? finishedCapsule!.climax.extraLetters
        : [];
      const allCompleted = mergeCompletedCapsules(
        getCompletedCapsules(),
        userProfileRef.current?.completedCapsules
      );
      const isPairComplete = Boolean(
        completedRecord &&
          !completedRecord.isBonus &&
          hasCompletedBothLanguagesForDate(allCompleted, completedRecord.date)
      );
      if (extras.length === 0 && !isPairComplete) return;

      const currentLatest = mergeLetterReserveStates(
        loadLocalLetterReserveState(),
        userProfile?.letterReserveState
      );
      const updated = accumulateLettersOnCapsuleFinish({
        state: currentLatest,
        extraLetters: extras,
        capsuleId: finishedCapsule?.id,
        shouldIncrementCycle: isPairComplete,
        cycleCapsuleId: completedRecord ? getCanonicalPairCompletionId(completedRecord.date) : undefined,
        userProfile,
        capsuleTheme: finishedCapsule?.theme,
        capsuleRareWord: finishedCapsule?.rareWord?.word,
      });

      saveLocalLetterReserveState(updated);
      setReserveState(updated);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kolyoum_letter_reserve_updated', {
          detail: { letterReserveState: updated }
        }));
      }
      if (user?.uid && user.uid !== 'guest') {
        saveLetterReserveToFirestore(user.uid, updated).catch(() => { });
      }
    },
    [user?.uid, userProfile]
  );

  const attachRewardToCurrentCapsule = useCallback(
    (reward: UnlockedReserveReward) => {
      const candidateRecord =
        completedByLang[selectedLang] ||
        completedByLang.fr ||
        completedByLang.en ||
        bonusRecord;
      if (!candidateRecord) return;

      const recLang: ExpressionLanguage =
        candidateRecord.language || candidateRecord.expression?.lang || selectedLang;
      const updated = attachRevealedRewardToCompletedCapsule({
        date: candidateRecord.date,
        language: recLang,
        isBonus: Boolean(candidateRecord.isBonus),
        reward: {
          kind: reward.kind,
          title: reward.title,
          subtitle: reward.subtitle,
          countryOrOrigin: reward.countryOrOrigin,
          country: reward.country,
          visitedCountryWink: reward.visitedCountryWink,
          recommendedWorkTitle: reward.recommendedWorkTitle,
          recommendedWorkKind: reward.recommendedWorkKind,
          capsuleRelation:
            reward.capsuleRelation ||
            `En relation avec ta capsule « ${candidateRecord.theme} »${reward.country ? ` (${reward.country})` : ''}.`,
          posterUrl: reward.posterUrl ?? null,
          rating: reward.rating,
        },
      });
      if (!updated) return;

      if (candidateRecord.isBonus) {
        setBonusRecord(updated);
      } else {
        setCompletedByLang((prev) => ({ ...prev, [recLang]: updated }));
      }
      if (user?.uid && user.uid !== 'guest') {
        saveCompletedCapsuleToFirestore(user.uid, updated).catch(() => { });
      }
    },
    [completedByLang, bonusRecord, selectedLang, user?.uid]
  );

  const recordCineMindOnCapsuleFinish = useCallback(
    (record: CompletedCapsuleRecord) => {
      if (record.isBonus) return;
      const allCompleted = mergeCompletedCapsules(
        getCompletedCapsules(),
        userProfileRef.current?.completedCapsules
      );
      if (!hasCompletedBothLanguagesForDate(allCompleted, record.date)) {
        return;
      }

      const pairCapsuleId = getCanonicalPairCompletionId(record.date);
      const currentLatest = mergeCineMindStates(
        loadLocalCineMindState(),
        userProfileRef.current?.cineMindState
      );
      const { state: nextState, triggered } = recordCapsuleCompletionForCineMind({
        state: currentLatest,
        capsuleId: pairCapsuleId,
      });
      if (nextState === currentLatest) return;

      saveLocalCineMindState(nextState);
      setCineMindState(nextState);
      if (user?.uid && user.uid !== 'guest') {
        saveCineMindStateToFirestore(user.uid, nextState).catch(() => { });
      }
      if (triggered) {
        generateAndAttachCineMindChallenge(nextState);
      }
    },
    [user?.uid, generateAndAttachCineMindChallenge]
  );

  const handleSubmitCineMindAnswer = useCallback(
    (optionId: string) => {
      const currentLatest = mergeCineMindStates(
        loadLocalCineMindState(),
        userProfileRef.current?.cineMindState
      );
      const nextState = submitCineMindAnswer(currentLatest, optionId);
      if (nextState === currentLatest) return;

      saveLocalCineMindState(nextState);
      setCineMindState(nextState);
      if (user?.uid && user.uid !== 'guest') {
        saveCineMindStateToFirestore(user.uid, nextState).catch(() => { });
      }
    },
    [user?.uid]
  );

  const handleSaveCapsuleSimilarSuggestion = useCallback(
    (suggestion: SimilarUnseenSuggestion) => {
      const candidateRecord = completedByLang[selectedLang];
      if (!candidateRecord) return;
      const recLang: ExpressionLanguage =
        candidateRecord.language || candidateRecord.expression?.lang || selectedLang;
      const updated = attachSimilarSuggestionToCompletedCapsule({
        date: candidateRecord.date,
        language: recLang,
        isBonus: Boolean(candidateRecord.isBonus),
        suggestion,
      });
      if (!updated) return;
      setCompletedByLang((prev) => ({ ...prev, [recLang]: updated }));
      if (user?.uid && user.uid !== 'guest') {
        saveCompletedCapsuleToFirestore(user.uid, updated).catch(() => {});
      }
    },
    [completedByLang, selectedLang, user?.uid]
  );

  const handleSaveCineMindSimilarSuggestion = useCallback(
    (challengeId: string, suggestion: SimilarUnseenSuggestion) => {
      const currentLatest = mergeCineMindStates(
        loadLocalCineMindState(),
        userProfileRef.current?.cineMindState
      );
      const nextState = attachCineMindSimilarSuggestion(currentLatest, challengeId, suggestion);
      if (nextState === currentLatest) return;
      saveLocalCineMindState(nextState);
      setCineMindState(nextState);
      if (user?.uid && user.uid !== 'guest') {
        saveCineMindStateToFirestore(user.uid, nextState).catch(() => {});
      }
    },
    [user?.uid]
  );

  const handleDismissCineMindChallenge = useCallback(() => {
    const currentLatest = mergeCineMindStates(
      loadLocalCineMindState(),
      userProfileRef.current?.cineMindState
    );
    const { state: nextState, triggeredNext } = dismissAnsweredCineMindChallenge(currentLatest);
    if (nextState === currentLatest) return;

    saveLocalCineMindState(nextState);
    setCineMindState(nextState);
    if (user?.uid && user.uid !== 'guest') {
      saveCineMindStateToFirestore(user.uid, nextState).catch(() => { });
    }
    if (triggeredNext) {
      generateAndAttachCineMindChallenge(nextState);
    }
  }, [user?.uid, generateAndAttachCineMindChallenge]);

  const handleCapsuleCompleted = useCallback(
    (record: CompletedCapsuleRecord) => {
      const lang: ExpressionLanguage = record.language || record.expression?.lang || 'fr';
      recordLettersFromFinishedCapsule(capsulesByLang[lang], record);
      recordCineMindOnCapsuleFinish(record);
      setCompletedByLang((prev) => ({ ...prev, [lang]: record }));
      // Supprimer immédiatement la capsule jouée du cache jouable (mémoire + brouillon local)
      clearDraftCapsuleFromLocal(record.date, lang);
      setCapsulesByLang((prev) => ({ ...prev, [lang]: null }));
      setCapsuleMetaByLang((prev) => ({ ...prev, [lang]: null }));
      setStreak(record.streak);
      setIsTunnelOpen(false);
      invalidateUncompletedIfNextIsSpecial();
    },
    [invalidateUncompletedIfNextIsSpecial, recordLettersFromFinishedCapsule, recordCineMindOnCapsuleFinish, capsulesByLang]
  );

  const handleBonusCompleted = useCallback(
    (record: CompletedCapsuleRecord) => {
      recordLettersFromFinishedCapsule(bonusCapsule, record);
      setBonusRecord(record);
      setBonusCapsule(null);
      setStreak(record.streak);
      setIsBonusTunnelOpen(false);
      invalidateUncompletedIfNextIsSpecial();
    },
    [invalidateUncompletedIfNextIsSpecial, recordLettersFromFinishedCapsule, bonusCapsule]
  );

  const handleAddReserveToWatchlist = useCallback(
    async (workTitle: string, workKind: 'movie' | 'series' = 'movie') => {
      if (!user?.uid || user.uid === 'guest' || !workTitle.trim()) return;
      const sourceKey = normalizeWatchlistSourceKey(workTitle);
      const watchlistSources = sourceKey ? { [sourceKey]: '5amem' } : undefined;
      if (workKind === 'series') {
        await updateUserProfile({
          seriesToWatch: [workTitle],
          ...(watchlistSources ? { watchlistSources } : {}),
        });
      } else {
        await updateUserProfile({
          moviesToWatch: [workTitle],
          ...(watchlistSources ? { watchlistSources } : {}),
        });
      }
      const currentLatest = loadLocalLetterReserveState();
      if (currentLatest.pendingReward) {
        const updated: LetterReserveState = {
          ...currentLatest,
          pendingReward: {
            ...currentLatest.pendingReward,
            addedToWatchlist: true,
          },
          updatedAt: Date.now(),
        };
        saveLocalLetterReserveState(updated);
        setReserveState(updated);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('kolyoum_letter_reserve_updated', {
            detail: { letterReserveState: updated }
          }));
        }
        saveLetterReserveToFirestore(user.uid, updated).catch(() => { });
      }
    },
    [user?.uid, updateUserProfile]
  );

  const handleCompleteReserveCycle = useCallback(
    async ({ assembledByUser, addedToWatchlist }: { assembledByUser: boolean; addedToWatchlist: boolean }) => {
      const currentLatest = mergeLetterReserveStates(
        loadLocalLetterReserveState(),
        userProfileRef.current?.letterReserveState
      );
      if (currentLatest.pendingReward) {
        attachRewardToCurrentCapsule(currentLatest.pendingReward);
      }
      const next = completePendingReserveReward({
        state: currentLatest,
        userProfile: userProfileRef.current,
        assembledByUser,
        addedToWatchlist,
      });
      saveLocalLetterReserveState(next);
      setReserveState(next);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kolyoum_letter_reserve_updated', {
          detail: { letterReserveState: next }
        }));
      }
      if (user?.uid && user.uid !== 'guest') {
        await saveLetterReserveToFirestore(user.uid, next).catch(() => { });
      }

      const nextKind = next.currentTarget?.kind;
      if (nextKind && nextKind !== 'dish') {
        const tmdbCandidate = await fetchUnseenTmdbTarget(nextKind, next.completedHistory).catch(
          () => null
        );
        if (tmdbCandidate) {
          const latestAfter = loadLocalLetterReserveState();
          if (latestAfter.capsulesInCycle === 0 && !latestAfter.pendingReward) {
            const upgraded: LetterReserveState = {
              ...latestAfter,
              currentTarget: selectNextReserveTarget({
                userProfile: userProfileRef.current,
                completedHistory: latestAfter.completedHistory,
                preferredKind: nextKind,
                tmdbCandidate,
              }),
              updatedAt: Math.max(Date.now(), (latestAfter.updatedAt || 0) + 1),
            };
            saveLocalLetterReserveState(upgraded);
            setReserveState(upgraded);
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('kolyoum_letter_reserve_updated', {
                detail: { letterReserveState: upgraded }
              }));
            }
            if (user?.uid && user.uid !== 'guest') {
              await saveLetterReserveToFirestore(user.uid, upgraded).catch(() => { });
            }
          }
        }
      }
    },
    [user?.uid, fetchUnseenTmdbTarget, attachRewardToCurrentCapsule]
  );

  const handleStartBonusCapsule = useCallback(async () => {
    const allCompleted = mergeCompletedCapsules(
      getCompletedCapsules(),
      userProfileRef.current?.completedCapsules
    );
    const existingBonusToday = allCompleted.find((c) => c.date === todayDate && Boolean(c.isBonus));
    if (existingBonusToday || isBonusCapsuleCompletedToday()) {
      if (existingBonusToday) setBonusRecord(existingBonusToday);
      return;
    }
    setIsLoadingBonus(true);
    const bonusKey = `${todayDate}-bonus`;
    const excludedVocabulary = getExcludedVocabularyForLanguage(selectedLang, allCompleted);
    const excludedSignatures = getExcludedCapsuleSignatures(selectedLang, allCompleted);
    const difficultyLevel = getDifficultyLevelForLanguage(allCompleted, selectedLang);
    const playerSeed = getOrCreatePlayerSeed();
    const specialContext = selectSpecialCapsuleContext({
      completedCapsules: allCompleted,
      userProfile,
    });
    const expressionReviewContext = selectExpressionReviewContext({
      completedCapsules: allCompleted,
      language: selectedLang,
    });
    const wordRecallContext = selectWordRecallContext({
      completedCapsules: allCompleted,
      language: selectedLang,
      preferredMode: sessionVariants.wordRecallMode,
      isExpressionReview: Boolean(expressionReviewContext),
    });
    const currentReserve = mergeLetterReserveStates(
      loadLocalLetterReserveState(),
      userProfile?.letterReserveState
    );
    const reserveHints = computeReserveHintLetters(currentReserve);
    const reserveBridge = specialContext
      ? undefined
      : buildReserveBridgeForTarget(currentReserve.currentTarget, userProfile);

    const buildBonusFallbackWithExtras = (): DailyCapsule | null => {
      const fb = findUnplayedFallbackCapsule(
        bonusKey,
        selectedLang,
        excludedVocabulary,
        excludedSignatures,
        difficultyLevel,
        playerSeed
      );
      if (!fb) return null;
      return {
        ...fb,
        ...(expressionReviewContext
          ? {
            expressionReview: buildLocalFallbackExpressionReview(
              expressionReviewContext,
              fb.theme
            ),
          }
          : {}),
        ...(wordRecallContext
          ? { wordRecall: buildLocalFallbackWordRecall(wordRecallContext) }
          : {}),
      };
    };

    let pickedBonus: DailyCapsule | null = null;
    try {
      const clientGroqKey =
        typeof window !== 'undefined'
          ? localStorage.getItem('kolyoum_groq_api_key') || undefined
          : undefined;

      const bonusStepIds = normalizeStepOrder(sessionVariantsRef.current.stepOrder, {
        includeRecall: Boolean(wordRecallContext),
        requireStep1: true,
      });
      const res = await generateDailyCapsuleAction(
        bonusKey,
        excludedVocabulary,
        clientGroqKey,
        selectedLang,
        specialContext,
        reserveHints,
        reserveBridge,
        expressionReviewContext,
        wordRecallContext,
        excludedSignatures,
        difficultyLevel,
        playerSeed,
        bonusStepIds
      );
      if (
        res.success &&
        res.capsule &&
        !isCapsuleAlreadyPlayed(res.capsule, allCompleted).hasCollision
      ) {
        pickedBonus = res.capsule;
      } else {
        const fb = buildBonusFallbackWithExtras();
        if (fb && !isCapsuleAlreadyPlayed(fb, allCompleted).hasCollision) {
          pickedBonus = fb;
        }
      }
    } catch {
      const fb = buildBonusFallbackWithExtras();
      if (fb && !isCapsuleAlreadyPlayed(fb, allCompleted).hasCollision) {
        pickedBonus = fb;
      }
    } finally {
      setIsLoadingBonus(false);
    }

    if (pickedBonus) {
      setBonusCapsule(pickedBonus);
      setIsBonusTunnelOpen(true);
    } else {
      toast({
        variant: 'destructive',
        title: selectedLang === 'en' ? 'New capsule unavailable' : 'Capsule inédite indisponible',
        description:
          selectedLang === 'en'
            ? 'Could not generate a brand-new unseen bonus capsule right now. Please try again shortly.'
            : 'Impossible de générer une capsule bonus totalement inédite pour l’instant. Réessayez dans un instant.',
      });
    }
  }, [todayDate, selectedLang, userProfile, sessionVariants.wordRecallMode, getOrCreatePlayerSeed, toast]);

  const currentCompleted = completedByLang[selectedLang];
  const otherLang: ExpressionLanguage = selectedLang === 'fr' ? 'en' : 'fr';
  const otherTrackCompleted = Boolean(completedByLang[otherLang]);
  const currentCapsule = capsulesByLang[selectedLang];
  const { heroSrc: storyHeroSrc, isGeneratingHero } = useCapsuleStoryHeroImage(currentCapsule);
  const isLoadingCurrent = loadingLang === selectedLang && !currentCapsule;
  const completedTodayCount =
    (completedByLang.fr ? 1 : 0) + (completedByLang.en ? 1 : 0);

  const lastGradedByLang = React.useMemo(() => {
    const allCompleted = mergeCompletedCapsules(
      getCompletedCapsules(),
      userProfile?.completedCapsules
    );
    const findLatest = (targetLang: ExpressionLanguage): CompletedCapsuleRecord | null => {
      const graded = allCompleted
        .filter(
          (c) =>
            (c.language || c.expression?.lang || 'fr') === targetLang &&
            c.schoolGrade &&
            typeof c.schoolGrade.score === 'number'
        )
        .sort((a, b) => {
          const timeDiff = (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0);
          if (timeDiff !== 0) return timeDiff;
          return String(b.date || '').localeCompare(String(a.date || ''));
        });
      return graded[0] || null;
    };
    return {
      fr: findLatest('fr'),
      en: findLatest('en'),
    };
  }, [userProfile?.completedCapsules, completedByLang.fr, completedByLang.en]);

  const lastGradedForSelected = lastGradedByLang[selectedLang];

  const bonusUnlocked = Boolean(
    (completedByLang.fr || completedByLang.en) && isBonusUnlockedForStreak(streak)
  );

  const isEn = selectedLang === 'en';

  return (
    <>
      {/* Orbes glassmorphiques diffuses (hors space-y-4 pour éviter tout margin-top sur les éléments fixed) */}
      <div
        className={cn(
          'pointer-events-none fixed top-20 left-1/4 w-72 h-72 rounded-full blur-3xl -z-10 transition-colors duration-700 !m-0 !mt-0',
          activeSeason ? SEASON_META[activeSeason].orbPrimaryClass : 'bg-blue-500/10'
        )}
      />
      <div
        className={cn(
          'pointer-events-none fixed bottom-24 right-1/4 w-72 h-72 rounded-full blur-3xl -z-10 transition-colors duration-700 !m-0 !mt-0',
          activeSeason ? SEASON_META[activeSeason].orbSecondaryClass : 'bg-violet-500/10'
        )}
      />
      {/* Particules saisonnières au-dessus de la page et de la nav (z-[45]), sous les modales (z-50) */}
      <SeasonalAtmosphere
        season={activeSeason}
        prefersReducedMotion={prefersReducedMotion}
      />
      <SeasonalFestiveCorners zIndexClass="z-[46]" />

      <div className="space-y-4 pb-8 relative">

      {/* ── EN-TÊTE DE LA SECTION ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold font-headline tracking-tight flex items-center gap-2.5 text-slate-900 dark:text-white">
            <span>5amem</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/70 dark:bg-white/10 backdrop-blur-xl border border-blue-500/25 shadow-sm text-xs font-bold text-blue-700 dark:text-blue-300 font-sans">
              <Sparkles className="h-3 w-3 text-blue-600 dark:text-blue-400" />
              <span>Capsule</span>
            </span>
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-0.5">
            2 capsules par jour : Français &amp; English, mini-jeux visuels &amp; rappels.
          </p>
        </div>

        {/* Pilules Streak + Ambiance + Carnet en verre dépoli */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/70 dark:bg-white/10 backdrop-blur-xl border border-blue-500/25 text-blue-700 dark:text-blue-300 font-bold text-xs shadow-sm">
            <Flame className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>
              {streak} j
            </span>
          </div>

          <SeasonalControl
            enabled={seasonalEnabled}
            currentSeason={currentSeason}
            onToggle={toggleSeasonal}
          />

          {seasonalEnabled && currentSeason === 'winter' && !prefersReducedMotion && (
            <button
              type="button"
              onClick={() => dispatchSnowShake(1.15)}
              aria-label="Secouer la neige"
              title="Secouer la neige (effet boule à neige)"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200/80 bg-white/75 text-sky-600 hover:bg-sky-50/90 shadow-sm backdrop-blur-xl transition-all duration-300 cursor-pointer active:scale-90 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25"
            >
              <Wind className="h-3.5 w-3.5" />
            </button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsCarnetOpen(true)}
            className="rounded-xl text-xs font-semibold gap-1.5 bg-white/70 dark:bg-white/5 backdrop-blur-xl border-slate-200/80 dark:border-white/15"
          >
            <BookOpen className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Mon Carnet</span>
            {cloudSynced && (
              <span title="Sauvegarde Cloud active" className="inline-flex items-center">
                <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* ── SÉLECTEUR GLASSMORPHISME FR / EN (DROIT AUX DEUX PAR JOUR) ── */}
      <div className="max-w-xl mx-auto flex items-center justify-between gap-2 p-1.5 rounded-2xl bg-white/65 dark:bg-slate-900/55 backdrop-blur-xl border border-white/80 dark:border-white/10 shadow-sm">
        {(
          [
            { code: 'fr' as const, label: 'Français' },
            { code: 'en' as const, label: 'English' },
          ]
        ).map((item) => {
          const isActive = selectedLang === item.code;
          const isDone = Boolean(completedByLang[item.code]);
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => setSelectedLang(item.code)}
              className={cn(
                'flex-1 h-10 rounded-xl px-3 flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer relative',
                isActive
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]'
              )}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              {isDone && (
                <CheckCircle2
                  className={cn(
                    'h-3.5 w-3.5',
                    isActive ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
                  )}
                />
              )}
            </button>
          );
        })}

        <div className="px-2.5 text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0">
          {completedTodayCount}/2
        </div>
      </div>

      {/* ── DÉFI CINÉMIND DÉBLOQUÉ (après 3 capsules complétées) ── */}
      {(cineMindState.activeChallenge || cineMindState.pendingTrigger) && (
        <CineMindMysteryCard
          state={cineMindState}
          isGenerating={isGeneratingCineMind}
          todayLanguages={{ fr: Boolean(completedByLang.fr), en: Boolean(completedByLang.en) }}
          onSubmitAnswer={handleSubmitCineMindAnswer}
          onDismissChallenge={handleDismissCineMindChallenge}
          onRetryGenerate={() => generateAndAttachCineMindChallenge()}
          onSaveSimilarSuggestion={handleSaveCineMindSimilarSuggestion}
        />
      )}

      {/* ── DÉFI RÉSERVE DE LETTRES DÉBLOQUÉ (prioritaire dès que prêt) ── */}
      {reserveState.pendingReward && (
        <LetterReserveCard
          reserveState={reserveState}
          canAddToWatchlist={Boolean(user?.uid && user.uid !== 'guest')}
          capsuleTheme={(completedByLang[selectedLang] || currentCapsule)?.theme}
          todayLanguages={{ fr: Boolean(completedByLang.fr), en: Boolean(completedByLang.en) }}
          onAddToWatchlist={handleAddReserveToWatchlist}
          onReveal={attachRewardToCurrentCapsule}
          onCompleteCycle={handleCompleteReserveCycle}
        />
      )}

      {/* ── CAS 1 : CAPSULE SÉLECTIONNÉE DÉJÀ COMPLÉTÉE ── */}
      {currentCompleted ? (
        <CapsuleCompletedView
          record={currentCompleted}
          otherTrackCompleted={otherTrackCompleted}
          onSwitchLanguage={(lang) => setSelectedLang(lang)}
          bonusUnlocked={bonusUnlocked}
          bonusRecord={bonusRecord}
          isLoadingBonus={isLoadingBonus}
          onStartBonus={handleStartBonusCapsule}
          onOpenCarnet={() => setIsCarnetOpen(true)}
          onSaveSimilarSuggestion={handleSaveCapsuleSimilarSuggestion}
        />
      ) : (
        /* ── CAS 2 : CAPSULE SÉLECTIONNÉE À FAIRE AUJOURD'HUI ── */
        <div className="max-w-xl mx-auto">
          {isLoadingCurrent ? (
            <Card className="p-10 rounded-3xl bg-white/70 dark:bg-slate-900/60 backdrop-blur-2xl border border-white/80 dark:border-white/10 shadow-xl text-center flex flex-col items-center justify-center space-y-3 min-h-[280px]">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" />
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium animate-pulse">
                {isEn
                  ? 'Preparing your English capsule...'
                  : 'Préparation de votre capsule Français...'}
              </p>
            </Card>
          ) : currentCapsule ? (
            <motion.div
              key={selectedLang}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Card className="rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-white/85 dark:border-white/15 shadow-[0_12px_40px_rgba(37,99,235,0.1)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden">
                <div className="relative h-28 sm:h-32 w-full bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 overflow-hidden">
                  {storyHeroSrc && !(heroImgFailed[storyHeroSrc]) ? (
                    <img
                      src={storyHeroSrc}
                      onError={() =>
                        setHeroImgFailed((prev) => ({ ...prev, [storyHeroSrc]: true }))
                      }
                      alt={currentCapsule.theme}
                      className="w-full h-full object-cover object-center opacity-90 transition-opacity duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-r from-indigo-950 via-blue-900/60 to-slate-900 animate-pulse flex items-center justify-center">
                      {isGeneratingHero && (
                        <Sparkles className="h-5 w-5 text-sky-300/60 animate-spin" />
                      )}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-white via-white/30 to-transparent dark:from-slate-900 dark:via-slate-900/35" />
                  <div className="absolute top-3 left-4 right-4 flex items-center justify-between">
                    <Badge className="bg-white/75 dark:bg-slate-900/75 backdrop-blur-md text-slate-900 dark:text-white border-white/60 dark:border-white/15 text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 gap-1">
                      <Sparkles className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                      <span>{todayDate}</span>
                    </Badge>
                    <span className="text-[10px] font-bold uppercase bg-white/75 dark:bg-slate-900/75 backdrop-blur-md text-blue-700 dark:text-blue-300 px-2.5 py-0.5 rounded-full border border-white/60 dark:border-white/15">
                      {isEn
                        ? getCapsuleDifficultySpec(currentCapsule.difficultyLevel, 'en').labelEn
                        : getCapsuleDifficultySpec(currentCapsule.difficultyLevel, 'fr').labelFr}
                    </span>
                  </div>
                  {capsuleMetaByLang[selectedLang] && (
                    <div className="absolute bottom-2 right-3">
                      {capsuleMetaByLang[selectedLang]?.isAiGenerated ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 backdrop-blur-md text-[9px] font-bold text-emerald-100 uppercase tracking-wider">
                          <Sparkles className="h-2.5 w-2.5" />
                          <span>{isEn ? 'AI' : 'IA'}</span>
                        </span>
                      ) : (() => {
                        const cooldownSec = Math.max(
                          0,
                          Math.ceil((aiCooldownUntilByLang[selectedLang] - nowTick) / 1000)
                        );
                        return (
                          <button
                            type="button"
                            disabled={cooldownSec > 0}
                            onClick={() => handleRetryCapsule(selectedLang)}
                            title={
                              cooldownSec > 0
                                ? isEn
                                  ? `AI cooling down (${cooldownSec}s) to protect API quota.`
                                  : `Pause IA (${cooldownSec}s) pour préserver le quota API.`
                                : isEn
                                  ? `Standard edition (${capsuleMetaByLang[selectedLang]?.fallbackReason || 'retry'}). Tap to generate a fresh AI capsule.`
                                  : `Édition standard (${capsuleMetaByLang[selectedLang]?.fallbackReason || 'relance'}). Touchez pour générer une capsule IA.`
                            }
                            className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border backdrop-blur-md text-[9px] font-bold text-white uppercase tracking-wider transition-colors',
                              cooldownSec > 0
                                ? 'bg-slate-600/50 border-white/25 cursor-not-allowed opacity-85'
                                : 'bg-amber-500/30 hover:bg-amber-500/45 border-amber-300/60 cursor-pointer'
                            )}
                          >
                            <span>
                              {cooldownSec > 0
                                ? isEn
                                  ? `Standard • AI ${cooldownSec}s`
                                  : `Standard • IA ${cooldownSec}s`
                                : isEn
                                  ? 'Standard • Retry AI'
                                  : 'Standard • Réessayer IA'}
                            </span>
                          </button>
                        );
                      })()}
                    </div>
                  )}
                </div>

                <div className="p-5 sm:p-6 pt-1 space-y-4">
                  <div className="space-y-1 text-center">
                    {currentCapsule.specialBadge && (
                      <div className="mb-1.5 flex justify-center">
                        <SpecialBadgePill badge={currentCapsule.specialBadge} />
                      </div>
                    )}
                    {currentCapsule.expressionReview && (
                      <div className="mb-1.5 flex justify-center">
                        <Badge className="bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/30 text-[10px] font-bold gap-1">
                          <BookOpen className="h-3 w-3" />
                          <span>
                            {isEn
                              ? `Capsule #${currentCapsule.expressionReview.capsuleNumber} • Story Review (${currentCapsule.expressionReview.targetPhrases.length} idioms)`
                              : `Capsule n°${currentCapsule.expressionReview.capsuleNumber} • Révision (${currentCapsule.expressionReview.targetPhrases.length} expressions)`}
                          </span>
                        </Badge>
                      </div>
                    )}
                    <p className="text-[10px] uppercase tracking-widest text-blue-600 dark:text-blue-400 font-bold">
                      {isEn ? 'Daily Thread' : 'Le Fil Rouge du Jour'}
                    </p>
                    <h3 className="text-2xl sm:text-3xl font-headline font-black text-slate-900 dark:text-white tracking-tight">
                      {currentCapsule.theme}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-300 italic font-serif">
                      « {currentCapsule.tagline} »
                    </p>
                    {currentCapsule.climax?.storyContext && (
                      <p className="text-[11.5px] sm:text-xs text-slate-700 dark:text-slate-200 leading-relaxed bg-emerald-500/[0.07] border border-emerald-500/20 rounded-xl px-3.5 py-2.5 mt-1.5 text-left whitespace-normal break-words">
                        {currentCapsule.climax.targetWord && currentCapsule.climax.targetWord.length >= 4
                          ? currentCapsule.climax.storyContext.replace(
                              new RegExp(`\\b${currentCapsule.climax.targetWord.replace(/[^a-zA-Z]/g, '')}\\b`, 'gi'),
                              '•••'
                            )
                          : currentCapsule.climax.storyContext}
                      </p>
                    )}
                    {capsuleMetaByLang[selectedLang] && !capsuleMetaByLang[selectedLang]?.isAiGenerated && capsuleMetaByLang[selectedLang]?.fallbackReason && (() => {
                      const rawReason = String(capsuleMetaByLang[selectedLang]?.fallbackReason || '');
                      const readable =
                        rawReason.includes('missing_api_key')
                          ? isEn ? 'Groq API key missing' : 'clé API Groq manquante'
                          : rawReason.includes('auth_401')
                            ? isEn ? 'Groq key rejected (401)' : 'clé Groq refusée (401)'
                            : rawReason.includes('rate_limited_429')
                              ? isEn ? 'Groq rate limit (429)' : 'quota Groq atteint (429)'
                              : rawReason.includes('all_models_cooldown') || rawReason.startsWith('cooldown_')
                                ? isEn ? 'AI cooling down' : 'pause quota IA'
                                : rawReason.includes('timeout')
                                  ? isEn ? 'AI timeout' : 'délai IA dépassé'
                                  : rawReason.includes('http_400')
                                    ? isEn ? 'model rejected payload (400)' : 'paramètre refusé (400)'
                                    : rawReason.includes('not_found_404')
                                      ? isEn ? 'model unavailable (404)' : 'modèle indisponible (404)'
                                      : rawReason.includes('collision_rejected')
                                        ? isEn ? 'topic already played' : 'sujet déjà joué'
                                        : rawReason.includes('validation_error')
                                          ? isEn ? 'invalid AI format' : 'format IA incomplet'
                                          : rawReason.slice(0, 48);
                      return (
                        <p className="text-[9.5px] font-mono text-amber-700/90 dark:text-amber-300/90 pt-0.5 break-all">
                          {isEn ? `Fallback reason: ${readable}` : `Mode standard : ${readable}`}
                          {rawReason && !rawReason.startsWith('cooldown_') ? ` (${rawReason.slice(0, 56)})` : ''}
                        </p>
                      );
                    })()}
                    {lastGradedForSelected?.schoolGrade && (
                      <div className="flex items-center justify-center gap-1.5 pt-1">
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          {isEn ? 'Last grade:' : 'Dernière note :'}
                        </span>
                        <SchoolGradeStamp
                          grade={lastGradedForSelected.schoolGrade}
                          language={selectedLang}
                          compact
                          mini
                        />
                        <span className="text-[9px] font-mono text-slate-400 dark:text-slate-500">
                          {lastGradedForSelected.date}
                        </span>
                      </div>
                    )}
                    <p className="text-[10px] font-medium text-indigo-700 dark:text-indigo-300 pt-0.5">
                      {isEn ? 'Session mix: ' : 'Variante de cette session : '}
                      {describeSessionVariants(
                        currentCapsule.generatedStepIds?.length
                          ? { ...sessionVariants, stepOrder: currentCapsule.generatedStepIds }
                          : sessionVariants,
                        selectedLang,
                        {
                          isExpressionReview: Boolean(currentCapsule.expressionReview),
                          wordRecallMode: currentCapsule.wordRecall?.mode,
                        }
                      )}
                    </p>
                  </div>

                  {/* Parcours visuel compact : exactement 5 jeux (Expression garantie + 3 aléatoires + Climax) */}
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {normalizeStepOrder(
                      currentCapsule.generatedStepIds?.length
                        ? currentCapsule.generatedStepIds
                        : sessionVariants.stepOrder,
                      {
                        includeRecall: Boolean(currentCapsule.wordRecall),
                        requireStep1: true,
                      }
                    ).map((stepId) => {
                      const eff5 = resolveStep5VariantForLanguage(
                        sessionVariants.step5,
                        selectedLang
                      );
                      const cardByStepId: Record<
                        number,
                        { icon: typeof MessageCircle; label: string; color: string }
                      > = {
                        6: {
                          icon: Layers,
                          label:
                            currentCapsule.wordRecall?.mode === 'find_definition'
                              ? isEn
                                ? 'Sense'
                                : 'Déf.'
                              : currentCapsule.wordRecall?.mode === 'find_word_from_definition'
                                ? isEn
                                  ? 'Recall'
                                  : 'Rappel'
                                : isEn
                                  ? 'Slot'
                                  : 'Placer',
                          color:
                            'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
                        },
                        1: {
                          icon: currentCapsule.expressionReview ? BookOpen : MessageCircle,
                          label: currentCapsule.expressionReview
                            ? isEn
                              ? 'Review'
                              : 'Révis.'
                            : sessionVariants.step1 === 'word_order'
                              ? isEn
                                ? 'Order'
                                : 'Ordre'
                              : sessionVariants.step1 === 'decode_situation'
                                ? isEn
                                  ? 'Sense'
                                  : 'Sens'
                                : isEn
                                  ? 'Chat'
                                  : 'Chat',
                          color:
                            'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20',
                        },
                        2: {
                          icon: Gem,
                          label:
                            sessionVariants.step2 === 'missing_letters'
                              ? isEn
                                ? 'Letters'
                                : 'Lettres'
                              : sessionVariants.step2 === 'guess_word_from_clue'
                                ? isEn
                                  ? 'Hunt'
                                  : 'Caché'
                                : isEn
                                  ? 'Card'
                                  : 'Carte',
                          color:
                            'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20',
                        },
                        3: {
                          icon: Brain,
                          label:
                            sessionVariants.step3 === 'fifty_fifty_hint'
                              ? '50/50'
                              : sessionVariants.step3 === 'reverse_eliminate'
                                ? isEn
                                  ? 'Drop'
                                  : 'Élim.'
                                : 'Puzzle',
                          color:
                            'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
                        },
                        4: {
                          icon: Zap,
                          label:
                            sessionVariants.step4 === 'rapid_mcq'
                              ? isEn
                                ? 'Duel'
                                : 'Mythes'
                              : sessionVariants.step4 === 'dossier_verdict'
                                ? isEn
                                  ? 'Files'
                                  : 'Doss.'
                                : 'Swipe',
                          color:
                            'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20',
                        },
                        7: {
                          icon: KeyRound,
                          label: isEn ? 'Vault' : 'Coffre',
                          color:
                            'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
                        },
                        8: {
                          icon: Timer,
                          label: isEn ? 'Blitz' : 'Chrono',
                          color:
                            'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
                        },
                        9: {
                          icon: History,
                          label: isEn ? 'Swap' : 'Frise',
                          color:
                            'text-fuchsia-600 dark:text-fuchsia-400 bg-fuchsia-500/10 border-fuchsia-500/20',
                        },
                        5: {
                          icon: Puzzle,
                          label:
                            eff5 === 'letter_blocks'
                              ? isEn
                                ? 'Blocks'
                                : 'Scrabble'
                              : eff5 === 'vowels_locked'
                                ? isEn
                                  ? 'Conson.'
                                  : 'Conson.'
                                : eff5 === 'prefilled_slots'
                                  ? isEn
                                    ? 'Guided'
                                    : 'Guidé'
                                  : 'Scrabble',
                          color:
                            'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
                        },
                      };
                      const step = cardByStepId[stepId] || cardByStepId[5];
                      const Icon = step.icon;
                      return (
                        <div
                          key={`${stepId}_${step.label}`}
                          className={`rounded-2xl border backdrop-blur-md px-1 py-2 flex flex-col items-center justify-center gap-1 ${step.color}`}
                        >
                          <Icon className="h-4 w-4" />
                          <span className="text-[9.5px] sm:text-[10px] font-bold text-slate-800 dark:text-slate-100 leading-tight whitespace-nowrap">
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <Button
                    type="button"
                    onClick={() => {
                      const allCompleted = mergeCompletedCapsules(
                        getCompletedCapsules(),
                        userProfileRef.current?.completedCapsules
                      );
                      const alreadyDone = allCompleted.find(
                        (c) =>
                          c.date === todayDate &&
                          !c.isBonus &&
                          (c.language || c.expression?.lang || 'fr') === selectedLang
                      );
                      if (alreadyDone) {
                        setCompletedByLang((prev) => ({ ...prev, [selectedLang]: alreadyDone }));
                        setCapsulesByLang((prev) => ({ ...prev, [selectedLang]: null }));
                        return;
                      }
                      const replayCheck = isCapsuleAlreadyPlayed(currentCapsule, allCompleted);
                      if (replayCheck.hasCollision) {
                        toast({
                          title: isEn ? 'Refreshing capsule' : 'Nouvelle capsule en cours',
                          description: isEn
                            ? 'This topic was too close to one you already played. Generating a brand-new capsule!'
                            : 'Ce sujet était trop proche d’une capsule déjà jouée. Génération d’une capsule inédite !',
                        });
                        clearDraftCapsuleFromLocal(todayDate, selectedLang);
                        setCapsulesByLang((prev) => ({ ...prev, [selectedLang]: null }));
                        setCapsuleMetaByLang((prev) => ({ ...prev, [selectedLang]: null }));
                        setGenerationErrorByLang((prev) => ({ ...prev, [selectedLang]: null }));
                        return;
                      }
                      setIsTunnelOpen(true);
                    }}
                    className="w-full h-12 rounded-2xl font-bold text-sm gap-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-110 text-white shadow-lg shadow-blue-500/25 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    <span>
                      {isEn
                        ? 'Start English Capsule'
                        : 'Lancer la capsule Français'}
                    </span>
                  </Button>
                </div>
              </Card>
            </motion.div>
          ) : generationErrorByLang[selectedLang] ? (() => {
            const cooldownSec = Math.max(
              0,
              Math.ceil((aiCooldownUntilByLang[selectedLang] - nowTick) / 1000)
            );
            return (
              <Card className="p-8 rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-amber-500/30 shadow-xl text-center flex flex-col items-center justify-center space-y-4 min-h-[260px]">
                <Sparkles className="h-8 w-8 text-amber-500" />
                <div className="space-y-1 max-w-sm">
                  <h3 className="text-base font-headline font-bold text-slate-900 dark:text-white">
                    {isEn ? 'Preparing a new capsule' : 'Nouvelle capsule en préparation'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {cooldownSec > 0
                      ? isEn
                        ? `Short automatic pause (${cooldownSec}s) so we can generate a brand-new unseen capsule.`
                        : `Courte pause automatique (${cooldownSec}s) avant de lancer une capsule totalement inédite.`
                      : isEn
                        ? 'A fresh unseen capsule is ready to try again. Tap below to launch it.'
                        : 'Vous pouvez relancer la génération d’une capsule totalement inédite dès maintenant.'}
                  </p>
                </div>
                <Button
                  type="button"
                  disabled={cooldownSec > 0}
                  onClick={() => handleRetryCapsule(selectedLang)}
                  className={cn(
                    'rounded-2xl font-bold text-xs px-5 h-10 shadow-md transition-all',
                    cooldownSec > 0
                      ? 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed opacity-85'
                      : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 active:scale-[0.98] text-white cursor-pointer'
                  )}
                >
                  {cooldownSec > 0
                    ? isEn
                      ? `Retry in ${cooldownSec}s`
                      : `Réessayer dans ${cooldownSec}s`
                    : isEn
                      ? 'Retry fresh capsule'
                      : 'Réessayer une capsule inédite'}
                </Button>
              </Card>
            );
          })() : null}
        </div>
      )}

      {/* ── RÉSERVE DE LETTRES 5AMEM (en cours d'accumulation 0..6/7/8 capsules) ── */}
      {!reserveState.pendingReward && (
        <LetterReserveCard
          reserveState={reserveState}
          canAddToWatchlist={Boolean(user?.uid && user.uid !== 'guest')}
          capsuleTheme={(completedByLang[selectedLang] || currentCapsule)?.theme}
          todayLanguages={{ fr: Boolean(completedByLang.fr), en: Boolean(completedByLang.en) }}
          onAddToWatchlist={handleAddReserveToWatchlist}
          onReveal={attachRewardToCurrentCapsule}
          onCompleteCycle={handleCompleteReserveCycle}
        />
      )}

      {/* ── CARTE PROGRESSION CINÉMIND (en attente du prochain palier de 3 capsules) ── */}
      {!cineMindState.activeChallenge && !cineMindState.pendingTrigger && (
        <CineMindMysteryCard
          state={cineMindState}
          isGenerating={isGeneratingCineMind}
          todayLanguages={{ fr: Boolean(completedByLang.fr), en: Boolean(completedByLang.en) }}
          onSubmitAnswer={handleSubmitCineMindAnswer}
          onDismissChallenge={handleDismissCineMindChallenge}
        />
      )}

      {/* ── MODALE TUNNEL PRINCIPAL (FR ou EN) ── */}
      {isTunnelOpen && currentCapsule && (
        <div className="!m-0 !mt-0">
          <CapsuleTunnel
            capsule={currentCapsule}
            sessionVariants={sessionVariants}
            lastSchoolGrade={lastGradedForSelected?.schoolGrade || null}
            onComplete={handleCapsuleCompleted}
            onClose={() => setIsTunnelOpen(false)}
          />
        </div>
      )}

      {/* ── MODALE TUNNEL BONUS (SÉRIE X3) ── */}
      {isBonusTunnelOpen && bonusCapsule && (
        <div className="!m-0 !mt-0">
          <CapsuleTunnel
            capsule={bonusCapsule}
            isBonus
            sessionVariants={sessionVariants}
            lastSchoolGrade={lastGradedByLang[bonusCapsule.language || selectedLang]?.schoolGrade || null}
            onComplete={handleBonusCompleted}
            onClose={() => setIsBonusTunnelOpen(false)}
          />
        </div>
      )}

      {/* ── MODALE MON CARNET DE SAVOIRS ── */}
      <CarnetSavoirsModal
        isOpen={isCarnetOpen}
        onOpenChange={setIsCarnetOpen}
      />
      </div>
    </>
  );
}
