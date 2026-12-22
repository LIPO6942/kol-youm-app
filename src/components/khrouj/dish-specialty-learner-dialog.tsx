'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles,
  Check,
  Brain,
  Plus,
  Loader2,
  MapPin,
  Tag,
} from 'lucide-react';
import {
  CUISINE_OPTIONS,
  detectDishCuisine,
  getCuisineMeta,
  getDishEmoji,
  type UnclassifiedPassportDish,
} from '@/lib/khrouj-stats-utils';
import { updateCustomDishRules } from '@/lib/firebase/firestore';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import ModalFrostFrame from '@/components/5amem/modal-frost-frame';

interface DishSpecialtyLearnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dishes: UnclassifiedPassportDish[];
  mode?: 'learn' | 'reclassify';
  currentCuisine?: string;
  onLearned?: (learnedCount: number) => void;
}

export function DishSpecialtyLearnerDialog({
  open,
  onOpenChange,
  dishes,
  mode = 'learn',
  currentCuisine,
  onLearned,
}: DishSpecialtyLearnerDialogProps) {
  const { user, userProfile } = useAuth();
  const { toast } = useToast();

  const [sessionRules, setSessionRules] = useState<Record<string, string>>({});
  const [keywordInput, setKeywordInput] = useState('');
  const [customCuisineInput, setCustomCuisineInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [learnedCount, setLearnedCount] = useState(0);

  const mergedRules = useMemo(
    () => ({
      ...(userProfile?.customDishRules || {}),
      ...sessionRules,
    }),
    [userProfile?.customDishRules, sessionRules]
  );

  // En mode 'learn', filtrer dynamiquement les plats déjà classés ; en mode 'reclassify', afficher le plat ciblé
  const remainingDishes = useMemo(
    () =>
      mode === 'reclassify'
        ? dishes
        : dishes.filter((d) => !detectDishCuisine(d.dishName, mergedRules)),
    [dishes, mergedRules, mode]
  );

  const currentDish = remainingDishes[0] || null;

  useEffect(() => {
    if (open) {
      setSessionRules({});
      setLearnedCount(0);
      setCustomCuisineInput('');
      setShowCustomInput(false);
    }
  }, [open]);

  useEffect(() => {
    if (currentDish) {
      setKeywordInput(currentDish.suggestedKeyword || currentDish.normalizedKey);
      setCustomCuisineInput('');
      setShowCustomInput(false);
    }
  }, [currentDish?.normalizedKey]);

  // Fermer proprement dès que tous les plats sont classés (ou immédiatement après reclassement)
  useEffect(() => {
    if (!open || learnedCount === 0) return;
    if (mode === 'reclassify' || remainingDishes.length === 0) {
      onLearned?.(learnedCount);
      onOpenChange(false);
    }
  }, [open, remainingDishes.length, learnedCount, mode, onLearned, onOpenChange]);

  const allCuisineChoices = useMemo(() => {
    const customCuisines = Object.values(mergedRules).filter(Boolean);
    return Array.from(new Set([...CUISINE_OPTIONS, ...customCuisines]));
  }, [mergedRules]);

  const handleAssignCuisine = async (cuisineLabel: string) => {
    const cleanCuisine = cuisineLabel.trim();
    const cleanKeyword = (keywordInput || currentDish?.suggestedKeyword || currentDish?.normalizedKey || '')
      .trim()
      .toLowerCase();

    if (!cleanCuisine || !cleanKeyword || !currentDish) return;

    setIsSaving(true);
    try {
      const rulesToSave: Record<string, string> = { [cleanKeyword]: cleanCuisine };
      if (!detectDishCuisine(currentDish.dishName, rulesToSave)) {
        rulesToSave[currentDish.normalizedKey] = cleanCuisine;
      }

      const nextSessionRules = { ...sessionRules, ...rulesToSave };
      setSessionRules(nextSessionRules);

      if (user?.uid) {
        await updateCustomDishRules(
          user.uid,
          rulesToSave,
          userProfile?.customDishRules || {}
        );
      }

      const nextCount = learnedCount + 1;
      setLearnedCount(nextCount);

      toast({
        title: `${getCuisineMeta(cleanCuisine).flag} ${mode === 'reclassify' ? 'Plat reclassé !' : 'Spécialité apprise !'}`,
        description: `« ${cleanKeyword} » sera désormais classé en ${cleanCuisine}.`,
      });
      if (mode === 'reclassify') {
        onLearned?.(nextCount);
        onOpenChange(false);
      }
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: "Impossible d'enregistrer cette spécialité pour le moment.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!open || !currentDish) return null;

  const dishEmoji = getDishEmoji(currentDish.dishName);
  const showExactSwitch =
    currentDish.suggestedKeyword &&
    currentDish.normalizedKey &&
    currentDish.suggestedKeyword !== currentDish.normalizedKey;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-md rounded-3xl p-0 overflow-hidden border border-border/80 shadow-2xl bg-card max-h-[90dvh] flex flex-col">
        <ModalFrostFrame variant="dialog" />
        {/* Header élégant */}
        <div className="relative bg-gradient-to-br from-primary via-orange-500 to-amber-500 px-5 py-5 text-white shrink-0 overflow-hidden">
          <div className="absolute -right-5 -bottom-5 opacity-15 rotate-12 pointer-events-none">
            <Brain className="h-28 w-28" />
          </div>
          <DialogHeader className="relative z-10 text-left space-y-1.5">
            <div className="flex items-center justify-between gap-2 pr-6">
              <Badge className="bg-white/20 hover:bg-white/20 text-white border-white/30 text-[10px] font-bold uppercase tracking-wider gap-1">
                <Sparkles className="h-3 w-3" />
                <span>{mode === 'reclassify' ? 'Reclassement rapide' : 'Apprentissage culinaire'}</span>
              </Badge>
              {mode === 'learn' && remainingDishes.length > 1 && (
                <span className="text-[11px] font-black bg-black/20 px-2.5 py-0.5 rounded-full">
                  {remainingDishes.length} restant{remainingDishes.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <DialogTitle className="text-lg sm:text-xl font-black tracking-tight text-white leading-snug">
              {mode === 'reclassify'
                ? 'Modifier la spécialité de ce plat'
                : 'Quelle est la spécialité de ce plat ?'}
            </DialogTitle>
            <DialogDescription className="text-white/90 text-xs leading-relaxed">
              {mode === 'reclassify'
                ? 'Choisissez la nouvelle spécialité en 1 tap : la règle sera mémorisée automatiquement.'
                : 'KolYoum ne reconnaît pas encore ce plat et retiendra votre réponse pour tous les prochains.'}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Carte du plat inconnu */}
          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-muted/40 border border-border/70">
            <div className="h-11 w-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-2xl shrink-0">
              {dishEmoji}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-black text-sm sm:text-base text-foreground break-words">
                  {currentDish.dishName}
                </p>
                {mode === 'reclassify' && currentCuisine && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
                    Actuel : {getCuisineMeta(currentCuisine).flag} {currentCuisine}
                  </span>
                )}
              </div>
              {currentDish.places.length > 0 && (
                <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                  <MapPin className="h-3 w-3 shrink-0 text-primary" />
                  <span className="truncate">{currentDish.places.slice(0, 2).join(', ')}</span>
                </p>
              )}
            </div>
          </div>

          {/* Mot-clé mémorisé */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Tag className="h-3 w-3 text-primary" />
                <span>Mot-clé retenu</span>
              </label>
              {showExactSwitch && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setKeywordInput(currentDish.suggestedKeyword)}
                    className={cn(
                      'text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors cursor-pointer',
                      keywordInput === currentDish.suggestedKeyword
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
                    )}
                  >
                    {currentDish.suggestedKeyword}
                  </button>
                  <button
                    type="button"
                    onClick={() => setKeywordInput(currentDish.normalizedKey)}
                    className={cn(
                      'text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors cursor-pointer',
                      keywordInput === currentDish.normalizedKey
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
                    )}
                  >
                    Plat exact
                  </button>
                </div>
              )}
            </div>
            <Input
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Mot-clé à mémoriser..."
              className="h-9 text-sm rounded-xl"
            />
            <p className="text-[11px] text-muted-foreground">
              Tout plat contenant « <span className="font-semibold text-foreground">{keywordInput || currentDish.suggestedKeyword}</span> » aura automatiquement cette spécialité.
            </p>
          </div>

          {/* Choix rapide des spécialités */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Choisir la spécialité
            </p>
            <div className="grid grid-cols-2 gap-2">
              {allCuisineChoices.map((cuisine) => {
                const meta = getCuisineMeta(cuisine);
                const isCurrent = mode === 'reclassify' && currentCuisine === cuisine;
                return (
                  <button
                    key={cuisine}
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleAssignCuisine(cuisine)}
                    className={cn(
                      'flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50',
                      isCurrent
                        ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                        : 'border-border/70 bg-muted/25 hover:bg-primary/10 hover:border-primary/40'
                    )}
                  >
                    <span className="text-lg shrink-0">{meta.flag}</span>
                    <span className="text-xs font-bold text-foreground truncate">{cuisine}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Option spécialité personnalisée */}
          {showCustomInput ? (
            <div className="flex items-center gap-2 pt-1">
              <Input
                autoFocus
                value={customCuisineInput}
                onChange={(e) => setCustomCuisineInput(e.target.value)}
                placeholder="Ex: Marocain, Péruvien, Africain..."
                className="h-9 text-sm rounded-xl flex-1"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customCuisineInput.trim()) {
                    e.preventDefault();
                    handleAssignCuisine(customCuisineInput);
                  }
                }}
              />
              <Button
                type="button"
                size="sm"
                disabled={isSaving || !customCuisineInput.trim()}
                onClick={() => handleAssignCuisine(customCuisineInput)}
                className="h-9 rounded-xl gap-1 font-bold"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                <span>Valider</span>
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowCustomInput(true)}
              className="w-full py-2 rounded-xl border border-dashed border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-primary/40 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Autre spécialité personnalisée...</span>
            </button>
          )}
        </div>

        <div className="px-5 py-3 bg-muted/25 border-t border-border/60 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-muted-foreground">
            {learnedCount > 0 ? `${learnedCount} apprise${learnedCount > 1 ? 's' : ''}` : 'Sauvegardé automatiquement'}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Plus tard
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
