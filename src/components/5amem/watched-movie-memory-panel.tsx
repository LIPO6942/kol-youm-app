'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Calendar,
  MapPin,
  Film,
  Tv,
  Sparkles,
  Star,
  Plus,
  Check,
  Loader2,
  Compass,
  Ticket,
} from 'lucide-react';
import type {
  ExpressionLanguage,
  SimilarUnseenSuggestion,
  WatchedWorkMemory,
} from '@/lib/5amem/capsule-types';
import {
  collectTfarrejExcludedTitles,
  findWatchedWorkMemory,
  formatWatchedDateText,
  normalizeTfarrejTitleKey,
} from '@/lib/5amem/tfarrej-memory';
import { useAuth } from '@/hooks/use-auth';
import { normalizeWatchlistSourceKey } from '@/lib/firebase/firestore';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface WatchedMovieMemoryPanelProps {
  title: string;
  mediaType?: 'movie' | 'tv';
  language?: ExpressionLanguage;
  watchedMemory?: WatchedWorkMemory | null;
  initialSuggestion?: SimilarUnseenSuggestion | null;
  onSuggestionFound?: (suggestion: SimilarUnseenSuggestion) => void;
  onAddedToWatchlist?: (suggestion: SimilarUnseenSuggestion) => void;
  compact?: boolean;
}

