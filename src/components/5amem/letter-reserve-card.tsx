'use client';

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sparkles,
  Film,
  Tv,
  Clapperboard,
  UtensilsCrossed,
  User,
  Star,
  Plus,
  Check,
  RotateCcw,
  Eye,
  ExternalLink,
  ArrowRight,
  Layers,
  Lightbulb,
  Compass,
} from 'lucide-react';
import type {
  LetterReserveState,
  ReserveChallengeKind,
  UnlockedReserveReward,
} from '@/lib/5amem/capsule-types';
import {
  consumeWordLettersFromBank,
  normalizeReserveWord,
  MAX_LETTER_BANK_SIZE,
} from '@/lib/5amem/letter-reserve';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface LetterReserveCardProps {
  reserveState: LetterReserveState;
  canAddToWatchlist: boolean;
  capsuleTheme?: string;
  todayLanguages?: { fr: boolean; en: boolean };
  onAddToWatchlist: (title: string, workKind?: 'movie' | 'series') => Promise<void>;
  onReveal?: (reward: UnlockedReserveReward) => void;
  onCompleteCycle: (options: { assembledByUser: boolean; addedToWatchlist: boolean }) => void | Promise<void>;
}

interface MiniTile {
  id: string;
  letter: string;
}

const KIND_META: Record<
  ReserveChallengeKind,
  {
    badgeLabel: string;
    nextTypeLabel: string;
    promptTitle: string;
    icon: typeof Film;
    iconColor: string;
  }
> = {
  movie: {
    badgeLabel: 'Défi Ciné Tfarrej',
    nextTypeLabel: 'Film surprise Tfarrej',
    promptTitle: 'Assemblez le film caché dans vos lettres !',
    icon: Film,
    iconColor: 'text-indigo-500',
  },
  series: {
    badgeLabel: 'Défi Série Tfarrej',
    nextTypeLabel: 'Série surprise Tfarrej',
    promptTitle: 'Assemblez la série cachée dans vos lettres !',
    icon: Tv,
    iconColor: 'text-sky-500',
  },
  documentary: {
    badgeLabel: 'Défi Documentaire',
    nextTypeLabel: 'Docu surprise Tfarrej',
    promptTitle: 'Assemblez le documentaire caché dans vos lettres !',
    icon: Clapperboard,
    iconColor: 'text-emerald-600',
  },
  dish: {
    badgeLabel: 'Défi Saveurs du Monde',
    nextTypeLabel: 'Plat du monde surprise',
    promptTitle: 'Assemblez le plat caché dans vos lettres !',
    icon: UtensilsCrossed,
    iconColor: 'text-amber-600',
  },
  actor: {
    badgeLabel: 'Défi Star du 7e Art',
    nextTypeLabel: 'Acteur / Actrice Tfarrej',
    promptTitle: 'Assemblez le nom de l’acteur / actrice caché !',
    icon: User,
    iconColor: 'text-violet-600',
  },
};

function buildFallbackHints(pending: UnlockedReserveReward): string[] {
  const words = pending.title.split(/\s+/).filter(Boolean);
  const pattern = words
    .map((w) => {
      const clean = normalizeReserveWord(w);
      return clean ? `${clean.charAt(0)}${' _'.repeat(Math.max(0, clean.length - 1))}` : '';
    })
    .filter(Boolean)
    .join('  •  ');

  const h1 =
    pending.kind === 'dish'
      ? `Spécialité : ${pending.countryOrOrigin || pending.country || 'gastronomie du monde'}.`
      : `${pending.subtitle || KIND_META[pending.kind].badgeLabel}${pending.country ? ` • Pays : ${pending.country}` : ''}.`;
  const h2 = pending.description || 'Une pépite saluée par les passionnés, à découvrir absolument.';
  const h3 = `Initiale${words.length > 1 ? 's' : ''} et silhouette : ${pattern}`;
  return [h1, h2, h3];
}

