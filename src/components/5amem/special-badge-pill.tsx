'use client';

import React from 'react';
import { Film, Tv, UtensilsCrossed, Globe } from 'lucide-react';
import type { CapsuleSpecialBadge, CapsuleSpecialKind } from '@/lib/5amem/capsule-types';
import { cn } from '@/lib/utils';

const BADGE_STYLE_BY_KIND: Record<
  CapsuleSpecialKind,
  { icon: React.ComponentType<{ className?: string }>; classes: string }
> = {
  cine_climax: {
    icon: Film,
    classes:
      'bg-indigo-500/15 dark:bg-indigo-400/15 border-indigo-500/30 text-indigo-800 dark:text-indigo-200',
  },
  serie_climax: {
    icon: Tv,
    classes:
      'bg-violet-500/15 dark:bg-violet-400/15 border-violet-500/30 text-violet-800 dark:text-violet-200',
  },
  user_dish: {
    icon: UtensilsCrossed,
    classes:
      'bg-amber-500/15 dark:bg-amber-400/15 border-amber-500/30 text-amber-800 dark:text-amber-200',
  },
  general_dish: {
    icon: UtensilsCrossed,
    classes:
      'bg-amber-500/15 dark:bg-amber-400/15 border-amber-500/30 text-amber-800 dark:text-amber-200',
  },
  movie_dish: {
    icon: UtensilsCrossed,
    classes:
      'bg-rose-500/15 dark:bg-rose-400/15 border-rose-500/30 text-rose-800 dark:text-rose-200',
  },
  visited_country: {
    icon: Globe,
    classes:
      'bg-emerald-500/15 dark:bg-emerald-400/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-200',
  },
};

interface SpecialBadgePillProps {
  badge: CapsuleSpecialBadge;
  compact?: boolean;
}

export default function SpecialBadgePill({ badge, compact = false }: SpecialBadgePillProps) {
  if (badge.hidden) return null;
  const meta = BADGE_STYLE_BY_KIND[badge.kind] || BADGE_STYLE_BY_KIND.cine_climax;
  const Icon = meta.icon;

  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border font-bold',
        compact ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]',
        meta.classes
      )}
    >
      <Icon className={cn('shrink-0', compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
      <span>{badge.label}</span>
      {badge.highlight && (
        <span
          className={cn(
            'font-semibold opacity-85',
            compact && 'truncate max-w-[200px]'
          )}
        >
          • {badge.highlight}
        </span>
      )}
    </div>
  );
}
