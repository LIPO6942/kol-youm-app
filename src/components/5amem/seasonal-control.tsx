'use client';

import React from 'react';
import { Flower2, Leaf, Snowflake, Sun } from 'lucide-react';
import { SEASON_META, type Season } from '@/lib/season-utils';
import { requestSnowMotionPermission } from '@/hooks/use-snow-motion';
import { cn } from '@/lib/utils';

const SEASON_ICONS: Record<Season, typeof Snowflake> = {
  winter: Snowflake,
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
};

interface SeasonalControlProps {
  enabled: boolean;
  currentSeason: Season;
  onToggle: () => void;
}

export default function SeasonalControl({
  enabled,
  currentSeason,
  onToggle,
}: SeasonalControlProps) {
  const Icon = SEASON_ICONS[currentSeason];
  const meta = SEASON_META[currentSeason];
  const actionLabel = enabled
    ? `Désactiver l'ambiance ${meta.label}`
    : `Activer l'ambiance ${meta.label}`;

  const handleClick = () => {
    if (!enabled && currentSeason === 'winter') {
      // Doit être déclenché dans le geste utilisateur pour iOS 13+ (aucun bouton supplémentaire)
      void requestSnowMotionPermission();
    }
    onToggle();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={enabled}
      aria-label={actionLabel}
      title={actionLabel}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-xl shadow-sm transition-all duration-300 cursor-pointer active:scale-95',
        enabled
          ? meta.triggerActiveClass
          : 'border-slate-200/80 bg-white/70 text-slate-400 hover:bg-white/90 hover:text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-500 dark:hover:text-slate-300'
      )}
    >
      <Icon
        className={cn(
          'h-3.5 w-3.5 transition-transform duration-300',
          enabled ? 'scale-105' : 'opacity-75'
        )}
      />
    </button>
  );
}