export default function LetterReserveCard({
  reserveState,
  canAddToWatchlist,
  capsuleTheme,
  todayLanguages,
  onAddToWatchlist,
  onReveal,
  onCompleteCycle,
}: LetterReserveCardProps) {
  const pending: UnlockedReserveReward | null = reserveState.pendingReward;
  const targetCapsules = reserveState.currentTarget?.requiredCapsules || 7;
  const progressCount = Math.min(reserveState.capsulesInCycle, targetCapsules);

  const [revealed, setRevealed] = useState(false);
  const [assembledByUser, setAssembledByUser] = useState(false);
  const [revealedHintCount, setRevealedHintCount] = useState(0);
  const [addedToWatchlist, setAddedToWatchlist] = useState(false);
  const [isAddingWatchlist, setIsAddingWatchlist] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [shakeWrong, setShakeWrong] = useState(false);
  const lastPendingIdRef = useRef<string | null>(null);
  const letterBankRef = useRef<string[]>(reserveState.letterBank);
  letterBankRef.current = reserveState.letterBank;

  const targetNormalized = pending?.normalizedWord || '';

  const buildTilesForPending = useCallback((normalizedTarget: string, rewardId: string): MiniTile[] => {
    if (!normalizedTarget || !rewardId) return [];
    const targetChars = normalizedTarget.split('');
    const leftover = consumeWordLettersFromBank(normalizedTarget, letterBankRef.current).slice(0, 2);
    const pool = [...targetChars, ...leftover];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.map((letter, idx) => ({
      id: `reserve_tile_${rewardId}_${idx}`,
      letter,
    }));
  }, []);

  const [initialTiles, setInitialTiles] = useState<MiniTile[]>([]);
  const [availableTiles, setAvailableTiles] = useState<MiniTile[]>([]);
  const [placedSlots, setPlacedSlots] = useState<Array<MiniTile | null>>([]);

  // Ne réinitialiser l'étape que lorsqu'une NOUVELLE récompense (pending.id distinct) arrive,
  // jamais lorsque addedToWatchlist ou letterBank se met à jour en arrière-plan.
  useEffect(() => {
    const nextId = pending?.id || null;
    if (nextId === lastPendingIdRef.current) return;
    lastPendingIdRef.current = nextId;

    const freshTiles = nextId ? buildTilesForPending(targetNormalized, nextId) : [];
    setRevealed(false);
    setAssembledByUser(false);
    setRevealedHintCount(0);
    setIsFinalizing(false);
    setAddedToWatchlist(Boolean(pending?.addedToWatchlist));
    setInitialTiles(freshTiles);
    setAvailableTiles(freshTiles);
    setPlacedSlots(new Array(targetNormalized.length).fill(null));
  }, [pending?.id, pending?.addedToWatchlist, targetNormalized, buildTilesForPending]);

  useEffect(() => {
    if (pending?.addedToWatchlist) {
      setAddedToWatchlist(true);
    }
  }, [pending?.addedToWatchlist]);

  const wordGroups = useMemo(() => {
    if (!pending) return [];
    const words = pending.title.split(/\s+/).filter(Boolean);
    const groups: Array<{ label: string; indices: number[] }> = [];
    let cursor = 0;
    for (const w of words) {
      const len = normalizeReserveWord(w).length;
      if (len === 0) continue;
      const indices: number[] = [];
      for (let i = 0; i < len; i++) {
        indices.push(cursor++);
      }
      groups.push({ label: w, indices });
    }
    return groups;
  }, [pending]);

  const progressiveHints = useMemo(() => {
    if (!pending) return [];
    const fallback = buildFallbackHints(pending);
    if (Array.isArray(pending.hints) && pending.hints.length >= 3) {
      return pending.hints.slice(0, 3);
    }
    return fallback;
  }, [pending]);

  // Au 3e indice, surligne en vert les tuiles exactes nécessaires dans la réserve
  const highlightedTileIds = useMemo(() => {
    if (!pending || revealed || revealedHintCount < 3) return new Set<string>();
    const neededCounts: Record<string, number> = {};
    for (const ch of targetNormalized) {
      neededCounts[ch] = (neededCounts[ch] || 0) + 1;
    }
    const ids = new Set<string>();
    placedSlots.forEach((slot) => {
      if (slot && (neededCounts[slot.letter] || 0) > 0) {
        neededCounts[slot.letter] -= 1;
        ids.add(slot.id);
      }
    });
    availableTiles.forEach((tile) => {
      if ((neededCounts[tile.letter] || 0) > 0) {
        neededCounts[tile.letter] -= 1;
        ids.add(tile.id);
      }
    });
    return ids;
  }, [pending, revealed, revealedHintCount, targetNormalized, placedSlots, availableTiles]);

  const triggerReveal = useCallback(
    (byUser: boolean) => {
      if (!pending || revealed) return;
      setAssembledByUser(byUser);
      setRevealed(true);
      onReveal?.(pending);
    },
    [pending, revealed, onReveal]
  );

  useEffect(() => {
    if (!pending || revealed || placedSlots.length === 0) return;
    if (!placedSlots.every((s) => s !== null)) return;

    const currentGuess = placedSlots.map((s) => s?.letter || '').join('');
    if (currentGuess === targetNormalized) {
      soundFX.playSuccess();
      triggerReveal(true);
    } else {
      soundFX.playError();
      setShakeWrong(true);
      setTimeout(() => setShakeWrong(false), 450);
    }
  }, [placedSlots, pending, revealed, targetNormalized, triggerReveal]);

  const handlePickTile = (tile: MiniTile) => {
    if (revealed) return;
    const emptyIdx = placedSlots.findIndex((s) => s === null);
    if (emptyIdx === -1) return;
    soundFX.playTileClick();
    const nextSlots = [...placedSlots];
    nextSlots[emptyIdx] = tile;
    setPlacedSlots(nextSlots);
    setAvailableTiles((prev) => prev.filter((t) => t.id !== tile.id));
  };

  const handleRemoveSlot = (idx: number) => {
    if (revealed) return;
    const tile = placedSlots[idx];
    if (!tile) return;
    soundFX.playTileRemove();
    const nextSlots = [...placedSlots];
    nextSlots[idx] = null;
    setPlacedSlots(nextSlots);
    setAvailableTiles((prev) => [...prev, tile]);
  };

  const handleResetAssembly = () => {
    setAvailableTiles(initialTiles);
    setPlacedSlots(new Array(targetNormalized.length).fill(null));
  };

  const handleShowNextHint = () => {
    if (revealedHintCount >= 3) return;
    soundFX.playTileClick();
    setRevealedHintCount((prev) => Math.min(3, prev + 1));
  };

  const watchlistTargetTitle =
    pending?.kind === 'actor' ? pending.recommendedWorkTitle || '' : pending?.title || '';
  const watchlistTargetKind: 'movie' | 'series' =
    pending?.kind === 'actor'
      ? pending.recommendedWorkKind || 'movie'
      : pending?.kind === 'series'
        ? 'series'
        : 'movie';

  const handleWatchlistClick = async () => {
    if (!pending || !watchlistTargetTitle || addedToWatchlist || isAddingWatchlist) return;
    setIsAddingWatchlist(true);
    try {
      await onAddToWatchlist(watchlistTargetTitle, watchlistTargetKind);
      setAddedToWatchlist(true);
      soundFX.playSuccess();
    } finally {
      setIsAddingWatchlist(false);
    }
  };

  const handleFinalizeStep = async () => {
    if (isFinalizing) return;
    setIsFinalizing(true);
    soundFX.playSuccess();
    try {
      await Promise.resolve(
        onCompleteCycle({
          assembledByUser,
          addedToWatchlist,
        })
      );
    } finally {
      setIsFinalizing(false);
    }
  };

  if (pending) {
    const meta = KIND_META[pending.kind] || KIND_META.movie;
    const KindIcon = meta.icon;
    const isMediaWatchable =
      pending.kind === 'movie' ||
      pending.kind === 'series' ||
      pending.kind === 'documentary' ||
      pending.kind === 'actor';

    return (
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="max-w-xl mx-auto"
      >
        <Card className="rounded-3xl bg-gradient-to-br from-amber-500/[0.12] via-white/80 to-indigo-500/[0.1] dark:from-amber-500/[0.15] dark:via-slate-900/75 dark:to-indigo-500/[0.12] backdrop-blur-2xl border border-amber-500/40 shadow-[0_14px_40px_rgba(245,158,11,0.16)] overflow-hidden p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Badge className="bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/35 text-[10px] uppercase font-black tracking-wider gap-1.5">
              <Sparkles className="h-3 w-3" />
              <span>Réserve prête • {pending.capsulesSpent} capsules</span>
            </Badge>
            <Badge
              variant="outline"
              className="text-[10px] font-bold bg-white/70 dark:bg-white/10 border-slate-300/60 dark:border-white/15 gap-1"
            >
              <KindIcon className={cn('h-3 w-3', meta.iconColor)} />
              <span>{meta.badgeLabel}</span>
            </Badge>
          </div>

          {!revealed ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <h4 className="text-base sm:text-lg font-headline font-black text-slate-900 dark:text-white">
                  {meta.promptTitle}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {targetNormalized.length} lettres en réserve
                  {capsuleTheme ? ` • En écho à « ${capsuleTheme} »` : ''}. Utilisez jusqu’à 3 indices ou révélez à tout moment.
                </p>
              </div>

              {/* 03 Indices progressifs */}
              {revealedHintCount > 0 && (
                <div className="space-y-1.5">
                  {progressiveHints.slice(0, revealedHintCount).map((hint, idx) => (
                    <div
                      key={idx}
                      className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-slate-800 dark:text-slate-100 flex items-start gap-2"
                    >
                      <Lightbulb className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-amber-800 dark:text-amber-200 mr-1">
                          Indice {idx + 1}/3 :
                        </span>
                        <span>{hint}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Emplacements à constituer */}
              <motion.div
                animate={shakeWrong ? { x: [-6, 6, -4, 4, 0] } : {}}
                transition={{ duration: 0.35 }}
                className="flex flex-wrap justify-center gap-3 p-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10"
              >
                {wordGroups.map((group, gIdx) => (
                  <div key={gIdx} className="flex flex-wrap justify-center gap-1">
                    {group.indices.map((slotIdx) => {
                      const tile = placedSlots[slotIdx];
                      const isHi = tile && highlightedTileIds.has(tile.id);
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          onClick={() => handleRemoveSlot(slotIdx)}
                          disabled={!tile}
                          className={cn(
                            'w-7 h-9 sm:w-8 sm:h-10 rounded-lg font-headline font-black text-sm flex items-center justify-center transition-all',
                            tile
                              ? isHi
                                ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-100 border border-emerald-500 shadow-xs cursor-pointer'
                                : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-amber-400/70 shadow-xs cursor-pointer'
                              : 'border border-dashed border-slate-400/50 dark:border-white/25 bg-white/40 dark:bg-white/[0.03]'
                          )}
                        >
                          {tile ? tile.letter : ''}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </motion.div>

              {/* Lettres disponibles tirées de la réserve */}
              <div className="flex flex-wrap justify-center gap-1.5">
                {availableTiles.map((tile) => {
                  const isHi = highlightedTileIds.has(tile.id);
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => handlePickTile(tile)}
                      className={cn(
                        'w-8 h-10 rounded-xl border shadow-xs font-headline font-black text-sm cursor-pointer active:scale-95 transition-transform',
                        isHi
                          ? 'bg-emerald-100 dark:bg-emerald-900/55 text-emerald-950 dark:text-emerald-100 border-emerald-500'
                          : 'bg-white/95 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-600 hover:border-amber-500'
                      )}
                    >
                      {tile.letter}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetAssembly}
                  className="text-xs text-slate-500 h-8 gap-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Réinitialiser</span>
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={revealedHintCount >= 3}
                    onClick={handleShowNextHint}
                    className="text-xs rounded-xl bg-amber-500/10 border-amber-500/35 text-amber-800 dark:text-amber-200 h-8 gap-1.5 font-bold"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    <span>
                      {revealedHintCount >= 3
                        ? '3/3 indices'
                        : `Indice (${revealedHintCount}/3)`}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => triggerReveal(false)}
                    className="text-xs rounded-xl bg-white/80 dark:bg-white/10 border-slate-300/70 dark:border-white/20 text-slate-800 dark:text-slate-100 h-8 gap-1.5 font-bold"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Révéler la solution</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              <div className="flex items-start gap-3">
                {pending.posterUrl && (
                  <img
                    src={pending.posterUrl}
                    alt={pending.title}
                    className="w-16 h-24 rounded-xl object-cover border border-white/60 shadow-md shrink-0"
                  />
                )}
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-lg sm:text-xl font-headline font-black text-slate-900 dark:text-white leading-tight">
                      {pending.title}
                    </h4>
                    {pending.rating && (
                      <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30 text-[10px] font-black gap-1">
                        <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                        <span>{pending.rating}/10</span>
                      </Badge>
                    )}
                  </div>
                  {pending.subtitle && (
                    <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      {pending.subtitle}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {pending.description}
                  </p>
                </div>
              </div>

              {/* Proposition d'œuvre associée lorsque la révélation est un acteur/actrice */}
              {pending.kind === 'actor' && pending.recommendedWorkTitle && (
                <div className="p-3 rounded-2xl bg-violet-500/10 border border-violet-500/25 space-y-0.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-violet-700 dark:text-violet-300">
                    Proposition avec {pending.title}
                  </p>
                  <p className="text-sm font-headline font-black text-slate-900 dark:text-white">
                    « {pending.recommendedWorkTitle} »
                  </p>
                  {pending.recommendedWorkSubtitle && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {pending.recommendedWorkSubtitle}
                    </p>
                  )}
                </div>
              )}

              {/* Relation avec la capsule & clin d'œil pays visité */}
              {(pending.capsuleRelation || pending.visitedCountryWink || capsuleTheme) && (
                <div className="p-3 rounded-2xl bg-white/70 dark:bg-white/[0.06] border border-slate-900/10 dark:border-white/10 space-y-1.5 text-xs">
                  {(pending.capsuleRelation || capsuleTheme) && (
                    <p className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200 leading-snug">
                      <Compass className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                      <span>
                        {pending.capsuleRelation ||
                          `En relation avec ta capsule « ${capsuleTheme} »${pending.country ? ` (${pending.country})` : ''}.`}
                      </span>
                    </p>
                  )}
                  {pending.visitedCountryWink && (
                    <p className="text-amber-800 dark:text-amber-200 italic font-medium leading-snug">
                      {pending.visitedCountryWink}
                    </p>
                  )}
                </div>
              )}

              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                {pending.actionPrompt}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isMediaWatchable ? (
                  <>
                    {canAddToWatchlist && watchlistTargetTitle && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={addedToWatchlist || isAddingWatchlist}
                        onClick={handleWatchlistClick}
                        className={cn(
                          'rounded-xl text-xs font-bold gap-1.5 h-9',
                          addedToWatchlist
                            ? 'bg-emerald-600 text-white'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        )}
                      >
                        {addedToWatchlist ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Ajouté à « À voir »</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            <span>
                              {pending.kind === 'actor'
                                ? `Ajouter « ${watchlistTargetTitle} » à Tfarrej`
                                : 'Ajouter à « À voir » Tfarrej'}
                            </span>
                          </>
                        )}
                      </Button>
                    )}
                    <Link
                      href="/tfarrej"
                      className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-white/80 dark:bg-white/10 border border-slate-200/80 dark:border-white/15 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-white/15 transition-colors"
                    >
                      <span>Ouvrir Tfarrej</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </>
                ) : (
                  <Link
                    href="/khrouj"
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors shadow-sm"
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    <span>Explorer ce plat</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}

                <Button
                  type="button"
                  size="sm"
                  disabled={isFinalizing}
                  onClick={handleFinalizeStep}
                  className="ml-auto rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white shadow-sm h-9 px-3.5 gap-1.5 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isFinalizing ? 'Clôture…' : 'Finaliser cette étape'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </motion.div>
          )}
        </Card>
      </motion.div>
    );
  }

  // Mode 2 : Barre de progression compacte pendant l'accumulation (0..6/7/8 capsules)
  const visibleLetters = reserveState.letterBank.slice(-MAX_LETTER_BANK_SIZE);
  const overflowCount = Math.max(0, reserveState.letterBank.length - visibleLetters.length);
  const nextKind = reserveState.currentTarget?.kind || 'movie';
  const nextTypeLabel = KIND_META[nextKind]?.nextTypeLabel || 'Défi surprise';

  return (
    <div className="max-w-xl mx-auto">
      <Card className="rounded-2xl bg-white/65 dark:bg-slate-900/55 backdrop-blur-xl border border-white/80 dark:border-white/10 px-4 py-3 space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-700 dark:text-amber-300">
              <Layers className="h-3.5 w-3.5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white leading-none">
                Réserve de Lettres 5amem
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                Prochain défi ({nextTypeLabel}) • {reserveState.letterBank.length}/{MAX_LETTER_BANK_SIZE} lettre
                {reserveState.letterBank.length > 1 ? 's' : ''} en réserve
                {todayLanguages && todayLanguages.fr !== todayLanguages.en
                  ? todayLanguages.fr
                    ? ' • FR ✓ (EN restant)'
                    : ' • EN ✓ (FR restant)'
                  : ''}
              </p>
            </div>
          </div>

          <Badge
            variant="outline"
            className="text-[10px] font-bold bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200 px-2.5 py-0.5"
          >
            {progressCount} / {targetCapsules} capsules
          </Badge>
        </div>

        {/* Segments d'avancement dynamiques (6, 7 ou 8 capsules) */}
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${targetCapsules}, minmax(0, 1fr))` }}>
          {Array.from({ length: targetCapsules }).map((_, idx) => (
            <div
              key={idx}
              className={cn(
                'h-1.5 rounded-full transition-all',
                idx < progressCount
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                  : 'bg-slate-200/80 dark:bg-white/10'
              )}
            />
          ))}
        </div>

        {visibleLetters.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap pt-0.5">
            {visibleLetters.map((letter, idx) => (
              <span
                key={`${letter}_${idx}`}
                className="w-5 h-6 rounded-md bg-white/90 dark:bg-slate-800/90 border border-slate-200/90 dark:border-white/15 text-[10px] font-headline font-black text-slate-700 dark:text-slate-200 flex items-center justify-center shadow-2xs"
              >
                {letter}
              </span>
            ))}
            {overflowCount > 0 && (
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 pl-1">
                +{overflowCount}
              </span>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
