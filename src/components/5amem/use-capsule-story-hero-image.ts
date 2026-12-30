'use client';

import { useEffect, useState } from 'react';
import type { DailyCapsule } from '@/lib/5amem/capsule-types';
import { getImageFromCache, saveImageToCache } from '@/lib/stylek/image-cache-db';

const DEFAULT_FALLBACK_HERO = '/images/5amem/hero-library-mystery.jpg';

const inFlightHeroRequests = new Map<string, Promise<string | null>>();

function getHeroCacheKey(capsuleId: string): string {
  return `kolyoum_5amem_hero_v1_${capsuleId}`;
}

function isExternalUrl(url?: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url));
}

function isBadGenericLocalHero(url?: string): boolean {
  if (!url) return true;
  return (
    url.includes('capsule-hero.jpg') ||
    url.includes('trivia.png') ||
    url.includes('talla3.png') ||
    url.includes('daily_quiz.png')
  );
}

/**
 * Génère et met en cache (IndexedDB local uniquement) une bannière éditoriale
 * directement inspirée de l'histoire de la capsule 5amem.
 */
export function useCapsuleStoryHeroImage(capsule: DailyCapsule | null | undefined): {
  heroSrc: string | null;
  isGeneratingHero: boolean;
} {
  const capsuleId = capsule?.id || '';
  const fallbackSrc =
    capsule?.heroImageUrl && !isBadGenericLocalHero(capsule.heroImageUrl)
      ? capsule.heroImageUrl
      : isExternalUrl(capsule?.climax?.imageUrl)
        ? capsule!.climax.imageUrl!
        : DEFAULT_FALLBACK_HERO;

  const [heroSrc, setHeroSrc] = useState<string | null>(
    isExternalUrl(fallbackSrc) ? fallbackSrc : null
  );
  const [isGeneratingHero, setIsGeneratingHero] = useState<boolean>(Boolean(capsuleId));

  useEffect(() => {
    if (!capsule || !capsuleId) {
      setHeroSrc(null);
      setIsGeneratingHero(false);
      return;
    }

    let cancelled = false;
    const cacheKey = getHeroCacheKey(capsuleId);

    const resolveHero = async () => {
      // 1. Lecture instantanée depuis IndexedDB (zéro coût IA / zéro quota localStorage)
      try {
        const cached = await getImageFromCache(cacheKey);
        if (cached) {
          if (!cancelled) {
            setHeroSrc(cached);
            setIsGeneratingHero(false);
          }
          return;
        }
      } catch {}

      if (!cancelled) {
        setHeroSrc(isExternalUrl(fallbackSrc) ? fallbackSrc : null);
        setIsGeneratingHero(true);
      }

      // 2. Déduplication si la présentation et le tunnel montent la même capsule
      let req = inFlightHeroRequests.get(capsuleId);
      if (!req) {
        req = fetch('/api/5amem/capsule-hero-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyTitle: capsule.climax?.storyTitle || '',
            heroSearchTerm: capsule.heroSearchTerm || capsule.climax?.wikiSearchTerm || '',
            theme: capsule.theme || '',
            storyContext:
              capsule.climax?.storyContext || capsule.climax?.storyIntro || capsule.tagline || '',
            language: capsule.language || 'fr',
          }),
        })
          .then(async (res) => {
            if (!res.ok) return null;
            const data = await res.json().catch(() => null);
            if (!data?.success || typeof data?.imageDataUri !== 'string') return null;
            await saveImageToCache(cacheKey, data.imageDataUri, capsule.date).catch(() => {});
            return data.imageDataUri as string;
          })
          .catch(() => null)
          .finally(() => {
            inFlightHeroRequests.delete(capsuleId);
          });
        inFlightHeroRequests.set(capsuleId, req);
      }

      const generated = await req;
      if (cancelled) return;
      if (generated) {
        setHeroSrc(generated);
      } else {
        setHeroSrc(fallbackSrc);
      }
      setIsGeneratingHero(false);
    };

    resolveHero();
    return () => {
      cancelled = true;
    };
  }, [capsuleId, fallbackSrc]);

  return { heroSrc, isGeneratingHero };
}
