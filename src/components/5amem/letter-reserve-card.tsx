'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sparkles,
  Film,
  UtensilsCrossed,
  Star,
  Plus,
  Check,
  RotateCcw,
  Eye,
  ExternalLink,
  ArrowRight,
  Layers,
} from 'lucide-react';
import type { LetterReserveState, UnlockedReserveReward } from '@/lib/5amem/capsule-types';
import {
  consumeWordLettersFromBank,
  normalizeReserveWord,
} from '@/lib/5amem/letter-reserve';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface LetterReserveCardProps {
  reserveState: LetterReserveState;
  canAddToWatchlist: boolean;
  onAddMovieToWatchlist: (title: string) => Promise<void>;
  onCompleteCycle: (options: { assembledByUser: boolean; addedToWatchlist: boolean }) => void;
}

interface MiniTile {
  id: string;
  letter: string;
}

export default function LetterReserveCard({
  reserveState,
  canAddToWatchlist,
  onAddMovieToWatchlist,
  onCompleteCycle,
}: LetterReserveCardProps) {
  const pending: UnlockedReserveReward | null = reserveState.pendingReward;
  const targetCapsules = reserveState.currentTarget?.requiredCapsules || 7;
  const progressCount = Math.min(reserveState.capsulesInCycle, targetCapsules);

  const [revealed, setRevealed] = useState(false);
  const [assembledByUser, setAssembledByUser] = useState(false);
  const [addedToWatchlist, setAddedToWatchlist] = useState(false);
  const [isAddingWatchlist, setIsAddingWatchlist] = useState(false);
  const [shakeWrong, setShakeWrong] = useState(false);

  const targetNormalized = pending?.normalizedWord || '';

  const initialTiles: MiniTile[] = useMemo(() => {
    if (!pending) return [];
    const targetChars = targetNormalized.split('');
    const leftover = consumeWordLettersFromBank(targetNormalized, reserveState.letterBank).slice(0, 2);
    const pool = [...targetChars, ...leftover];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.map((letter, idx) => ({
      id: `reserve_tile_${pending.id}_${idx}`,
      letter,
    }));
  }, [pending, targetNormalized, reserveState.letterBank]);

  const [availableTiles, setAvailableTiles] = useState<MiniTile[]>([]);
  const [placedSlots, setPlacedSlots] = useState<Array<MiniTile | null>>([]);

  useEffect(() => {
    setRevealed(false);
    setAssembledByUser(false);
    setAddedToWatchlist(Boolean(pending?.addedToWatchlist));
    setAvailableTiles(initialTiles);
    setPlacedSlots(new Array(targetNormalized.length).fill(null));
  }, [pending?.id, pending?.addedToWatchlist, initialTiles, targetNormalized.length]);

  // Grouper les slots par mots s'il y a plusieurs mots dans le titre (ex: "Green Book")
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

  useEffect(() => {
    if (!pending || revealed || placedSlots.length === 0) return;
    if (!placedSlots.every((s) => s !== null)) return;

    const currentGuess = placedSlots.map((s) => s?.letter || '').join('');
    if (currentGuess === targetNormalized) {
      soundFX.playSuccess();
      setAssembledByUser(true);
      setRevealed(true);
    } else {
      soundFX.playError();
      setShakeWrong(true);
      setTimeout(() => setShakeWrong(false), 450);
    }
  }, [placedSlots, pending, revealed, targetNormalized]);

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

  const handleWatchlistClick = async () => {
    if (!pending || addedToWatchlist || isAddingWatchlist) return;
    setIsAddingWatchlist(true);
    try {
      await onAddMovieToWatchlist(pending.title);
      setAddedToWatchlist(true);
      soundFX.playSuccess();
    } finally {
      setIsAddingWatchlist(false);
    }
  };

  // Mode 1 : Récompense débloquée (Film bien noté non vu ou Plat à tester constitué avec les lettres accumulées !)
  if (pending) {
    const isMovie = pending.kind === 'movie';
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
              {isMovie ? <Film className="h-3 w-3 text-indigo-500" /> : <UtensilsCrossed className="h-3 w-3 text-amber-600" />}
              <span>{isMovie ? 'Défi Ciné Tfarrej' : 'Défi Gourmand Khrouj'}</span>
            </Badge>
          </div>

          {!revealed ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <h4 className="text-base sm:text-lg font-headline font-black text-slate-900 dark:text-white">
                  {isMovie
                    ? 'Assemblez le film caché dans vos lettres !'
                    : 'Assemblez le plat caché dans vos lettres !'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {isMovie
                    ? `Indice : film bien noté (${pending.rating ? `⭐ ${pending.rating}/10` : 'classique'}, pas encore vu dans Tfarrej) en ${targetNormalized.length} lettres.`
                    : `Indice : ${pending.countryOrOrigin || 'spécialité gourmande'} à aller goûter en ${targetNormalized.length} lettres.`}
                </p>
              </div>

              {/* Emplacements du titre/plat à constituer */}
              <motion.div
                animate={shakeWrong ? { x: [-6, 6, -4, 4, 0] } : {}}
                transition={{ duration: 0.35 }}
                className="flex flex-wrap justify-center gap-3 p-2.5 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/10"
              >
                {wordGroups.map((group, gIdx) => (
                  <div key={gIdx} className="flex flex-wrap justify-center gap-1">
                    {group.indices.map((slotIdx) => {
                      const tile = placedSlots[slotIdx];
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          onClick={() => handleRemoveSlot(slotIdx)}
                          disabled={!tile}
                          className={cn(
                            'w-7 h-9 sm:w-8 sm:h-10 rounded-lg font-headline font-black text-sm flex items-center justify-center transition-all',
                            tile
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-amber-400/70 shadow-xs cursor-pointer'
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
                {availableTiles.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => handlePickTile(tile)}
                    className="w-8 h-10 rounded-xl bg-white/95 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-600 shadow-xs hover:border-amber-500 font-headline font-black text-sm cursor-pointer active:scale-95 transition-transform"
                  >
                    {tile.letter}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRevealed(true)}
                  className="text-xs rounded-xl bg-white/75 dark:bg-white/10 border-amber-500/35 text-amber-800 dark:text-amber-200 h-8 gap-1.5 font-bold"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Révéler directement</span>
                </Button>
              </div>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              <div className="flex items-start gap-3">
                {isMovie && pending.posterUrl && (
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
                    {isMovie && pending.rating && (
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

              <div className="p-3 rounded-2xl bg-amber-500/12 border border-amber-500/30 text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                {pending.actionPrompt}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isMovie ? (
                  <>
                    {canAddToWatchlist && (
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
                            <span>Ajouter à « À voir » Tfarrej</span>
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
                    <span>Aller goûter ce plat sur Khrouj</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    onCompleteCycle({
                      assembledByUser,
                      addedToWatchlist,
                    })
                  }
                  className="ml-auto rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 h-9 gap-1"
                >
                  <span>Défi relevé, prochain cycle</span>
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
  const visibleLetters = reserveState.letterBank.slice(-14);
  const overflowCount = Math.max(0, reserveState.letterBank.length - visibleLetters.length);
  const nextTypeLabel =
    reserveState.currentTarget?.kind === 'dish' ? 'Plat surprise Khrouj' : 'Film surprise Tfarrej';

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
                Prochain défi ({nextTypeLabel}) • {reserveState.letterBank.length} lettre
                {reserveState.letterBank.length > 1 ? 's' : ''} en banque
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
