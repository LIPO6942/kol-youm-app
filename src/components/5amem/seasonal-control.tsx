'use client';

import React, { useState } from 'react';
import {
  Check,
  EyeOff,
  Flower2,
  Leaf,
  Snowflake,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  SEASON_META,
  type Season,
  type SeasonalAtmosphereMode,
} from '@/lib/season-utils';
import { cn } from '@/lib/utils';

const SEASON_ICONS: Record<Season, typeof Snowflake> = {
  winter: Snowflake,
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
};

interface SeasonalControlProps {
  mode: SeasonalAtmosphereMode;
  autoSeason: Season;
  effectiveSeason: Season | null;
  onChange: (mode: SeasonalAtmosphereMode) => void;
}

export default function SeasonalControl({
  mode,
  autoSeason,
  effectiveSeason,
  onChange,
}: SeasonalControlProps) {
  const [open, setOpen] = useState(false);

  const ActiveIcon = effectiveSeason ? SEASON_ICONS[effectiveSeason] : EyeOff;

  const options: Array<{
    value: SeasonalAtmosphereMode;
    title: string;
    subtitle: string;
    icon: typeof Snowflake;
    accentClass: string;
  }> = [
    {
      value: 'auto',
      title: `Auto (${SEASON_META[autoSeason].label})`,
      subtitle: 'Suit la saison en cours',
      icon: Sparkles,
      accentClass: 'text-blue-600 dark:text-blue-400',
    },
    {
      value: 'winter',
      title: SEASON_META.winter.label,
      subtitle: SEASON_META.winter.effectLabel,
      icon: Snowflake,
      accentClass: 'text-sky-600 dark:text-sky-400',
    },
    {
      value: 'spring',
      title: SEASON_META.spring.label,
      subtitle: SEASON_META.spring.effectLabel,
      icon: Flower2,
      accentClass: 'text-rose-500 dark:text-rose-400',
    },
    {
      value: 'summer',
      title: SEASON_META.summer.label,
      subtitle: SEASON_META.summer.effectLabel,
      icon: Sun,
      accentClass: 'text-amber-500 dark:text-amber-400',
    },
    {
      value: 'autumn',
      title: SEASON_META.autumn.label,
      subtitle: SEASON_META.autumn.effectLabel,
      icon: Leaf,
      accentClass: 'text-orange-600 dark:text-orange-400',
    },
    {
      value: 'off',
      title: 'Désactivé',
      subtitle: 'Sans effet ni givre',
      icon: EyeOff,
      accentClass: 'text-slate-500 dark:text-slate-400',
    },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Ambiance saisonnière 5amem"
          title={
            effectiveSeason
              ? `Ambiance : ${SEASON_META[effectiveSeason].label}${mode === 'auto' ? ' (auto)' : ''}`
              : 'Ambiance saisonnière désactivée'
          }
          className={cn(
            'inline-flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-xl shadow-sm transition-all cursor-pointer active:scale-95',
            effectiveSeason
              ? SEASON_META[effectiveSeason].triggerClass
              : 'border-slate-200/80 bg-white/70 text-slate-500 hover:bg-white/90 dark:border-white/15 dark:bg-white/5 dark:text-slate-400'
          )}
        >
          <ActiveIcon className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-56 rounded-2xl border-white/80 bg-white/90 p-2 backdrop-blur-2xl shadow-xl dark:border-white/15 dark:bg-slate-900/90"
      >
        <div className="px-2 pb-1.5 pt-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Ambiance 5amem
          </p>
        </div>
        <div className="space-y-0.5">
          {options.map((opt) => {
            const Icon = opt.icon;
            const isSelected = mode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-slate-900/[0.06] dark:bg-white/10'
                    : 'hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]'
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={cn('h-4 w-4 shrink-0', opt.accentClass)} />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-white leading-tight truncate">
                      {opt.title}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                      {opt.subtitle}
                    </span>
                  </span>
                </span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                )}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
