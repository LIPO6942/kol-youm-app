'use client';

import React, { useCallback, useEffect, useId, useRef } from 'react';
import { isFestiveSeason } from '@/lib/season-utils';
import { useSeasonalAtmosphere } from '@/hooks/use-seasonal-atmosphere';
import { useSnowMotion } from '@/hooks/use-snow-motion';
import { cn } from '@/lib/utils';

/**
 * Simule un pendule amorti piloté par l'inclinaison du téléphone (tilt) et les secousses (shake)
 * afin que les boules et ornements de Noël se balancent comme de vraies décorations suspendues.
 */
export function useFestivePendulum(
  active: boolean,
  ornamentRefs: React.MutableRefObject<Array<SVGGElement | HTMLElement | null>>,
  multipliers: number[] = [1, 1.12, 0.96, 1.06]
) {
  const angleRef = useRef(0);
  const velRef = useRef(0);
  const multipliersRef = useRef(multipliers);
  multipliersRef.current = multipliers;

  const handleShake = useCallback((intensity: number) => {
    const dir = Math.random() > 0.5 ? 1 : -1;
    velRef.current += dir * Math.min(340, 240 * Math.max(1, intensity));
  }, []);

  const { motionRef } = useSnowMotion(active, handleShake);

  useEffect(() => {
    if (!active || typeof window === 'undefined') {
      angleRef.current = 0;
      velRef.current = 0;
      for (const el of ornamentRefs.current) {
        if (el) el.style.transform = 'rotate(0deg)';
      }
      return;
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

      const motion = motionRef.current;
      // Toutes les boules suivent ENSEMBLE le même sens de mouvement du téléphone
      // (tiltX > 0 -> rotate négatif -> bas de la boule part à DROITE avec la gravité & les flocons).
      const breeze = Math.sin(elapsed * 1.1) * 2.8 + Math.sin(elapsed * 2.0 + 0.9) * 1.0;
      const targetDeg = -motion.tiltX * 32 - motion.accelX * 26 + breeze;
      const stiffness = 26;
      const damping = 1.55; // Balancement ample et durable après mouvement / secousse

      const accel = (targetDeg - angleRef.current) * stiffness - velRef.current * damping;
      velRef.current += accel * dt;
      angleRef.current += velRef.current * dt;

      const clamped = Math.max(-40, Math.min(40, angleRef.current));
      const mults = multipliersRef.current;
      for (let i = 0; i < ornamentRefs.current.length; i++) {
        const el = ornamentRefs.current[i];
        if (!el) continue;
        // Multiplicateur strictement positif : jamais d'oscillation inversée gauche/droite
        const mult = Math.abs(mults[i % mults.length] ?? 1);
        const phaseOffset = Math.sin(elapsed * 1.65 + i * 0.9) * 1.1;
        el.style.transform = `rotate(${(clamped * mult + phaseOffset).toFixed(2)}deg)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [active, ornamentRefs, motionRef]);
}

function ScreenBottomFrostCorner({
  flipX = false,
  idPrefix,
}: {
  flipX?: boolean;
  idPrefix: string;
}) {
  return (
    <svg
      viewBox="0 0 140 110"
      fill="none"
      aria-hidden="true"
      className={cn(
        'w-full h-full pointer-events-none select-none overflow-visible',
        flipX && '-scale-x-100'
      )}
    >
      <defs>
        <radialGradient id={`${idPrefix}-bfrost`} cx="0%" cy="100%" r="92%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
          <stop offset="35%" stopColor="#e0f2fe" stopOpacity="0.48" />
          <stop offset="70%" stopColor="#bae6fd" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M0 110 L138 110 Q64 90 24 46 Q8 22 0 0 Z" fill={`url(#${idPrefix}-bfrost)`} />
      <g
        stroke="rgba(255,255,255,0.92)"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ filter: 'drop-shadow(0 0 3px rgba(56,189,248,0.75))' }}
      >
        <path d="M0 110 L62 50" strokeWidth="1.4" />
        <path d="M18 92 L35 96 M18 92 L14 75" strokeWidth="1.05" />
        <path d="M35 76 L54 81 M35 76 L29 58" strokeWidth="0.95" />
        <path d="M49 62 L65 65 M49 62 L44 45" strokeWidth="0.8" />
        <path d="M0 105 Q44 102 96 107" strokeWidth="1.3" />
        <path d="M22 104 L32 91 M44 104 L56 92 M66 105 L78 96" strokeWidth="0.9" />
        <path d="M5 110 Q9 66 4 22" strokeWidth="1.3" />
        <path d="M6 86 L19 76 M7 66 L19 56 M6 46 L16 36" strokeWidth="0.9" />
      </g>
      <g fill="rgba(255,255,255,0.96)">
        <circle cx="16" cy="94" r="1.6" />
        <circle cx="38" cy="100" r="1.2" />
        <circle cx="11" cy="72" r="1.3" />
        <circle cx="54" cy="72" r="1.1" />
        <circle cx="28" cy="60" r="1.0" />
      </g>
    </svg>
  );
}

function CornerPineGarland({
  flipX = false,
  compact = false,
  idPrefix,
}: {
  flipX?: boolean;
  compact?: boolean;
  idPrefix: string;
}) {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      aria-hidden="true"
      className={cn(
        'w-full h-full pointer-events-none select-none overflow-visible',
        flipX && '-scale-x-100'
      )}
    >
      <defs>
        <linearGradient id={`${idPrefix}-pine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#14532d" />
          <stop offset="55%" stopColor="#166534" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
        <radialGradient id={`${idPrefix}-berry`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="35%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#991b1b" />
        </radialGradient>
        <linearGradient id={`${idPrefix}-ribbon`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="50%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
      </defs>

      {/* Branche principale épousant le coin arrondi du smartphone */}
      <path
        d="M -6 14 Q 36 8 76 18 Q 118 28 164 6"
        stroke={`url(#${idPrefix}-pine)`}
        strokeWidth={compact ? '5' : '6.5'}
        strokeLinecap="round"
      />
      <path
        d="M 10 -4 Q 8 38 18 76 Q 22 92 8 112"
        stroke={`url(#${idPrefix}-pine)`}
        strokeWidth={compact ? '4.5' : '6'}
        strokeLinecap="round"
      />

      {/* Aiguilles denses en éventail */}
      <g strokeLinecap="round">
        {[
          'M12 12 L24 2 M18 14 L34 3 M28 15 L44 4 M42 15 L58 2 M56 16 L70 3 M70 18 L86 6 M84 20 L100 9 M100 21 L116 8 M116 19 L134 5 M134 15 L150 2',
          'M10 18 L24 30 M24 19 L34 35 M38 20 L48 37 M52 21 L62 39 M66 23 L76 41 M80 25 L88 42 M96 24 L106 39 M114 21 L122 36 M132 16 L140 31',
          'M10 22 L2 38 M12 36 L2 52 M14 50 L3 66 M16 64 L5 80 M17 78 L4 94 M16 92 L2 106',
          'M14 24 L29 36 M15 40 L31 48 M17 56 L33 64 M18 72 L34 78 M16 86 L29 94',
        ].map((d, idx) => (
          <path
            key={idx}
            d={d}
            stroke={idx % 2 === 0 ? '#15803d' : '#166534'}
            strokeWidth={compact ? '2.2' : '2.8'}
          />
        ))}
        {/* Pointes givrées subtiles sur les aiguilles */}
        <path
          d="M24 2 L28 1 M58 2 L62 1 M86 6 L90 5 M116 8 L120 7 M150 2 L154 1 M4 94 L2 97 M29 36 L32 38"
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="1.8"
        />
      </g>

      {/* Petit ruban festif doré/rouge dans le creux du coin */}
      <path
        d="M16 14 C8 4, 2 22, 16 19 C22 30, 36 24, 22 15 C34 8, 26 -2, 16 14 Z"
        fill={`url(#${idPrefix}-ribbon)`}
        stroke="#fde68a"
        strokeWidth="0.9"
      />
      <circle cx="18" cy="16" r="3" fill="#fde68a" />

      {/* Grappes de baies de houx satinées */}
      <g>
        <circle cx="52" cy="18" r="3.8" fill={`url(#${idPrefix}-berry)`} />
        <circle cx="59" cy="21" r="3.2" fill={`url(#${idPrefix}-berry)`} />
        <circle cx="55" cy="26" r="3.4" fill={`url(#${idPrefix}-berry)`} />
        <circle cx="16" cy="54" r="3.4" fill={`url(#${idPrefix}-berry)`} />
        <circle cx="22" cy="58" r="2.9" fill={`url(#${idPrefix}-berry)`} />
        <circle cx="106" cy="21" r="3.2" fill={`url(#${idPrefix}-berry)`} />
        <circle cx="112" cy="18" r="2.7" fill={`url(#${idPrefix}-berry)`} />
      </g>

      {/* Micro-flocons / givre posés sur le sapin */}
      <g fill="#ffffff" fillOpacity="0.88">
        <circle cx="38" cy="10" r="1.4" />
        <circle cx="72" cy="14" r="1.6" />
        <circle cx="96" cy="15" r="1.2" />
        <circle cx="128" cy="10" r="1.4" />
        <circle cx="11" cy="40" r="1.5" />
        <circle cx="14" cy="70" r="1.3" />
      </g>
    </svg>
  );
}

function HangingBauble({
  cordHeight,
  radius,
  tone,
  idPrefix,
  ornamentRef,
}: {
  cordHeight: number;
  radius: number;
  tone: 'ruby' | 'gold' | 'emerald';
  idPrefix: string;
  ornamentRef: (el: HTMLDivElement | null) => void;
}) {
  const palette =
    tone === 'ruby'
      ? ['#fca5a5', '#ef4444', '#991b1b', '#7f1d1d']
      : tone === 'emerald'
        ? ['#a7f3d0', '#10b981', '#047857', '#064e3b']
        : ['#fef9c3', '#f59e0b', '#b45309', '#78350f'];

  const svgSize = radius * 2 + 12;
  const totalH = cordHeight + svgSize;

  return (
    <div
      ref={ornamentRef}
      style={{
        transformOrigin: 'top center',
        width: `${svgSize}px`,
        height: `${totalH}px`,
        willChange: 'transform',
      }}
      className="pointer-events-none select-none flex flex-col items-center"
    >
      {/* Fil doré */}
      <div
        style={{ height: `${cordHeight}px` }}
        className="w-[1.5px] bg-gradient-to-b from-amber-200/95 via-amber-400/90 to-amber-300/80 shadow-[0_0_4px_rgba(253,230,138,0.5)]"
      />
      <svg
        width={svgSize}
        height={svgSize}
        viewBox={`0 0 ${svgSize} ${svgSize}`}
        className="festive-bauble-glint overflow-visible"
      >
        <defs>
          <radialGradient id={`${idPrefix}-b`} cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor={palette[0]} />
            <stop offset="32%" stopColor={palette[1]} />
            <stop offset="78%" stopColor={palette[2]} />
            <stop offset="100%" stopColor={palette[3]} />
          </radialGradient>
        </defs>
        {/* Capuchon métallique */}
        <rect
          x={svgSize / 2 - 4}
          y={1}
          width={8}
          height={5}
          rx={1.5}
          fill="#fde68a"
          stroke="#b45309"
          strokeWidth="0.6"
        />
        {/* Boule en verre soufflé */}
        <circle
          cx={svgSize / 2}
          cy={radius + 6}
          r={radius}
          fill={`url(#${idPrefix}-b)`}
          style={{ filter: `drop-shadow(0 3px 6px rgba(0,0,0,0.28))` }}
        />
        {/* Motif étoile/bande subtile */}
        <path
          d={`M ${svgSize / 2 - radius * 0.85} ${radius + 6} Q ${svgSize / 2} ${radius + 11} ${svgSize / 2 + radius * 0.85} ${radius + 6}`}
          fill="none"
          stroke="rgba(254,243,199,0.55)"
          strokeWidth="1.2"
        />
        {/* Reflet spéculaire brillant */}
        <ellipse
          cx={svgSize / 2 - radius * 0.34}
          cy={radius + 6 - radius * 0.34}
          rx={radius * 0.28}
          ry={radius * 0.16}
          transform={`rotate(-32 ${svgSize / 2 - radius * 0.34} ${radius + 6 - radius * 0.34})`}
          fill="rgba(255,255,255,0.72)"
        />
      </svg>
    </div>
  );
}

const TOP_WIRE_BULBS = [12, 22, 32, 42, 50, 58, 68, 78, 88];
const WIRE_COLORS = [
  { c: '#fde68a', g: 'rgba(253,230,138,0.9)' },
  { c: '#fca5a5', g: 'rgba(248,113,113,0.85)' },
  { c: '#fffbeb', g: 'rgba(255,251,235,0.9)' },
  { c: '#6ee7b7', g: 'rgba(52,211,153,0.82)' },
];

interface SeasonalFestiveCornersProps {
  zIndexClass?: string;
  compact?: boolean;
}

/**
 * Décoration de Noël dynamique qui épouse les 4 coins du smartphone/écran :
 * guirlandes de sapin givrées, fil lumineux animé en haut, et boules suspendues
 * oscillant en temps réel selon l'inclinaison (tilt) et la secousse (shake).
 * Piloté UNIQUEMENT par le bouton saisonnier unique (aucun bouton Noël séparé).
 */
export default function SeasonalFestiveCorners({
  zIndexClass = 'z-[46]',
  compact = false,
}: SeasonalFestiveCornersProps) {
  const { activeSeason, prefersReducedMotion } = useSeasonalAtmosphere();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ornamentRefs = useRef<Array<SVGGElement | HTMLElement | null>>([]);
  const festiveActive = activeSeason === 'winter' && isFestiveSeason();

  useFestivePendulum(
    festiveActive && !prefersReducedMotion,
    ornamentRefs,
    [1.0, 1.16, 0.95, 1.08]
  );

  if (!festiveActive) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'fixed inset-0 !m-0 !mt-0 pointer-events-none select-none overflow-hidden',
        zIndexClass
      )}
    >
      {/* Guirlande lumineuse fine épousant la courbure supérieure de l'écran */}
      <div className="absolute top-0 left-0 right-0 h-[26px] overflow-hidden">
        <svg
          viewBox="0 0 1000 32"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-55"
        >
          <path
            d="M0 4 Q 125 22, 250 8 T 500 8 T 750 8 T 1000 4"
            fill="none"
            stroke="rgba(148,163,184,0.65)"
            strokeWidth="1.2"
          />
        </svg>
        {TOP_WIRE_BULBS.map((pct, idx) => {
          const tone = WIRE_COLORS[idx % WIRE_COLORS.length];
          const topPx = idx % 2 === 0 ? 7 : 13;
          return (
            <span
              key={pct}
              className="festive-light-chase absolute rounded-full"
              style={{
                left: `${pct}%`,
                top: `${topPx}px`,
                width: '5.5px',
                height: '5.5px',
                marginLeft: '-2.75px',
                backgroundColor: tone.c,
                boxShadow: `0 0 10px 2px ${tone.g}`,
                animationDelay: `${idx * 0.24}s`,
              }}
            />
          );
        })}
      </div>

      {/* Coin supérieur gauche : sapin + boule rubis & petite boule dorée */}
      <div
        className={cn(
          'absolute',
          compact
            ? '-top-2 -left-2 w-[62px] h-[36px] sm:w-28 sm:h-16 opacity-75'
            : '-top-1 -left-1 w-24 h-16 sm:w-44 sm:h-32 opacity-90 sm:opacity-95'
        )}
      >
        <CornerPineGarland idPrefix={`${uid}-tl`} compact={compact} />
        <div className={cn('absolute', compact ? 'left-[6px] top-[3px]' : 'left-[22px] top-[14px]')}>
          <HangingBauble
            cordHeight={compact ? 4 : 22}
            radius={compact ? 3.5 : 9}
            tone="ruby"
            idPrefix={`${uid}-b0`}
            ornamentRef={(el) => {
              ornamentRefs.current[0] = el;
            }}
          />
        </div>
        <div className={cn('absolute', compact ? 'left-[22px] top-[3px]' : 'left-[58px] top-[16px]')}>
          <HangingBauble
            cordHeight={compact ? 2.5 : 13}
            radius={compact ? 3 : 6.5}
            tone="gold"
            idPrefix={`${uid}-b1`}
            ornamentRef={(el) => {
              ornamentRefs.current[1] = el;
            }}
          />
        </div>
      </div>

      {/* Coin supérieur droit : sapin miroir + boule émeraude & dorée */}
      <div
        className={cn(
          'absolute',
          compact
            ? '-top-2 -right-2 w-[62px] h-[36px] sm:w-28 sm:h-16 opacity-75'
            : '-top-1 -right-1 w-24 h-16 sm:w-44 sm:h-32 opacity-90 sm:opacity-95'
        )}
      >
        <CornerPineGarland flipX idPrefix={`${uid}-tr`} compact={compact} />
        <div className={cn('absolute', compact ? 'right-[6px] top-[3px]' : 'right-[24px] top-[14px]')}>
          <HangingBauble
            cordHeight={compact ? 4 : 26}
            radius={compact ? 3.5 : 8.5}
            tone="emerald"
            idPrefix={`${uid}-b2`}
            ornamentRef={(el) => {
              ornamentRefs.current[2] = el;
            }}
          />
        </div>
        <div className={cn('absolute', compact ? 'right-[22px] top-[3px]' : 'right-[60px] top-[16px]')}>
          <HangingBauble
            cordHeight={compact ? 2.5 : 14}
            radius={compact ? 3 : 6}
            tone="gold"
            idPrefix={`${uid}-b3`}
            ornamentRef={(el) => {
              ornamentRefs.current[3] = el;
            }}
          />
        </div>
      </div>

      {/* Coins inférieurs : givre dendritique réaliste + liseré glacé épousant le bas du smartphone */}
      {!compact && (
        <>
          <div className="absolute bottom-0 left-0 right-0 h-[10px] bg-gradient-to-t from-sky-200/45 via-white/25 to-transparent dark:from-sky-300/22 dark:via-sky-100/10 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-28 h-24 sm:w-36 sm:h-28 opacity-90">
            <ScreenBottomFrostCorner idPrefix={`${uid}-sbl`} />
          </div>
          <div className="absolute bottom-0 right-0 w-28 h-24 sm:w-36 sm:h-28 opacity-90">
            <ScreenBottomFrostCorner flipX idPrefix={`${uid}-sbr`} />
          </div>
          <div className="absolute bottom-[58px] left-0 w-20 h-14 -scale-y-100 opacity-75">
            <CornerPineGarland idPrefix={`${uid}-bl`} compact />
          </div>
          <div className="absolute bottom-[58px] right-0 w-20 h-14 -scale-y-100 opacity-75">
            <CornerPineGarland flipX idPrefix={`${uid}-br`} compact />
          </div>
        </>
      )}
    </div>
  );
}
