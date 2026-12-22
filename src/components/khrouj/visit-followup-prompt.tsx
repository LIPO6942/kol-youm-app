'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  UtensilsCrossed,
  Coffee,
  Film,
  Clock,
  Sparkles,
  Check,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import {
  addSeenMovieWithDate,
  deleteVisitLog,
  updateVisitLog,
  type VisitLog,
} from '@/lib/firebase/firestore';
import { isSamePlace } from '@/lib/khrouj-visit-helper';
import {
  buildUnclassifiedDishCandidates,
  detectDishCuisine,
  getCuisineMeta,
  isDrinkOrGenericNonDish,
  isFoodPassportEligibleCategory,
  splitDishItems,
  type UnclassifiedPassportDish,
} from '@/lib/khrouj-stats-utils';
import { DishSpecialtyLearnerDialog } from './dish-specialty-learner-dialog';
import ModalFrostFrame from '@/components/5amem/modal-frost-frame';
import { cn } from '@/lib/utils';

const FOLLOWUP_DELAY_MS = 2 * 60 * 60 * 1000; // 2 heures
const FOLLOWUP_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours max
const SNOOZE_DURATION_MS = 2 * 60 * 60 * 1000; // Reporter de 2h
const SNOOZE_KEY_PREFIX = 'kolyoum_visit_followup_snooze_';

const ORDER_ELIGIBLE_CATEGORIES = new Set([
  'Café',
  'Restaurant',
  'Fast Food',
  'Brunch',
  'Cinéma',
]);

function isSnoozed(visitId: string, now: number): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(`${SNOOZE_KEY_PREFIX}${visitId}`);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && until > now;
  } catch {
    return false;
  }
}

