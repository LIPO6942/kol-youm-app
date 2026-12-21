export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export const SEASONAL_STORAGE_KEY = '5amem_seasonal_enabled';
export const SEASONAL_EVENT_NAME = '5amem-seasonal-enabled-change';

export function getCurrentSeason(date: Date = new Date()): Season {
  const month = date.getMonth();
  if (month === 11 || month === 0 || month === 1) return 'winter';
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  return 'autumn';
}

export function readSeasonalEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SEASONAL_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeSeasonalEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SEASONAL_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage write errors in restricted contexts
  }
  window.dispatchEvent(
    new CustomEvent<boolean>(SEASONAL_EVENT_NAME, { detail: enabled })
  );
}

export interface SeasonMeta {
  label: string;
  orbPrimaryClass: string;
  orbSecondaryClass: string;
  triggerActiveClass: string;
}

export const SEASON_META: Record<Season, SeasonMeta> = {
  winter: {
    label: 'Hiver',
    orbPrimaryClass: 'bg-sky-400/20 dark:bg-sky-400/15',
    orbSecondaryClass: 'bg-indigo-400/15 dark:bg-cyan-400/15',
    triggerActiveClass:
      'border-sky-300/80 bg-sky-50/90 text-sky-700 hover:bg-sky-100/90 shadow-sky-200/60 dark:border-sky-400/40 dark:bg-sky-500/20 dark:text-sky-200',
  },
  spring: {
    label: 'Printemps',
    orbPrimaryClass: 'bg-rose-400/15 dark:bg-pink-400/15',
    orbSecondaryClass: 'bg-fuchsia-400/10 dark:bg-violet-400/15',
    triggerActiveClass:
      'border-rose-300/80 bg-rose-50/90 text-rose-700 hover:bg-rose-100/90 shadow-rose-200/60 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-200',
  },
  summer: {
    label: 'Été',
    orbPrimaryClass: 'bg-amber-400/15 dark:bg-amber-400/15',
    orbSecondaryClass: 'bg-cyan-400/15 dark:bg-sky-400/10',
    triggerActiveClass:
      'border-amber-300/85 bg-amber-50/90 text-amber-700 hover:bg-amber-100/90 shadow-amber-200/60 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200',
  },
  autumn: {
    label: 'Automne',
    orbPrimaryClass: 'bg-orange-400/15 dark:bg-orange-400/15',
    orbSecondaryClass: 'bg-amber-500/15 dark:bg-rose-500/10',
    triggerActiveClass:
      'border-orange-300/80 bg-orange-50/90 text-orange-700 hover:bg-orange-100/90 shadow-orange-200/60 dark:border-orange-400/40 dark:bg-orange-500/20 dark:text-orange-200',
  },
};
