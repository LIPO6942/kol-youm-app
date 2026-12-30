'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Trash2,
  RotateCcw,
  ShieldCheck,
  Columns2,
  SlidersHorizontal,
  Check,
  FlaskConical,
  Info,
} from 'lucide-react';
import type { WardrobeItem } from '@/lib/firebase/firestore';
import { updateWardrobeItemTransform } from '@/lib/firebase/firestore';
import {
  GARMENT_SUBTYPE_OPTIONS,
  getValidationCriteriaLabels,
  type GarmentSubType,
  type WardrobeGarmentAnalysis,
  type WardrobeProductTransform,
  type WardrobeTransformValidation,
} from '@/lib/stylek/product-image-transform';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type PipelineStepId = 'idle' | 'analyze' | 'generate' | 'validate' | 'saving' | 'done' | 'error';

interface ProductImageTransformDialogProps {
  item: WardrobeItem | null;
  userId: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isItemLocked: boolean;
  onLockChange: (itemId: string, locked: boolean) => void;
  onTransformUpdated: () => void | Promise<void>;
}

const STEP_LABELS: Array<{ id: PipelineStepId; label: string; pct: number }> = [
  { id: 'analyze', label: '1. Analyse IA du vêtement (Groq Vision)', pct: 24 },
  { id: 'generate', label: '2. Reconstruction studio générative (FLUX.2)', pct: 62 },
  { id: 'validate', label: '3. Contrôle qualité 7 critères avant/après', pct: 86 },
  { id: 'saving', label: '4. Sauvegarde isolée (original intact)', pct: 95 },
];

