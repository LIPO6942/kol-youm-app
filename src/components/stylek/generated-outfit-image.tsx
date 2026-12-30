'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { Loader2, XCircle } from 'lucide-react';
import { generateOutfitImage } from '@/ai/flows/generate-outfit-image-ai';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { getImageFromCache, saveImageToCache, removeImageFromCache } from '@/lib/stylek/image-cache-db';
import { buildBodyProfileCacheToken } from '@/lib/stylek/body-profile';

export const GeneratedOutfitImage = ({
  description,
  gender,
  category = 'model',
  occasion,
  dayPace,
  weatherLabel,
  heightCm,
  weightKg,
  className = '',
  objectFit = 'cover',
  date,
}: {
  description: string;
  gender?: 'Homme' | 'Femme';
  category?: 'model' | 'haut' | 'bas' | 'chaussures' | 'accessoire' | string;
  occasion?: string;
  dayPace?: 'Semaine' | 'Weekend';
  weatherLabel?: string;
  heightCm?: number;
  weightKg?: number;
  className?: string;
  objectFit?: 'cover' | 'contain';
  date?: string;
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const { toast } = useToast();
  const isMountedRef = useRef(true);

  // Clé de cache robuste basée sur le hash du texte complet, la catégorie, le genre, la silhouette et le contexte
  const getCacheKey = useCallback((desc: string, g?: string, cat?: string, occ?: string, pace?: string, h?: number, w?: number) => {
    let hash = 0;
    const isModelShot = !cat || cat.toLowerCase().includes('model') || cat.toLowerCase().includes('full');
    const bodyToken = isModelShot ? buildBodyProfileCacheToken(h, w) : '';
    const str = `v2_${cat || 'model'}_${g || 'all'}_${pace || ''}_${occ || ''}_${bodyToken}_${desc.trim().toLowerCase()}`;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    const cleanPrefix = desc.slice(0, 30).replace(/[^a-zA-Z0-9]/g, '_');
    return `kolyoum_outfit_img_v2_${cat || 'model'}_${cleanPrefix}_${Math.abs(hash)}`;
  }, []);

  const handleAiError = useCallback((error: any) => {
    const errorMessage = String(error?.message || '');
    if (errorMessage.includes('429') || errorMessage.includes('quota')) {
      toast({
        variant: 'destructive',
        title: 'L\'IA est très demandée !',
        description: "Le générateur d'images se repose, réessayez dans un instant.",
      });
    } else if (errorMessage.includes('503') || errorMessage.includes('overloaded') || errorMessage.includes('unavailable')) {
      toast({
        variant: 'destructive',
        title: 'L\'IA est en surchauffe !',
        description: "Nos serveurs sont un peu surchargés pour l'imagerie. Réessayez dans un instant.",
      });
    } else {
      toast({
        variant: 'destructive',
        title: 'Erreur d\'image',
        description: "Impossible de générer l'image. Veuillez réessayer.",
      });
    }
    console.error(`Failed to generate outfit image`, error);
  }, [toast]);

  const generate = useCallback(async (forceRefresh = false) => {
    if (!description) return;

    const cacheKey = getCacheKey(description, gender, category, occasion, dayPace, heightCm, weightKg);

    // 1. Vérification dans le cache persistant (IndexedDB puis localStorage)
    // À chaque actualisation, si l'image existe déjà, elle est affichée immédiatement SANS régénération
    if (!forceRefresh) {
      try {
        const cached = await getImageFromCache(cacheKey);
        if (cached && isMountedRef.current) {
          setImageUrl(cached);
          setIsLoading(false);
          setError(false);
          return;
        }
      } catch (e) {
        console.warn('[GeneratedOutfitImage] Erreur lecture cache:', e);
      }
    } else {
      // Si l'utilisateur demande explicitement une régénération, nettoyer l'ancien cache
      await removeImageFromCache(cacheKey);
    }

    if (!isMountedRef.current) return;
    setIsLoading(true);
    setError(false);

    try {
      const normalizedCategory = (category === 'accessoire' ? 'accessoires' : category) as 'model' | 'haut' | 'bas' | 'chaussures' | 'accessoires' | 'full_look' | undefined;
      const result = await generateOutfitImage({
        itemDescription: description,
        gender,
        category: normalizedCategory,
        occasion,
        dayPace,
        weatherLabel,
        heightCm,
        weightKg,
      });

      if (isMountedRef.current) {
        setImageUrl(result.imageDataUri);
      }

      // Sauvegarder dans le cache persistant (IndexedDB pour capacité illimitée)
      if (result.imageDataUri) {
        try {
          await saveImageToCache(cacheKey, result.imageDataUri, date);
        } catch (e) {
          console.warn('[GeneratedOutfitImage] Erreur sauvegarde cache:', e);
        }
      }
    } catch (e: any) {
      if (isMountedRef.current) {
        setError(true);
        handleAiError(e);
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [description, gender, category, occasion, dayPace, weatherLabel, heightCm, weightKg, date, getCacheKey, handleAiError]);

  useEffect(() => {
    isMountedRef.current = true;
    generate(false);
    return () => {
      isMountedRef.current = false;
    };
  }, [generate]);

  if (isLoading) {
    return (
      <div className="absolute inset-0 bg-secondary/50 flex flex-col items-center justify-center p-3 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <span className="text-[10px] text-muted-foreground mt-2 font-medium">Génération visuelle...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="absolute inset-0 bg-secondary/50 flex flex-col items-center justify-center text-center p-3">
        <XCircle className="h-6 w-6 text-destructive mx-auto" />
        <p className="text-[11px] text-muted-foreground mt-1 font-medium">Visuel indisponible</p>
        <Button variant="outline" size="sm" className="mt-2 text-[10px] h-6 px-2.5 rounded-lg" onClick={() => generate(true)}>
          Réessayer
        </Button>
      </div>
    );
  }

  if (imageUrl) {
    return (
      <Image
        src={imageUrl}
        alt={description}
        fill
        sizes="(max-width: 768px) 100vw, 500px"
        className={objectFit === 'contain' ? `object-contain p-2 ${className}` : `object-cover ${className}`}
        unoptimized
      />
    );
  }

  return null;
};
