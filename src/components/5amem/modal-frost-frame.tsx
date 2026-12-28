'use client';

import React, { useCallback, useEffect, useId, useRef } from 'react';
import { isFestiveSeason } from '@/lib/season-utils';
import { useSeasonalAtmosphere } from '@/hooks/use-seasonal-atmosphere';
import { useSnowMotion } from '@/hooks/use-snow-motion';
import { useFestivePendulum } from './seasonal-festive-corners';
import {
  createSnowBank,
  renderSnowBankToCanvas,
  shatterSnowBankOnShake,
  stepSnowBankPhysics,
} from '@/lib/5amem/snow-physics';
import { cn } from '@/lib/utils';

interface FrostCornerProps {
  position: 'tl' | 'tr' | 'bl' | 'br';
  sizeClass: string;
  subtle?: boolean;
}

/**
 * Coin de givre dendritique réaliste (ramifications inspirées des cristaux de glace sur vitre).
 */
function DendriticFrostCorner({ position, sizeClass, subtle = false }: FrostCornerProps) {
  const gradUid = useId();
  const safeGradId = `${gradUid.replace(/[^a-zA-Z0-9_-]/g, '')}-frost-glow-${position}`;
  const transformMap: Record<FrostCornerProps['position'], string> = {
    tl: '',
    tr: 'scaleX(-1)',
    bl: 'scaleY(-1)',
    br: 'scale(-1, -1)',
  };
  const anchorClass: Record<FrostCornerProps['position'], string> = {
    tl: 'top-0 left-0',
    tr: 'top-0 right-0',
    bl: 'bottom-0 left-0',
    br: 'bottom-0 right-0',
  };

  return (
    <div
      aria-hidden="true"
      style={{
        transform: transformMap[position] || undefined,
        transformOrigin: 'center center',
      }}
      className={cn(
        'absolute pointer-events-none',
        anchorClass[position],
        sizeClass,
        subtle ? 'opacity-55' : 'opacity-80'
      )}
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        className="modal-frost-corner w-full h-full origin-top-left"
      >
      <defs>
        <radialGradient id={safeGradId} cx="0%" cy="0%" r="92%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
          <stop offset="32%" stopColor="#e0f2fe" stopOpacity="0.34" />
          <stop offset="68%" stopColor="#bae6fd" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Halo de glace diffuse dans l'angle */}
      <path d="M0 0 L118 0 Q60 18 18 60 Q6 86 0 118 Z" fill={`url(#${safeGradId})`} />

      {/* Branches dendritiques principales */}
      <g
        stroke="rgba(255,255,255,0.88)"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ filter: 'drop-shadow(0 0 2px rgba(125,211,252,0.75))' }}
      >
        {/* Diagonale */}
        <path d="M0 0 L52 50" strokeWidth="1.25" strokeOpacity="0.88" />
        <path d="M16 15 L29 11 M16 15 L12 29" strokeWidth="0.95" strokeOpacity="0.78" />
        <path d="M29 28 L43 22 M29 28 L23 42" strokeWidth="0.85" strokeOpacity="0.72" />
        <path d="M40 39 L53 35 M40 39 L36 52" strokeWidth="0.7" strokeOpacity="0.6" />

        {/* Branche horizontale supérieure */}
        <path d="M0 4 Q38 6 76 3" strokeWidth="1.15" strokeOpacity="0.82" />
        <path d="M20 5 L28 15 M36 5 L46 14 M54 4 L62 11" strokeWidth="0.8" strokeOpacity="0.66" />
        <path d="M28 15 L36 16 M46 14 L52 19" strokeWidth="0.6" strokeOpacity="0.52" />

        {/* Branche verticale gauche */}
        <path d="M4 0 Q6 38 3 76" strokeWidth="1.15" strokeOpacity="0.82" />
        <path d="M5 20 L15 28 M5 36 L14 46 M4 54 L11 62" strokeWidth="0.8" strokeOpacity="0.66" />
        <path d="M15 28 L16 36 M14 46 L19 52" strokeWidth="0.6" strokeOpacity="0.52" />

        {/* Fines aiguilles secondaires */}
        <path d="M10 4 L18 22 M4 10 L22 18" strokeWidth="0.65" strokeOpacity="0.55" />
        <path d="M0 44 L14 40 M44 0 L40 14" strokeWidth="0.6" strokeOpacity="0.48" />
      </g>

      {/* Petits cristaux étoilés */}
      <g fill="rgba(255,255,255,0.92)">
        <circle cx="14" cy="14" r="1.4" />
        <circle cx="32" cy="8" r="1.05" />
        <circle cx="8" cy="32" r="1.05" />
        <circle cx="44" cy="24" r="0.9" />
        <circle cx="24" cy="44" r="0.9" />
      </g>
      </svg>
    </div>
  );
}

