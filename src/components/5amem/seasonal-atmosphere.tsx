'use client';

import React, { useEffect, useState } from 'react';
import type { Season } from '@/lib/season-utils';

interface ParticleSpec {
  id: string;
  leftPct: number;
  size: number;
  durationSec: number;
  delaySec: number;
  swayA: number;
  swayB: number;
  swayEnd: number;
  rotStart: number;
  rotDelta: number;
  peakOpacity: number;
  blurPx: number;
  variant: 'crystal' | 'dot' | 'petal' | 'leaf' | 'mote';
  toneIndex: number;
}

const WINTER_CRYSTAL_COLORS = ['#60a5fa', '#38bdf8', '#7dd3fc', '#818cf8'];
const SPRING_PETAL_COLORS = [
  ['#fbcfe8', '#f472b6'],
  ['#fce7f3', '#fb7185'],
  ['#f5d0fe', '#e879f9'],
  ['#ffe4e6', '#fda4af'],
];
const AUTUMN_LEAF_COLORS = [
  ['#fbbf24', '#d97706'],
  ['#fb923c', '#c2410c'],
  ['#f59e0b', '#b45309'],
  ['#f87171', '#b91c1c'],
];
const SUMMER_MOTE_COLORS = [
  'radial-gradient(circle, rgba(254,243,199,0.95) 0%, rgba(251,191,36,0.68) 48%, rgba(245,158,11,0.08) 100%)',
  'radial-gradient(circle, rgba(255,251,235,0.95) 0%, rgba(253,224,71,0.58) 50%, rgba(251,191,36,0.05) 100%)',
  'radial-gradient(circle, rgba(224,242,254,0.92) 0%, rgba(56,189,248,0.45) 55%, rgba(56,189,248,0.04) 100%)',
];

function createParticles(season: Season): ParticleSpec[] {
  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  const particles: ParticleSpec[] = [];

  if (season === 'winter') {
    const total = 28;
    for (let i = 0; i < total; i++) {
      const isCrystal = i < 10;
      const durationSec = isCrystal ? rand(11, 20) : rand(9, 18);
      const swayMag = isCrystal ? rand(18, 42) : rand(14, 34);
      const dir = Math.random() > 0.5 ? 1 : -1;
      particles.push({
        id: `winter-${i}`,
        leftPct: rand(2, 97),
        size: isCrystal ? rand(11, 18) : rand(4, 9),
        durationSec,
        delaySec: -rand(0, durationSec),
        swayA: dir * swayMag,
        swayB: -dir * swayMag * rand(0.6, 1.05),
        swayEnd: dir * swayMag * rand(0.25, 0.75),
        rotStart: rand(0, 360),
        rotDelta: (Math.random() > 0.5 ? 1 : -1) * rand(90, 240),
        peakOpacity: isCrystal ? rand(0.55, 0.85) : rand(0.5, 0.82),
        blurPx: !isCrystal && i > 21 ? rand(0.8, 1.6) : 0,
        variant: isCrystal ? 'crystal' : 'dot',
        toneIndex: i % WINTER_CRYSTAL_COLORS.length,
      });
    }
    return particles;
  }

  if (season === 'spring') {
    const total = 19;
    for (let i = 0; i < total; i++) {
      const durationSec = rand(10, 18);
      const swayMag = rand(24, 56);
      const dir = Math.random() > 0.5 ? 1 : -1;
      particles.push({
        id: `spring-${i}`,
        leftPct: rand(2, 97),
        size: rand(10, 16),
        durationSec,
        delaySec: -rand(0, durationSec),
        swayA: dir * swayMag,
        swayB: -dir * swayMag * rand(0.55, 0.95),
        swayEnd: dir * swayMag * rand(0.3, 0.8),
        rotStart: rand(0, 360),
        rotDelta: (Math.random() > 0.5 ? 1 : -1) * rand(140, 280),
        peakOpacity: rand(0.45, 0.78),
        blurPx: i > 14 ? 0.8 : 0,
        variant: 'petal',
        toneIndex: i % SPRING_PETAL_COLORS.length,
      });
    }
    return particles;
  }

  if (season === 'autumn') {
    const total = 16;
    for (let i = 0; i < total; i++) {
      const durationSec = rand(11, 20);
      const swayMag = rand(28, 64);
      const dir = Math.random() > 0.5 ? 1 : -1;
      particles.push({
        id: `autumn-${i}`,
        leftPct: rand(2, 97),
        size: rand(12, 19),
        durationSec,
        delaySec: -rand(0, durationSec),
        swayA: dir * swayMag,
        swayB: -dir * swayMag * rand(0.6, 1.0),
        swayEnd: dir * swayMag * rand(0.2, 0.7),
        rotStart: rand(0, 360),
        rotDelta: (Math.random() > 0.5 ? 1 : -1) * rand(160, 320),
        peakOpacity: rand(0.42, 0.74),
        blurPx: i > 12 ? 0.7 : 0,
        variant: 'leaf',
        toneIndex: i % AUTUMN_LEAF_COLORS.length,
      });
    }
    return particles;
  }

  // summer
  const total = 18;
  for (let i = 0; i < total; i++) {
    const durationSec = rand(12, 22);
    const swayMag = rand(16, 40);
    const dir = Math.random() > 0.5 ? 1 : -1;
    particles.push({
      id: `summer-${i}`,
      leftPct: rand(4, 96),
      size: rand(5, 13),
      durationSec,
      delaySec: -rand(0, durationSec),
      swayA: dir * swayMag,
      swayB: -dir * swayMag * rand(0.5, 0.9),
      swayEnd: 0,
      rotStart: 0,
      rotDelta: 0,
      peakOpacity: rand(0.35, 0.68),
      blurPx: i > 12 ? rand(0.8, 1.8) : 0,
      variant: 'mote',
      toneIndex: i % SUMMER_MOTE_COLORS.length,
    });
  }
  return particles;
}

