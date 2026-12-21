
'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Palette, Film, BrainCircuit, MapPin, MapPinPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEffect } from 'react';
import { getCurrentSeason, type Season } from '@/lib/season-utils';
import { useSeasonalAtmosphere } from '@/hooks/use-seasonal-atmosphere';

export function getKhroujCurrentSeason(): Season {
  return getCurrentSeason();
}

const seasonalKhroujClasses = [
  'theme-khrouj-winter',
  'theme-khrouj-spring',
  'theme-khrouj-summer',
  'theme-khrouj-autumn'
];

const AMEM_NAV_STYLES: Record<Season, { pill: string; shimmer: string }> = {
  winter: {
    pill:
      'bg-gradient-to-b from-sky-100/80 via-white/55 to-sky-50/20 dark:from-sky-300/20 dark:via-sky-400/10 dark:to-transparent border border-sky-200/80 dark:border-sky-300/35 shadow-[0_0_14px_rgba(125,211,252,0.32)]',
    shimmer: 'via-white/80 dark:via-sky-100/45',
  },
  spring: {
    pill:
      'bg-gradient-to-b from-rose-100/70 via-white/45 to-pink-50/20 dark:from-rose-400/20 dark:via-pink-400/10 dark:to-transparent border border-rose-200/75 dark:border-rose-300/30 shadow-[0_0_12px_rgba(244,114,182,0.22)]',
    shimmer: 'via-rose-100/75 dark:via-pink-200/35',
  },
  summer: {
    pill:
      'bg-gradient-to-b from-amber-100/75 via-white/45 to-sky-50/20 dark:from-amber-400/20 dark:via-amber-300/10 dark:to-transparent border border-amber-200/80 dark:border-amber-300/35 shadow-[0_0_12px_rgba(251,191,36,0.25)]',
    shimmer: 'via-amber-100/80 dark:via-amber-200/40',
  },
  autumn: {
    pill:
      'bg-gradient-to-b from-orange-100/70 via-white/45 to-amber-50/20 dark:from-orange-400/20 dark:via-amber-400/10 dark:to-transparent border border-orange-200/75 dark:border-orange-300/30 shadow-[0_0_12px_rgba(251,146,60,0.24)]',
    shimmer: 'via-orange-100/75 dark:via-amber-200/35',
  },
};