function setSnooze(visitId: string, until: number) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${SNOOZE_KEY_PREFIX}${visitId}`, String(until));
  } catch {
    // ignore storage errors
  }
}

function formatElapsedLabel(ms: number): string {
  const totalMinutes = Math.max(1, Math.round(ms / 60000));
  if (totalMinutes < 60) return `il y a ${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} jour${days > 1 ? 's' : ''}`;
}

export default function VisitFollowupPrompt() {
  const { user, userProfile, forceProfileRefresh } = useAuth();
  const { toast } = useToast();
  const [tick, setTick] = useState(() => Date.now());
  const [orderInput, setOrderInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [dbSpecialties, setDbSpecialties] = useState<string[]>([]);
  const [dishesToLearn, setDishesToLearn] = useState<UnclassifiedPassportDish[]>([]);
  const [learnerOpen, setLearnerOpen] = useState(false);

  // Rafraîchir périodiquement et au retour sur l'onglet / PWA
  useEffect(() => {
    const refresh = () => setTick(Date.now());
    const interval = setInterval(refresh, 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const dueVisit: VisitLog | null = useMemo(() => {
    const visits = userProfile?.visits;
    if (!Array.isArray(visits) || visits.length === 0) return null;

    const eligible = visits
      .filter((v) => {
        if (!v || !v.id || !v.awaitingOrderFollowup) return false;
        if (v.orderedItem && v.orderedItem.trim().length > 0) return false;
        if (!ORDER_ELIGIBLE_CATEGORIES.has(v.category)) return false;
        const elapsed = tick - Number(v.date || 0);
        if (elapsed < FOLLOWUP_DELAY_MS || elapsed > FOLLOWUP_MAX_AGE_MS) return false;
        return !isSnoozed(v.id, tick);
      })
      .sort((a, b) => Number(b.date) - Number(a.date));

    return eligible[0] || null;
  }, [userProfile?.visits, tick]);

  // Suggestions tirées de l'historique personnel pour le même lieu
  const pastOrdersForPlace = useMemo(() => {
    if (!dueVisit || !Array.isArray(userProfile?.visits)) return [];
    const seen = new Set<string>();
    const results: string[] = [];

    for (const v of userProfile.visits) {
      if (!v?.orderedItem || !v?.placeName) continue;
      if (!isSamePlace(v.placeName, dueVisit.placeName)) continue;
      v.orderedItem
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((dish) => {
          const norm = dish.toLowerCase();
          if (!seen.has(norm)) {
            seen.add(norm);
            results.push(dish);
          }
        });
    }
    return results.slice(0, 6);
  }, [dueVisit, userProfile?.visits]);

  // Charger les spécialités connues du lieu uniquement lorsqu'un suivi est dû
  useEffect(() => {
    if (!dueVisit || dueVisit.category === 'Cinéma') {
      setDbSpecialties([]);
      return;
    }

    let cancelled = false;
    async function loadPlaceSpecialties() {
      try {
        const res = await fetch('/api/places-database-firestore');
        if (!res.ok) return;
        const result = await res.json();
        const zones = result?.data?.zones;
        if (!Array.isArray(zones)) return;

        const found: string[] = [];
        for (const zone of zones) {
          const categories = zone?.categories || {};
          for (const places of Object.values(categories) as any[]) {
            if (!Array.isArray(places)) continue;
            for (const p of places) {
              const name = typeof p === 'string' ? p : p?.name;
              if (!name || !dueVisit) continue;
              if (isSamePlace(name, dueVisit.placeName) && Array.isArray(p?.specialties)) {
                p.specialties.forEach((sp: string) => {
                  if (typeof sp === 'string' && sp.trim() && !found.includes(sp.trim())) {
                    found.push(sp.trim());
                  }
                });
              }
            }
          }
        }
        if (!cancelled) setDbSpecialties(found.slice(0, 8));
      } catch {
        // silent fallback to personal history / free input
      }
    }

    loadPlaceSpecialties();
    return () => {
      cancelled = true;
    };
  }, [dueVisit?.id, dueVisit?.placeName, dueVisit?.category]);

  useEffect(() => {
    setOrderInput('');
  }, [dueVisit?.id]);

  const quickSuggestions = useMemo(() => {
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const item of [...pastOrdersForPlace, ...dbSpecialties]) {
      const norm = item.toLowerCase().trim();
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        merged.push(item);
      }
    }
    return merged.slice(0, 8);
  }, [pastOrdersForPlace, dbSpecialties]);

  const appendSuggestion = useCallback(
    (item: string) => {
      const currentParts = orderInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (currentParts.some((p) => p.toLowerCase() === item.toLowerCase())) return;
      setOrderInput(currentParts.length > 0 ? `${currentParts.join(', ')}, ${item}` : item);
    },
    [orderInput]
  );

  const handleSaveOrder = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!user || !dueVisit) return;
    const cleaned = orderInput.trim();
    if (!cleaned) return;

    setIsSaving(true);
    try {
      await updateVisitLog(
        user.uid,
        dueVisit.id,
        {
          orderedItem: cleaned,
          awaitingOrderFollowup: false,
          orderFollowupNotified: true,
        },
        { placeName: dueVisit.placeName, date: dueVisit.date }
      );

      if (dueVisit.category === 'Cinéma') {
        await addSeenMovieWithDate(user.uid, {
          title: cleaned,
          viewedAt: dueVisit.date,
          watchedInCinema: true,
          cinemaPlace: dueVisit.placeName,
        });
      }

      const learnedCandidates = isFoodPassportEligibleCategory(dueVisit.category)
        ? buildUnclassifiedDishCandidates(
            cleaned,
            userProfile?.customDishRules || {},
            dueVisit.placeName,
            dueVisit.category
          )
        : [];

      forceProfileRefresh?.();
      toast({
        title: '✨ Visite enrichie !',
        description: `« ${cleaned} » enregistré pour ${dueVisit.placeName}.`,
      });
      setOrderInput('');
      setTick(Date.now());

      if (learnedCandidates.length > 0) {
        setDishesToLearn(learnedCandidates);
        setLearnerOpen(true);
      }
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: "Impossible d'enregistrer votre commande pour le moment.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSnooze = () => {
    if (!dueVisit) return;
    setSnooze(dueVisit.id, Date.now() + SNOOZE_DURATION_MS);
    setTick(Date.now());
  };

  const handleDismiss = async () => {
    if (!user || !dueVisit) return;
    setIsSaving(true);
    try {
      await updateVisitLog(
        user.uid,
        dueVisit.id,
        {
          awaitingOrderFollowup: false,
          orderFollowupNotified: true,
        },
        { placeName: dueVisit.placeName, date: dueVisit.date }
      );
      forceProfileRefresh?.();
      setTick(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleNotVisited = async () => {
    if (!user || !dueVisit) return;
    setIsSaving(true);
    try {
      await deleteVisitLog(user.uid, dueVisit.id, {
        placeName: dueVisit.placeName,
        date: dueVisit.date,
      });
      forceProfileRefresh?.();
      toast({ title: 'Visite annulée et retirée' });
      setTick(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  if (!dueVisit) {
    return (
      <DishSpecialtyLearnerDialog
        open={learnerOpen}
        onOpenChange={setLearnerOpen}
        dishes={dishesToLearn}
      />
    );
  }

  const isCinema = dueVisit.category === 'Cinéma';
  const isCafe = dueVisit.category === 'Café';
  const Icon = isCinema ? Film : isCafe ? Coffee : UtensilsCrossed;
  const elapsedLabel = formatElapsedLabel(tick - Number(dueVisit.date || tick));

  return (
    <>
      <Dialog open={!learnerOpen} onOpenChange={(open) => !open && handleSnooze()}>
      <DialogContent className="sm:max-w-md rounded-3xl overflow-hidden p-0 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 backdrop-blur-2xl border border-slate-200/80 dark:border-white/15 shadow-2xl">
        <ModalFrostFrame variant="dialog" />
        <div className="overflow-y-auto max-h-[88dvh] p-6 space-y-4">
        <DialogHeader className="text-left space-y-2">
          <div className="flex items-center gap-2 flex-wrap pr-6">
            <Badge variant="outline" className="text-[10px] font-bold uppercase gap-1">
              <Icon className="h-3 w-3 text-primary" />
              <span>{dueVisit.category}</span>
            </Badge>
            <Badge
              variant="secondary"
              className="text-[10px] font-medium gap-1 text-slate-600 dark:text-slate-300"
            >
              <Clock className="h-3 w-3" />
              <span>Visité {elapsedLabel}</span>
            </Badge>
          </div>
          <DialogTitle className="text-xl font-headline font-black leading-snug">
            {isCinema
              ? `Quel film as-tu vu à ${dueVisit.placeName} ?`
              : `Qu'as-tu pris chez ${dueVisit.placeName} ?`}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Enrichis ta sortie enregistrée via « J&apos;y vais ! » pour mettre à jour ton passeport
            et tes statistiques.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveOrder} className="space-y-3 pt-1">
          {quickSuggestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-amber-500" />
                <span>Suggestions rapides</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {quickSuggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => appendSuggestion(item)}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-colors cursor-pointer"
                  >
                    + {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Input
            autoFocus
            value={orderInput}
            onChange={(e) => setOrderInput(e.target.value)}
            placeholder={
              isCinema
                ? 'Nom du film vu...'
                : 'Ex: Cappuccino, Fondant au chocolat (séparés par des virgules)'
            }
            className="h-10 rounded-xl"
          />

          {isFoodPassportEligibleCategory(dueVisit.category) && orderInput.trim().length >= 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {splitDishItems(orderInput)
                .filter((d) => d && !isDrinkOrGenericNonDish(d))
                .map((dish, idx) => {
                  const detected = detectDishCuisine(dish, userProfile?.customDishRules || {});
                  const meta = detected ? getCuisineMeta(detected) : null;
                  return (
                    <span
                      key={`${dish}-${idx}`}
                      className={cn(
                        'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border',
                        detected
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                      )}
                    >
                      <span>{meta ? meta.flag : '❓'}</span>
                      <span className="truncate max-w-[140px]">{dish}</span>
                      <span>→ {detected || 'Spécialité demandée ensuite'}</span>
                    </span>
                  );
                })}
            </div>
          )}

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <div className="flex items-center gap-2 w-full">
              <Button
                type="submit"
                disabled={isSaving || !orderInput.trim()}
                className="flex-1 h-10 rounded-xl gap-1.5 font-bold"
              >
                <Check className="h-4 w-4" />
                <span>Enregistrer</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={handleSnooze}
                className="h-10 rounded-xl text-xs"
              >
                Plus tard
              </Button>
            </div>

            <div className="flex items-center justify-between w-full pt-1 text-[11px]">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleDismiss}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span>Ne plus demander</span>
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleNotVisited}
                className="inline-flex items-center gap-1 text-destructive/80 hover:text-destructive transition-colors cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                <span>Je n&apos;y suis pas allé</span>
              </button>
            </div>
          </DialogFooter>
        </form>
        </div>
      </DialogContent>
    </Dialog>
      <DishSpecialtyLearnerDialog
        open={learnerOpen}
        onOpenChange={setLearnerOpen}
        dishes={dishesToLearn}
      />
    </>
  );
}
