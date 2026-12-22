'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { isFestiveSeason, type Season } from '@/lib/season-utils';
import {
  createSnowflakeSprite,
  type SnowflakeSpriteVariant,
} from '@/lib/5amem/snow-physics';
import { useSnowMotion } from '@/hooks/use-snow-motion';
import { cn } from '@/lib/utils';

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
  variant: 'petal' | 'leaf' | 'mote';
  toneIndex: number;
}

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

function createParticles(season: Exclude<Season, 'winter'>): ParticleSpec[] {
  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  const particles: ParticleSpec[] = [];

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

interface SnowFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  layer: 0 | 1 | 2;
  variant: SnowflakeSpriteVariant;
  alpha: number;
  rot: number;
  rotSpeed: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  twinklePhase: number;
}

interface BurstFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  rotSpeed: number;
  variant: SnowflakeSpriteVariant;
}

function makeAmbientFlake(
  width: number,
  height: number,
  festive: boolean,
  randomY: boolean
): SnowFlake {
  const r = Math.random();
  const layer: 0 | 1 | 2 = r < 0.44 ? 0 : r < 0.78 ? 1 : 2;
  let variant: SnowflakeSpriteVariant;
  let size: number;
  let vy: number;
  let alpha: number;

  if (layer === 0) {
    variant = 'powder';
    size = 4 + Math.random() * 5;
    vy = 14 + Math.random() * 14;
    alpha = 0.28 + Math.random() * 0.28;
  } else if (layer === 1) {
    variant = 'soft';
    size = 7 + Math.random() * 7;
    vy = 24 + Math.random() * 20;
    alpha = 0.48 + Math.random() * 0.34;
  } else {
    variant = festive && Math.random() < 0.16 ? 'festiveStar' : 'crystal';
    size = variant === 'festiveStar' ? 14 + Math.random() * 8 : 13 + Math.random() * 11;
    vy = 32 + Math.random() * 24;
    alpha = variant === 'festiveStar' ? 0.55 + Math.random() * 0.35 : 0.58 + Math.random() * 0.36;
  }

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -size - Math.random() * 40,
    vx: 0,
    vy,
    size,
    layer,
    variant,
    alpha,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.85),
    swayAmp: layer === 0 ? 8 + Math.random() * 10 : layer === 1 ? 14 + Math.random() * 16 : 18 + Math.random() * 24,
    swayFreq: 0.45 + Math.random() * 0.75,
    swayPhase: Math.random() * Math.PI * 2,
    twinklePhase: Math.random() * Math.PI * 2,
  };
}

