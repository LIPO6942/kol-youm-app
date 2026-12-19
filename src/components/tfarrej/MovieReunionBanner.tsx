'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clapperboard,
  Users,
  Music,
  PenTool,
  Layers,
  Globe,
  X,
  Sparkles,
  Loader2,
  Database,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/use-auth';
import {
  type MovieReunionResult,
  type MovieReunionRole,
} from '@/lib/tfarrej/movie-reunion-utils';
import {
  backfillMissingCreditsBatch,
  checkMovieReunionsAfterSeen,
  loadIndexedCreditsForSeenItems,
} from '@/lib/tfarrej/movie-credits-client';
import { cn } from '@/lib/utils';

const ROLE_UI: Record<
  MovieReunionRole,
  { icon: typeof Clapperboard; badgeClass: string }
> = {
  director: {
    icon: Clapperboard,
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  },
  actor: {
    icon: Users,
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/35',
  },
  writer: {
    icon: PenTool,
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
  },
  composer: {
    icon: Music,
    badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/35',
  },
  saga: {
    icon: Layers,
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  },
  country: {
    icon: Globe,
    badgeClass: 'bg-slate-500/15 text-slate-200 border-slate-400/35',
  },
};

export function MovieReunionBanner() {
  const { userProfile } = useAuth();
  const [result, setResult] = useState<MovieReunionResult | null>(null);
  const [isBackfilling, setIsBackfilling] = useState(false);
  const [backfillFeedback, setBackfillFeedback] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleReunion = (e: Event) => {
      const detail = (e as CustomEvent<MovieReunionResult>).detail;
      if (!detail || !Array.isArray(detail.matches) || detail.matches.length === 0) return;
      setBackfillFeedback(null);
      setResult(detail);
    };
    window.addEventListener('kolyoum_movie_reunion', handleReunion);
    return () => {
      window.removeEventListener('kolyoum_movie_reunion', handleReunion);
    };
  }, []);

  useEffect(() => {
    if (!result || isPaused || isBackfilling) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setResult(null);
    }, 20000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [result, isPaused, isBackfilling]);

  const handleBackfillBatch = useCallback(async () => {
    if (!result || isBackfilling) return;
    const seenItems =
      result.mediaType === 'tv'
        ? userProfile?.seenSeriesData || []
        : userProfile?.seenMoviesData || [];
    if (seenItems.length === 0) return;

    setIsBackfilling(true);
    setBackfillFeedback(null);
    try {
      const { missingItems } = await loadIndexedCreditsForSeenItems(result.mediaType, seenItems);
      if (missingItems.length === 0) {
        setBackfillFeedback('Tout votre historique est déjà indexé.');
        setResult((prev) =>
          prev
            ? {
                ...prev,
                indexedHistoryCount: prev.totalHistoryCount,
                missingHistoryCount: 0,
              }
            : null
        );
        return;
      }

      const batchRes = await backfillMissingCreditsBatch(result.mediaType, missingItems, 10);
      const addedCount = batchRes.fetched + batchRes.skipped;
      setBackfillFeedback(
        addedCount > 0
          ? `+${batchRes.fetched} ${result.mediaType === 'tv' ? 'série' : 'film'}${batchRes.fetched > 1 ? 's' : ''} indexé${batchRes.fetched > 1 ? 's' : ''}`
          : 'Aucun nouveau crédit trouvé sur ce lot.'
      );

      // Recalculer uniquement en lecture seule pour enrichir instantanément la carte ouverte
      await checkMovieReunionsAfterSeen({
        title: result.addedTitle,
        type: result.mediaType,
        seenItems,
      });
    } finally {
      setIsBackfilling(false);
    }
  }, [result, isBackfilling, userProfile?.seenMoviesData, userProfile?.seenSeriesData]);

  return (
    <AnimatePresence>
      {result && (
        <motion.div
          key={result.checkedAt}
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.97 }}
          transition={{ duration: 0.22 }}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-6 sm:w-[380px] z-[170] pointer-events-auto"
        >
          <div className="rounded-2xl border border-amber-400/35 bg-slate-950/92 text-slate-100 backdrop-blur-2xl shadow-[0_18px_50px_rgba(0,0,0,0.55)] overflow-hidden">
            {/* En-tête */}
            <div className="px-4 py-3 bg-gradient-to-r from-amber-500/15 via-indigo-500/15 to-transparent border-b border-white/10 flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>Retrouvailles ciné</span>
                </p>
                <p className="text-xs sm:text-sm font-bold text-white truncate">
                  {result.addedTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResult(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                aria-label="Fermer les retrouvailles"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Liste des retrouvailles */}
            <div className="p-3.5 space-y-2 max-h-[45vh] overflow-y-auto">
              {result.matches.map((match, idx) => {
                const ui = ROLE_UI[match.role] || ROLE_UI.country;
                const Icon = ui.icon;
                return (
                  <div
                    key={`${match.role}_${match.personName}_${idx}`}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]"
                  >
                    <div
                      className={cn(
                        'w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5',
                        ui.badgeClass
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge
                          variant="outline"
                          className={cn('text-[9px] font-bold px-1.5 py-0 border', ui.badgeClass)}
                        >
                          {match.label}
                        </Badge>
                        <span className="text-xs font-bold text-white truncate">
                          {match.personName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        {match.isEarlierThanTarget ? 'Dernier vu' : 'Autre vu'} :{' '}
                        <span className="font-semibold text-white">« {match.previousTitle} »</span>{' '}
                        <span className="text-slate-400">({match.previousDateLabel})</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pied de carte : couverture de l'index partagé + rattrapage doux sur demande */}
            <div className="px-3.5 py-2.5 border-t border-white/10 bg-white/[0.02] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400 min-w-0">
                <Database className="h-3 w-3 text-slate-400 shrink-0" />
                <span className="truncate">
                  {backfillFeedback ||
                    `${result.indexedHistoryCount}/${result.totalHistoryCount} ${result.mediaType === 'tv' ? 'séries' : 'films'} indexés`}
                </span>
              </div>

              {result.missingHistoryCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBackfilling}
                  onClick={handleBackfillBatch}
                  className="h-7 px-2.5 rounded-lg text-[10px] font-bold bg-white/5 border-white/15 text-amber-200 hover:bg-white/10 hover:text-amber-100 gap-1 shrink-0"
                >
                  {isBackfilling ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Indexation…</span>
                    </>
                  ) : (
                    <span>
                      Indexer {Math.min(10, result.missingHistoryCount)} anciens
                    </span>
                  )}
                </Button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