/**
 * Brins de sapin givrés + baies d'hiver discrets (affichés uniquement pendant la période festive).
 */
function FestiveCornerSprig({ className }: { className?: string }) {
  return (
    <svg
      width="56"
      height="36"
      viewBox="0 0 56 36"
      fill="none"
      aria-hidden="true"
      className={cn('festive-sprig-sway pointer-events-none opacity-85', className)}
    >
      {/* Aiguilles de pin vert profond givrées */}
      <g strokeLinecap="round" strokeWidth="1.5">
        <path d="M4 6 Q18 10 38 7" stroke="#166534" strokeOpacity="0.85" />
        <path d="M8 7 L14 2 M14 8 L20 2 M21 8 L27 2 M28 8 L33 3" stroke="#15803d" strokeOpacity="0.82" />
        <path d="M9 8 L13 15 M16 9 L20 16 M23 9 L28 15 M30 8 L35 13" stroke="#166534" strokeOpacity="0.82" />
        <path d="M4 6 Q12 18 22 26" stroke="#14532d" strokeOpacity="0.8" />
        <path d="M7 11 L2 16 M11 16 L6 21 M15 21 L10 26" stroke="#15803d" strokeOpacity="0.78" />
        <path d="M10 12 L17 13 M14 17 L21 18" stroke="#bbf7d0" strokeOpacity="0.45" strokeWidth="0.9" />
      </g>
      {/* Givre délicat sur les pointes */}
      <g fill="rgba(255,255,255,0.72)">
        <circle cx="20" cy="2" r="0.9" />
        <circle cx="33" cy="3" r="0.8" />
        <circle cx="10" cy="26" r="0.8" />
      </g>
      {/* Trois petites baies rouges satinées */}
      <circle cx="11" cy="10" r="2.7" fill="#dc2626" />
      <circle cx="16.5" cy="11.5" r="2.3" fill="#b91c1c" />
      <circle cx="13.5" cy="15" r="2.4" fill="#ef4444" />
      <circle cx="10.2" cy="9.1" r="0.8" fill="#fecaca" fillOpacity="0.9" />
      <circle cx="15.8" cy="10.7" r="0.65" fill="#fecaca" fillOpacity="0.85" />
    </svg>
  );
}

interface ShedFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  life: number;
  maxLife: number;
}

