'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Clapperboard,
  Film,
  Tv,
  Sparkles,
  Quote,
  CheckCircle2,
  XCircle,
  Trophy,
  History,
  User,
  ArrowRight,
  Loader2,
  ExternalLink,
  Lightbulb,
} from 'lucide-react';
import type {
  CineMindChallenge,
  CineMindState,
  SimilarUnseenSuggestion,
} from '@/lib/5amem/capsule-types';
import {
  CINEMIND_CYCLE_SIZE,
  computeAdaptiveDifficulty,
  getDifficultyMeta,
} from '@/lib/5amem/cinemind-challenge';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';
import WatchedMovieMemoryPanel from './watched-movie-memory-panel';
import ModalFrostFrame from './modal-frost-frame';
import { useAuth } from '@/hooks/use-auth';
import { findWatchedWorkMemory } from '@/lib/5amem/tfarrej-memory';

interface CineMindMysteryCardProps {
  state: CineMindState;
  isGenerating?: boolean;
  todayLanguages?: { fr: boolean; en: boolean };
  onSubmitAnswer: (optionId: string) => void;
  onDismissChallenge: () => void;
  onRetryGenerate?: () => void;
  onSaveSimilarSuggestion?: (challengeId: string, suggestion: SimilarUnseenSuggestion) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export default function CineMindMysteryCard({
  state,
  isGenerating = false,
  todayLanguages,
  onSubmitAnswer,
  onDismissChallenge,
  onRetryGenerate,
  onSaveSimilarSuggestion,
}: CineMindMysteryCardProps) {
  const { userProfile } = useAuth();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const challenge: CineMindChallenge | null = state.activeChallenge;
  const capsulesProgress = Math.min(state.capsulesInCycle % CINEMIND_CYCLE_SIZE, CINEMIND_CYCLE_SIZE);
  const remainingCapsules = Math.max(1, CINEMIND_CYCLE_SIZE - capsulesProgress);
  const nextDifficulty = computeAdaptiveDifficulty(state);
  const nextDiffMeta = getDifficultyMeta(nextDifficulty);

  const handleOptionSelect = (optionId: string) => {
    if (!challenge || challenge.answeredAt || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (optionId === challenge.correctOptionId) {
        soundFX.playSuccess();
      } else {
        soundFX.playError();
      }
      onSubmitAnswer(optionId);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Mode 1 : Déclenché et en cours de chargement ─────────────────────────────
  if (!challenge && state.pendingTrigger) {
    return (
      <div className="max-w-xl mx-auto">
        <Card className="rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-violet-500/30 p-5 shadow-[0_12px_40px_rgba(124,58,237,0.12)] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-white shadow-md shadow-violet-500/25">
                <Clapperboard className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-xs font-black tracking-tight text-slate-900 dark:text-white uppercase">
                  CINEMIND — L&apos;expression mystère
                </p>
                <p className="text-[11px] text-violet-700 dark:text-violet-300 font-semibold">
                  Défi n°{state.pendingTrigger.cycleNumber} débloqué !
                </p>
              </div>
            </div>
            <Badge className="bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30 text-[10px] font-bold">
              3/3 capsules
            </Badge>
          </div>

          <div className="flex items-center justify-center gap-3 py-5 text-xs text-slate-600 dark:text-slate-300 font-medium">
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-violet-600 dark:text-violet-400" />
                <span>Sélection d&apos;une œuvre vérifiée depuis votre historique Tfarrej…</span>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 text-center">
                <span>Votre défi CinéMind est prêt à être chargé.</span>
                {onRetryGenerate && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={onRetryGenerate}
                    className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                    Ouvrir le défi
                  </Button>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>
    );
  }

  // ── Mode 2 : Défi actif (question ou révélation persistée) ───────────────────
  if (challenge) {
    const isAnswered = Boolean(challenge.answeredAt);
    const diffMeta = getDifficultyMeta(challenge.difficulty);
    const MediaIcon = challenge.answerMediaType === 'tv' ? Tv : Film;
    const matchedWatchedMemory =
      challenge.watchedMemory ||
      findWatchedWorkMemory(userProfile, challenge.answerTitle, challenge.answerMediaType);
    const showWatchedPanel = Boolean(challenge.isFromWatchedHistory || matchedWatchedMemory);

    return (
      <>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="max-w-xl mx-auto"
        >
          <Card className="rounded-3xl bg-white/80 dark:bg-slate-900/70 backdrop-blur-2xl border border-violet-500/30 shadow-[0_14px_44px_rgba(124,58,237,0.14)] overflow-hidden">
            {/* Bandeau supérieur CinéMind */}
            <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-violet-600/12 via-fuchsia-500/10 to-amber-500/10 border-b border-violet-500/20 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-white shadow-sm shrink-0">
                  <Clapperboard className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-black tracking-tight text-slate-900 dark:text-white uppercase truncate">
                    CINEMIND — L&apos;expression mystère
                  </h3>
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 font-medium">
                    Défi n°{challenge.cycleNumber} •{' '}
                    {challenge.isFromWatchedHistory ? 'Historique Tfarrej' : 'Sélection Ciné'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {challenge.showMediaTypeHint ? (
                  <Badge
                    variant="outline"
                    className="text-[10px] font-bold bg-white/75 dark:bg-slate-800/75 border-violet-500/30 text-violet-700 dark:text-violet-300 gap-1"
                  >
                    <MediaIcon className="h-3 w-3" />
                    <span>{challenge.answerMediaType === 'tv' ? 'Série' : 'Film'}</span>
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="text-[10px] font-bold bg-white/75 dark:bg-slate-800/75 border-slate-300/70 dark:border-white/15 text-slate-700 dark:text-slate-200"
                  >
                    Film ou Série
                  </Badge>
                )}

                <Badge variant="outline" className={cn('text-[10px] font-bold', diffMeta.badgeClass)}>
                  {diffMeta.label} • +{challenge.pointsValue} pts
                </Badge>

                {state.history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white cursor-pointer"
                  >
                    <History className="h-3 w-3" />
                    <span>{state.totalPoints} pts</span>
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Expression authentique OU Indice alternatif métadonnées */}
              <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/10 p-4 space-y-2 relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                    {challenge.mode === 'quote' ? (
                      <>
                        <Quote className="h-3.5 w-3.5" />
                        <span>Expression authentique</span>
                      </>
                    ) : (
                      <>
                        <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                        <span>Indice original (métadonnées vérifiées)</span>
                      </>
                    )}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {challenge.sourceLabel}
                  </span>
                </div>

                <p
                  className={cn(
                    'text-sm sm:text-base font-semibold leading-relaxed text-slate-900 dark:text-white',
                    challenge.mode === 'quote' && 'font-serif italic text-base sm:text-lg'
                  )}
                >
                  {challenge.mode === 'quote' ? `« ${challenge.promptText} »` : challenge.promptText}
                </p>
              </div>

              {/* 4 propositions */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Quelle œuvre correspond ?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {challenge.options.map((opt, idx) => {
                    const isSelected = challenge.selectedOptionId === opt.id;
                    const isCorrectOpt = opt.id === challenge.correctOptionId;

                    let cardStyle =
                      'bg-white/80 dark:bg-slate-800/70 border-slate-200/90 dark:border-white/15 hover:border-violet-500/50 hover:bg-violet-50/60 dark:hover:bg-violet-950/30 text-slate-900 dark:text-white';

                    if (isAnswered) {
                      if (isCorrectOpt) {
                        cardStyle =
                          'bg-emerald-500/15 border-emerald-500/50 text-emerald-900 dark:text-emerald-100 shadow-sm';
                      } else if (isSelected && !isCorrectOpt) {
                        cardStyle =
                          'bg-rose-500/15 border-rose-500/50 text-rose-900 dark:text-rose-100';
                      } else {
                        cardStyle =
                          'bg-slate-100/60 dark:bg-slate-900/40 border-slate-200/50 dark:border-white/5 text-slate-400 dark:text-slate-500 opacity-75';
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isAnswered || isSubmitting}
                        onClick={() => handleOptionSelect(opt.id)}
                        className={cn(
                          'text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-2.5 cursor-pointer disabled:cursor-default',
                          cardStyle
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={cn(
                              'w-6 h-6 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 border',
                              isAnswered && isCorrectOpt
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : isAnswered && isSelected
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20'
                            )}
                          >
                            {OPTION_LETTERS[idx] || idx + 1}
                          </span>
                          <span className="text-xs sm:text-sm font-bold leading-snug line-clamp-2">
                            {opt.title}
                          </span>
                        </div>

                        {isAnswered && isCorrectOpt && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        {isAnswered && isSelected && !isCorrectOpt && (
                          <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Révélation complète après réponse */}
              {isAnswered && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-2 space-y-3 border-t border-slate-200/70 dark:border-white/10"
                >
                  <div
                    className={cn(
                      'px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 flex-wrap',
                      challenge.isCorrect
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                        : 'bg-amber-500/12 border-amber-500/30 text-amber-900 dark:text-amber-200'
                    )}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <Trophy className="h-4 w-4 shrink-0" />
                      <span>
                        {challenge.isCorrect
                          ? 'Bonne réponse !'
                          : `Bonne réponse : ${challenge.answerTitle}`}
                      </span>
                    </div>
                    <Badge
                      className={cn(
                        'font-black text-[11px]',
                        challenge.isCorrect
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 text-white dark:bg-white/15'
                      )}
                    >
                      +{challenge.pointsEarned || 0} pt{(challenge.pointsEarned || 0) > 1 ? 's' : ''} • Total : {state.totalPoints} pts
                    </Badge>
                  </div>

                  {/* Affiche + œuvre + personnage vérifié + contexte sans spoiler */}
                  <div className="flex gap-3.5 items-start rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10 p-3.5">
                    {challenge.posterUrl ? (
                      <img
                        src={challenge.posterUrl}
                        alt={challenge.answerTitle}
                        className="w-20 sm:w-24 aspect-[2/3] rounded-xl object-cover shadow-md border border-white/25 shrink-0 bg-slate-200 dark:bg-slate-800"
                      />
                    ) : (
                      <div className="w-20 sm:w-24 aspect-[2/3] rounded-xl bg-gradient-to-br from-violet-600/25 to-indigo-600/25 border border-violet-500/30 flex items-center justify-center shrink-0">
                        <MediaIcon className="h-7 w-7 text-violet-600 dark:text-violet-300" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge
                          variant="outline"
                          className="text-[10px] font-bold bg-violet-500/10 border-violet-500/25 text-violet-700 dark:text-violet-300 gap-1"
                        >
                          <MediaIcon className="h-3 w-3" />
                          <span>{challenge.answerMediaType === 'tv' ? 'Série' : 'Film'}</span>
                        </Badge>
                        {challenge.answerYear && (
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {challenge.answerYear}
                          </span>
                        )}
                      </div>

                      <h4 className="text-base sm:text-lg font-headline font-black text-slate-900 dark:text-white leading-tight">
                        {challenge.answerTitle}
                      </h4>

                      {challenge.character && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px] font-bold">
                          <User className="h-3 w-3" />
                          <span>Personnage vérifié : {challenge.character}</span>
                        </div>
                      )}

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {challenge.context}
                      </p>

                      {challenge.sourceUrl && (
                        <a
                          href={challenge.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-700 dark:text-violet-300 hover:underline pt-0.5"
                        >
                          <span>Source : {challenge.sourceLabel}</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Souvenir Tfarrej (date de visionnage) + film/série similaire non vu */}
                  {showWatchedPanel && (
                    <WatchedMovieMemoryPanel
                      title={challenge.answerTitle}
                      mediaType={challenge.answerMediaType}
                      language="fr"
                      watchedMemory={matchedWatchedMemory}
                      initialSuggestion={challenge.similarSuggestion || null}
                      onSuggestionFound={(sugg) =>
                        onSaveSimilarSuggestion?.(challenge.id, sugg)
                      }
                      onAddedToWatchlist={(sugg) =>
                        onSaveSimilarSuggestion?.(challenge.id, sugg)
                      }
                      compact
                    />
                  )}

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      Prochain défi dans {remainingCapsules} capsule{remainingCapsules > 1 ? 's' : ''}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={onDismissChallenge}
                      className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white font-bold text-xs gap-1.5"
                    >
                      <span>Continuer</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </motion.div>
              )}
            </div>
          </Card>
        </motion.div>
        <CineMindHistoryModal
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          state={state}
        />
      </>
    );
  }

  // ── Mode 3 : Carte compacte de progression (0..2 / 3 capsules complétées) ───
  return (
    <>
      <div className="max-w-xl mx-auto">
        <Card className="rounded-2xl bg-white/65 dark:bg-slate-900/55 backdrop-blur-xl border border-white/80 dark:border-white/10 px-4 py-3 space-y-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center text-violet-700 dark:text-violet-300 shrink-0">
                <Clapperboard className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black text-slate-900 dark:text-white leading-none truncate">
                  CINEMIND — L&apos;expression mystère
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {remainingCapsules} capsule{remainingCapsules > 1 ? 's' : ''} restante
                  {remainingCapsules > 1 ? 's' : ''} avant le prochain défi
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Badge
                variant="outline"
                className="text-[10px] font-bold bg-violet-500/10 border-violet-500/30 text-violet-800 dark:text-violet-200 px-2.5 py-0.5"
              >
                {capsulesProgress} / {CINEMIND_CYCLE_SIZE} capsules
              </Badge>

              {state.history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/10 border border-slate-200/80 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white cursor-pointer"
                  title="Historique CinéMind"
                >
                  <Trophy className="h-3 w-3 text-amber-500" />
                  <span>{state.totalPoints} pts</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: CINEMIND_CYCLE_SIZE }).map((_, idx) => (
              <div
                key={idx}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300',
                  idx < capsulesProgress
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-500'
                    : 'bg-slate-200/80 dark:bg-white/10'
                )}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
            <span>
              {todayLanguages && (todayLanguages.fr !== todayLanguages.en)
                ? todayLanguages.fr
                  ? 'Aujourd’hui : FR ✓ • Termine English pour +1 capsule'
                  : 'Aujourd’hui : EN ✓ • Termine Français pour +1 capsule'
                : '1 capsule = Français + English complétés'}
            </span>
            <span className="font-semibold text-violet-700 dark:text-violet-300 shrink-0">
              {nextDiffMeta.label} (+{nextDiffMeta.points} pts)
            </span>
          </div>
        </Card>
      </div>

      <CineMindHistoryModal
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        state={state}
      />
    </>
  );
}

function CineMindHistoryModal({
  open,
  onOpenChange,
  state,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  state: CineMindState;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1.25rem)] max-w-[calc(100vw-1.25rem)] sm:max-w-lg rounded-[2rem] p-0 gap-0 overflow-hidden max-h-[85dvh] flex flex-col">
        <ModalFrostFrame variant="dialog" />
        <div className="p-5 bg-gradient-to-br from-violet-700 via-indigo-700 to-fuchsia-700 text-white shrink-0">
          <DialogHeader className="text-left space-y-1 pr-6">
            <DialogTitle className="text-lg sm:text-xl font-headline font-black uppercase tracking-tight text-white flex items-center gap-2">
              <Clapperboard className="h-5 w-5" />
              <span>Historique CinéMind</span>
            </DialogTitle>
            <DialogDescription className="text-white/85 text-xs">
              {state.totalPoints} points gagnés • {state.totalCorrect}/{state.totalAnswered} défi
              {state.totalAnswered > 1 ? 's' : ''} réussi{state.totalCorrect > 1 ? 's' : ''}
            </DialogDescription>
          </DialogHeader>
        </div>

        <ScrollArea className="flex-1 min-h-0 p-4 sm:p-5">
          <div className="space-y-3">
            {state.history.map((item) => (
              <div
                key={item.id}
                className="flex gap-3 p-3 rounded-2xl border border-border/70 bg-muted/25 items-start"
              >
                {item.posterUrl ? (
                  <img
                    src={item.posterUrl}
                    alt={item.answerTitle}
                    className="w-12 aspect-[2/3] rounded-lg object-cover shrink-0 bg-muted"
                  />
                ) : (
                  <div className="w-12 aspect-[2/3] rounded-lg bg-violet-500/15 flex items-center justify-center shrink-0">
                    {item.answerMediaType === 'tv' ? (
                      <Tv className="h-5 w-5 text-violet-500" />
                    ) : (
                      <Film className="h-5 w-5 text-violet-500" />
                    )}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="font-bold text-sm text-foreground truncate">
                      {item.answerTitle}
                      {item.answerYear ? ` (${item.answerYear})` : ''}
                    </p>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] font-bold',
                        item.isCorrect
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                      )}
                    >
                      {item.isCorrect ? `+${item.pointsEarned} pts` : 'Manqué'}
                    </Badge>
                  </div>

                  <p className="text-xs italic text-foreground/85 leading-snug">
                    {item.mode === 'quote' ? `« ${item.promptText} »` : item.promptText}
                  </p>

                  {item.character && (
                    <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      Personnage : {item.character}
                    </p>
                  )}

                  <p className="text-[10px] text-muted-foreground">{item.sourceLabel}</p>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