function SnowflakeCrystalSvg({ color, size }: { color: string; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="drop-shadow-[0_1px_3px_rgba(56,189,248,0.4)]"
    >
      <g stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="2.5" x2="12" y2="21.5" />
        <line x1="3.77" y1="7.25" x2="20.23" y2="16.75" />
        <line x1="20.23" y1="7.25" x2="3.77" y2="16.75" />
        <path d="M9.6 5.2L12 7.4L14.4 5.2" />
        <path d="M9.6 18.8L12 16.6L14.4 18.8" />
        <path d="M5.2 10.6L8.1 9.8L7.3 6.9" />
        <path d="M18.8 13.4L15.9 14.2L16.7 17.1" />
        <path d="M16.7 6.9L15.9 9.8L18.8 10.6" />
        <path d="M7.3 17.1L8.1 14.2L5.2 13.4" />
      </g>
      <circle cx="12" cy="12" r="2" fill="#ffffff" fillOpacity="0.95" />
    </svg>
  );
}

function PetalSvg({ colors, size }: { colors: string[]; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="drop-shadow-[0_1px_2px_rgba(244,114,182,0.22)]"
    >
      <path
        d="M10 2C14.5 4.2 16.5 9.2 13.8 14.2C12.3 16.8 10 18 10 18C10 18 7.7 16.8 6.2 14.2C3.5 9.2 5.5 4.2 10 2Z"
        fill={colors[0]}
        fillOpacity="0.88"
        stroke={colors[1]}
        strokeWidth="0.9"
        strokeOpacity="0.65"
      />
    </svg>
  );
}

function AutumnLeafSvg({ colors, size }: { colors: string[]; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="drop-shadow-[0_1px_2px_rgba(194,65,12,0.22)]"
    >
      <path
        d="M19.5 4.5C12 4.5 6.5 8.5 5 15.5C4.6 17.4 5.5 18.8 7 18.8C13.5 18.8 19.5 13 19.5 4.5Z"
        fill={colors[0]}
        fillOpacity="0.82"
        stroke={colors[1]}
        strokeWidth="1"
        strokeOpacity="0.68"
      />
      <path
        d="M4.5 19.5C8.5 15.5 12 12 16.5 8"
        stroke={colors[1]}
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
    </svg>
  );
}

interface SeasonalAtmosphereProps {
  season: Season | null;
  prefersReducedMotion: boolean;
}

export default function SeasonalAtmosphere({
  season,
  prefersReducedMotion,
}: SeasonalAtmosphereProps) {
  const [particles, setParticles] = useState<ParticleSpec[]>([]);

  useEffect(() => {
    if (!season || prefersReducedMotion) {
      setParticles([]);
      return;
    }
    setParticles(createParticles(season));
  }, [season, prefersReducedMotion]);

  if (!season || prefersReducedMotion || particles.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[45] pointer-events-none overflow-hidden select-none"
    >
      {particles.map((p) => {
        const style = {
          left: `${p.leftPct}%`,
          animationDuration: `${p.durationSec}s`,
          animationDelay: `${p.delaySec}s`,
          filter: p.blurPx > 0 ? `blur(${p.blurPx}px)` : undefined,
          '--sway-a': `${p.swayA}px`,
          '--sway-b': `${p.swayB}px`,
          '--sway-end': `${p.swayEnd}px`,
          '--rot-start': `${p.rotStart}deg`,
          '--rot-delta': `${p.rotDelta}deg`,
          '--peak-opacity': p.peakOpacity,
        } as React.CSSProperties;

        if (p.variant === 'crystal') {
          return (
            <span key={p.id} className="seasonal-particle" style={style}>
              <SnowflakeCrystalSvg
                color={WINTER_CRYSTAL_COLORS[p.toneIndex]}
                size={p.size}
              />
            </span>
          );
        }

        if (p.variant === 'dot') {
          return (
            <span
              key={p.id}
              className="seasonal-particle rounded-full"
              style={{
                ...style,
                width: `${p.size}px`,
                height: `${p.size}px`,
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.96) 0%, rgba(186,230,253,0.82) 55%, rgba(96,165,250,0.28) 100%)',
                boxShadow: '0 0 6px rgba(96,165,250,0.32)',
              }}
            />
          );
        }

        if (p.variant === 'petal') {
          return (
            <span key={p.id} className="seasonal-particle" style={style}>
              <PetalSvg colors={SPRING_PETAL_COLORS[p.toneIndex]} size={p.size} />
            </span>
          );
        }

        if (p.variant === 'leaf') {
          return (
            <span key={p.id} className="seasonal-particle" style={style}>
              <AutumnLeafSvg colors={AUTUMN_LEAF_COLORS[p.toneIndex]} size={p.size} />
            </span>
          );
        }

        return (
          <span
            key={p.id}
            className="seasonal-particle seasonal-particle--mote rounded-full"
            style={{
              ...style,
              width: `${p.size}px`,
              height: `${p.size}px`,
              background: SUMMER_MOTE_COLORS[p.toneIndex],
              boxShadow: '0 0 8px rgba(251,191,36,0.35)',
            }}
          />
        );
      })}
    </div>
  );
}
