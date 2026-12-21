'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  SEASONAL_EVENT_NAME,
  SEASONAL_STORAGE_KEY,
  type Season,
  getCurrentSeason,
  readSeasonalEnabled,
  writeSeasonalEnabled,
} from '@/lib/season-utils';

export function useSeasonalAtmosphere() {
  const [mounted, setMounted] = useState(false);
  const [enabled, setEnabledState] = useState(false);
  const [currentSeason, setCurrentSeason] = useState<Season>('winter');
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    setMounted(true);
    setEnabledState(readSeasonalEnabled());
    setCurrentSeason(getCurrentSeason());

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(motionQuery.matches);

    const handleMotionChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    const handleEnabledEvent = (event: Event) => {
      const custom = event as CustomEvent<boolean>;
      if (typeof custom.detail === 'boolean') {
        setEnabledState(custom.detail);
      } else {
        setEnabledState(readSeasonalEnabled());
      }
      setCurrentSeason(getCurrentSeason());
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SEASONAL_STORAGE_KEY || event.key === null) {
        setEnabledState(readSeasonalEnabled());
      }
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        setCurrentSeason(getCurrentSeason());
      }
    };

    motionQuery.addEventListener('change', handleMotionChange);
    window.addEventListener(SEASONAL_EVENT_NAME, handleEnabledEvent);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);

    // Re-check periodically so the active atmosphere updates automatically when the calendar season changes.
    const interval = window.setInterval(() => {
      setCurrentSeason(getCurrentSeason());
    }, 15 * 60 * 1000);

    return () => {
      motionQuery.removeEventListener('change', handleMotionChange);
      window.removeEventListener(SEASONAL_EVENT_NAME, handleEnabledEvent);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, []);

  const setEnabled = useCallback((nextEnabled: boolean) => {
    setEnabledState(nextEnabled);
    setCurrentSeason(getCurrentSeason());
    writeSeasonalEnabled(nextEnabled);
  }, []);

  const toggle = useCallback(() => {
    setEnabledState((prev) => {
      const next = !prev;
      writeSeasonalEnabled(next);
      return next;
    });
    setCurrentSeason(getCurrentSeason());
  }, []);

  const activeSeason: Season | null = mounted && enabled ? currentSeason : null;

  return {
    mounted,
    enabled,
    setEnabled,
    toggle,
    currentSeason,
    activeSeason,
    prefersReducedMotion,
  };
}
