export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type SeasonalAtmosphereMode = 'auto' | Season | 'off';

export const SEASONAL_STORAGE_KEY = '5amem_seasonal_mode';
export const SEASONAL_EVENT_NAME = '5amem-seasonal-mode-change';

const VALID_MODES = new Set<SeasonalAtmosphereMode>([
  'auto',
  'winter',
  'spring',
  'summer',
  'autumn',
  'off',
]);

export function getCurrentSeason(date: Date = new Date()): Season {
  const month = date.getMonth();
  if (month === 11 || month === 0 || month === 1) return 'winter';
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  return 'autumn';
}

export function resolveEffectiveSeason(
  mode: SeasonalAtmosphereMode,
  date: Date = new Date()
): Season | null {
  if (mode === 'off') return null;
  if (mode === 'auto') return getCurrentSeason(date);
  return mode;
}

export function readSeasonalMode(): SeasonalAtmosphereMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(SEASONAL_STORAGE_KEY);
    if (raw && VALID_MODES.has(raw as SeasonalAtmosphereMode)) {
      return raw as SeasonalAtmosphereMode;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return 'auto';
}

export function writeSeasonalMode(mode: SeasonalAtmosphereMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SEASONAL_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors in restricted contexts
  }
  window.dispatchEvent(
    new CustomEvent<SeasonalAtmosphereMode>(SEASONAL_EVENT_NAME, { detail: mode })
  );
}

export interface SeasonMeta {
  label: string;
  effectLabel: string;
  orbPrimaryClass: string;
  orbSecondaryClass: string;
  triggerClass: string;
}

export const SEASON_META: Record<Season, SeasonMeta> = {
  winter: {
    label: 'Hiver',
    effectLabel: 'Neige & givre',
    orbPrimaryClass: 'bg-sky-400/20 dark:bg-sky-400/15',
    orbSecondaryClass: 'bg-indigo-400/15 dark:bg-cyan-400/15',
    triggerClass:
      'border-sky-300/70 bg-sky-50/80 text-sky-700 hover:bg-sky-100/80 dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200',
  },
  spring: {
    label: 'Printemps',
    effectLabel: 'Pétales doux',
    orbPrimaryClass: 'bg-rose-400/15 dark:bg-pink-400/15',
    orbSecondaryClass: 'bg-fuchsia-400/10 dark:bg-violet-400/15',
    triggerClass:
      'border-rose-300/70 bg-rose-50/80 text-rose-700 hover:bg-rose-100/80 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200',
  },
  summer: {
    label: 'Été',
    effectLabel: 'Éclats dorés',
    orbPrimaryClass: 'bg-amber-400/15 dark:bg-amber-400/15',
    orbSecondaryClass: 'bg-cyan-400/15 dark:bg-sky-400/10',
    triggerClass:
      'border-amber-300/75 bg-amber-50/80 text-amber-700 hover:bg-amber-100/80 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200',
  },
  autumn: {
    label: 'Automne',
    effectLabel: 'Feuilles ambre',
    orbPrimaryClass: 'bg-orange-400/15 dark:bg-orange-400/15',
    orbSecondaryClass: 'bg-amber-500/15 dark:bg-rose-500/10',
    triggerClass:
      'border-orange-300/70 bg-orange-50/80 text-orange-700 hover:bg-orange-100/80 dark:border-orange-400/35 dark:bg-orange-500/15 dark:text-orange-200',
  },
};
