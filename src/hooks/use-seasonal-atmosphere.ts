'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  SEASONAL_EVENT_NAME,
  SEASONAL_STORAGE_KEY,
  type Season,
  type SeasonalAtmosphereMode,
  getCurrentSeason,
  readSeasonalMode,
  resolveEffectiveSeason,
  writeSeasonalMode,
} from '@/lib/season-utils';

export function useSeasonalAtmosphere() {
  const [mounted, setMounted] = useState(false);
  const [mode, setModeState] = useState<SeasonalAtmosphereMode>('auto');
  const [autoSeason, setAutoSeason] = useState<Season>('winter');
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    setMounted(true);
    setModeState(readSeasonalMode());
    setAutoSeason(getCurrentSeason());

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(motionQuery.matches);

    const handleMotionChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    const handleModeEvent = (event: Event) => {
      const custom = event as CustomEvent<SeasonalAtmosphereMode>;
      if (custom.detail) {
        setModeState(custom.detail);
      } else {
        setModeState(readSeasonalMode());
      }
      setAutoSeason(getCurrentSeason());
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SEASONAL_STORAGE_KEY || event.key === null) {
        setModeState(readSeasonalMode());
      }
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        setAutoSeason(getCurrentSeason());
      }
    };

    motionQuery.addEventListener('change', handleMotionChange);
    window.addEventListener(SEASONAL_EVENT_NAME, handleModeEvent);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);

    // Re-check periodically so the season flips dynamically if the tab stays open across months.
    const interval = window.setInterval(() => {
      setAutoSeason(getCurrentSeason());
    }, 15 * 60 * 1000);

    return () => {
      motionQuery.removeEventListener('change', handleMotionChange);
      window.removeEventListener(SEASONAL_EVENT_NAME, handleModeEvent);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, []);

  const setMode = useCallback((nextMode: SeasonalAtmosphereMode) => {
    setModeState(nextMode);
    setAutoSeason(getCurrentSeason());
    writeSeasonalMode(nextMode);
  }, []);

  const effectiveSeason: Season | null = mounted
    ? mode === 'auto'
      ? autoSeason
      : resolveEffectiveSeason(mode)
    : null;

  return {
    mounted,
    mode,
    setMode,
    autoSeason,
    effectiveSeason,
    prefersReducedMotion,
  };
}
