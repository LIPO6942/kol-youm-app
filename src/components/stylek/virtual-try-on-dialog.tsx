'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertTriangle,
  Check,
  Footprints,
  Loader2,
  Milestone,
  RotateCcw,
  Settings,
  ShieldCheck,
  Shirt,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import type { WardrobeItem } from '@/lib/firebase/firestore';
import {
  buildVirtualTryOnCacheKey,
  getBestWardrobeImage,
  selectSmartWardrobeOutfit,
} from '@/lib/stylek/virtual-try-on';
import {
  getImageFromCache,
  removeImageFromCache,
  saveImageToCache,
} from '@/lib/stylek/image-cache-db';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

/**
 * Détecte et retire les bandes noires/blanches uniformes (captures d'écran de galerie)
 * puis recadre/étend proprement la photo au ratio 3:4 (768x1024) attendu par Leffa/IDM-VTON
 * afin d'éliminer les colonnes blanches qui coupent les manches et les coudes.
 */
function prepareCleanPersonPhoto(
  dataUri: string,
  options: { maxDim: number; frameTo3x4?: boolean }
): Promise<{ dataUri: string; trimmedBars: boolean; extendedSides: boolean }> {
  if (!dataUri.startsWith('data:image/') || typeof window === 'undefined') {
    return Promise.resolve({ dataUri, trimmedBars: false, extendedSides: false });
  }
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;
        if (!origW || !origH) {
          resolve({ dataUri, trimmedBars: false, extendedSides: false });
          return;
        }

        // Analyse sur une miniature de travail pour détecter rapidement les bandes uniformes
        const sampleScale = Math.min(1, 360 / Math.max(origW, origH));
        const sw = Math.max(16, Math.round(origW * sampleScale));
        const sh = Math.max(16, Math.round(origH * sampleScale));
        const probe = document.createElement('canvas');
        probe.width = sw;
        probe.height = sh;
        const pCtx = probe.getContext('2d');
        if (!pCtx) {
          resolve({ dataUri, trimmedBars: false, extendedSides: false });
          return;
        }
        pCtx.drawImage(img, 0, 0, sw, sh);
        const pixels = pCtx.getImageData(0, 0, sw, sh).data;

        const isUniformLetterboxLine = (isCol: boolean, idx: number): boolean => {
          const count = isCol ? sh : sw;
          let darkCount = 0;
          let whiteCount = 0;
          for (let i = 0; i < count; i += 2) {
            const x = isCol ? idx : i;
            const y = isCol ? i : idx;
            const off = (y * sw + x) * 4;
            const r = pixels[off];
            const g = pixels[off + 1];
            const b = pixels[off + 2];
            const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            if (maxDiff <= 18 && luma <= 28) darkCount++;
            else if (maxDiff <= 18 && luma >= 238) whiteCount++;
          }
          const sampled = Math.ceil(count / 2);
          return darkCount / sampled >= 0.9 || whiteCount / sampled >= 0.94;
        };

        const maxTrimX = Math.floor(sw * 0.35);
        const maxTrimY = Math.floor(sh * 0.22);
        let left = 0;
        let right = sw - 1;
        let top = 0;
        let bottom = sh - 1;
        while (left < maxTrimX && isUniformLetterboxLine(true, left)) left++;
        while (sw - 1 - right < maxTrimX && isUniformLetterboxLine(true, right)) right--;
        while (top < maxTrimY && isUniformLetterboxLine(false, top)) top++;
        while (sh - 1 - bottom < maxTrimY && isUniformLetterboxLine(false, bottom)) bottom--;

        const trimmedBars = left > 2 || sw - 1 - right > 2 || top > 2 || sh - 1 - bottom > 2;
        const sx = Math.round((left / sw) * origW);
        const sy = Math.round((top / sh) * origH);
        const sW = Math.max(16, Math.round(((right - left + 1) / sw) * origW));
        const sH = Math.max(16, Math.round(((bottom - top + 1) / sh) * origH));

        if (!options.frameTo3x4) {
          const largest = Math.max(sW, sH);
          const scale = largest > options.maxDim ? options.maxDim / largest : 1;
          const outW = Math.max(1, Math.round(sW * scale));
          const outH = Math.max(1, Math.round(sH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUri, trimmedBars: false, extendedSides: false });
            return;
          }
          ctx.drawImage(img, sx, sy, sW, sH, 0, 0, outW, outH);
          resolve({
            dataUri: canvas.toDataURL('image/jpeg', 0.93),
            trimmedBars,
            extendedSides: false,
          });
          return;
        }

        // Format EXACT 3:4 (768x1024) pour supprimer totalement le padding blanc interne de Leffa
        const targetW = 768;
        const targetH = 1024;
        const targetRatio = targetW / targetH;
        const srcRatio = sW / sH;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUri, trimmedBars: false, extendedSides: false });
          return;
        }

        if (srcRatio >= 0.68) {
          // Ratio proche ou plus large que 3:4 : recadrage centré plein cadre sans aucune bande
          let cropW = sW;
          let cropH = sH;
          let cropX = sx;
          let cropY = sy;
          if (srcRatio > targetRatio) {
            cropW = Math.round(sH * targetRatio);
            cropX = sx + Math.round((sW - cropW) / 2);
          } else {
            cropH = Math.round(sW / targetRatio);
            cropY = sy + Math.round((sH - cropH) / 4); // Protège mieux la tête
          }
          ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH);
          resolve({
            dataUri: canvas.toDataURL('image/jpeg', 0.94),
            trimmedBars,
            extendedSides: false,
          });
          return;
        }

        // Photo très étroite (ex: capture d'écran mobile) : prolonge les bords avec une bande
        // floutée issue des extrémités gauche/droite (pas de blanc brut, pas de corps dupliqué)
        const drawW = Math.max(1, Math.round(targetH * srcRatio));
        const offsetX = Math.round((targetW - drawW) / 2);
        const stripW = Math.max(4, Math.min(24, Math.round(sW * 0.06)));

        ctx.save();
        try {
          ctx.filter = 'blur(18px)';
        } catch {}
        ctx.drawImage(img, sx, sy, stripW, sH, -24, -24, offsetX + 44, targetH + 48);
        ctx.drawImage(
          img,
          sx + sW - stripW,
          sy,
          stripW,
          sH,
          offsetX + drawW - 20,
          -24,
          targetW - (offsetX + drawW) + 44,
          targetH + 48
        );
        ctx.restore();

        // Légère ombre de transition pour un raccord naturel
        ctx.drawImage(img, sx, sy, sW, sH, offsetX, 0, drawW, targetH);
        const fadeW = Math.min(18, Math.max(6, Math.round(offsetX * 0.25)));
        const leftGrad = ctx.createLinearGradient(offsetX - fadeW, 0, offsetX + fadeW, 0);
        leftGrad.addColorStop(0, 'rgba(0,0,0,0)');
        leftGrad.addColorStop(0.5, 'rgba(0,0,0,0.03)');
        leftGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = leftGrad;
        ctx.fillRect(offsetX - fadeW, 0, fadeW * 2, targetH);

        resolve({
          dataUri: canvas.toDataURL('image/jpeg', 0.94),
          trimmedBars,
          extendedSides: true,
        });
      } catch {
        resolve({ dataUri, trimmedBars: false, extendedSides: false });
      }
    };
    img.onerror = () => resolve({ dataUri, trimmedBars: false, extendedSides: false });
    img.src = dataUri;
  });
}

