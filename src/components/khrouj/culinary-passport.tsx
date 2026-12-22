'use client';

import React, { useState, useRef, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CUISINE_OPTIONS,
  CategoryStat,
  getCulinaryPassport,
  getCuisineIconicChecklist,
  getCuisineMeta,
  getDishEmoji,
  getUnclassifiedPassportDishes,
  suggestDishLearningKeyword,
  type CuisineChecklistResult,
  type CuisineChecklistStatus,
  type OutsideChecklistTasting,
  type PassportPlaceCategoryFilter,
  type UnclassifiedPassportDish,
} from '@/lib/khrouj-stats-utils';
import {
  updateCustomDishRules,
  updateOutsideChecklistTasting,
  type VisitLog,
} from '@/lib/firebase/firestore';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import {
  Globe,
  ArrowRight,
  ArrowLeft,
  UtensilsCrossed,
  Pizza,
  Star,
  Award,
  Crown,
  Compass,
  MapPin,
  ChevronRight,
  X,
  Sparkles,
  Check,
  Sandwich,
  Brain,
  Pencil,
  Trash2,
  SlidersHorizontal,
  CheckCircle2,
  Circle,
  Loader2,
  Store,
  Plus,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import ModalFrostFrame from '@/components/5amem/modal-frost-frame';
import { DishSpecialtyLearnerDialog } from './dish-specialty-learner-dialog';

interface CulinaryPassportProps {
  stats: CategoryStat[];
  visits?: VisitLog[];
  customDishRules?: Record<string, string>;
  outsideChecklistTastings?: Record<string, OutsideChecklistTasting>;
}

// ── Composant carte lieu réutilisable (modale détail & carrousel) ───────────
function PassportPlaceCard({
  place,
  rankIndex,
  onDishClick,
}: {
  place: CategoryStat['topPlaces'][number];
  rankIndex: number;
  onDishClick?: (dishName: string, placeName: string) => void;
}) {
  return (
    <div className="group flex items-start justify-between gap-3 p-3.5 rounded-2xl border border-border/60 bg-muted/25 hover:bg-muted/50 hover:border-primary/30 transition-all duration-200 shadow-sm">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div
          className={cn(
            'h-9 w-9 rounded-xl flex items-center justify-center font-black text-base shrink-0 shadow-sm mt-0.5',
            rankIndex === 0
              ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300'
              : rankIndex === 1
                ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                : rankIndex === 2
                  ? 'bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-300'
                  : 'bg-muted text-muted-foreground'
          )}
        >
          {rankIndex === 0 ? '🥇' : rankIndex === 1 ? '🥈' : rankIndex === 2 ? '🥉' : rankIndex + 1}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-sm text-foreground truncate">{place.name}</p>
            {rankIndex === 0 && <Award className="h-4 w-4 text-amber-500 shrink-0" />}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground bg-background/80 border border-border/60 px-2 py-0.5 rounded-full">
              <Star className="h-2.5 w-2.5 text-amber-500 fill-amber-500 shrink-0" />
              {place.count} {place.count > 1 ? 'escales' : 'escale'}
            </span>
            {place.placeCategories?.map((pCat) => (
              <span
                key={pCat}
                className={cn(
                  'text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap',
                  pCat.toLowerCase().includes('fast')
                    ? 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/25'
                    : 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25'
                )}
              >
                {pCat}
              </span>
            ))}
          </div>

          {place.specialties.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {place.specialties.map((dish) =>
                onDishClick ? (
                  <button
                    key={dish}
                    type="button"
                    onClick={() => onDishClick(dish, place.name)}
                    title="Modifier la spécialité de ce plat"
                    className="group/chip inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-foreground/90 border border-primary/20 hover:border-primary/45 transition-all cursor-pointer active:scale-95"
                  >
                    <span>{getDishEmoji(dish)}</span>
                    <span className="truncate max-w-[170px]">{dish}</span>
                    <Pencil className="h-2.5 w-2.5 text-primary/70 group-hover/chip:text-primary shrink-0" />
                  </button>
                ) : (
                  <span
                    key={dish}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-primary/10 text-foreground/90 border border-primary/20"
                  >
                    <span>{getDishEmoji(dish)}</span>
                    <span className="truncate max-w-[180px]">{dish}</span>
                  </span>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Checklist Illimitée des Plats Cultes Commandés / Goûtés Dehors ───────────
function IconicOutsideChecklist({
  cuisine,
  checklist,
  onMarkOutside,
  onRemoveManual,
  onAddExtraOutside,
}: {
  cuisine: string;
  checklist: CuisineChecklistResult;
  onMarkOutside: (dishId: string, label: string, place?: string) => Promise<void>;
  onRemoveManual: (dishId: string, label: string) => Promise<void>;
  onAddExtraOutside: (dishLabel: string, place?: string) => Promise<void>;
}) {
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [placeDraft, setPlaceDraft] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showUnlimitedForm, setShowUnlimitedForm] = useState(false);
  const [extraDishDraft, setExtraDishDraft] = useState('');
  const [extraPlaceDraft, setExtraPlaceDraft] = useState('');
  const [savingExtra, setSavingExtra] = useState(false);

  const { unlocked, nextToUnlock, remainingInPool } = checklist;

  const renderChecklistRow = (item: CuisineChecklistStatus) => {
    const isEditing = editingDishId === item.id;
    const isBusy = savingId === item.id;

    return (
      <div
        key={item.id}
        className={cn(
          'rounded-2xl border p-3 transition-all',
          item.checked
            ? 'bg-emerald-500/10 border-emerald-500/30'
            : 'bg-muted/20 border-border/60 hover:border-primary/35'
        )}
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className={cn(
                'h-8 w-8 rounded-xl flex items-center justify-center text-lg shrink-0',
                item.checked ? 'bg-emerald-500/15' : 'bg-muted/60'
              )}
            >
              {item.emoji}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p
                  className={cn(
                    'text-xs sm:text-sm font-bold truncate',
                    item.checked ? 'text-foreground' : 'text-foreground/85'
                  )}
                >
                  {item.label}
                </p>
                {item.isExtraDiscovery && (
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                    Inédit
                  </span>
                )}
              </div>
              {item.source === 'visit' ? (
                <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                  ✓ Commandé dehors
                  {item.outsidePlaces.length > 0
                    ? ` · ${item.outsidePlaces.slice(0, 2).join(', ')}`
                    : ''}
                  {item.outsideCount > 1 ? ` (×${item.outsideCount})` : ''}
                </p>
              ) : item.source === 'manual' ? (
                <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                  ✓ Goûté dehors{item.manualPlace ? ` · ${item.manualPlace}` : ''}
                </p>
              ) : (
                <p className="text-[10px] text-muted-foreground">
                  À commander ou goûter dehors
                </p>
              )}
            </div>
          </div>

          {item.source === 'visit' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
          ) : item.source === 'manual' ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setSavingId(item.id);
                try {
                  await onRemoveManual(item.id, item.label);
                } finally {
                  setSavingId(null);
                }
              }}
              title="Retirer cette validation manuelle"
              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-destructive/15 hover:text-destructive transition-colors shrink-0 cursor-pointer"
            >
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>Retirer</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingDishId(isEditing ? null : item.id);
                setPlaceDraft('');
              }}
              className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-xl border border-border bg-background/80 hover:bg-primary/10 hover:border-primary/40 text-foreground transition-colors shrink-0 cursor-pointer"
            >
              <Circle className="h-3 w-3 text-muted-foreground" />
              <span>Goûté dehors</span>
            </button>
          )}
        </div>

        {isEditing && !item.checked && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingId(item.id);
              try {
                await onMarkOutside(item.id, item.label, placeDraft);
                setEditingDishId(null);
                setPlaceDraft('');
              } finally {
                setSavingId(null);
              }
            }}
            className="mt-2.5 pt-2.5 border-t border-border/50 flex flex-col sm:flex-row gap-2"
          >
            <Input
              autoFocus
              value={placeDraft}
              onChange={(e) => setPlaceDraft(e.target.value)}
              placeholder={`Où dehors ? (resto ${cuisine}, livraison, stand...)`}
              className="h-8 text-xs rounded-xl flex-1"
            />
            <div className="flex items-center gap-1.5 justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditingDishId(null)}
                className="h-8 px-2.5 text-xs rounded-xl"
              >
                Annuler
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isBusy}
                className="h-8 px-3 text-xs font-bold rounded-xl gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
                <span>Valider dehors</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* En-tête jeu illimité */}
      <div className="p-3.5 rounded-2xl bg-muted/30 border border-border/60 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Store className="h-4 w-4 text-primary shrink-0" />
            <p className="text-xs font-black text-foreground truncate">
              Défis dehors · Mode illimité ∞
            </p>
          </div>
          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 shrink-0">
            {unlocked.length} débloqué{unlocked.length > 1 ? 's' : ''}
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground leading-snug">
          Uniquement pour les plats commandés ou goûtés dehors. Chaque plat débloqué fait apparaître un nouveau défi !
          {remainingInPool > nextToUnlock.length
            ? ` (${remainingInPool - nextToUnlock.length} autres en réserve)`
            : ''}
        </p>
      </div>

      {/* Prochains défis actifs */}
      {nextToUnlock.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="h-3 w-3 text-amber-500" />
            <span>À débloquer dehors ({nextToUnlock.length})</span>
          </p>
          <div className="space-y-2">{nextToUnlock.map(renderChecklistRow)}</div>
        </div>
      )}

      {/* Carte Découverte Illimitée (toujours dispo pour prolonger sans fin) */}
      <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-3 space-y-2">
        {nextToUnlock.length === 0 && (
          <p className="text-[11px] font-bold text-primary">
            🏆 Catalogue {cuisine} complet ! Continue avec tes découvertes inédites dehors :
          </p>
        )}
        {!showUnlimitedForm ? (
          <button
            type="button"
            onClick={() => setShowUnlimitedForm(true)}
            className="w-full flex items-center justify-center gap-1.5 text-xs font-bold text-primary hover:underline py-0.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Débloquer un autre plat {cuisine} goûté dehors</span>
          </button>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const cleanDish = extraDishDraft.trim();
              if (!cleanDish) return;
              setSavingExtra(true);
              try {
                await onAddExtraOutside(cleanDish, extraPlaceDraft);
                setExtraDishDraft('');
                setExtraPlaceDraft('');
                setShowUnlimitedForm(false);
              } finally {
                setSavingExtra(false);
              }
            }}
            className="space-y-2"
          >
            <Input
              autoFocus
              value={extraDishDraft}
              onChange={(e) => setExtraDishDraft(e.target.value)}
              placeholder={`Nom du plat ${cuisine} goûté dehors...`}
              className="h-8 text-xs rounded-xl"
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={extraPlaceDraft}
                onChange={(e) => setExtraPlaceDraft(e.target.value)}
                placeholder="Où dehors ? (resto, livraison...)"
                className="h-8 text-xs rounded-xl flex-1"
              />
              <div className="flex items-center gap-1.5 justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowUnlimitedForm(false)}
                  className="h-8 px-2.5 text-xs rounded-xl"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingExtra || !extraDishDraft.trim()}
                  className="h-8 px-3 text-xs font-bold rounded-xl gap-1 bg-primary text-primary-foreground"
                >
                  {savingExtra ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Check className="h-3 w-3" />
                  )}
                  <span>Débloquer</span>
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Plats déjà débloqués dehors */}
      {unlocked.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="h-3 w-3" />
            <span>Débloqués dehors ({unlocked.length})</span>
          </p>
          <div className="space-y-2">{unlocked.map(renderChecklistRow)}</div>
        </div>
      )}
    </div>
  );
}

