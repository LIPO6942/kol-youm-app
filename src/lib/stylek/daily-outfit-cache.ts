import type { SuggestOutfitOutput } from '@/ai/flows/intelligent-outfit-suggestion.types';
import type { StylistRecommendationResult } from './stylist-rules';
import { purgeImagesOlderThanYesterday } from './image-cache-db';

export interface CachedDailyOutfit {
  targetDate: string; // YYYY-MM-DD
  dayMode: 'today' | 'tomorrow';
  gender?: 'Homme' | 'Femme';
  recommendation: StylistRecommendationResult;
  savedAt: number; // Timestamp
  variationIndex: number;
}

const CACHE_PREFIX = 'kolyoum_daily_outfit_';

/**
 * Builds cache key per date and gender
 */
function getCacheKey(targetDate: string, gender: string = 'all'): string {
  return `${CACHE_PREFIX}${targetDate}_${gender}`;
}

/**
 * Retrieves the cached outfit for a specific date and gender
 */
export function getCachedDailyOutfit(
  targetDate: string,
  gender: 'Homme' | 'Femme' = 'Homme'
): CachedDailyOutfit | null {
  if (typeof window === 'undefined') return null;

  try {
    const key = getCacheKey(targetDate, gender);
    const raw = localStorage.getItem(key);
    if (!raw) return null;

    const parsed: CachedDailyOutfit = JSON.parse(raw);
    // Ensure date matches
    if (parsed.targetDate === targetDate) {
      return parsed;
    }
  } catch (error) {
    console.warn('Erreur lecture cache outfit:', error);
  }
  return null;
}

/**
 * Saves or updates daily outfit in local cache
 */
export function saveCachedDailyOutfit(
  targetDate: string,
  gender: 'Homme' | 'Femme' = 'Homme',
  outfitData: CachedDailyOutfit
): void {
  if (typeof window === 'undefined') return;

  try {
    const key = getCacheKey(targetDate, gender);
    localStorage.setItem(key, JSON.stringify(outfitData));
  } catch (error) {
    console.warn('Erreur sauvegarde cache outfit:', error);
  }
}

/**
 * Clears or invalidates the cached outfit for a given date
 */
export function clearCachedDailyOutfit(
  targetDate: string,
  gender: 'Homme' | 'Femme' = 'Homme'
): void {
  if (typeof window === 'undefined') return;

  try {
    const key = getCacheKey(targetDate, gender);
    localStorage.removeItem(key);
  } catch (error) {
    console.warn('Erreur suppression cache outfit:', error);
  }
}

/**
 * Purge automatique : supprime du stockage les tenues et les images d'avant-hier et plus anciennes.
 * Conserve aujourd'hui, hier et demain.
 */
export function purgeOutfitsOlderThanYesterday(): void {
  if (typeof window === 'undefined') return;

  try {
    // Calcul de la date d'hier (YYYY-MM-DD)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);

    // 1. Purge des tenues quotidiennes et pointeurs d'essayage virtuel dans localStorage
    const keysToRemove: string[] = [];
    const VTO_HERO_PREFIXES = ['kolyoum_vto_hero_key_', 'kolyoum_vto_hero_mode_'];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (key.startsWith(CACHE_PREFIX)) {
        // Extraire la date : kolyoum_daily_outfit_2026-11-19_Homme -> 2026-11-19
        const afterPrefix = key.slice(CACHE_PREFIX.length);
        const outfitDate = afterPrefix.split('_')[0];
        if (outfitDate && outfitDate < yesterdayStr) {
          keysToRemove.push(key);
        }
      } else {
        const matchedVtoPrefix = VTO_HERO_PREFIXES.find((p) => key.startsWith(p));
        if (matchedVtoPrefix) {
          const outfitDate = key.slice(matchedVtoPrefix.length).split('_')[0];
          if (outfitDate && outfitDate < yesterdayStr) {
            keysToRemove.push(key);
          }
        }
      }
    }

    keysToRemove.forEach((key) => {
      console.log(`[Stylek Cache] Oubli de la tenue d'avant-hier: ${key}`);
      localStorage.removeItem(key);
    });

    // 2. Purge des visuels d'avant-hier dans IndexedDB
    purgeImagesOlderThanYesterday(yesterdayStr).catch((err) => {
      console.warn('[Stylek Cache] Erreur purge des images:', err);
    });

  } catch (error) {
    console.warn('[Stylek Cache] Erreur lors de la purge d\'avant-hier:', error);
  }
}
