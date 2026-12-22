'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { isFestiveSeason, type Season } from '@/lib/season-utils';
import {
  createSnowBank,
  renderSnowBankToCanvas,
  shatterSnowBankOnShake,
  stepSnowBankPhysics,
} from '@/lib/5amem/snow-physics';
import { useSnowMotion } from '@/hooks/use-snow-motion';
import { useSeasonalAtmosphere } from '@/hooks/use-seasonal-atmosphere';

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

const FESTIVE_BULBS = [
  { left: '6%', color: '#fde68a', glow: 'rgba(253,230,138,0.85)', delay: '0s', dur: '2.9s', drop: 2 },
  { left: '15%', color: '#fca5a5', glow: 'rgba(248,113,113,0.75)', delay: '0.6s', dur: '3.4s', drop: 5 },
  { left: '24%', color: '#fffbeb', glow: 'rgba(254,243,199,0.85)', delay: '1.1s', dur: '3.1s', drop: 3 },
  { left: '33%', color: '#6ee7b7', glow: 'rgba(52,211,153,0.75)', delay: '0.3s', dur: '3.6s', drop: 5 },
  { left: '43%', color: '#fde68a', glow: 'rgba(253,230,138,0.85)', delay: '1.5s', dur: '2.8s', drop: 2 },
  { left: '57%', color: '#fca5a5', glow: 'rgba(248,113,113,0.75)', delay: '0.9s', dur: '3.3s', drop: 2 },
  { left: '67%', color: '#fffbeb', glow: 'rgba(254,243,199,0.85)', delay: '0.2s', dur: '3.5s', drop: 5 },
  { left: '76%', color: '#6ee7b7', glow: 'rgba(52,211,153,0.75)', delay: '1.3s', dur: '3.0s', drop: 3 },
  { left: '85%', color: '#fde68a', glow: 'rgba(253,230,138,0.85)', delay: '0.7s', dur: '3.7s', drop: 5 },
  { left: '94%', color: '#fca5a5', glow: 'rgba(248,113,113,0.75)', delay: '1.8s', dur: '2.9s', drop: 2 },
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

interface EjectedParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  isGlint: boolean;
}