/** Redimensionne localement un Data URI en <= maxDim px (plafond FLUX.2 et charge API). */
function resizeDataUriForFlux(dataUri: string, maxDim = 512): Promise<string> {
  if (!dataUri.startsWith('data:image/') || typeof window === 'undefined') {
    return Promise.resolve(dataUri);
  }
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        const largest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
        if (!largest || largest <= maxDim) {
          resolve(dataUri);
          return;
        }
        const scale = maxDim / largest;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUri);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.93));
      } catch {
        resolve(dataUri);
      }
    };
    img.onerror = () => resolve(dataUri);
    img.src = dataUri;
  });
}

interface VirtualTryOnDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  fullBodyPhotoUrl?: string;
  closeupPhotoUrl?: string;
  heightCm?: number;
  weightKg?: number;
  gender?: 'Homme' | 'Femme';
  wardrobe: WardrobeItem[];
  dayPace: 'Semaine' | 'Weekend';
  occasion: string;
  weatherLabel: string;
  dateStr: string;
  activeAppliedImage?: string | null;
  onApplyToHero: (imageDataUri: string, cacheKey: string) => void;
  onClearHeroOverride: () => void;
}

export function VirtualTryOnDialog({
  isOpen,
  onOpenChange,
  fullBodyPhotoUrl,
  closeupPhotoUrl,
  heightCm,
  weightKg,
  gender = 'Homme',
  wardrobe,
  dayPace,
  occasion,
  weatherLabel,
  dateStr,
  activeAppliedImage,
  onApplyToHero,
  onClearHeroOverride,
}: VirtualTryOnDialogProps) {
  const { toast } = useToast();

  const smartDefault = useMemo(
    () => selectSmartWardrobeOutfit(wardrobe, { dayPace, occasion }),
    [wardrobe, dayPace, occasion]
  );

  const [selectedIds, setSelectedIds] = useState<{
    haut: string | null;
    bas: string | null;
    chaussures: string | null;
  }>({
    haut: smartDefault.haut?.id || null,
    bas: smartDefault.bas?.id || null,
    chaussures: smartDefault.chaussures?.id || null,
  });

  const [accessoryNote, setAccessoryNote] = useState('');
  const [useCloseupFace, setUseCloseupFace] = useState(Boolean(closeupPhotoUrl));
  const [allowHfFallback, setAllowHfFallback] = useState(false);
  const [canOfferHfFallback, setCanOfferHfFallback] = useState(false);
  const [hfFallbackWarning, setHfFallbackWarning] = useState<string | null>(null);
  const [qualityMode, setQualityMode] = useState<'max_fidelity' | 'fast'>('fast');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStatus, setGenerationStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [wasFromCache, setWasFromCache] = useState(false);

  const tops = useMemo(() => wardrobe.filter((w) => w.type === 'haut' && w.photoDataUri), [wardrobe]);
  const bottoms = useMemo(() => wardrobe.filter((w) => w.type === 'bas' && w.photoDataUri), [wardrobe]);
  const shoes = useMemo(() => wardrobe.filter((w) => w.type === 'chaussures' && w.photoDataUri), [wardrobe]);

  // Restaure la préférence opt-in repli HF depuis localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      setAllowHfFallback(localStorage.getItem('kolyoum_vto_allow_hf_fallback') === '1');
    } catch {}
  }, []);

  // Réinitialise la sélection intelligente à l'ouverture
  useEffect(() => {
    if (!isOpen) return;
    setSelectedIds({
      haut: smartDefault.haut?.id || null,
      bas: smartDefault.bas?.id || null,
      chaussures: smartDefault.chaussures?.id || null,
    });
    setUseCloseupFace(Boolean(closeupPhotoUrl));
    setErrorMessage(null);
    setCanOfferHfFallback(false);
    setHfFallbackWarning(null);
  }, [isOpen, closeupPhotoUrl, smartDefault.haut?.id, smartDefault.bas?.id, smartDefault.chaussures?.id]);

  const selectedHaut = tops.find((w) => w.id === selectedIds.haut) || null;
  const selectedBas = bottoms.find((w) => w.id === selectedIds.bas) || null;
  const selectedChaussures = shoes.find((w) => w.id === selectedIds.chaussures) || null;

  const cacheKey = useMemo(() => {
    if (!fullBodyPhotoUrl) return '';
    return buildVirtualTryOnCacheKey({
      fullBodyPhotoUrl,
      closeupPhotoUrl,
      useCloseupFace: Boolean(useCloseupFace && closeupPhotoUrl),
      hautId: selectedHaut?.id || null,
      basId: selectedBas?.id || null,
      chaussuresId: selectedChaussures?.id || null,
      dayPace,
      occasion,
      qualityMode,
      heightCm,
      weightKg,
    });
  }, [fullBodyPhotoUrl, closeupPhotoUrl, useCloseupFace, selectedHaut?.id, selectedBas?.id, selectedChaussures?.id, dayPace, occasion, qualityMode, heightCm, weightKg]);

  // Restaure automatiquement depuis IndexedDB si cette combinaison exacte a déjà été essayée
  useEffect(() => {
    if (!isOpen || !cacheKey) {
      setResultImage(null);
      setWasFromCache(false);
      return;
    }
    let cancelled = false;
    getImageFromCache(cacheKey).then((cached) => {
      if (cancelled) return;
      if (cached) {
        setResultImage(cached);
        setWasFromCache(true);
      } else {
        setResultImage(null);
        setWasFromCache(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, cacheKey]);

  const selectedCount =
    (selectedHaut ? 1 : 0) + (selectedBas ? 1 : 0) + (selectedChaussures ? 1 : 0);

  const handleGenerate = async (forceRefresh = false, forceHfFallback = false) => {
    if (!fullBodyPhotoUrl || selectedCount === 0 || isGenerating) return;
    setIsGenerating(true);
    setGenerationStatus(
      forceHfFallback
        ? selectedHaut && selectedBas
          ? 'Repli HF • Étape 1/2 : haut…'
          : 'Repli HF gratuit en cours…'
        : qualityMode === 'max_fidelity'
          ? 'Cloudflare FLUX.2-dev (lourd)…'
          : 'Cloudflare FLUX.2-klein (éco gratuit)…'
    );
    setErrorMessage(null);
    setCanOfferHfFallback(false);
    setHfFallbackWarning(null);
    setWasFromCache(false);

    try {
      if (forceRefresh && cacheKey) {
        await removeImageFromCache(cacheKey);
      }

      const hautImg = selectedHaut ? getBestWardrobeImage(selectedHaut) : null;
      const basImg = selectedBas ? getBestWardrobeImage(selectedBas) : null;
      const chaussuresImg = selectedChaussures ? getBestWardrobeImage(selectedChaussures) : null;

      const describeItem = (item: WardrobeItem | null) => {
        if (!item) return undefined;
        const a = item.productImageTransform?.analysis;
        if (!a) return `${item.style} ${item.type}`;
        const parts: string[] = [];
        if (a.garmentLabelEn) parts.push(a.garmentLabelEn);
        if (a.dominantColors?.length) parts.push(`colors: ${a.dominantColors.slice(0, 3).join(', ')}`);
        if (a.fabricAndTexture) parts.push(`texture: ${a.fabricAndTexture}`);
        if (a.cutAndFit) parts.push(`cut: ${a.cutAndFit}`);
        if (a.keyDetails?.length) parts.push(`details: ${a.keyDetails.slice(0, 3).join(', ')}`);
        return parts.join('; ').slice(0, 240) || `${item.style} ${item.type}`;
      };

      // Nettoie automatiquement les bords noirs/blancs de capture d'écran et cadre en 3:4 (768x1024)
      // pour éviter que Leffa n'ajoute des colonnes blanches qui coupent les coudes/manches
      const cleanedPerson = await prepareCleanPersonPhoto(fullBodyPhotoUrl, {
        maxDim: forceHfFallback ? 1024 : 512,
        frameTo3x4: forceHfFallback || allowHfFallback,
      });
      const preparedUserPhoto = forceHfFallback
        ? cleanedPerson.dataUri
        : await resizeDataUriForFlux(cleanedPerson.dataUri, 512);
      const preparedCloseupPhoto =
        useCloseupFace && closeupPhotoUrl && !forceHfFallback
          ? await resizeDataUriForFlux(closeupPhotoUrl, 512)
          : undefined;

      const basePayload = {
        heightCm,
        weightKg,
        gender,
        dayPace,
        occasion,
        weatherLabel,
        qualityMode,
        allowHfFallback: allowHfFallback || forceHfFallback,
        accessoryNote: accessoryNote.trim() || undefined,
        haut: hautImg ? { url: hautImg.url, description: describeItem(selectedHaut) } : undefined,
        bas: basImg ? { url: basImg.url, description: describeItem(selectedBas) } : undefined,
        chaussures: chaussuresImg
          ? { url: chaussuresImg.url, description: describeItem(selectedChaussures) }
          : undefined,
      };

      const res = await fetch('/api/wardrobe/virtual-try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...basePayload,
          fullBodyPhotoUrl: forceHfFallback ? cleanedPerson.dataUri : preparedUserPhoto,
          closeupPhotoUrl: preparedCloseupPhoto,
          forceHfFallback,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.imageDataUri) {
        if (data?.code === 'CF_DAILY_QUOTA_EXHAUSTED' || data?.hfFallbackAvailable) {
          setCanOfferHfFallback(true);
        }
        throw new Error(data?.error || `Échec de l’essayage virtuel (HTTP ${res.status}).`);
      }

      let finalImageDataUri: string = data.imageDataUri;
      const warnings: string[] = [];
      if (cleanedPerson.trimmedBars || cleanedPerson.extendedSides) {
        warnings.push(
          'Photo recadrée automatiquement en 3:4 (bords noirs/étroits détectés). Pour un rendu parfait, privilégiez une photo 3:4 avec un peu d’espace autour des coudes.'
        );
      }
      if (data.hfWarning) warnings.push(String(data.hfWarning));

      // Passe 2 séquentielle pour Leffa (bas) avec son PROPRE budget serveur de 60 s !
      if (data.pendingHfRole === 'bas' && basImg) {
        setGenerationStatus('Repli HF • Étape 2/2 : bas (Leffa)…');
        try {
          const pass2Res = await fetch('/api/wardrobe/virtual-try-on', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...basePayload,
              fullBodyPhotoUrl: finalImageDataUri,
              closeupPhotoUrl: undefined,
              forceHfFallback: true,
              hfOnlyRole: 'bas',
            }),
          });
          const pass2Data = await pass2Res.json().catch(() => null);
          if (pass2Res.ok && pass2Data?.success && pass2Data?.imageDataUri) {
            finalImageDataUri = pass2Data.imageDataUri;
          } else {
            const p2Err = String(pass2Data?.error || `HTTP ${pass2Res.status}`)
              .replace(/\s+/g, ' ')
              .trim();
            warnings.push(
              `Bas non appliqué (${p2Err.length > 130 ? `${p2Err.slice(0, 127)}…` : p2Err}).`
            );
          }
        } catch (p2Ex: any) {
          warnings.push(`Bas non appliqué (${p2Ex?.message || 'erreur réseau'}).`);
        }
      }

      setResultImage(finalImageDataUri);
      setModelUsed(data.modelUsed || null);
      setHfFallbackWarning(warnings.length > 0 ? warnings.join(' ') : null);
      if (cacheKey) {
        await saveImageToCache(cacheKey, finalImageDataUri, dateStr);
      }
      toast({
        title: data.usedFallbackProvider === 'hf-zerogpu'
          ? 'Essayage prêt (repli HF gratuit) !'
          : 'Essayage virtuel prêt !',
        description:
          warnings.length > 0
            ? warnings[0].slice(0, 180)
            : 'Vérifiez la fidélité du visage et des vêtements avant de l’afficher sur Styliste Météo.',
      });
    } catch (err: any) {
      const rawMsg = err?.message || 'Impossible de générer cet essayage virtuel.';
      const msg = rawMsg.length > 220 ? `${rawMsg.slice(0, 217)}…` : rawMsg;
      setErrorMessage(msg);
      toast({
        variant: 'destructive',
        title: 'Échec de l’essayage IA',
        description: msg,
      });
    } finally {
      setIsGenerating(false);
      setGenerationStatus(null);
    }
  };

  const handleDeleteCached = async () => {
    if (!cacheKey) return;
    await removeImageFromCache(cacheKey);
    if (activeAppliedImage && activeAppliedImage === resultImage) {
      onClearHeroOverride();
    }
    setResultImage(null);
    setWasFromCache(false);
    toast({
      title: 'Aperçu effacé',
      description: 'Le rendu local a été supprimé. Vos vêtements et votre photo restent intacts.',
    });
  };

  const renderSlotPicker = (
    role: 'haut' | 'bas' | 'chaussures',
    label: string,
    Icon: typeof Shirt,
    items: WardrobeItem[],
    selectedId: string | null
  ) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Icon className="h-3.5 w-3.5 text-primary" />
          <span>{label}</span>
        </span>
        {selectedId && (
          <button
            type="button"
            onClick={() => setSelectedIds((prev) => ({ ...prev, [role]: null }))}
            className="text-[10px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Retirer
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-[11px] italic text-muted-foreground bg-muted/40 border border-dashed rounded-xl px-3 py-2">
          Aucune pièce « {label.toLowerCase()} » dans votre garde-robe.
        </p>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {items.map((item) => {
            const imgMeta = getBestWardrobeImage(item);
            const active = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isGenerating}
                onClick={() =>
                  setSelectedIds((prev) => ({
                    ...prev,
                    [role]: active ? null : item.id,
                  }))
                }
                className={cn(
                  'relative w-16 h-16 shrink-0 rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-white dark:bg-slate-900',
                  active
                    ? 'border-primary ring-2 ring-primary/30 scale-[1.03]'
                    : 'border-border/70 opacity-80 hover:opacity-100'
                )}
                title={`${item.style}${imgMeta.isStudio ? ' • Rendu Studio IA' : ''}`}
              >
                <img
                  src={imgMeta.url}
                  alt={`${item.style} ${item.type}`}
                  className={imgMeta.isStudio ? 'w-full h-full object-contain bg-white p-0.5' : 'w-full h-full object-cover'}
                />
                {imgMeta.isStudio && (
                  <span className="absolute top-0.5 left-0.5 px-1 py-0.2 rounded bg-emerald-600/90 text-white text-[7px] font-bold">
                    IA
                  </span>
                )}
                {active && (
                  <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-xs">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!isGenerating || !open) onOpenChange(open); }}>
      <DialogContent className="w-[95vw] sm:max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 rounded-3xl">
        <DialogHeader className="text-left space-y-1.5 pr-6">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className="bg-primary/15 text-primary border-primary/30 text-[10px] font-bold uppercase gap-1">
              <Sparkles className="h-3 w-3" />
              <span>Prototype • Essayage Virtuel IA</span>
            </Badge>
            <Badge variant="outline" className="text-[10px] font-semibold gap-1 border-emerald-500/35 text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              <span>Stockage local uniquement</span>
            </Badge>
          </div>
          <DialogTitle className="text-lg sm:text-xl font-headline font-black">
            M’habiller avec mon dressing
          </DialogTitle>
          <DialogDescription className="text-xs">
            Combine jusqu’à <strong>3 pièces réelles</strong> (haut + bas + chaussures) avec ta photo plein pied via FLUX.2 multi-références (4 images max). Les versions studio fond blanc sont priorisées automatiquement.
          </DialogDescription>
        </DialogHeader>

        {!fullBodyPhotoUrl ? (
          <div className="p-6 rounded-2xl border border-dashed border-primary/35 bg-primary/[0.04] text-center space-y-3 my-2">
            <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mx-auto">
              <User className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h3 className="text-sm font-bold text-foreground">Photo plein pied manquante</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Pour t’habiller virtuellement, ajoute d’abord ta photo plein pied dans les Paramètres (elle reste enregistrée localement sur ton appareil).
              </p>
            </div>
            <Button asChild className="rounded-xl gap-1.5 font-bold text-xs">
              <Link href="/settings" onClick={() => onOpenChange(false)}>
                <Settings className="h-4 w-4" />
                <span>Ouvrir Paramètres</span>
              </Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {/* Colonne gauche : sélection des pièces réelles + options */}
            <div className="space-y-3.5">
              <div className="p-2.5 rounded-2xl bg-muted/40 border space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <img
                      src={fullBodyPhotoUrl}
                      alt="Photo corps"
                      className="w-11 h-14 rounded-lg object-cover border bg-slate-200"
                      title="Photo plein pied (corps)"
                    />
                    {closeupPhotoUrl && (
                      <img
                        src={closeupPhotoUrl}
                        alt="Photo visage"
                        className={cn(
                          'w-11 h-14 rounded-lg object-cover border bg-slate-200 transition-opacity',
                          useCloseupFace ? 'ring-2 ring-emerald-500/60 border-emerald-500 opacity-100' : 'opacity-40'
                        )}
                        title="Photo de près (visage)"
                      />
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5 text-xs">
                    <p className="font-bold text-foreground">
                      {closeupPhotoUrl ? 'Corps + Visage' : 'Ta photo de base'}
                    </p>
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      {dayPace} • {occasion} • {weatherLabel}
                    </p>
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                      Envoyées ponctuellement à Cloudflare AI — jamais stockées côté serveur.
                    </p>
                  </div>
                </div>

                {closeupPhotoUrl ? (
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold text-foreground leading-tight">
                        Priorité visage (photo de près)
                      </p>
                      <p className="text-[9.5px] text-muted-foreground leading-tight">
                        {useCloseupFace
                          ? '4 images max : Corps + Visage + 2 vêtements (chaussures en texte si les 3 sont choisis).'
                          : 'Désactivée : Corps + 3 vêtements photo (ressemblance faciale plus faible).'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setUseCloseupFace((v) => !v)}
                      className={cn(
                        'shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors',
                        useCloseupFace
                          ? 'bg-emerald-600 text-white'
                          : 'bg-muted text-muted-foreground border'
                      )}
                    >
                      {useCloseupFace ? 'Active' : 'Off'}
                    </button>
                  </div>
                ) : (
                  <p className="text-[10px] text-amber-700 dark:text-amber-300 pt-1 border-t border-border/60">
                    Ajoute aussi une <strong>photo de près</strong> dans{' '}
                    <Link href="/settings" onClick={() => onOpenChange(false)} className="underline font-semibold">
                      Paramètres
                    </Link>{' '}
                    pour améliorer la ressemblance du visage.
                  </p>
                )}
              </div>

              {renderSlotPicker('haut', 'Haut', Shirt, tops, selectedIds.haut)}
              {renderSlotPicker('bas', 'Bas', Milestone, bottoms, selectedIds.bas)}
              {renderSlotPicker('chaussures', 'Chaussures', Footprints, shoes, selectedIds.chaussures)}

              <div className="space-y-1">
                <label className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground block">
                  Accessoire en texte (optionnel — plafond 4 images)
                </label>
                <input
                  type="text"
                  value={accessoryNote}
                  onChange={(e) => setAccessoryNote(e.target.value)}
                  disabled={isGenerating}
                  placeholder="Ex: montre en cuir brun, ceinture noire..."
                  className="w-full h-9 px-3 rounded-xl border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                  Qualité
                </span>
                <div className="inline-flex rounded-full border bg-muted/50 p-0.5 gap-0.5">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setQualityMode('fast')}
                    title="≈ 130 neurones / essai (~75 essayages/jour gratuits)"
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer',
                      qualityMode === 'fast'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-muted-foreground'
                    )}
                  >
                    Éco gratuit
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setQualityMode('max_fidelity')}
                    title="≈ 4 050 neurones / essai (~2 essayages/jour max sur le quota gratuit)"
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer',
                      qualityMode === 'max_fidelity'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-muted-foreground'
                    )}
                  >
                    Dev (lourd)
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-2 p-2.5 rounded-xl border bg-muted/35 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allowHfFallback}
                  disabled={isGenerating}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAllowHfFallback(checked);
                    try {
                      localStorage.setItem('kolyoum_vto_allow_hf_fallback', checked ? '1' : '0');
                    } catch {}
                  }}
                  className="mt-0.5 rounded border-border accent-emerald-600"
                />
                <span className="text-[10px] leading-snug text-muted-foreground">
                  <strong className="text-foreground">Repli auto gratuit Hugging Face</strong> si quota Cloudflare épuisé (<em>Leffa → IDM-VTON</em>, Space communautaire tiers • garde le visage d’origine • haut/bas uniquement).
                </span>
              </label>
            </div>

            {/* Colonne droite : aperçu résultat */}
            <div className="flex flex-col space-y-3">
              <div className="relative aspect-[3/4] w-full max-w-[300px] mx-auto rounded-2xl overflow-hidden border bg-muted/60 flex items-center justify-center shadow-sm">
                {isGenerating ? (
                  <div className="flex flex-col items-center gap-2.5 p-4 text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-foreground">Essayage virtuel en cours…</p>
                      <p className="text-[10.5px] text-muted-foreground">
                        {generationStatus ||
                          (qualityMode === 'max_fidelity'
                            ? 'Cloudflare FLUX.2-dev ou repli HF…'
                            : 'Cloudflare FLUX.2-klein ou repli HF…')}
                      </p>
                    </div>
                  </div>
                ) : resultImage ? (
                  <>
                    <img
                      src={resultImage}
                      alt="Résultat essayage virtuel"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[9.5px] font-bold backdrop-blur-xs">
                      {wasFromCache ? 'En cache local' : modelUsed?.split('/').pop() || 'FLUX.2'}
                    </span>
                  </>
                ) : (
                  <div className="p-5 text-center space-y-2 text-muted-foreground">
                    <Sparkles className="h-7 w-7 mx-auto text-primary/70" />
                    <p className="text-xs font-semibold text-foreground">
                      {selectedCount} pièce{selectedCount > 1 ? 's' : ''} prête{selectedCount > 1 ? 's' : ''} + ta photo
                    </p>
                    <p className="text-[11px] leading-snug">
                      Note honnête : chaque image est redimensionnée en 512×512 px pour Cloudflare, donc vérifie toujours le visage et les petits détails avant d’appliquer.
                    </p>
                  </div>
                )}
              </div>

              {hfFallbackWarning && (
                <div className="p-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 text-[10.5px] text-amber-800 dark:text-amber-200 leading-snug">
                  {hfFallbackWarning}
                </div>
              )}

              {errorMessage && (
                <div className="p-3 rounded-xl border border-destructive/35 bg-destructive/10 text-[11px] text-destructive space-y-2 leading-snug">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span className="break-words">{errorMessage}</span>
                  </div>
                  {canOfferHfFallback && (
                    <div className="space-y-1.5 pt-1 border-t border-destructive/20">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isGenerating}
                        onClick={() => handleGenerate(false, true)}
                        className="w-full h-8 rounded-lg bg-white/90 hover:bg-white text-slate-900 border-slate-300 text-[11px] font-bold gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                        <span>Essayer via repli gratuit HF (Leffa / IDM-VTON)</span>
                      </Button>
                      <p className="text-[9.5px] text-destructive/85 leading-tight">
                        Opt-in : ta photo part vers un Space communautaire tiers (non stockée dans Kol-Youm). Haut et bas pris en charge (visage préservé depuis la photo plein pied).
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Button
                  type="button"
                  disabled={isGenerating || selectedCount === 0}
                  onClick={() => handleGenerate(Boolean(resultImage))}
                  className="w-full h-10 rounded-xl font-bold text-xs gap-2 cursor-pointer"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : resultImage ? (
                    <RotateCcw className="h-4 w-4" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>
                    {isGenerating
                      ? 'Génération en cours…'
                      : resultImage
                        ? 'Regénérer l’essayage'
                        : `M’habiller avec ${selectedCount} pièce${selectedCount > 1 ? 's' : ''} (IA)`}
                  </span>
                </Button>

                {resultImage && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      onClick={() => {
                        onApplyToHero(resultImage, cacheKey);
                        onOpenChange(false);
                        toast({
                          title: 'Affiché sur Styliste Météo',
                          description: 'Vous pouvez rebasculer vers le look éditorial à tout moment.',
                        });
                      }}
                      className="flex-1 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      <span>Afficher sur Styliste Météo</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleDeleteCached}
                      title="Supprimer cet aperçu"
                      className="h-9 w-9 rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