// ── Gestionnaire des règles apprises directement depuis le Passeport ─────────
function LearnedRulesModal({
  open,
  onOpenChange,
  rules,
  onUpdateRule,
  onDeleteRule,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rules: Record<string, string>;
  onUpdateRule: (keyword: string, newCuisine: string) => Promise<void>;
  onDeleteRule: (keyword: string) => Promise<void>;
}) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const entries = useMemo(
    () => Object.entries(rules).sort((a, b) => a[0].localeCompare(b[0])),
    [rules]
  );

  const allCuisines = useMemo(
    () => Array.from(new Set([...CUISINE_OPTIONS, ...Object.values(rules).filter(Boolean)])),
    [rules]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1.25rem)] max-w-[calc(100vw-1.25rem)] sm:max-w-md rounded-[2rem] p-0 overflow-hidden border border-border/80 shadow-2xl bg-card max-h-[86dvh] flex flex-col">
        <ModalFrostFrame variant="dialog" />
        <div className="p-5 sm:p-6 bg-gradient-to-br from-slate-900 via-[#1f1927] to-[#2c1d13] text-white shrink-0 border-b border-amber-500/20">
          <DialogHeader className="text-left space-y-1.5 pr-6">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-amber-400/20 border border-amber-400/35 flex items-center justify-center text-amber-300">
                <SlidersHorizontal className="h-4 w-4" />
              </div>
              <DialogTitle className="text-lg sm:text-xl font-black text-white">
                Règles apprises ({entries.length})
              </DialogTitle>
            </div>
            <DialogDescription className="text-amber-100/80 text-xs">
              Modifie la spécialité associée à un mot-clé ou supprime une règle apprise.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-2">
          {entries.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-muted-foreground">
              <Brain className="h-9 w-9 mx-auto opacity-30" />
              <p className="text-xs font-bold">Aucune règle personnalisée apprise</p>
              <p className="text-[11px]">
                Touche un plat dans une spécialité pour le reclasser en 1 tap.
              </p>
            </div>
          ) : (
            entries.map(([keyword, cuisine]) => {
              const meta = getCuisineMeta(cuisine);
              const isBusy = busyKey === keyword;
              return (
                <div
                  key={keyword}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-2xl border border-border/60 bg-muted/25"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-lg shrink-0">{meta.flag}</span>
                    <span className="text-xs font-bold text-foreground truncate">
                      {keyword}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Select
                      value={cuisine}
                      disabled={isBusy}
                      onValueChange={async (val) => {
                        setBusyKey(keyword);
                        try {
                          await onUpdateRule(keyword, val);
                        } finally {
                          setBusyKey(null);
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 w-[124px] text-xs font-semibold rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[220]">
                        {allCuisines.map((c) => (
                          <SelectItem key={c} value={c} className="text-xs">
                            {getCuisineMeta(c).flag} {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyKey(keyword);
                        try {
                          await onDeleteRule(keyword);
                        } finally {
                          setBusyKey(null);
                        }
                      }}
                      title="Supprimer cette règle"
                      className="h-8 w-8 rounded-xl flex items-center justify-center text-destructive/70 hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Pastilles partagées Adresses / Plats cultes ─────────────────────────────
function SpecialtyTabPills({
  modalTab,
  onSelectTab,
  placesCount,
  checklistCompletedCount,
}: {
  modalTab: 'places' | 'checklist';
  onSelectTab: (tab: 'places' | 'checklist') => void;
  placesCount: number;
  checklistCompletedCount: number;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-black/25 border border-white/15 w-fit max-w-full relative z-20"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => onSelectTab('places')}
        className={cn(
          'text-xs font-bold px-3 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap',
          modalTab === 'places'
            ? 'bg-white text-slate-950 shadow-sm'
            : 'text-white/90 hover:text-white'
        )}
      >
        Adresses ({placesCount})
      </button>
      <button
        type="button"
        onClick={() => onSelectTab('checklist')}
        className={cn(
          'text-xs font-bold px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
          modalTab === 'checklist'
            ? 'bg-white text-slate-950 shadow-sm'
            : 'text-white/90 hover:text-white'
        )}
      >
        <span>Plats cultes</span>
        <span
          className={cn(
            'text-[10px] font-black px-1.5 py-0.5 rounded-full leading-none',
            modalTab === 'checklist'
              ? 'bg-emerald-500/15 text-emerald-700'
              : 'bg-white/25 text-white'
          )}
        >
          {checklistCompletedCount} · ∞
        </span>
      </button>
    </div>
  );
}

// ── Swipeable Carousel Collection ──────────────────────────────────────────────
function CollectionCarousel({
  stats,
  open,
  onClose,
  onDishClick,
  visits,
  outsideTastings,
  placeFilter,
  rules,
  onMarkOutside,
  onRemoveManual,
  onAddExtraOutside,
}: {
  stats: CategoryStat[];
  open: boolean;
  onClose: () => void;
  onDishClick?: (dishName: string, placeName: string, cuisine: string) => void;
  visits: VisitLog[];
  outsideTastings: Record<string, OutsideChecklistTasting>;
  placeFilter: PassportPlaceCategoryFilter;
  rules: Record<string, string>;
  onMarkOutside: (dishId: string, label: string, place?: string, cuisineOverride?: string) => Promise<void>;
  onRemoveManual: (dishId: string, label: string, cuisineOverride?: string) => Promise<void>;
  onAddExtraOutside: (dishLabel: string, place?: string, cuisineOverride?: string) => Promise<void>;
}) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [carouselTab, setCarouselTab] = useState<'places' | 'checklist'>('places');
  const [dragOffset, setDragOffset] = useState(0);
  const startX = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const goTo = useCallback(
    (idx: number) => {
      setCurrentIdx(Math.max(0, Math.min(idx, stats.length - 1)));
      setDragOffset(0);
    },
    [stats.length]
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    startX.current = e.clientX;
    containerRef.current?.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (startX.current === null) return;
    setDragOffset(e.clientX - startX.current);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    const threshold = 60;

    if (dx < -threshold && currentIdx < stats.length - 1) {
      goTo(currentIdx + 1);
    } else if (dx > threshold && currentIdx > 0) {
      goTo(currentIdx - 1);
    } else {
      setDragOffset(0);
    }
    startX.current = null;
  };

  if (!open || stats.length === 0) return null;

  const safeIdx = Math.min(currentIdx, Math.max(0, stats.length - 1));
  const s = stats[safeIdx];
  const meta = getCuisineMeta(s.category);
  const isFirst = safeIdx === 0;
  const isLast = safeIdx === stats.length - 1;
  const checklistResult = getCuisineIconicChecklist(
    s.category,
    visits,
    outsideTastings,
    placeFilter,
    rules
  );
  const checklistCompletedCount = checklistResult.unlocked.length;

  return (
    <div className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full sm:max-w-md flex flex-col overflow-hidden rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl bg-card border border-border/80 max-h-[90dvh] animate-in fade-in zoom-in-95 duration-200">
        <ModalFrostFrame variant="dialog" />
        <div
          className={cn(
            'relative flex flex-col items-center justify-center pt-7 pb-5 px-5 text-white select-none overflow-hidden shrink-0 bg-gradient-to-br',
            meta.gradient
          )}
          style={{
            backgroundImage: `linear-gradient(135deg, ${meta.gradStart}, ${meta.gradEnd})`,
          }}
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <div className="absolute -right-6 -bottom-6 opacity-15 rotate-12 pointer-events-none">
            <Globe className="h-40 w-40" />
          </div>

          <button
            type="button"
            className="absolute top-4 right-4 h-8 w-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center hover:bg-white/30 transition-colors shadow-sm cursor-pointer z-20"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
          >
            <X className="h-4 w-4 text-white" />
          </button>

          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 h-1 w-12 rounded-full bg-white/40" />

          <div className="absolute top-4 left-4 text-[10px] font-black text-white/90 uppercase tracking-widest bg-black/25 px-2.5 py-0.5 rounded-full backdrop-blur-sm">
            {safeIdx + 1} / {stats.length}
          </div>

          <div
            className="text-5xl mb-2 mt-2 drop-shadow-md transition-transform duration-300"
            style={{ transform: `translateX(${dragOffset * 0.05}px)` }}
          >
            {meta.flag}
          </div>

          <h2 className="text-2xl sm:text-3xl font-black tracking-tight uppercase text-white text-center drop-shadow-sm">
            {s.category}
          </h2>

          <div className="flex items-center justify-center flex-wrap gap-1.5 mt-2">
            <Badge className="bg-white/20 hover:bg-white/20 text-white border-white/30 text-[11px] font-bold backdrop-blur-sm px-2.5 py-0.5">
              {s.count} {s.count > 1 ? 'escales' : 'escale'}
            </Badge>
            <Badge className="bg-white/20 hover:bg-white/20 text-white border-white/30 text-[11px] font-bold backdrop-blur-sm px-2.5 py-0.5">
              {s.percentage}% du carnet
            </Badge>
            <Badge className="bg-black/25 hover:bg-black/25 text-white border-white/15 text-[11px] font-bold px-2.5 py-0.5">
              {checklistCompletedCount} débloqué{checklistCompletedCount > 1 ? 's' : ''} dehors · ∞
            </Badge>
          </div>

          <div className="mt-3">
            <SpecialtyTabPills
              modalTab={carouselTab}
              onSelectTab={setCarouselTab}
              placesCount={s.topPlaces.length}
              checklistCompletedCount={checklistCompletedCount}
            />
          </div>

          {stats.length > 1 && (
            <p className="mt-2 text-[10px] font-semibold text-white/75 tracking-wide flex items-center gap-1.5">
              <span>←</span> Glisser pour feuilleter <span>→</span>
            </p>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-2.5">
          {carouselTab === 'checklist' ? (
            <IconicOutsideChecklist
              cuisine={s.category}
              checklist={checklistResult}
              onMarkOutside={(dishId, label, place) =>
                onMarkOutside(dishId, label, place, s.category)
              }
              onRemoveManual={(dishId, label) =>
                onRemoveManual(dishId, label, s.category)
              }
              onAddExtraOutside={(dishLabel, place) =>
                onAddExtraOutside(dishLabel, place, s.category)
              }
            />
          ) : s.topPlaces.length > 0 ? (
            <>
              <div className="flex items-center justify-between mb-1">
                <p className="text-[11px] font-black text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-primary" /> Vos adresses préférées
                </p>
                <span className="text-[11px] font-bold text-primary">
                  {s.topPlaces.length} spot{s.topPlaces.length > 1 ? 's' : ''}
                </span>
              </div>
              {s.topPlaces.map((place, idx) => (
                <PassportPlaceCard
                  key={place.name}
                  place={place}
                  rankIndex={idx}
                  onDishClick={
                    onDishClick
                      ? (dishName, placeName) => onDishClick(dishName, placeName, s.category)
                      : undefined
                  }
                />
              ))}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <UtensilsCrossed className="h-10 w-10 text-muted-foreground/30 mb-2" />
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Aucune adresse enregistrée
              </p>
            </div>
          )}
        </div>

        <div className="p-4 bg-muted/20 border-t border-border/60 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => goTo(safeIdx - 1)}
            disabled={isFirst}
            aria-label="Cuisine précédente"
            className={cn(
              'h-9 w-9 rounded-full flex items-center justify-center border transition-all cursor-pointer',
              isFirst
                ? 'border-border/40 text-muted-foreground/30 cursor-not-allowed'
                : 'border-border text-foreground hover:bg-muted active:scale-95 shadow-sm'
            )}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-[200px] px-1 py-1">
            {stats.map((_, i) => (
              <button
                type="button"
                key={i}
                onClick={() => goTo(i)}
                aria-label={`Aller à la page ${i + 1}`}
                className={cn(
                  'rounded-full transition-all duration-300 shrink-0 cursor-pointer',
                  i === safeIdx
                    ? 'h-2 w-6 bg-primary'
                    : 'h-2 w-2 bg-muted-foreground/25 hover:bg-primary/50'
                )}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => goTo(safeIdx + 1)}
            disabled={isLast}
            aria-label="Cuisine suivante"
            className={cn(
              'h-9 w-9 rounded-full flex items-center justify-center border transition-all cursor-pointer',
              isLast
                ? 'border-border/40 text-muted-foreground/30 cursor-not-allowed'
                : 'border-border text-foreground hover:bg-muted active:scale-95 shadow-sm'
            )}
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Culinary Passport Component ──────────────────────────────────────────
export function CulinaryPassport({
  stats,
  visits,
  customDishRules,
  outsideChecklistTastings,
}: CulinaryPassportProps) {
  const { user, userProfile } = useAuth();
  const { toast } = useToast();

  const effectiveRules = customDishRules ?? userProfile?.customDishRules ?? {};
  const effectiveOutsideTastings =
    outsideChecklistTastings ?? userProfile?.outsideChecklistTastings ?? {};

  const [placeFilter, setPlaceFilter] = useState<PassportPlaceCategoryFilter>('all');
  const [activeCategoryName, setActiveCategoryName] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<'places' | 'checklist'>('places');
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [isCollectionOpen, setIsCollectionOpen] = useState(false);
  const [isLearnerOpen, setIsLearnerOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [reclassifyTarget, setReclassifyTarget] = useState<{
    dish: UnclassifiedPassportDish;
    currentCuisine: string;
  } | null>(null);

  const restaurantStats = useMemo(
    () => (visits ? getCulinaryPassport(visits, effectiveRules, 'Restaurant') : []),
    [visits, effectiveRules]
  );
  const fastFoodStats = useMemo(
    () => (visits ? getCulinaryPassport(visits, effectiveRules, 'Fast Food') : []),
    [visits, effectiveRules]
  );

  const activeStats = useMemo(() => {
    if (!visits || placeFilter === 'all') return stats;
    return placeFilter === 'Restaurant' ? restaurantStats : fastFoodStats;
  }, [visits, placeFilter, stats, restaurantStats, fastFoodStats]);

  const activeCategory = useMemo(
    () =>
      activeCategoryName
        ? activeStats.find((s) => s.category === activeCategoryName) || null
        : null,
    [activeCategoryName, activeStats]
  );

  const openCategoryModal = useCallback((cat: CategoryStat) => {
    setActiveCategoryName(cat.category);
    setModalTab('places');
  }, []);

  const unclassifiedDishes = useMemo(
    () => (visits ? getUnclassifiedPassportDishes(visits, effectiveRules) : []),
    [visits, effectiveRules]
  );

  const checklistResult = useMemo(
    () =>
      activeCategory
        ? getCuisineIconicChecklist(
            activeCategory.category,
            visits || [],
            effectiveOutsideTastings,
            placeFilter,
            effectiveRules
          )
        : { unlocked: [], nextToUnlock: [], totalPoolSize: 0, remainingInPool: 0 },
    [activeCategory, visits, effectiveOutsideTastings, placeFilter, effectiveRules]
  );

  const checklistCompletedCount = checklistResult.unlocked.length;
  const hasChecklistTab = Boolean(activeCategory);

  const restaurantEscales = useMemo(
    () => restaurantStats.reduce((sum, s) => sum + s.count, 0),
    [restaurantStats]
  );
  const fastFoodEscales = useMemo(
    () => fastFoodStats.reduce((sum, s) => sum + s.count, 0),
    [fastFoodStats]
  );
  const totalEscales = useMemo(
    () => stats.reduce((sum, s) => sum + s.count, 0),
    [stats]
  );

  const getExplorerRank = (count: number) => {
    if (count >= 8)
      return {
        label: 'Légende Gastronomique',
        icon: Crown,
        color: 'text-amber-600 dark:text-amber-400',
      };
    if (count >= 5)
      return {
        label: 'Maître du Monde',
        icon: Globe,
        color: 'text-purple-600 dark:text-purple-400',
      };
    if (count >= 3)
      return {
        label: 'Explorateur Gourmand',
        icon: Compass,
        color: 'text-sky-600 dark:text-sky-400',
      };
    return {
      label: 'Novice Culinaire',
      icon: MapPin,
      color: 'text-slate-600 dark:text-slate-400',
    };
  };

  const rank = getExplorerRank(activeStats.length);
  const chartData = activeStats.filter((s) => s.percentage > 0 || s.count > 0);
  const activeEscales = useMemo(
    () => activeStats.reduce((sum, s) => sum + s.count, 0),
    [activeStats]
  );
  const hoveredStat = useMemo(
    () => (hoveredCategory ? chartData.find((s) => s.category === hoveredCategory) || null : null),
    [hoveredCategory, chartData]
  );
  const watermarkFlags = useMemo(() => {
    const source = activeStats.length > 0 ? activeStats : stats;
    const flags = source.slice(0, 6).map((s) => getCuisineMeta(s.category).flag);
    const defaults = ['🇹🇳', '🇮🇹', '🌙', '🇫🇷', '🇲🇽', '🇯🇵'];
    for (const f of defaults) {
      if (flags.length >= 6) break;
      if (!flags.includes(f)) flags.push(f);
    }
    return flags;
  }, [activeStats, stats]);
  const missingInsight = activeStats.slice(0, 5).find((s) => s.daysSinceLastVisit > 10);
  const customRulesCount = Object.keys(effectiveRules).length;

  const handleOpenReclassifyDish = useCallback(
    (dishName: string, placeName: string, currentCuisine: string) => {
      setReclassifyTarget({
        dish: {
          dishName,
          normalizedKey: dishName.toLowerCase().trim(),
          suggestedKeyword: suggestDishLearningKeyword(dishName),
          count: 1,
          places: placeName ? [placeName] : [],
          categories: [],
          lastDate: Date.now(),
        },
        currentCuisine,
      });
    },
    []
  );

  const handleMarkOutsideTasting = useCallback(
    async (dishId: string, label: string, place?: string, cuisineOverride?: string) => {
      const targetCuisine = cuisineOverride || activeCategory?.category;
      if (!user?.uid || !targetCuisine) return;
      const key = `${targetCuisine}::${dishId}`;
      await updateOutsideChecklistTasting(
        user.uid,
        key,
        { place: place?.trim() || undefined, date: Date.now() },
        effectiveOutsideTastings
      );
      toast({
        title: `✓ ${label} débloqué dehors !`,
        description: place?.trim()
          ? `Goûté chez ${place.trim()} · Un nouveau défi entre en jeu !`
          : 'Ajouté à tes plats débloqués · Un nouveau défi entre en jeu !',
      });
    },
    [user?.uid, activeCategory, effectiveOutsideTastings, toast]
  );

  const handleAddExtraOutside = useCallback(
    async (dishLabel: string, place?: string, cuisineOverride?: string) => {
      const targetCuisine = cuisineOverride || activeCategory?.category;
      if (!user?.uid || !targetCuisine) return;
      const slug = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const key = `${targetCuisine}::extra_${slug}`;
      await updateOutsideChecklistTasting(
        user.uid,
        key,
        {
          label: dishLabel.trim(),
          place: place?.trim() || undefined,
          date: Date.now(),
        },
        effectiveOutsideTastings
      );
      toast({
        title: `✨ ${dishLabel.trim()} débloqué dehors !`,
        description: 'Ajouté à ta collection illimitée.',
      });
    },
    [user?.uid, activeCategory, effectiveOutsideTastings, toast]
  );

  const handleRemoveManualOutside = useCallback(
    async (dishId: string, label: string, cuisineOverride?: string) => {
      const targetCuisine = cuisineOverride || activeCategory?.category;
      if (!user?.uid || !targetCuisine) return;
      const key = `${targetCuisine}::${dishId}`;
      await updateOutsideChecklistTasting(user.uid, key, null, effectiveOutsideTastings);
      toast({ title: `${label} retiré de la checklist` });
    },
    [user?.uid, activeCategory, effectiveOutsideTastings, toast]
  );

  const handleUpdateLearnedRule = useCallback(
    async (keyword: string, newCuisine: string) => {
      if (!user?.uid) return;
      await updateCustomDishRules(user.uid, { [keyword]: newCuisine }, effectiveRules);
      toast({
        title: `${getCuisineMeta(newCuisine).flag} Règle mise à jour`,
        description: `« ${keyword} » → ${newCuisine}`,
      });
    },
    [user?.uid, effectiveRules, toast]
  );

  const handleDeleteLearnedRule = useCallback(
    async (keyword: string) => {
      if (!user?.uid) return;
      await updateCustomDishRules(user.uid, { [keyword]: null }, effectiveRules);
      toast({ title: `Règle « ${keyword} » supprimée` });
    },
    [user?.uid, effectiveRules, toast]
  );

  if (stats.length === 0 && unclassifiedDishes.length === 0) return null;

  const activeMeta = activeCategory ? getCuisineMeta(activeCategory.category) : null;
  const centerFocusStat = hoveredStat || chartData[0] || null;
  const centerFocusMeta = centerFocusStat ? getCuisineMeta(centerFocusStat.category) : null;

  return (
    <>
      <Card className="border border-border/70 bg-card/90 backdrop-blur-xl shadow-md hover:shadow-xl transition-all duration-300 rounded-3xl overflow-hidden">
        {/* En-tête luxueux type couverture de passeport avec drapeaux discrets en filigrane */}
        <CardHeader className="relative overflow-hidden pb-4 pt-5 px-3.5 sm:px-6 bg-gradient-to-br from-slate-950 via-[#1f1927] to-[#2c1d13] text-white border-b border-amber-500/20 space-y-3.5">
          {/* Lueur dorée discrète */}
          <div className="absolute -top-12 -right-12 h-36 w-36 rounded-full bg-amber-400/10 blur-2xl pointer-events-none" />

          {/* Drapeaux en filigrane très discrets */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none select-none overflow-hidden"
          >
            <span className="absolute -top-2 right-4 text-5xl opacity-[0.11] rotate-12">
              {watermarkFlags[0]}
            </span>
            <span className="absolute top-6 right-20 text-4xl opacity-[0.09] -rotate-12">
              {watermarkFlags[1]}
            </span>
            <span className="absolute -bottom-3 right-12 text-5xl opacity-[0.10] rotate-6">
              {watermarkFlags[2]}
            </span>
            <span className="absolute top-1 right-36 text-3xl opacity-[0.08] -rotate-6 hidden sm:inline">
              {watermarkFlags[3]}
            </span>
            <span className="absolute bottom-2 right-32 text-4xl opacity-[0.08] rotate-12 hidden sm:inline">
              {watermarkFlags[4]}
            </span>
            <span className="absolute top-8 right-2 text-3xl opacity-[0.09] -rotate-12">
              {watermarkFlags[5]}
            </span>
          </div>

          <div className="relative z-10 flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-amber-400/25 to-orange-500/25 border border-amber-400/35 flex items-center justify-center text-amber-300 shadow-inner shrink-0">
              <Compass className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-base sm:text-lg font-black tracking-tight text-white whitespace-nowrap">
                Passeport Culinaire
              </CardTitle>
              <p className="text-xs text-amber-200/80 font-medium flex items-center gap-1.5 mt-0.5">
                <rank.icon className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                <span>
                  {rank.label} · {activeStats.length} spécialité{activeStats.length > 1 ? 's' : ''}
                </span>
              </p>
            </div>
          </div>

          {/* Filtres Tout / Restos / Fast Food sur une seule ligne sans jamais décaler ni tronquer */}
          {visits && (
            <div className="relative z-10 flex items-center gap-1 sm:gap-1.5 w-full p-1 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
              <button
                type="button"
                onClick={() => {
                  setPlaceFilter('all');
                  setActiveCategoryName(null);
                  setHoveredCategory(null);
                }}
                className={cn(
                  'grow basis-auto inline-flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-3 rounded-xl text-[10px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                  placeFilter === 'all'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                )}
              >
                <Globe className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span>Tout</span>
                <span
                  className={cn(
                    'text-[9px] sm:text-[10px] font-black px-1 sm:px-1.5 py-0.5 rounded-full leading-none',
                    placeFilter === 'all'
                      ? 'bg-slate-900/10 text-slate-900'
                      : 'bg-white/15 text-white/90'
                  )}
                >
                  {totalEscales}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlaceFilter('Restaurant');
                  setActiveCategoryName(null);
                  setHoveredCategory(null);
                }}
                className={cn(
                  'grow basis-auto inline-flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-3 rounded-xl text-[10px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                  placeFilter === 'Restaurant'
                    ? 'bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-sm'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                )}
              >
                <Pizza className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span>Restos</span>
                <span
                  className={cn(
                    'text-[9px] sm:text-[10px] font-black px-1 sm:px-1.5 py-0.5 rounded-full leading-none',
                    placeFilter === 'Restaurant'
                      ? 'bg-white/25 text-white'
                      : 'bg-white/15 text-white/90'
                  )}
                >
                  {restaurantEscales}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlaceFilter('Fast Food');
                  setActiveCategoryName(null);
                  setHoveredCategory(null);
                }}
                className={cn(
                  'grow basis-auto inline-flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-3 rounded-xl text-[10px] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                  placeFilter === 'Fast Food'
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                )}
              >
                <Sandwich className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span>Fast Food</span>
                <span
                  className={cn(
                    'text-[9px] sm:text-[10px] font-black px-1 sm:px-1.5 py-0.5 rounded-full leading-none',
                    placeFilter === 'Fast Food'
                      ? 'bg-white/25 text-white'
                      : 'bg-white/15 text-white/90'
                  )}
                >
                  {fastFoodEscales}
                </span>
              </button>
            </div>
          )}
        </CardHeader>

        <CardContent className="p-0">
          {/* Bannière intelligente si des plats sont encore sans spécialité */}
          {unclassifiedDishes.length > 0 && (
            <div className="px-4 sm:px-6 pt-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Brain className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground">
                      {unclassifiedDishes.length} plat{unclassifiedDishes.length > 1 ? 's' : ''} sans spécialité
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {unclassifiedDishes
                        .slice(0, 3)
                        .map((d) => d.dishName)
                        .join(', ')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLearnerOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-bold px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-all active:scale-95 shrink-0 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Classer &amp; apprendre</span>
                </button>
              </div>
            </div>
          )}

          {activeStats.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <UtensilsCrossed className="h-8 w-8 mx-auto text-muted-foreground/30" />
              <p className="text-xs font-bold text-muted-foreground">
                Aucune escale {placeFilter !== 'all' ? `en catégorie ${placeFilter}` : ''} enregistrée pour le moment.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border/60">
              {/* Gauche : Boussole Camembert dégradé interactif */}
              <div className="md:col-span-5 p-5 flex flex-col items-center justify-center relative bg-gradient-to-b from-card via-card to-muted/20 overflow-hidden">
                {centerFocusMeta && (
                  <div
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-44 w-44 rounded-full blur-2xl opacity-15 pointer-events-none transition-colors duration-500"
                    style={{ backgroundColor: centerFocusMeta.color }}
                  />
                )}

                <div className="h-52 w-full relative flex items-center justify-center">
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-44 w-44 rounded-full border border-dashed border-amber-500/25 pointer-events-none" />

                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <defs>
                        {chartData.map((entry, index) => {
                          const meta = getCuisineMeta(entry.category);
                          return (
                            <linearGradient
                              key={`grad-${entry.category}`}
                              id={`passportGrad-${index}`}
                              x1="0"
                              y1="0"
                              x2="1"
                              y2="1"
                            >
                              <stop offset="0%" stopColor={meta.gradStart} stopOpacity={1} />
                              <stop offset="100%" stopColor={meta.gradEnd} stopOpacity={0.95} />
                            </linearGradient>
                          );
                        })}
                      </defs>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={54}
                        outerRadius={78}
                        paddingAngle={4}
                        cornerRadius={8}
                        stroke="none"
                        dataKey="count"
                        onClick={(_, index) => chartData[index] && openCategoryModal(chartData[index])}
                        onMouseEnter={(_, index) =>
                          setHoveredCategory(chartData[index]?.category || null)
                        }
                        onMouseLeave={() => setHoveredCategory(null)}
                        cursor="pointer"
                      >
                        {chartData.map((entry, index) => {
                          const isDimmed =
                            hoveredCategory !== null && hoveredCategory !== entry.category;
                          return (
                            <Cell
                              key={entry.category}
                              fill={`url(#passportGrad-${index})`}
                              fillOpacity={isDimmed ? 0.35 : 1}
                              className="outline-none transition-opacity duration-200"
                            />
                          );
                        })}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload as CategoryStat;
                            const meta = getCuisineMeta(data.category);
                            return (
                              <div className="bg-popover/95 backdrop-blur-md text-popover-foreground px-3 py-2 rounded-xl shadow-xl border border-border text-xs font-bold">
                                <p className="font-black flex items-center gap-1.5">
                                  <span>{meta.flag}</span>
                                  <span>{data.category}</span>
                                </p>
                                <p className="text-muted-foreground mt-0.5">
                                  {data.count} escale{data.count > 1 ? 's' : ''} · {data.percentage}%
                                </p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Médaillon central dynamique */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[90px] w-[90px] rounded-full bg-card/95 border border-border/60 shadow-inner flex flex-col items-center justify-center px-2 text-center pointer-events-none">
                    {hoveredStat && centerFocusMeta ? (
                      <>
                        <span className="text-xl leading-none">{centerFocusMeta.flag}</span>
                        <p
                          className="text-sm font-black tracking-tight leading-tight mt-1"
                          style={{ color: centerFocusMeta.color }}
                        >
                          {hoveredStat.percentage}%
                        </p>
                        <p className="text-[9px] font-bold text-foreground/80 truncate max-w-[74px]">
                          {hoveredStat.category}
                        </p>
                      </>
                    ) : (
                      <>
                        <span className="text-lg leading-none">
                          {centerFocusMeta?.flag || '🌍'}
                        </span>
                        <p className="text-xl font-black text-foreground tracking-tight leading-none mt-1">
                          {activeEscales}
                        </p>
                        <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                          {chartData.length} cuisine{chartData.length > 1 ? 's' : ''}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {missingInsight ? (
                  <button
                    type="button"
                    onClick={() => openCategoryModal(missingInsight)}
                    className="mt-2 px-3 py-1.5 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/25 rounded-2xl flex items-center gap-2 cursor-pointer hover:bg-amber-500/15 transition-all text-left max-w-full"
                  >
                    <span className="text-sm shrink-0">✈️</span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 truncate">
                        Envie d&apos;évasion : <span className="underline">{missingInsight.category}</span>
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        Pas goûté depuis {missingInsight.daysSinceLastVisit} jours
                      </p>
                    </div>
                  </button>
                ) : (
                  <p className="mt-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="h-3 w-3 text-primary" /> Touchez une spécialité pour explorer
                  </p>
                )}
              </div>

              {/* Droite : Tampons d'Escales */}
              <div className="md:col-span-7 p-5 flex flex-col justify-between space-y-3 bg-card">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5 text-primary" /> Tampons d&apos;Escales
                  </p>
                  <span className="text-[10px] font-semibold text-muted-foreground">
                    Top découvertes
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeStats.slice(0, 6).map((s) => {
                    const meta = getCuisineMeta(s.category);
                    const isHovered = hoveredCategory === s.category;
                    return (
                      <button
                        type="button"
                        key={s.category}
                        className={cn(
                          'group/item text-left p-3 rounded-2xl border cursor-pointer transition-all duration-200 shadow-sm flex flex-col justify-between gap-2',
                          isHovered
                            ? 'border-primary/50 bg-primary/10 scale-[1.01]'
                            : 'border-border/60 bg-muted/20 hover:bg-muted/45 hover:border-primary/40'
                        )}
                        onMouseEnter={() => setHoveredCategory(s.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        onClick={() => openCategoryModal(s)}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xl shrink-0">{meta.flag}</span>
                            <span className="text-xs font-bold text-foreground truncate">
                              {s.category}
                            </span>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 group-hover/item:translate-x-0.5 group-hover/item:text-primary transition-all shrink-0" />
                        </div>

                        <div className="space-y-1 w-full">
                          <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground">
                            <span>
                              {s.count} {s.count > 1 ? 'visites' : 'visite'}
                            </span>
                            <span style={{ color: meta.color }}>{s.percentage}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{
                                width: `${Math.max(4, s.percentage)}%`,
                                backgroundColor: meta.color,
                              }}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 flex items-center justify-between gap-2 flex-wrap border-t border-border/40">
                  {customRulesCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => setIsRulesModalOpen(true)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground bg-muted/50 hover:bg-muted px-2.5 py-1 rounded-full border border-border/60 transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3 w-3 text-primary" />
                      <span>Règles apprises ({customRulesCount})</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      {activeStats.map((_, i) => (
                        <div
                          key={i}
                          className={cn(
                            'h-1.5 rounded-full transition-all',
                            i < 6 ? 'w-3 bg-primary' : 'w-1.5 bg-muted-foreground/30'
                          )}
                        />
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsCollectionOpen(true)}
                    className="text-[11px] font-black text-primary uppercase tracking-wider flex items-center gap-1 hover:gap-1.5 transition-all cursor-pointer ml-auto"
                  >
                    Feuilleter tout ({activeStats.length}) <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modale détail d'une spécialité : Adresses + Checklist Plats cultes goûtés dehors */}
      <Dialog
        open={!!activeCategory}
        onOpenChange={(open) => !open && setActiveCategoryName(null)}
      >
        <DialogContent className="w-[calc(100vw-1.25rem)] max-w-[calc(100vw-1.25rem)] sm:max-w-lg rounded-[2rem] p-0 gap-0 overflow-hidden border border-border/80 shadow-2xl bg-card max-h-[88dvh] flex flex-col">
          <ModalFrostFrame variant="dialog" />
          <div
            className={cn(
              'p-4 sm:p-6 text-white relative overflow-hidden shrink-0 bg-gradient-to-br',
              activeMeta?.gradient || 'from-primary via-orange-500 to-amber-500'
            )}
            style={
              activeMeta
                ? {
                    backgroundImage: `linear-gradient(135deg, ${activeMeta.gradStart}, ${activeMeta.gradEnd})`,
                  }
                : undefined
            }
          >
            <div className="absolute -right-4 -bottom-4 opacity-15 rotate-12 pointer-events-none select-none">
              <span className="text-[110px] leading-none">{activeMeta?.flag || '🍽️'}</span>
            </div>
            <DialogHeader className="relative z-10 text-left space-y-2 pr-6 min-w-0 w-full">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl shadow-sm shrink-0">
                  {activeMeta?.flag || '🍽️'}
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-2xl sm:text-3xl font-black font-headline tracking-tight uppercase text-white truncate">
                    {activeCategory?.category}
                  </DialogTitle>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className="text-[11px] font-bold bg-white/20 backdrop-blur-sm px-2.5 py-0.5 rounded-full">
                      {activeCategory?.count}{' '}
                      {(activeCategory?.count || 0) > 1 ? 'escales' : 'escale'}
                    </span>
                    <span className="text-[11px] font-bold bg-white/20 backdrop-blur-sm px-2.5 py-0.5 rounded-full">
                      {activeCategory?.percentage}% du carnet
                    </span>
                    {hasChecklistTab && (
                      <span className="text-[11px] font-bold bg-black/25 px-2.5 py-0.5 rounded-full">
                        {checklistCompletedCount} débloqué{checklistCompletedCount > 1 ? 's' : ''} dehors · ∞
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <DialogDescription className="text-white/90 text-xs sm:text-sm font-medium">
                Touche un plat pour changer sa spécialité, ou débloque de nouveaux défis goûtés dehors.
              </DialogDescription>

              {hasChecklistTab && (
                <div className="pt-0.5">
                  <SpecialtyTabPills
                    modalTab={modalTab}
                    onSelectTab={setModalTab}
                    placesCount={activeCategory?.topPlaces.length || 0}
                    checklistCompletedCount={checklistCompletedCount}
                  />
                </div>
              )}
            </DialogHeader>
          </div>

          <div className="p-5 space-y-2.5 bg-card overflow-y-auto flex-1 min-h-0">
            {modalTab === 'checklist' && hasChecklistTab && activeCategory ? (
              <IconicOutsideChecklist
                cuisine={activeCategory.category}
                checklist={checklistResult}
                onMarkOutside={handleMarkOutsideTasting}
                onRemoveManual={handleRemoveManualOutside}
                onAddExtraOutside={handleAddExtraOutside}
              />
            ) : activeCategory?.topPlaces && activeCategory.topPlaces.length > 0 ? (
              activeCategory.topPlaces.map((place, idx) => (
                <PassportPlaceCard
                  key={place.name}
                  place={place}
                  rankIndex={idx}
                  onDishClick={(dishName, placeName) =>
                    handleOpenReclassifyDish(dishName, placeName, activeCategory.category)
                  }
                />
              ))
            ) : (
              <div className="py-8 text-center text-muted-foreground text-xs font-medium">
                Aucune adresse répertoriée pour cette catégorie.
              </div>
            )}
          </div>

          <div className="px-5 py-3 bg-muted/25 border-t border-border/60 flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                Passeport KolYoum
              </p>
            </div>
            <div className="flex items-center gap-3">
              {customRulesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setIsRulesModalOpen(true)}
                  className="text-[11px] font-bold text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                >
                  Règles ({customRulesCount})
                </button>
              )}
              {unclassifiedDishes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategoryName(null);
                    setIsLearnerOpen(true);
                  }}
                  className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                >
                  + {unclassifiedDishes.length} plat(s) à classer
                </button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Carrousel swipeable */}
      <CollectionCarousel
        stats={activeStats}
        open={isCollectionOpen}
        onClose={() => setIsCollectionOpen(false)}
        onDishClick={handleOpenReclassifyDish}
        visits={visits || []}
        outsideTastings={effectiveOutsideTastings}
        placeFilter={placeFilter}
        rules={effectiveRules}
        onMarkOutside={handleMarkOutsideTasting}
        onRemoveManual={handleRemoveManualOutside}
        onAddExtraOutside={handleAddExtraOutside}
      />

      {/* Modale d'apprentissage pour les plats sans spécialité */}
      <DishSpecialtyLearnerDialog
        open={isLearnerOpen}
        onOpenChange={setIsLearnerOpen}
        dishes={unclassifiedDishes}
      />

      {/* Modale de reclassement en 1 tap d'un plat existant */}
      <DishSpecialtyLearnerDialog
        open={Boolean(reclassifyTarget)}
        onOpenChange={(open) => !open && setReclassifyTarget(null)}
        dishes={reclassifyTarget ? [reclassifyTarget.dish] : []}
        mode="reclassify"
        currentCuisine={reclassifyTarget?.currentCuisine}
      />

      {/* Modale de gestion des règles apprises */}
      <LearnedRulesModal
        open={isRulesModalOpen}
        onOpenChange={setIsRulesModalOpen}
        rules={effectiveRules}
        onUpdateRule={handleUpdateLearnedRule}
        onDeleteRule={handleDeleteLearnedRule}
      />
    </>
  );
}