function WinterNavSnowbank() {
  const { prefersReducedMotion } = useSeasonalAtmosphere();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bankRef = useRef(createSnowBank(56, 20, 0.56, 29));
  const ejectedRef = useRef<EjectedParticle[]>([]);
  const widthRef = useRef<number>(380);
  const festive = isFestiveSeason();

  const handleShake = useCallback((intensity: number) => {
    const specs = shatterSnowBankOnShake(bankRef.current, intensity, 46);
    const width = widthRef.current;
    const baselineY = 58; // bord supérieur de la bottom nav à l'intérieur du canvas
    for (const s of specs) {
      ejectedRef.current.push({
        x: s.normX * width,
        y: baselineY - 4 - Math.random() * 6,
        vx: s.vx,
        vy: s.vy * 0.9,
        radius: s.radius,
        alpha: s.alpha,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.85,
        isGlint: s.isGlint,
      });
    }
  }, []);

  const { tiltRef } = useSnowMotion(!prefersReducedMotion, handleShake);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const canvasH = 64;
    const baselineY = 58;

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const width = Math.max(120, Math.round(rect.width || window.innerWidth));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      widthRef.current = width;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(canvasH * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${canvasH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrapper);

    const drawStatic = () => {
      ctx.clearRect(0, 0, widthRef.current, canvasH);
      renderSnowBankToCanvas(ctx, bankRef.current, widthRef.current, {
        baselineY,
        hanging: false,
        withBackLayer: true,
        withGlints: true,
        timeSec: 0,
      });
    };

    if (prefersReducedMotion) {
      drawStatic();
      return () => {
        ro?.disconnect();
      };
    }

    let rafId: number | null = null;
    let lastTs = performance.now();
    let elapsed = 0;

    const tick = (ts: number) => {
      if (document.visibilityState === 'hidden') {
        lastTs = ts;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsed += dt;

      const width = widthRef.current;
      stepSnowBankPhysics(bankRef.current, {
        dt,
        tilt: tiltRef.current,
        accumulateRate: 1.45,
        reposeSlope: 1.9,
        driftStrength: 6.2,
      });

      ctx.clearRect(0, 0, width, canvasH);
      renderSnowBankToCanvas(ctx, bankRef.current, width, {
        baselineY,
        hanging: false,
        withBackLayer: true,
        withGlints: true,
        timeSec: elapsed,
      });

      // Particules projetées au-dessus de la barre lors d'une secousse
      const parts = ejectedRef.current;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          parts.splice(i, 1);
          continue;
        }
        p.vx += (tiltRef.current * 80 - p.vx * 0.9) * dt;
        p.vy += 175 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const progress = p.life / p.maxLife;
        const fade = progress < 0.2 ? 1 : 1 - (progress - 0.2) / 0.8;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha * fade);
        ctx.fillStyle = p.isGlint ? '#e0f2fe' : '#ffffff';
        ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
        ctx.shadowBlur = p.isGlint ? 5 : 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [prefersReducedMotion, tiltRef]);

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className="pointer-events-none absolute -top-[58px] left-0 right-0 h-[64px] z-20 select-none overflow-visible"
    >
      {/* Halo bleuté givré doux posé sur la bordure de la bottom nav */}
      <div className="seasonal-bar-glow-in absolute bottom-[4px] left-0 right-0 h-[12px] bg-gradient-to-t from-sky-200/45 via-sky-100/20 to-transparent dark:from-sky-300/20 dark:via-sky-200/10" />

      {/* Banc de neige interactif (tilt + shake) */}
      <canvas ref={canvasRef} className="absolute top-0 left-0 w-full h-[64px]" />

      {/* Fines stalactites/givre transparents sous le rebord */}
      <svg
        viewBox="0 0 1200 10"
        preserveAspectRatio="none"
        className="seasonal-snow-lip absolute bottom-[0px] left-0 h-[6px] w-full"
      >
        <defs>
          <linearGradient id="nav-snow-lip" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.82" />
            <stop offset="55%" stopColor="#e0f2fe" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 0 L1200 0 L1200 4 C1140 8, 1065 2, 995 7 C920 10, 845 3, 765 6 C695 9, 645 2, 600 2 C555 2, 505 8, 435 5 C355 2, 280 9, 200 5 C120 2, 55 8, 0 5 Z"
          fill="url(#nav-snow-lip)"
        />
      </svg>

      {/* Guirlande de Noël subtile automatique (déc. -> 6 janv., zéro bouton séparé) */}
      {festive && (
        <div className="absolute bottom-[-8px] left-0 right-0 h-[16px] overflow-hidden">
          <svg
            viewBox="0 0 1000 16"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full opacity-55"
          >
            <path
              d="M0 2 Q 85 11, 170 3 T 340 3 T 500 2 T 670 3 T 840 3 T 1000 2"
              fill="none"
              stroke="rgba(148, 163, 184, 0.7)"
              strokeWidth="1.2"
            />
          </svg>
          {FESTIVE_BULBS.map((bulb, idx) => (
            <span
              key={idx}
              className="festive-bulb-twinkle absolute rounded-full"
              style={{
                left: bulb.left,
                top: `${bulb.drop}px`,
                width: '5px',
                height: '5px',
                marginLeft: '-2.5px',
                backgroundColor: bulb.color,
                boxShadow: `0 0 8px 1.5px ${bulb.glow}`,
                animationDelay: bulb.delay,
                animationDuration: bulb.dur,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface SeasonalNavAccumulationProps {
  season: Season;
}

export default function SeasonalNavAccumulation({ season }: SeasonalNavAccumulationProps) {
  if (season === 'winter') {
    return <WinterNavSnowbank />;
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