export function ProductImageTransformDialog({
  item,
  userId,
  isOpen,
  onOpenChange,
  isItemLocked,
  onLockChange,
  onTransformUpdated,
}: ProductImageTransformDialogProps) {
  const { toast } = useToast();
  const [requestedSubType, setRequestedSubType] = useState<GarmentSubType>('auto');
  const [step, setStep] = useState<PipelineStepId>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState<'slider' | 'side'>('slider');
  const [sliderPct, setSliderPct] = useState(50);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const [qualityMode, setQualityMode] = useState<'max_fidelity' | 'fast'>('max_fidelity');
  const compareBoxRef = useRef<HTMLDivElement>(null);
  const [isDeletingResult, setIsDeletingResult] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  const updateSliderFromClientX = (clientX: number) => {
    const el = compareBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPct(Math.max(0, Math.min(100, Math.round(rawPct * 10) / 10)));
  };

  const [localTransform, setLocalTransform] = useState<WardrobeProductTransform | null>(
    item?.productImageTransform || null
  );

  useEffect(() => {
    if (isOpen && item) {
      setLocalTransform(item.productImageTransform || null);
      setRequestedSubType(item.productImageTransform?.requestedSubType || 'auto');
      setStep(item.productImageTransform?.status === 'ready' ? 'done' : 'idle');
      setErrorMessage(
        item.productImageTransform?.status === 'failed'
          ? item.productImageTransform.error || 'Échec de la dernière transformation.'
          : null
      );
      setSliderPct(50);
    }
  }, [isOpen, item?.id, item?.productImageTransform]);

  if (!item) return null;

  const isRunning =
    isItemLocked || step === 'analyze' || step === 'generate' || step === 'validate' || step === 'saving';

  const progressValue =
    step === 'done'
      ? 100
      : step === 'error'
        ? 0
        : STEP_LABELS.find((s) => s.id === step)?.pct || 0;

  const hasReadyImage =
    localTransform?.status === 'ready' && Boolean(localTransform.transformedImageUrl);

  const handleRunTransformation = async () => {
    if (isRunning || !item.photoDataUri) return;

    const startedAt = Date.now();
    setErrorMessage(null);
    onLockChange(item.id, true);

    const clientGroqKey =
      typeof window !== 'undefined'
        ? localStorage.getItem('kolyoum_groq_api_key') || undefined
        : undefined;

    let analysis: WardrobeGarmentAnalysis | null = null;
    let previousToCleanup: WardrobeProductTransform | null =
      localTransform?.status === 'ready' ? localTransform : null;

    try {
      // ── Étape 1 : Analyse du vêtement (Groq Vision -> repli CF Vision) ──
      setStep('analyze');
      const analyzeRes = await fetch('/api/wardrobe/transform-product-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'analyze',
          itemId: item.id,
          imageUrl: item.photoDataUri,
          itemType: item.type,
          itemStyle: item.style,
          requestedSubType,
          clientGroqKey,
        }),
      });
      const analyzeData = await analyzeRes.json().catch(() => null);
      if (!analyzeRes.ok || !analyzeData?.success) {
        throw new Error(analyzeData?.error || `Échec de l’analyse (HTTP ${analyzeRes.status}).`);
      }
      analysis = analyzeData.analysis as WardrobeGarmentAnalysis;

      // ── Étape 2 : Génération / Reconstruction studio (FLUX.2 Klein / Dev via Cloudflare) ──
      setStep('generate');
      const genRes = await fetch('/api/wardrobe/transform-product-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate',
          itemId: item.id,
          imageUrl: item.photoDataUri,
          itemType: item.type,
          itemStyle: item.style,
          requestedSubType,
          qualityMode,
          analysis,
        }),
      });
      const genData = await genRes.json().catch(() => null);
      if (!genRes.ok || !genData?.success || !genData?.transformedImageUrl) {
        throw new Error(
          genData?.error || `Échec de la transformation générative (HTTP ${genRes.status}).`
        );
      }

      // ── Étape 3 : Contrôle qualité honnête sur les 7 critères (Groq Vision 2 images) ──
      setStep('validate');
      let validation: WardrobeTransformValidation | undefined;
      try {
        const valRes = await fetch('/api/wardrobe/transform-product-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'validate',
            itemId: item.id,
            imageUrl: item.photoDataUri,
            transformedImageUrl: genData.transformedImageUrl,
            clientGroqKey,
          }),
        });
        const valData = await valRes.json().catch(() => null);
        if (valRes.ok && valData?.success && valData.validation) {
          validation = valData.validation as WardrobeTransformValidation;
        }
      } catch {
        // Ne pas jeter un rendu généré réussi si seule l'auto-évaluation a expiré
      }

      // ── Étape 4 : Sauvegarde non destructive dans Firestore (original intact) ──
      setStep('saving');
      const record: WardrobeProductTransform = {
        status: 'ready',
        transformedImageUrl: genData.transformedImageUrl,
        transformedPublicId: genData.transformedPublicId,
        storageBackend: genData.storageBackend || 'cloudinary',
        engine: genData.engine || '@cf/black-forest-labs/flux-2-klein-4b',
        createdAt: Date.now(),
        durationMs: Date.now() - startedAt,
        approved: false,
        requestedSubType,
        analysis,
        validation,
        isExperimental: true,
      };

      // Éviter d'écrire une image inline géante dans Firestore si Cloudinary était hors ligne
      if (record.storageBackend === 'cloudinary') {
        await updateWardrobeItemTransform(userId, item.id, record);
        await onTransformUpdated();
        // Nettoyer l'ancien essai uniquement après le succès complet du nouvel enregistrement
        if (
          previousToCleanup?.transformedImageUrl &&
          previousToCleanup.transformedImageUrl !== item.photoDataUri &&
          previousToCleanup.transformedPublicId !== record.transformedPublicId
        ) {
          fetch('/api/wardrobe/delete-transformed-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              transformedImageUrl: previousToCleanup.transformedImageUrl,
              transformedPublicId: previousToCleanup.transformedPublicId,
              originalImageUrl: item.photoDataUri,
            }),
          }).catch(() => {});
        }
      }

      setLocalTransform(record);
      setStep('done');
      toast({
        title: 'Transformation terminée',
        description:
          record.storageBackend === 'cloudinary'
            ? 'Nouveau rendu enregistré sans modifier l’image originale.'
            : 'Aperçu généré localement (identifiants Cloudinary serveur absents pour la sauvegarde).',
      });
    } catch (err: any) {
      const msg = err?.message || 'Erreur inconnue durant la transformation.';
      setErrorMessage(msg);
      setStep('error');
      const failedRecord: WardrobeProductTransform = {
        status: 'failed',
        engine: '@cf/black-forest-labs/flux-2-klein-4b',
        createdAt: Date.now(),
        durationMs: Date.now() - startedAt,
        approved: false,
        requestedSubType,
        ...(analysis ? { analysis } : {}),
        error: msg,
        isExperimental: true,
      };
      // Ne pas écraser un ancien rendu réussi si l'utilisateur a simplement échoué une relance
      if (!previousToCleanup) {
        setLocalTransform(failedRecord);
        updateWardrobeItemTransform(userId, item.id, failedRecord)
          .then(() => onTransformUpdated())
          .catch(() => {});
      }
      toast({
        variant: 'destructive',
        title: 'Échec de la transformation',
        description: msg,
      });
    } finally {
      onLockChange(item.id, false);
    }
  };

  const handleToggleApproval = async (approved: boolean) => {
    if (!localTransform || localTransform.status !== 'ready' || isApproving) return;
    if (localTransform.storageBackend !== 'cloudinary') {
      toast({
        variant: 'destructive',
        title: 'Sauvegarde distante requise',
        description:
          'Configurez CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET côté serveur pour valider et persister ce rendu.',
      });
      return;
    }
    setIsApproving(true);
    try {
      const updated: WardrobeProductTransform = { ...localTransform, approved };
      await updateWardrobeItemTransform(userId, item.id, updated);
      setLocalTransform(updated);
      await onTransformUpdated();
      toast({
        title: approved ? 'Rendu validé' : 'Retour à l’original',
        description: approved
          ? 'La garde-robe affiche désormais cette version studio. La photo originale reste intacte.'
          : 'La carte garde-robe réaffiche la photo originale.',
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erreur de validation',
        description: err?.message || 'Impossible de mettre à jour la validation.',
      });
    } finally {
      setIsApproving(false);
    }
  };

  const handleDeleteResult = async () => {
    if (!localTransform || isDeletingResult || isRunning) return;
    setIsDeletingResult(true);
    try {
      if (
        localTransform.transformedImageUrl &&
        localTransform.transformedImageUrl !== item.photoDataUri
      ) {
        await fetch('/api/wardrobe/delete-transformed-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transformedImageUrl: localTransform.transformedImageUrl,
            transformedPublicId: localTransform.transformedPublicId,
            originalImageUrl: item.photoDataUri,
          }),
        });
      }
      if (item.productImageTransform) {
        await updateWardrobeItemTransform(userId, item.id, null);
        await onTransformUpdated();
      }
      setLocalTransform(null);
      setErrorMessage(null);
      setStep('idle');
      toast({
        title: 'Résultat supprimé',
        description: 'Votre photo originale est intacte. Vous pouvez recommencer le test.',
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: err?.message || 'Impossible de supprimer le résultat.',
      });
    } finally {
      setIsDeletingResult(false);
    }
  };

  const validationCriteria = localTransform?.validation
    ? getValidationCriteriaLabels(localTransform.validation)
    : [];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!isRunning || !open) onOpenChange(open); }}>
      <DialogContent className="w-[95vw] sm:max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 rounded-3xl">
        <DialogHeader className="text-left space-y-1.5 pr-6">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35 text-[10px] font-bold uppercase gap-1">
              <FlaskConical className="h-3 w-3" />
              <span>Expérimental • 1 article à la fois</span>
            </Badge>
            <Badge variant="outline" className="text-[10px] font-semibold gap-1 border-emerald-500/35 text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              <span>Original protégé</span>
            </Badge>
          </div>
          <DialogTitle className="text-lg sm:text-xl font-headline font-black flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary shrink-0" />
            <span>AI Product Image Transformation</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Transforme cette photo existante ({item.style} • {item.type}) en packshot catalogue fond blanc via un modèle génératif d’édition d’images (FLUX.2), sans jamais écraser l’original.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Sélecteur de catégorie de test + mode fidélité */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1.5 flex-1">
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Type de pièce pour ce test
              </p>
              <div className="flex flex-wrap gap-1.5">
                {GARMENT_SUBTYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setRequestedSubType(opt.value)}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer disabled:opacity-50',
                      requestedSubType === opt.value
                        ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                        : 'bg-muted/50 hover:bg-muted text-foreground border-border'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 shrink-0">
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Mode rendu IA
              </p>
              <div className="inline-flex rounded-full border bg-muted/50 p-0.5 gap-0.5">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setQualityMode('max_fidelity')}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50',
                    qualityMode === 'max_fidelity'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Fidélité max
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setQualityMode('fast')}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50',
                    qualityMode === 'fast'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Rapide
                </button>
              </div>
            </div>
          </div>

          {/* Barre de progression réelle par étape */}
          {isRunning && (
            <div className="p-3.5 rounded-2xl border border-primary/25 bg-primary/[0.05] space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-foreground">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>{STEP_LABELS.find((s) => s.id === step)?.label || 'Traitement en cours…'}</span>
                </span>
                <span className="font-mono text-[11px] text-primary">{progressValue}%</span>
              </div>
              <Progress value={progressValue} className="h-2" />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
                {STEP_LABELS.map((s) => {
                  const currentIdx = STEP_LABELS.findIndex((x) => x.id === step);
                  const idx = STEP_LABELS.findIndex((x) => x.id === s.id);
                  const done = idx < currentIdx;
                  const active = idx === currentIdx;
                  return (
                    <span
                      key={s.id}
                      className={cn(
                        'text-[10px] px-2 py-1 rounded-lg border truncate',
                        done
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-semibold'
                          : active
                            ? 'bg-primary/15 border-primary/40 text-primary font-bold'
                            : 'bg-background/60 border-border/60 text-muted-foreground'
                      )}
                    >
                      {s.label.split(' (')[0]}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bannière d'erreur explicite */}
          {errorMessage && (
            <div className="p-3.5 rounded-2xl border border-destructive/40 bg-destructive/10 text-xs text-destructive flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <p className="font-bold">Échec honnête de la transformation</p>
                <p className="break-words">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Zone visuelle Avant / Après */}
          {hasReadyImage && localTransform?.transformedImageUrl ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-muted border">
                  <button
                    type="button"
                    onClick={() => setCompareMode('slider')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer',
                      compareMode === 'slider' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span>Curseur</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMode('side')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer',
                      compareMode === 'side' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    <Columns2 className="h-3 w-3" />
                    <span>Côte à côte</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-muted-foreground font-mono">
                  <Badge variant="outline" className="text-[10px] font-mono">
                    {localTransform.engine.split('/').pop()}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px]',
                      localTransform.storageBackend === 'cloudinary'
                        ? 'border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                        : 'border-amber-500/35 text-amber-700 dark:text-amber-300'
                    )}
                  >
                    {localTransform.storageBackend === 'cloudinary'
                      ? 'Nouveau fichier Cloudinary'
                      : 'Aperçu local non sauvegardé'}
                  </Badge>
                </div>
              </div>

              {compareMode === 'slider' ? (
                <div className="space-y-2">
                  <div
                    ref={compareBoxRef}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setIsDraggingSlider(true);
                      updateSliderFromClientX(e.clientX);
                    }}
                    onPointerMove={(e) => {
                      if (!isDraggingSlider) return;
                      updateSliderFromClientX(e.clientX);
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                      setIsDraggingSlider(false);
                    }}
                    onPointerCancel={() => setIsDraggingSlider(false)}
                    className="relative aspect-square max-h-[380px] mx-auto rounded-2xl overflow-hidden border bg-white select-none touch-none cursor-ew-resize"
                  >
                    {/* Après (fond blanc catalogue) */}
                    <img
                      src={localTransform.transformedImageUrl}
                      alt="Résultat transformé IA"
                      draggable={false}
                      className="w-full h-full object-contain bg-white pointer-events-none select-none"
                    />
                    {/* Avant (clippé selon sliderPct) */}
                    <div
                      className="absolute inset-0 overflow-hidden pointer-events-none"
                      style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                    >
                      <img
                        src={item.photoDataUri}
                        alt="Photo originale"
                        draggable={false}
                        className="w-full h-full object-contain bg-slate-100 dark:bg-slate-900 pointer-events-none select-none"
                      />
                    </div>
                    {/* Ligne de séparation glissable */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-primary shadow-md pointer-events-none"
                      style={{ left: `${sliderPct}%` }}
                    >
                      <span
                        className={cn(
                          'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-xl border-2 border-white text-xs font-bold transition-transform',
                          isDraggingSlider && 'scale-110'
                        )}
                      >
                        ↔
                      </span>
                    </div>
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold backdrop-blur-xs pointer-events-none">
                      Avant
                    </span>
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-emerald-600/90 text-white text-[10px] font-bold backdrop-blur-xs pointer-events-none">
                      Après IA
                    </span>
                  </div>
                  <p className="text-center text-[10.5px] text-muted-foreground">
                    Glissez directement le curseur à gauche ou à droite sur la photo
                  </p>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={0.5}
                    value={sliderPct}
                    onChange={(e) => setSliderPct(Number(e.target.value))}
                    aria-label="Comparer avant et après"
                    className="w-full max-w-md mx-auto block accent-primary cursor-pointer"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-muted-foreground text-center">Avant (Originale)</p>
                    <div className="aspect-square rounded-2xl overflow-hidden border bg-muted flex items-center justify-center">
                      <img src={item.photoDataUri} alt="Originale" className="w-full h-full object-contain" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 text-center">Après (Catalogue IA)</p>
                    <div className="aspect-square rounded-2xl overflow-hidden border border-emerald-500/35 bg-white flex items-center justify-center">
                      <img src={localTransform.transformedImageUrl} alt="Transformée IA" className="w-full h-full object-contain bg-white" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3 items-center">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-muted-foreground">Image originale (récupérée automatiquement)</p>
                <div className="aspect-square max-h-[280px] rounded-2xl overflow-hidden border bg-muted flex items-center justify-center">
                  <img
                    src={item.photoDataUri}
                    alt={`${item.style} ${item.type}`}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
              <div className="rounded-2xl border border-dashed border-primary/35 bg-primary/[0.04] p-4 space-y-2 text-xs text-muted-foreground leading-relaxed">
                <p className="font-bold text-foreground flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-primary shrink-0" />
                  <span>Pipeline réellement exécuté</span>
                </p>
                <ol className="list-decimal list-inside space-y-1 text-[11px]">
                  <li>Analyse vision du vêtement (Groq <code>qwen3.8-27b</code>).</li>
                  <li>Transformation générative multi-références (<strong>FLUX.2 Klein / Dev</strong>) : retrait du fond &amp; mannequin + reconstruction 3D fond blanc.</li>
                  <li>Enregistrement dans un <strong>nouveau fichier</strong> isolé (original jamais écrasé).</li>
                  <li>Contrôle qualité honnête sur les <strong>7 critères</strong>.</li>
                </ol>
                <p className="text-[10.5px] italic pt-1">
                  Note : aucun simple détourage (<code>rembg</code>) ne sera présenté comme une transformation générative.
                </p>
              </div>
            </div>
          )}

          {/* Analyse IA détectée */}
          {localTransform?.analysis && (
            <div className="p-3 rounded-2xl bg-muted/50 border text-[11px] space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-foreground">
                  Analyse : {localTransform.analysis.garmentLabelFr}
                </span>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {localTransform.analysis.analyzerModel}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline" className="text-[10px]">
                  {localTransform.analysis.hasPersonOrMannequin
                    ? 'Mannequin / personne détecté'
                    : 'Sans personne détectée'}
                </Badge>
                {localTransform.analysis.dominantColors.map((c) => (
                  <Badge key={c} variant="secondary" className="text-[10px]">
                    {c}
                  </Badge>
                ))}
                {localTransform.analysis.fabricAndTexture && (
                  <Badge variant="outline" className="text-[10px]">
                    {localTransform.analysis.fabricAndTexture}
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Grille des 7 critères de validation */}
          {localTransform?.validation && (
            <div className="p-3.5 rounded-2xl border bg-card space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-foreground">
                  Contrôle qualité ({localTransform.validation.validatorModel === 'manual-required'
                    ? 'manuel requis'
                    : `${localTransform.validation.scoreOutOf7}/7`})
                </span>
                <Badge
                  className={cn(
                    'text-[10px] font-bold',
                    localTransform.validation.verdict === 'approved_candidate'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                      : localTransform.validation.verdict === 'rejected'
                        ? 'bg-destructive/15 text-destructive border-destructive/35'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35'
                  )}
                >
                  {localTransform.validation.verdict === 'approved_candidate'
                    ? 'Prêt pour catalogue'
                    : localTransform.validation.verdict === 'rejected'
                      ? 'À refaire'
                      : 'À vérifier visuellement'}
                </Badge>
              </div>

              {localTransform.validation.validatorModel !== 'manual-required' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {validationCriteria.map((c) => (
                    <div
                      key={c.key}
                      className={cn(
                        'flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-xl border',
                        c.passed
                          ? 'bg-emerald-500/[0.08] border-emerald-500/25 text-emerald-800 dark:text-emerald-200'
                          : 'bg-rose-500/[0.08] border-rose-500/30 text-rose-800 dark:text-rose-200'
                      )}
                    >
                      {c.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                      )}
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-muted-foreground leading-snug">
                {localTransform.validation.summary}
              </p>

              {localTransform.validation.issues.length > 0 && (
                <ul className="list-disc list-inside text-[11px] text-amber-800 dark:text-amber-200 space-y-0.5">
                  {localTransform.validation.issues.map((iss, i) => (
                    <li key={i}>{iss}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Boutons d'action */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={handleRunTransformation}
                disabled={isRunning || isDeletingResult}
                className="gap-2 rounded-xl font-bold text-xs cursor-pointer"
              >
                {isRunning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : hasReadyImage ? (
                  <RotateCcw className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>
                  {isRunning
                    ? 'Transformation en cours…'
                    : hasReadyImage
                      ? 'Recommencer avec l’IA'
                      : '✨ Lancer la transformation IA'}
                </span>
              </Button>

              {localTransform && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDeleteResult}
                  disabled={isRunning || isDeletingResult}
                  className="gap-1.5 rounded-xl text-xs text-destructive border-destructive/30 hover:bg-destructive/10 cursor-pointer"
                >
                  {isDeletingResult ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>Supprimer le résultat</span>
                </Button>
              )}
            </div>

            {hasReadyImage && (
              <Button
                type="button"
                variant={localTransform?.approved ? 'secondary' : 'default'}
                disabled={isApproving || isRunning}
                onClick={() => handleToggleApproval(!localTransform?.approved)}
                className={cn(
                  'gap-1.5 rounded-xl text-xs font-bold cursor-pointer',
                  !localTransform?.approved && 'bg-emerald-600 hover:bg-emerald-700 text-white'
                )}
              >
                {isApproving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>
                  {localTransform?.approved
                    ? 'Validé (revenir à l’original)'
                    : 'Valider ce rendu'}
                </span>
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
