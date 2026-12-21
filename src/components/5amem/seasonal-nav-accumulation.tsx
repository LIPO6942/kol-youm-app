'use client';

import React from 'react';
import type { Season } from '@/lib/season-utils';

const WINTER_SPARKLES = [
  { left: '6%', top: '8px', size: 9, delay: '1.8s', dur: '4.1s' },
  { left: '17%', top: '12px', size: 7, delay: '3.1s', dur: '3.8s' },
  { left: '29%', top: '7px', size: 10, delay: '2.4s', dur: '4.6s' },
  { left: '42%', top: '11px', size: 7, delay: '4.0s', dur: '3.7s' },
  { left: '57%', top: '9px', size: 8, delay: '2.9s', dur: '4.4s' },
  { left: '69%', top: '12px', size: 10, delay: '1.6s', dur: '4.0s' },
  { left: '81%', top: '7px', size: 8, delay: '3.5s', dur: '4.8s' },
  { left: '92%', top: '10px', size: 9, delay: '2.2s', dur: '3.9s' },
];

const SPRING_PETALS = [
  { left: '5%', rot: -28, size: 13, delay: '0.15s', c0: '#fce7f3', c1: '#f472b6' },
  { left: '14%', rot: 22, size: 11, delay: '0.42s', c0: '#fbcfe8', c1: '#fb7185' },
  { left: '24%', rot: -14, size: 12, delay: '0.68s', c0: '#f5d0fe', c1: '#e879f9' },
  { left: '34%', rot: 36, size: 10, delay: '0.32s', c0: '#ffe4e6', c1: '#fda4af' },
  { left: '44%', rot: -42, size: 12, delay: '0.85s', c0: '#fbcfe8', c1: '#f472b6' },
  { left: '55%', rot: 18, size: 11, delay: '0.52s', c0: '#fce7f3', c1: '#fb7185' },
  { left: '64%', rot: -24, size: 13, delay: '0.26s', c0: '#f5d0fe', c1: '#e879f9' },
  { left: '74%', rot: 30, size: 10, delay: '0.76s', c0: '#ffe4e6', c1: '#fda4af' },
  { left: '83%', rot: -18, size: 12, delay: '0.48s', c0: '#fbcfe8', c1: '#f472b6' },
  { left: '93%', rot: 25, size: 11, delay: '0.64s', c0: '#fce7f3', c1: '#fb7185' },
];

const AUTUMN_LEAVES = [
  { left: '4%', rot: -18, size: 15, delay: '0.18s', c0: '#fbbf24', c1: '#b45309' },
  { left: '15%', rot: 24, size: 13, delay: '0.46s', c0: '#fb923c', c1: '#c2410c' },
  { left: '26%', rot: -32, size: 14, delay: '0.74s', c0: '#f59e0b', c1: '#92400e' },
  { left: '38%', rot: 14, size: 13, delay: '0.34s', c0: '#f87171', c1: '#b91c1c' },
  { left: '58%', rot: -22, size: 14, delay: '0.58s', c0: '#fb923c', c1: '#c2410c' },
  { left: '68%', rot: 28, size: 15, delay: '0.28s', c0: '#fbbf24', c1: '#b45309' },
  { left: '79%', rot: -14, size: 13, delay: '0.82s', c0: '#f59e0b', c1: '#92400e' },
  { left: '90%', rot: 20, size: 14, delay: '0.42s', c0: '#f87171', c1: '#b91c1c' },
];

function DiamondGlint({
  size,
  color = '#38bdf8',
  core = '#ffffff',
}: {
  size: number;
  color?: string;
  core?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 0.5L9.6 6.4L15.5 8L9.6 9.6L8 15.5L6.4 9.6L0.5 8L6.4 6.4L8 0.5Z"
        fill={core}
        stroke={color}
        strokeWidth="0.9"
      />
    </svg>
  );
}

interface SeasonalNavAccumulationProps {
  season: Season;
}