function ModalSnowRidge({
  prefersReducedMotion,
  variant,
}: {
  prefersReducedMotion: boolean;
  variant: 'dialog' | 'fullscreen';
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maxH = variant === 'fullscreen' ? 11 : 9;
  const bankRef = useRef(createSnowBank(42, maxH, 0.62, variant === 'fullscreen' ? 73 : 41));
  const shedRef = useRef<ShedFlake[]>([]);
  const widthRef = useRef<number>(360);

  const handleShake = useCallback((intensity: number) => {
    const specs = shatterSnowBankOnShake(bankRef.current, intensity, 44);
    const w = widthRef.current;
    for (const s of specs) {
      shedRef.current.push({
        x: s.normX * w,
        y: 3 + Math.random() * 6,
        vx: s.vx * 0.95,
        vy: Math.abs(s.vy) * 0.55 + 14, // Tombe doucement vers l'intérieur de la modale
        r: Math.max(1.2, s.radius * 0.85),
        alpha: s.alpha * 0.95,
        life: 0,
        maxLife: 2.8 + Math.random() * 2.2,
      });
    }
  }, []);

  const { motionRef } = useSnowMotion(!prefersReducedMotion, handleShake);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const canvasH = variant === 'fullscreen' ? 68 : 64;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      const width = Math.max(100, Math.round(rect.width || 320));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      widthRef.current = width;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(canvasH * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${canvasH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(host);

    if (prefersReducedMotion) {
      ctx.clearRect(0, 0, widthRef.current, canvasH);
      renderSnowBankToCanvas(ctx, bankRef.current, widthRef.current, {
        baselineY: 0,
        hanging: true,
        withBackLayer: true,
        withGlints: true,
        timeSec: 0,
        opacity: 0.92,
      });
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
      const motion = motionRef.current;
      stepSnowBankPhysics(bankRef.current, {
        dt,
        tilt: motion.tiltX + motion.accelX * 0.4,
        accumulateRate: 0.85,
        reposeSlope: 1.0,
        driftStrength: 6.4,
      });

      ctx.clearRect(0, 0, width, canvasH);
      renderSnowBankToCanvas(ctx, bankRef.current, width, {
        baselineY: 0,
        hanging: true,
        withBackLayer: true,
        withGlints: true,
        timeSec: elapsed,
        opacity: 0.94,
      });

      const shed = shedRef.current;
      for (let i = shed.length - 1; i >= 0; i--) {
        const f = shed[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          shed.splice(i, 1);
          continue;
        }
        f.vx += (motion.tiltX * 115 + motion.accelX * 145 - f.vx * 0.55) * dt;
        f.vy += (36 + motion.accelY * 65) * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;

        const progress = f.life / f.maxLife;
        const fade = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4;
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.alpha * fade);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(125,211,252,0.55)';
        ctx.shadowBlur = 3;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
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
  }, [prefersReducedMotion, motionRef, variant]);

  return (
    <div
      ref={hostRef}
      className={cn(
        'pointer-events-none absolute top-0 left-0 right-0 overflow-hidden',
        variant === 'fullscreen' ? 'h-[68px]' : 'h-[64px]'
      )}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}

const DIALOG_BULBS = [10, 26, 42, 58, 74, 88];
const FULLSCREEN_BULBS = [6, 15, 24, 33, 42, 51, 60, 69, 78, 87, 94];
const BULB_PALETTE = [
  { color: '#fde68a', glow: 'rgba(253,230,138,0.8)' },
  { color: '#fffbeb', glow: 'rgba(254,243,199,0.8)' },
  { color: '#fca5a5', glow: 'rgba(248,113,113,0.68)' },
  { color: '#6ee7b7', glow: 'rgba(52,211,153,0.68)' },
];

interface ModalFrostFrameProps {
  variant?: 'dialog' | 'fullscreen';
  className?: string;
}

/**
 * Habillage givré réaliste pour toutes les modales 5amem.
 * Contrôlé exclusivement par le bouton saisonnier unique (aucun bouton Noël séparé).
 */
export default function ModalFrostFrame({
  variant = 'dialog',
  className,
}: ModalFrostFrameProps) {
  const { activeSeason, prefersReducedMotion } = useSeasonalAtmosphere();
  const baubleRefs = useRef<Array<SVGGElement | HTMLElement | null>>([]);
  const festive = activeSeason === 'winter' && isFestiveSeason();

  useFestivePendulum(festive && !prefersReducedMotion, baubleRefs, [1.0, 1.1]);

  if (activeSeason !== 'winter') {
    return null;
  }

  const isFullscreen = variant === 'fullscreen';
  const cornerSize = isFullscreen
    ? 'w-28 h-28 sm:w-44 sm:h-44'
    : 'w-20 h-20 sm:w-24 sm:h-24';
  const bulbs = isFullscreen ? FULLSCREEN_BULBS : DIALOG_BULBS;

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none select-none overflow-hidden rounded-[inherit]',
        isFullscreen ? 'fixed inset-0 z-[52]' : 'absolute inset-0 z-20',
        className
      )}
    >
      {/* Voile glacé subtil & bordure lumineuse cristalline */}
      <div
        className="absolute inset-0 rounded-[inherit]"
        style={{
          boxShadow: isFullscreen
            ? 'inset 0 0 46px rgba(186, 230, 253, 0.34), inset 0 0 0 1.5px rgba(255, 255, 255, 0.55)'
            : 'inset 0 0 26px rgba(186, 230, 253, 0.36), inset 0 0 0 1.5px rgba(255, 255, 255, 0.62)',
        }}
      />

      {/* Reflet diagonal glacé très discret */}
      <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
        <div className="modal-ice-sheen h-full w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      </div>

      {/* 4 coins de givre dendritique réaliste (bas net des deux côtés + liseré glacé inférieur) */}
      <DendriticFrostCorner position="tl" sizeClass={cornerSize} />
      <DendriticFrostCorner position="tr" sizeClass={cornerSize} subtle />
      <DendriticFrostCorner
        position="bl"
        sizeClass={isFullscreen ? 'w-32 h-32 sm:w-48 sm:h-48' : 'w-24 h-24 sm:w-28 sm:h-28'}
      />
      <DendriticFrostCorner
        position="br"
        sizeClass={isFullscreen ? 'w-32 h-32 sm:w-48 sm:h-48' : 'w-24 h-24 sm:w-28 sm:h-28'}
      />
      {/* Liseré de givre cristallin le long du bord inférieur des modales */}
      <div
        className="absolute bottom-0 left-0 right-0 pointer-events-none"
        style={{
          height: isFullscreen ? '14px' : '11px',
          background:
            'linear-gradient(to top, rgba(255,255,255,0.68) 0%, rgba(224,242,254,0.34) 55%, rgba(186,230,253,0) 100%)',
        }}
      />

      {/* Crête de neige fine interactive (tilt + shake) le long du bord supérieur */}
      <ModalSnowRidge prefersReducedMotion={prefersReducedMotion} variant={variant} />

      {/* Touches animées de Noël dynamiques épousant les modales (1er déc. -> 6 janv., zéro bouton dédié) */}
      {festive && (
        <>
          <div className="absolute top-[1px] left-0 right-0 h-[20px] overflow-hidden">
            <svg
              viewBox="0 0 600 18"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full opacity-55"
            >
              <path
                d="M0 3 Q 75 15, 150 4 T 300 4 T 450 4 T 600 3"
                fill="none"
                stroke="rgba(148,163,184,0.72)"
                strokeWidth="1.2"
              />
            </svg>
            {bulbs.map((pct, idx) => {
              const tone = BULB_PALETTE[idx % BULB_PALETTE.length];
              return (
                <span
                  key={pct}
                  className="festive-light-chase absolute rounded-full"
                  style={{
                    left: `${pct}%`,
                    top: `${idx % 2 === 0 ? 5 : 9}px`,
                    width: isFullscreen ? '5px' : '4.5px',
                    height: isFullscreen ? '5px' : '4.5px',
                    marginLeft: '-2.25px',
                    backgroundColor: tone.color,
                    boxShadow: `0 0 9px 1.8px ${tone.glow}`,
                    animationDelay: `${idx * 0.24}s`,
                  }}
                />
              );
            })}
          </div>

          {/* Mini-boules réservées aux modales "dialog" (le tunnel plein écran a déjà SeasonalFestiveCorners) */}
          {!isFullscreen && (
            <>
              <div
                ref={(el) => {
                  baubleRefs.current[0] = el;
                }}
                style={{ transformOrigin: 'top center', willChange: 'transform' }}
                className="absolute top-2.5 left-3.5 flex flex-col items-center pointer-events-none"
              >
                <span className="w-[1px] h-3.5 bg-amber-300/90" />
                <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-rose-300 via-red-500 to-red-800 shadow-[0_1px_5px_rgba(220,38,38,0.5)] border border-amber-200/70" />
              </div>

              <div
                ref={(el) => {
                  baubleRefs.current[1] = el;
                }}
                style={{ transformOrigin: 'top center', willChange: 'transform' }}
                className="absolute top-2.5 right-11 flex flex-col items-center pointer-events-none"
              >
                <span className="w-[1px] h-2.5 bg-amber-300/90" />
                <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-amber-100 via-amber-400 to-amber-700 shadow-[0_1px_5px_rgba(245,158,11,0.45)] border border-yellow-100/75" />
              </div>
            </>
          )}

          {isFullscreen ? (
            <>
              <div className="absolute bottom-0 left-0 origin-bottom-left scale-[0.58] opacity-80 pointer-events-none">
                <FestiveCornerSprig />
              </div>
              <div className="absolute bottom-0 right-0 origin-bottom-right scale-[0.58] opacity-75 pointer-events-none">
                <FestiveCornerSprig className="-scale-x-100" />
              </div>
            </>
          ) : (
            <>
              <FestiveCornerSprig className="absolute top-1 left-1 scale-95 opacity-90" />
              <FestiveCornerSprig className="absolute bottom-1 right-1 scale-75 rotate-180 opacity-75" />
            </>
          )}
        </>
      )}
    </div>
  );
}