function WinterSnowCanvas({
  zIndexClass,
  density,
}: {
  zIndexClass: string;
  density: 'normal' | 'subtle';
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const swirlRef = useRef<{ energy: number; dir: number; queue: number }>({
    energy: 0,
    dir: 1,
    queue: 0,
  });

  const handleShake = useCallback((intensity: number) => {
    swirlRef.current.energy = Math.min(2, swirlRef.current.energy + intensity);
    swirlRef.current.dir = Math.random() > 0.5 ? 1 : -1;
    swirlRef.current.queue = Math.min(
      density === 'subtle' ? 40 : 85,
      swirlRef.current.queue + Math.round((density === 'subtle' ? 24 : 52) * intensity)
    );
  }, [density]);

  const { tiltRef } = useSnowMotion(true, handleShake);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const festive = isFestiveSeason();
    const sprites: Partial<Record<SnowflakeSpriteVariant, HTMLCanvasElement | null>> = {
      powder: createSnowflakeSprite(24, 'powder'),
      soft: createSnowflakeSprite(32, 'soft'),
      crystal: createSnowflakeSprite(56, 'crystal'),
      festiveStar: festive ? createSnowflakeSprite(48, 'festiveStar') : null,
    };

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const baseCount =
      density === 'subtle'
        ? Math.min(38, Math.max(22, Math.round(width / 28)))
        : Math.min(78, Math.max(46, Math.round(width / 16)));

    const flakes: SnowFlake[] = Array.from({ length: baseCount }, () =>
      makeAmbientFlake(width, height, festive, true)
    );
    const burst: BurstFlake[] = [];

    let rafId: number | null = null;
    let lastTs = performance.now();
    let elapsed = 0;

    const spawnBurst = (count: number) => {
      const cap = density === 'subtle' ? 48 : 110;
      for (let i = 0; i < count && burst.length < cap; i++) {
        const fromBottom = Math.random() < 0.78;
        const x = fromBottom
          ? Math.random() * width
          : Math.random() < 0.5
            ? Math.random() * width * 0.25
            : width - Math.random() * width * 0.25;
        const y = fromBottom ? height - Math.random() * 56 : Math.random() * height * 0.75;
        const speedUp = fromBottom ? 130 + Math.random() * 240 : 40 + Math.random() * 140;
        const variant: SnowflakeSpriteVariant =
          Math.random() < 0.25
            ? festive && Math.random() < 0.22
              ? 'festiveStar'
              : 'crystal'
            : Math.random() < 0.55
              ? 'soft'
              : 'powder';
        burst.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 240 + swirlRef.current.dir * (45 + Math.random() * 80),
          vy: -speedUp,
          size: variant === 'crystal' || variant === 'festiveStar' ? 10 + Math.random() * 12 : 4 + Math.random() * 7,
          alpha: 0.7 + Math.random() * 0.3,
          life: 0,
          maxLife: 2.2 + Math.random() * 1.9,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 4.2,
          variant,
        });
      }
    };

    const drawFrame = (ts: number) => {
      if (document.visibilityState === 'hidden') {
        lastTs = ts;
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsed += dt;

      const tilt = tiltRef.current;
      const swirl = swirlRef.current;

      if (swirl.queue > 0) {
        spawnBurst(swirl.queue);
        swirl.queue = 0;
      }
      if (swirl.energy > 0.01) {
        swirl.energy *= Math.exp(-dt * 1.35);
      } else {
        swirl.energy = 0;
      }

      ctx.clearRect(0, 0, width, height);

      // Flocons ambiants en parallaxe 3 couches
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const depthMult = f.layer === 0 ? 0.5 : f.layer === 1 ? 0.85 : 1.25;
        const swayX = Math.sin(elapsed * f.swayFreq + f.swayPhase) * f.swayAmp;
        const windX = tilt * 125 * depthMult;
        const swirlPushX =
          swirl.energy * Math.cos(elapsed * 4.2 + f.swayPhase) * 85 * depthMult * swirl.dir;
        const swirlLiftY =
          swirl.energy * Math.sin(elapsed * 3.1 + f.twinklePhase) * 48 * depthMult;

        f.vx += (windX + swayX * 0.45 + swirlPushX - f.vx) * Math.min(1, dt * 3.2);
        f.x += f.vx * dt;
        f.y += (f.vy - swirlLiftY) * dt;
        f.rot += (f.rotSpeed + tilt * 0.9 + swirl.energy * 2.2 * swirl.dir) * dt;

        // Bouclage horizontal fluide
        if (f.x < -f.size * 2) f.x = width + f.size;
        else if (f.x > width + f.size * 2) f.x = -f.size;

        if (f.y > height + f.size * 2) {
          f.y = -f.size - Math.random() * 24;
          f.x = Math.random() * width;
          f.vx = windX * 0.3;
        } else if (f.y < -height * 0.15) {
          f.y = -f.size;
        }

        const sprite = sprites[f.variant] || sprites.soft;
        if (!sprite) continue;

        const twinkle =
          f.variant === 'festiveStar' || f.layer === 2
            ? 0.72 + 0.28 * Math.sin(elapsed * 2.4 + f.twinklePhase)
            : 0.9 + 0.1 * Math.sin(elapsed * 1.4 + f.twinklePhase);

        ctx.save();
        ctx.globalAlpha = Math.max(0.08, Math.min(1, f.alpha * twinkle));
        ctx.translate(f.x, f.y);
        if (f.variant === 'crystal' || f.variant === 'festiveStar') {
          ctx.rotate(f.rot);
        }
        ctx.drawImage(sprite, -f.size / 2, -f.size / 2, f.size, f.size);
        ctx.restore();
      }

      // Tourbillon "boule à neige" lors d'une secousse
      for (let i = burst.length - 1; i >= 0; i--) {
        const b = burst[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          burst.splice(i, 1);
          continue;
        }

        // Gravité douce + frottement d'air + vent lié au tilt
        const drag = Math.exp(-dt * 1.45);
        b.vx = b.vx * drag + (tilt * 95 + Math.sin(elapsed * 5 + i) * 32) * dt;
        b.vy = b.vy * Math.exp(-dt * 0.95) + 125 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.rotSpeed * dt;

        // Rebond doux contre les bords de l'écran comme une vraie boule à neige
        if (b.x < 4) {
          b.x = 4;
          b.vx = Math.abs(b.vx) * 0.45;
        } else if (b.x > width - 4) {
          b.x = width - 4;
          b.vx = -Math.abs(b.vx) * 0.45;
        }
        if (b.y < 4) {
          b.y = 4;
          b.vy = Math.abs(b.vy) * 0.35;
        }

        const sprite = sprites[b.variant] || sprites.soft;
        if (!sprite) continue;
        const progress = b.life / b.maxLife;
        const fade = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;

        ctx.save();
        ctx.globalAlpha = Math.max(0, b.alpha * fade);
        ctx.translate(b.x, b.y);
        if (b.variant === 'crystal' || b.variant === 'festiveStar') {
          ctx.rotate(b.rot);
        }
        ctx.drawImage(sprite, -b.size / 2, -b.size / 2, b.size, b.size);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const handleVisibility = () => {
      lastTs = performance.now();
    };

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [density, tiltRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn(
        'fixed inset-0 pointer-events-none select-none overflow-hidden',
        zIndexClass
      )}
    />
  );
}

interface SeasonalAtmosphereProps {
  season: Season | null;
  prefersReducedMotion: boolean;
  zIndexClass?: string;
  density?: 'normal' | 'subtle';
}

export default function SeasonalAtmosphere({
  season,
  prefersReducedMotion,
  zIndexClass = 'z-[45]',
  density = 'normal',
}: SeasonalAtmosphereProps) {
  const [particles, setParticles] = useState<ParticleSpec[]>([]);

  useEffect(() => {
    if (!season || season === 'winter' || prefersReducedMotion) {
      setParticles([]);
      return;
    }
    setParticles(createParticles(season));
  }, [season, prefersReducedMotion]);

  if (!season || prefersReducedMotion) {
    return null;
  }

  if (season === 'winter') {
    return <WinterSnowCanvas zIndexClass={zIndexClass} density={density} />;
  }

  if (particles.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'fixed inset-0 pointer-events-none overflow-hidden select-none',
        zIndexClass
      )}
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