export default function SeasonalNavAccumulation({ season }: SeasonalNavAccumulationProps) {
  if (season === 'winter') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[18px] left-0 right-0 h-[24px] z-20 select-none"
      >
        {/* Subtle luminous cool-blue frost aura along the full bar border */}
        <div className="seasonal-bar-glow-in absolute bottom-0 left-0 right-0 h-[10px] bg-gradient-to-t from-sky-200/45 via-sky-100/20 to-transparent dark:from-sky-300/20 dark:via-sky-200/10" />

        {/* Back layer: soft translucent distant snowbank drifting across 100% width */}
        <svg
          viewBox="0 0 1200 28"
          preserveAspectRatio="none"
          className="seasonal-snow-back absolute top-0 left-0 h-[19px] w-full"
        >
          <defs>
            <linearGradient id="nav-snow-back" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#bae6fd" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.38" />
            </linearGradient>
          </defs>
          <path
            d="M0 19 C60 8, 120 4, 195 10 C270 16, 335 3, 425 7 C510 11, 565 15, 650 8 C735 2, 810 4, 890 11 C970 17, 1050 5, 1130 9 C1165 11, 1188 15, 1200 18 L1200 28 L0 28 Z"
            fill="url(#nav-snow-back)"
          />
        </svg>

        {/* Front layer: sculpted creamy-white snowbank with icy underside depth */}
        <svg
          viewBox="0 0 1200 28"
          preserveAspectRatio="none"
          className="seasonal-snow-front absolute top-[2px] left-0 h-[18px] w-full drop-shadow-[0_-1px_4px_rgba(56,189,248,0.32)]"
        >
          <defs>
            <linearGradient id="nav-snow-front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="58%" stopColor="#f0f9ff" stopOpacity="0.97" />
              <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="nav-snow-ridge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 21 C45 12, 105 7, 170 13 C235 18, 290 6, 365 9 C440 12, 485 17, 555 13 C625 9, 680 6, 755 11 C825 16, 895 7, 965 10 C1040 13, 1105 6, 1165 12 C1184 14, 1194 17, 1200 20 L1200 28 L0 28 Z"
            fill="url(#nav-snow-front)"
          />
          <path
            d="M0 21 C45 12, 105 7, 170 13 C235 18, 290 6, 365 9 C440 12, 485 17, 555 13 C625 9, 680 6, 755 11 C825 16, 895 7, 965 10 C1040 13, 1105 6, 1165 12 C1184 14, 1194 17, 1200 20"
            fill="none"
            stroke="url(#nav-snow-ridge)"
            strokeWidth="2.2"
          />
        </svg>

        {/* Subtle frost lip draping cleanly 3-4px onto the nav bar edge (thinner in center for + Pépite) */}
        <svg
          viewBox="0 0 1200 10"
          preserveAspectRatio="none"
          className="seasonal-snow-lip absolute top-[18px] left-0 h-[6px] w-full"
        >
          <defs>
            <linearGradient id="nav-snow-lip" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#e0f2fe" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 0 L1200 0 L1200 4 C1140 8, 1065 2, 995 7 C920 10, 845 3, 765 6 C695 9, 645 2, 600 2 C555 2, 505 8, 435 5 C355 2, 280 9, 200 5 C120 2, 55 8, 0 5 Z"
            fill="url(#nav-snow-lip)"
          />
        </svg>

        {/* Sweeping crystalline glint across the accumulated snowbank */}
        <div className="absolute top-[4px] left-0 right-0 h-[16px] overflow-hidden">
          <div className="seasonal-crest-shimmer h-full w-1/4 bg-gradient-to-r from-transparent via-white/85 to-transparent" />
        </div>

        {/* Unstretched diamond frost crystals sparkling along the ridge */}
        {WINTER_SPARKLES.map((s, idx) => (
          <span
            key={idx}
            className="seasonal-sparkle-glint absolute drop-shadow-[0_0_4px_rgba(56,189,248,0.65)]"
            style={{
              left: s.left,
              top: s.top,
              animationDelay: s.delay,
              animationDuration: s.dur,
            }}
          >
            <DiamondGlint size={s.size} />
          </span>
        ))}
      </div>
    );
  }

  if (season === 'spring') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[10px] left-0 right-0 h-[14px] z-20 select-none"
      >
        <div className="seasonal-bar-glow-in absolute bottom-0 left-0 right-0 h-[8px] bg-gradient-to-t from-rose-200/45 via-pink-100/20 to-transparent" />
        <div className="absolute bottom-[3px] left-0 right-0 h-[3px] overflow-hidden">
          <div className="seasonal-crest-shimmer h-full w-1/4 bg-gradient-to-r from-transparent via-rose-100/90 to-transparent" />
        </div>
        {SPRING_PETALS.map((p, idx) => (
          <span
            key={idx}
            className="seasonal-settle-item absolute bottom-[1px] drop-shadow-[0_1px_2px_rgba(244,114,182,0.28)]"
            style={
              {
                left: p.left,
                animationDelay: p.delay,
                '--item-rot': `${p.rot}deg`,
              } as React.CSSProperties
            }
          >
            <svg width={p.size} height={p.size} viewBox="0 0 20 20" fill="none">
              <path
                d="M10 2C14.5 4.2 16.5 9.2 13.8 14.2C12.3 16.8 10 18 10 18C10 18 7.7 16.8 6.2 14.2C3.5 9.2 5.5 4.2 10 2Z"
                fill={p.c0}
                stroke={p.c1}
                strokeWidth="0.95"
              />
            </svg>
          </span>
        ))}
      </div>
    );
  }

  if (season === 'autumn') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[12px] left-0 right-0 h-[16px] z-20 select-none"
      >
        <div className="seasonal-bar-glow-in absolute bottom-0 left-0 right-0 h-[8px] bg-gradient-to-t from-orange-200/45 via-amber-100/20 to-transparent" />
        <div className="absolute bottom-[3px] left-0 right-0 h-[3px] overflow-hidden">
          <div className="seasonal-crest-shimmer h-full w-1/4 bg-gradient-to-r from-transparent via-amber-100/90 to-transparent" />
        </div>
        {AUTUMN_LEAVES.map((leaf, idx) => (
          <span
            key={idx}
            className="seasonal-settle-item absolute bottom-[1px] drop-shadow-[0_1px_2px_rgba(194,65,12,0.28)]"
            style={
              {
                left: leaf.left,
                animationDelay: leaf.delay,
                '--item-rot': `${leaf.rot}deg`,
              } as React.CSSProperties
            }
          >
            <svg width={leaf.size} height={leaf.size} viewBox="0 0 24 24" fill="none">
              <path
                d="M19.5 4.5C12 4.5 6.5 8.5 5 15.5C4.6 17.4 5.5 18.8 7 18.8C13.5 18.8 19.5 13 19.5 4.5Z"
                fill={leaf.c0}
                stroke={leaf.c1}
                strokeWidth="1"
              />
              <path
                d="M4.5 19.5C8.5 15.5 12 12 16.5 8"
                stroke={leaf.c1}
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            </svg>
          </span>
        ))}
      </div>
    );
  }

  // summer
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-[10px] left-0 right-0 h-[14px] z-20 select-none"
    >
      <div className="seasonal-bar-glow-in absolute bottom-0 left-0 right-0 h-[10px] bg-gradient-to-t from-amber-300/40 via-amber-100/20 to-transparent" />
      <div className="absolute bottom-[3px] left-0 right-0 h-[4px] overflow-hidden">
        <div className="seasonal-crest-shimmer h-full w-1/4 bg-gradient-to-r from-transparent via-amber-100/95 to-transparent" />
      </div>
      {WINTER_SPARKLES.map((s, idx) => (
        <span
          key={idx}
          className="seasonal-sparkle-glint absolute drop-shadow-[0_0_4px_rgba(251,191,36,0.65)]"
          style={{
            left: s.left,
            top: '2px',
            animationDelay: s.delay,
            animationDuration: s.dur,
          }}
        >
          <DiamondGlint size={s.size} color="#f59e0b" core="#fef9c3" />
        </span>
      ))}
    </div>
  );
}