function AmemNavSeasonalAccent({ season }: { season: Season }) {
  if (season === 'winter') {
    return (
      <>
        {/* Delicate frosted snowdrift rim clinging to the top edge */}
        <svg
          aria-hidden="true"
          viewBox="0 0 64 12"
          preserveAspectRatio="none"
          className="seasonal-frost-breathe pointer-events-none absolute -top-[3px] left-1 right-1 h-[9px] w-[calc(100%-8px)] drop-shadow-[0_1px_2px_rgba(56,189,248,0.4)]"
        >
          <path
            d="M0 7C5 2 11 1.5 16 4.5C21 7.2 26 1 33 2.5C39 3.8 43 6.8 49 3.2C54 0.5 60 3 64 6.5V8.5C58 9.2 52 7.2 46 8.8C40 10.4 33 7.5 27 9.2C20 11 14 7.8 8 9.3C4 10.2 1.5 9.2 0 8.5Z"
            fill="url(#amem-frost-grad)"
          />
          <defs>
            <linearGradient id="amem-frost-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
              <stop offset="65%" stopColor="#e0f2fe" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.72" />
            </linearGradient>
          </defs>
        </svg>
        {/* Tiny crystalline snowflake glint near top-right corner */}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="seasonal-nav-twinkle pointer-events-none absolute -right-1.5 -top-1.5 h-3.5 w-3.5 drop-shadow-[0_1px_2px_rgba(56,189,248,0.5)]"
        >
          <g stroke="#38bdf8" strokeWidth="2.1" strokeLinecap="round">
            <line x1="12" y1="3" x2="12" y2="21" />
            <line x1="4.2" y1="7.5" x2="19.8" y2="16.5" />
            <line x1="19.8" y1="7.5" x2="4.2" y2="16.5" />
          </g>
          <circle cx="12" cy="12" r="2.4" fill="#ffffff" />
        </svg>
      </>
    );
  }

  if (season === 'spring') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        className="seasonal-nav-twinkle pointer-events-none absolute -right-1.5 -top-1 h-3.5 w-3.5 drop-shadow-[0_1px_2px_rgba(244,114,182,0.35)]"
      >
        <path
          d="M10 2C14.5 4.2 16.5 9.2 13.8 14.2C12.3 16.8 10 18 10 18C10 18 7.7 16.8 6.2 14.2C3.5 9.2 5.5 4.2 10 2Z"
          fill="#fbcfe8"
          stroke="#f472b6"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (season === 'summer') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        className="seasonal-nav-twinkle pointer-events-none absolute -right-1.5 -top-1.5 h-3.5 w-3.5 drop-shadow-[0_0_4px_rgba(251,191,36,0.65)]"
      >
        <path
          d="M12 2L14.2 9.2L21.5 11.5L14.2 13.8L12 21L9.8 13.8L2.5 11.5L9.8 9.2L12 2Z"
          fill="#fbbf24"
          stroke="#fef3c7"
          strokeWidth="1"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="seasonal-nav-twinkle pointer-events-none absolute -right-1.5 -top-1 h-3.5 w-3.5 drop-shadow-[0_1px_2px_rgba(194,65,12,0.35)]"
    >
      <path
        d="M19.5 4.5C12 4.5 6.5 8.5 5 15.5C4.6 17.4 5.5 18.8 7 18.8C13.5 18.8 19.5 13 19.5 4.5Z"
        fill="#fb923c"
        stroke="#c2410c"
        strokeWidth="1.2"
      />
      <path d="M5 19L15.5 8.5" stroke="#c2410c" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export default function BottomNav() {
  const pathname = usePathname();
  const { effectiveSeason } = useSeasonalAtmosphere();

  useEffect(() => {
    const themeClasses = ['theme-stylek', 'theme-tfarrej', 'theme-5amem', 'theme-khrouj', ...seasonalKhroujClasses];
    
    // Remove any existing theme classes from the body
    document.body.classList.remove(...themeClasses, 'theme-profil', 'theme-settings', 'theme-wardrobe'); 

    // Find the current section and add its theme class
    if (pathname.startsWith('/stylek')) {
      document.body.classList.add('theme-stylek');
    } else if (pathname.startsWith('/tfarrej')) {
      document.body.classList.add('theme-tfarrej');
    } else if (pathname.startsWith('/5amem')) {
      document.body.classList.add('theme-5amem');
    } else if (pathname.startsWith('/khrouj')) {
      const season = getKhroujCurrentSeason();
      document.body.classList.add('theme-khrouj', `theme-khrouj-${season}`);
    } else {
      document.body.classList.add('theme-stylek');
    }
  }, [pathname]);

  const isStylekActive = pathname.startsWith('/stylek');
  const isTfarrejActive = pathname.startsWith('/tfarrej');
  const is5amemActive = pathname.startsWith('/5amem');
  const isKhroujActive = pathname.startsWith('/khrouj') && !pathname.includes('open=add-pepite');
  const amemSeasonStyle = effectiveSeason ? AMEM_NAV_STYLES[effectiveSeason] : null;

  return (
    <nav className="sticky bottom-0 z-40 bg-background/85 backdrop-blur-md border-t border-border/60 shadow-lg">
      <div className="container mx-auto px-2 sm:px-6 lg:px-8">
        <div className="grid grid-cols-5 h-16 items-center">
          {/* 1. Stylek */}
          <Link
            href="/stylek"
            className={cn(
              'flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
              isStylekActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Palette className="h-5 w-5" strokeWidth={isStylekActive ? 2.5 : 2} />
            <span className="text-[11px]">Stylek</span>
          </Link>

          {/* 2. Tfarrej */}
          <Link
            href="/tfarrej"
            className={cn(
              'flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
              isTfarrejActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Film className="h-5 w-5" strokeWidth={isTfarrejActive ? 2.5 : 2} />
            <span className="text-[11px]">Tfarrej</span>
          </Link>

          {/* 3. Action Centrale : + Pépite */}
          <Link
            href="/khrouj?open=add-pepite"
            className="flex flex-col items-center justify-center gap-0.5 text-xs font-medium group transition-transform active:scale-95"
            aria-label="Ajouter une pépite"
          >
            <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-primary to-indigo-600 flex items-center justify-center text-white shadow-md shadow-primary/25 group-hover:scale-110 transition-transform">
              <MapPinPlus className="h-5 w-5 stroke-[2.2]" />
            </div>
            <span className="text-[10px] font-bold text-primary tracking-tight">+ Pépite</span>
          </Link>

          {/* 4. 5amem */}
          <Link
            href="/5amem"
            className={cn(
              'flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
              is5amemActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <span
              className={cn(
                'relative flex flex-col items-center justify-center gap-1 rounded-xl px-2.5 py-1 transition-all duration-500',
                amemSeasonStyle?.pill
              )}
            >
              {effectiveSeason && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
                  >
                    <span
                      className={cn(
                        'seasonal-nav-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent to-transparent',
                        amemSeasonStyle?.shimmer
                      )}
                    />
                  </span>
                  <AmemNavSeasonalAccent season={effectiveSeason} />
                </>
              )}
              <BrainCircuit className="relative z-10 h-5 w-5" strokeWidth={is5amemActive ? 2.5 : 2} />
              <span className="relative z-10 text-[11px] leading-none">5amem</span>
            </span>
          </Link>

          {/* 5. Khrouj */}
          <Link
            href="/khrouj"
            className={cn(
              'flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
              isKhroujActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <MapPin className="h-5 w-5" strokeWidth={isKhroujActive ? 2.5 : 2} />
            <span className="text-[11px]">Khrouj</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