export default function WatchedMovieMemoryPanel({
  title,
  mediaType,
  language = 'fr',
  watchedMemory: propMemory,
  initialSuggestion = null,
  onSuggestionFound,
  onAddedToWatchlist,
  compact = false,
}: WatchedMovieMemoryPanelProps) {
  const { user, userProfile, updateUserProfile } = useAuth();
  const isEn = language === 'en';

  const resolvedMemory = useMemo(() => {
    const lookedUp = findWatchedWorkMemory(userProfile, title, mediaType);
    if (propMemory && lookedUp) {
      return {
        ...lookedUp,
        ...propMemory,
        viewedAt: propMemory.viewedAt || lookedUp.viewedAt,
        addedAt: propMemory.addedAt || lookedUp.addedAt,
        watchedInCinema: propMemory.watchedInCinema || lookedUp.watchedInCinema,
        cinemaPlace: propMemory.cinemaPlace || lookedUp.cinemaPlace,
        country: propMemory.country || lookedUp.country,
        year: propMemory.year || lookedUp.year,
        rating: propMemory.rating || lookedUp.rating,
        genres: propMemory.genres?.length ? propMemory.genres : lookedUp.genres,
      };
    }
    return propMemory || lookedUp || null;
  }, [propMemory, userProfile, title, mediaType]);

  const effectiveType: 'movie' | 'tv' =
    resolvedMemory?.mediaType || mediaType || 'movie';
  const isTv = effectiveType === 'tv';

  const [suggestion, setSuggestion] = useState<SimilarUnseenSuggestion | null>(
    initialSuggestion
  );
  const [isLoadingSimilar, setIsLoadingSimilar] = useState(false);
  const [similarError, setSimilarError] = useState<string | null>(null);
  const [isAddingWatchlist, setIsAddingWatchlist] = useState(false);
  const [addedWatchlistLocal, setAddedWatchlistLocal] = useState(false);

  useEffect(() => {
    setSuggestion(initialSuggestion || null);
    setSimilarError(null);
    setAddedWatchlistLocal(Boolean(initialSuggestion?.addedToWatchlist));
  }, [title, initialSuggestion]);

  const dateInfo = useMemo(
    () => formatWatchedDateText(resolvedMemory, language),
    [resolvedMemory, language]
  );

  const alreadyInWatchlist = useMemo(() => {
    if (!suggestion) return false;
    if (suggestion.addedToWatchlist || addedWatchlistLocal) return true;
    const list =
      suggestion.mediaType === 'tv'
        ? userProfile?.seriesToWatch || []
        : userProfile?.moviesToWatch || [];
    const key = normalizeTfarrejTitleKey(suggestion.title);
    return list.some((t) => normalizeTfarrejTitleKey(t) === key);
  }, [suggestion, addedWatchlistLocal, userProfile?.moviesToWatch, userProfile?.seriesToWatch]);

  const canAddWatchlist = Boolean(user?.uid && user.uid !== 'guest');

  const handleFindSimilar = async () => {
    if (isLoadingSimilar || !title.trim()) return;
    setIsLoadingSimilar(true);
    setSimilarError(null);
    soundFX.playTileClick();

    try {
      const excludedTitles = collectTfarrejExcludedTitles(userProfile);
      const res = await fetch('/api/tmdb-similar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          mediaType: effectiveType,
          year: resolvedMemory?.year,
          country: resolvedMemory?.country,
          genres: resolvedMemory?.genres,
          excludedTitles,
        }),
      });
      const data = await res.json().catch(() => null);
      if (data?.success && data?.suggestion) {
        setSuggestion(data.suggestion);
        onSuggestionFound?.(data.suggestion);
        soundFX.playSuccess();
      } else {
        setSimilarError(
          isEn
            ? 'No unwatched similar title found right now.'
            : 'Aucun titre similaire non vu trouvé pour le moment.'
        );
      }
    } catch {
      setSimilarError(
        isEn
          ? 'Could not search for similar titles right now.'
          : 'Impossible de charger une suggestion similaire.'
      );
    } finally {
      setIsLoadingSimilar(false);
    }
  };

  const handleAddWatchlist = async () => {
    if (!suggestion || alreadyInWatchlist || isAddingWatchlist || !canAddWatchlist) return;
    setIsAddingWatchlist(true);
    try {
      const sourceKey = normalizeWatchlistSourceKey(suggestion.title);
      const watchlistSources = sourceKey ? { [sourceKey]: '5amem' } : undefined;
      if (suggestion.mediaType === 'tv') {
        await updateUserProfile({
          seriesToWatch: [suggestion.title],
          ...(watchlistSources ? { watchlistSources } : {}),
        });
      } else {
        await updateUserProfile({
          moviesToWatch: [suggestion.title],
          ...(watchlistSources ? { watchlistSources } : {}),
        });
      }
      const updatedSugg: SimilarUnseenSuggestion = {
        ...suggestion,
        addedToWatchlist: true,
      };
      setSuggestion(updatedSugg);
      setAddedWatchlistLocal(true);
      onAddedToWatchlist?.(updatedSugg);
      soundFX.playSuccess();
    } finally {
      setIsAddingWatchlist(false);
    }
  };

  if (!title.trim()) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-500/[0.08] via-white/75 to-sky-500/[0.07] dark:from-indigo-500/[0.12] dark:via-slate-900/70 dark:to-sky-500/[0.08] backdrop-blur-md space-y-2.5 text-left',
        compact ? 'p-3' : 'p-3.5'
      )}
    >
      {/* ── POINT 1 : CARTE SOUVENIR TFARREJ ─────────────────────────────── */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            <Ticket className="h-3.5 w-3.5" />
            <span>{isEn ? 'Tfarrej Memory' : 'Souvenir Tfarrej'}</span>
          </span>

          <div className="flex items-center gap-1.5 flex-wrap">
            {resolvedMemory?.year && (
              <Badge variant="outline" className="text-[10px] font-semibold px-2 py-0">
                {resolvedMemory.year}
              </Badge>
            )}
            {resolvedMemory?.country && (
              <Badge variant="outline" className="text-[10px] font-semibold px-2 py-0">
                {resolvedMemory.country}
              </Badge>
            )}
            {typeof resolvedMemory?.rating === 'number' && resolvedMemory.rating > 0 && (
              <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30 text-[10px] font-bold gap-0.5 px-1.5 py-0">
                <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                <span>{resolvedMemory.rating.toFixed(1)}</span>
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
            {isTv ? (
              <Tv className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            ) : (
              <Film className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            )}
            <span>« {resolvedMemory?.title || title} »</span>
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-700 dark:text-slate-200">
            <span className="inline-flex items-center gap-1 font-medium">
              <Calendar className="h-3 w-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>
                {dateInfo
                  ? dateInfo.label
                  : isEn
                    ? 'Marked as watched on Tfarrej'
                    : 'Déjà marqué comme vu sur Tfarrej'}
              </span>
            </span>

            {resolvedMemory?.watchedInCinema && (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-200">
                <MapPin className="h-3 w-3 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {resolvedMemory.cinemaPlace
                    ? isEn
                      ? `In cinema at ${resolvedMemory.cinemaPlace}`
                      : `En salle à ${resolvedMemory.cinemaPlace}`
                    : isEn
                      ? 'Watched in cinema'
                      : 'Vu au cinéma'}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── POINT 4 : PONT VERS UN TITRE SIMILAIRE NON VU ──────────────────── */}
      <div className="pt-2 border-t border-indigo-500/20 space-y-2">
        {!suggestion ? (
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              {isEn
                ? `Want something similar you haven’t watched yet?`
                : isTv
                  ? 'Envie d’une série similaire à découvrir ?'
                  : 'Envie d’un film similaire à découvrir ?'}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isLoadingSimilar}
              onClick={handleFindSimilar}
              className="h-8 rounded-xl text-[11px] font-bold gap-1.5 bg-white/85 dark:bg-white/10 border-indigo-500/35 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-500/15 cursor-pointer"
            >
              {isLoadingSimilar ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Compass className="h-3 w-3" />
              )}
              <span>
                {isLoadingSimilar
                  ? isEn
                    ? 'Searching...'
                    : 'Recherche...'
                  : isEn
                    ? isTv
                      ? 'Find a similar series'
                      : 'Find a similar movie'
                    : isTv
                      ? 'Voir une série similaire'
                      : 'Voir un film similaire'}
              </span>
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">
                <Sparkles className="h-3 w-3" />
                <span>
                  {isEn
                    ? suggestion.mediaType === 'tv'
                      ? 'Similar Series to Watch'
                      : 'Similar Movie to Watch'
                    : suggestion.mediaType === 'tv'
                      ? 'Série similaire non vue'
                      : 'Film similaire non vu'}
                </span>
              </span>
              {typeof suggestion.rating === 'number' && suggestion.rating > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                  <span>{suggestion.rating}/10</span>
                </span>
              )}
            </div>

            <div className="flex items-start gap-2.5">
              {suggestion.posterUrl && (
                <img
                  src={suggestion.posterUrl}
                  alt={suggestion.title}
                  className="w-12 aspect-[2/3] rounded-lg object-cover border border-white/60 shadow-xs shrink-0 bg-slate-200 dark:bg-slate-800"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs sm:text-sm font-headline font-black text-slate-900 dark:text-white leading-tight">
                  {suggestion.title}
                  {suggestion.year ? ` (${suggestion.year})` : ''}
                </p>
                {(suggestion.country || (suggestion.genres && suggestion.genres.length > 0)) && (
                  <p className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                    {[
                      ...(suggestion.genres || []).slice(0, 2),
                      suggestion.country,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                )}
                {suggestion.overview && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug line-clamp-2">
                    {suggestion.overview}
                  </p>
                )}
              </div>
            </div>

            {canAddWatchlist && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  disabled={alreadyInWatchlist || isAddingWatchlist}
                  onClick={handleAddWatchlist}
                  className={cn(
                    'h-8 rounded-xl text-[11px] font-bold gap-1.5 cursor-pointer',
                    alreadyInWatchlist
                      ? 'bg-emerald-600 text-white'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  )}
                >
                  {isAddingWatchlist ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : alreadyInWatchlist ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Plus className="h-3 w-3" />
                  )}
                  <span>
                    {alreadyInWatchlist
                      ? isEn
                        ? 'Added to Watchlist'
                        : 'Ajouté à « À voir »'
                      : isEn
                        ? 'Add to Tfarrej Watchlist'
                        : 'Ajouter à « À voir » Tfarrej'}
                  </span>
                </Button>
              </div>
            )}
          </div>
        )}

        {similarError && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
            {similarError}
          </p>
        )}
      </div>
    </motion.div>
  );
}
