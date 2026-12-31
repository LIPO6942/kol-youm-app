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
    swirlRef.current.energy = Math.min(2.6, Math.max(1.25, swirlRef.current.energy + intensity));
    swirlRef.current.dir = Math.random() > 0.5 ? 1 : -1;
    swirlRef.current.queue = Math.min(
      density === 'subtle' ? 72 : 145,
      swirlRef.current.queue + Math.round((density === 'subtle' ? 48 : 96) * Math.max(1, intensity))
    );
  }, [density]);

  const { motionRef } = useSnowMotion(true, handleShake);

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
      const cap = density === 'subtle' ? 78 : 165;
      for (let i = 0; i < count && burst.length < cap; i++) {
        const fromBottom = Math.random() < 0.72;
        const x = fromBottom
          ? Math.random() * width
          : Math.random() * width;
        const y = fromBottom
          ? height - Math.random() * 68
          : Math.random() * height * 0.8;
        const speedUp = fromBottom ? 95 + Math.random() * 195 : 25 + Math.random() * 95;
        const variant: SnowflakeSpriteVariant =
          Math.random() < 0.34
            ? festive && Math.random() < 0.24
              ? 'festiveStar'
              : 'crystal'
            : Math.random() < 0.58
              ? 'soft'
              : 'powder';
        burst.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 260 + swirlRef.current.dir * (75 + Math.random() * 115),
          vy: -speedUp,
          size: variant === 'crystal' || variant === 'festiveStar' ? 12 + Math.random() * 14 : 5 + Math.random() * 8,
          alpha: 0.78 + Math.random() * 0.22,
          life: 0,
          maxLife: 6.2 + Math.random() * 4.2, // Effet boule à neige perceptible 6 à 10 secondes !
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 5.2,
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

      const motion = motionRef.current;
      const tiltX = motion.tiltX;
      const tiltY = motion.tiltY;
      const accelX = motion.accelX;
      const accelY = motion.accelY;
      const swirl = swirlRef.current;

      if (swirl.queue > 0) {
        spawnBurst(swirl.queue);
        swirl.queue = 0;
      }
      // Décroissance lente (~27%/s) pour un tourbillon durable comme une vraie boule à neige
      if (swirl.energy > 0.015) {
        swirl.energy *= Math.exp(-dt * 0.27);
      } else {
        swirl.energy = 0;
      }

      ctx.clearRect(0, 0, width, height);

      // Flocons ambiants en parallaxe 3 couches : suivent immédiatement l'inclinaison et le déplacement du smartphone
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const depthMult = f.layer === 0 ? 0.58 : f.layer === 1 ? 0.95 : 1.42;
        const swayX = Math.sin(elapsed * f.swayFreq + f.swayPhase) * f.swayAmp;
        const windX = (tiltX * 260 + accelX * 320) * depthMult;
        const windY = (tiltY * 62 + accelY * 180) * depthMult;
        const swirlPushX =
          swirl.energy * Math.cos(elapsed * 2.9 + f.swayPhase) * 145 * depthMult * swirl.dir;
        const swirlLiftY =
          swirl.energy * (Math.sin(elapsed * 2.3 + f.twinklePhase) * 65 + 24) * depthMult;

        f.vx += (windX + swayX * 0.5 + swirlPushX - f.vx) * Math.min(1, dt * 4.8);
        f.x += f.vx * dt;
        f.y += (f.vy + windY - swirlLiftY) * dt;
        f.rot += (f.rotSpeed + tiltX * 2.1 + accelX * 2.6 + swirl.energy * 3.1 * swirl.dir) * dt;

        // Bouclage horizontal & vertical fluide
        if (f.x < -f.size * 2) f.x = width + f.size;
        else if (f.x > width + f.size * 2) f.x = -f.size;

        if (f.y > height + f.size * 2) {
          f.y = -f.size - Math.random() * 24;
          f.x = Math.random() * width;
          f.vx = windX * 0.35;
        } else if (f.y < -f.size * 3) {
          f.y = height + f.size;
        }

        const sprite = sprites[f.variant] || sprites.soft;
        if (!sprite) continue;

        const twinkle =
          f.variant === 'festiveStar' || f.layer === 2
            ? 0.72 + 0.28 * Math.sin(elapsed * 2.6 + f.twinklePhase)
            : 0.9 + 0.1 * Math.sin(elapsed * 1.5 + f.twinklePhase);

        ctx.save();
        ctx.globalAlpha = Math.max(0.1, Math.min(1, f.alpha * twinkle));
        ctx.translate(f.x, f.y);
        if (f.variant === 'crystal' || f.variant === 'festiveStar') {
          ctx.rotate(f.rot);
        }
        ctx.drawImage(sprite, -f.size / 2, -f.size / 2, f.size, f.size);
        ctx.restore();
      }

      // Tourbillon "boule à neige" durable (flottabilité légère + rebond doux sur les 4 parois)
      for (let i = burst.length - 1; i >= 0; i--) {
        const b = burst[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          burst.splice(i, 1);
          continue;
        }

        const drag = Math.exp(-dt * 0.55);
        const vortexX = swirl.energy * Math.cos(elapsed * 2.6 + i * 0.9) * 145 * swirl.dir;
        const vortexLift = swirl.energy * Math.sin(elapsed * 2.1 + i * 1.1) * 44;
        b.vx =
          b.vx * drag +
          (tiltX * 195 + accelX * 260 + vortexX + Math.sin(elapsed * 3.8 + i) * 34) * dt;
        b.vy =
          b.vy * Math.exp(-dt * 0.42) +
          (28 + tiltY * 32 + accelY * 140 - vortexLift) * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += (b.rotSpeed + tiltX * 1.6 + swirl.energy * 2.0 * swirl.dir) * dt;

        // Rebond doux sur les 4 côtés de la "boule de verre"
        if (b.x < 6) {
          b.x = 6;
          b.vx = Math.abs(b.vx) * 0.65;
        } else if (b.x > width - 6) {
          b.x = width - 6;
          b.vx = -Math.abs(b.vx) * 0.65;
        }
        if (b.y < 6) {
          b.y = 6;
          b.vy = Math.abs(b.vy) * 0.55;
        } else if (b.y > height - 62 && swirl.energy > 0.14) {
          b.y = height - 62;
          b.vy = -Math.max(24, Math.abs(b.vy) * 0.52);
        }

        const sprite = sprites[b.variant] || sprites.soft;
        if (!sprite) continue;
        const progress = b.life / b.maxLife;
        const fade =
          progress < 0.08
            ? progress / 0.08
            : progress < 0.72
              ? 1
              : 1 - (progress - 0.72) / 0.28;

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
  }, [density, motionRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn(
        'fixed inset-0 !m-0 !mt-0 pointer-events-none select-none overflow-hidden',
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
        'fixed inset-0 !m-0 !mt-0 pointer-events-none overflow-hidden select-none',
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
