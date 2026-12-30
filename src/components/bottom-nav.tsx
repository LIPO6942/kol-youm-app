
'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Palette, Film, BrainCircuit, MapPin, MapPinPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEffect } from 'react';
import { getCurrentSeason, type Season } from '@/lib/season-utils';
import { useSeasonalAtmosphere } from '@/hooks/use-seasonal-atmosphere';
import SeasonalNavAccumulation from '@/components/5amem/seasonal-nav-accumulation';

export function getKhroujCurrentSeason(): Season {
  return getCurrentSeason();
}

const seasonalKhroujClasses = [
  'theme-khrouj-winter',
  'theme-khrouj-spring',
  'theme-khrouj-summer',
  'theme-khrouj-autumn'
];

const NAV_SEASON_BORDER: Record<Season, string> = {
  winter: 'border-t-sky-200/90 shadow-[0_-6px_22px_rgba(125,211,252,0.28)] dark:border-t-sky-300/35',
  spring: 'border-t-rose-200/85 shadow-[0_-6px_18px_rgba(244,114,182,0.18)] dark:border-t-rose-300/30',
  summer: 'border-t-amber-200/90 shadow-[0_-6px_20px_rgba(251,191,36,0.22)] dark:border-t-amber-300/30',
  autumn: 'border-t-orange-200/85 shadow-[0_-6px_18px_rgba(251,146,60,0.2)] dark:border-t-orange-300/30',
};

export default function BottomNav() {
  const pathname = usePathname();
  const { activeSeason } = useSeasonalAtmosphere();

  useEffect(() => {
    const themeClasses = ['theme-stylek', 'theme-tfarrej', 'theme-5amem', 'theme-khrouj', ...seasonalKhroujClasses];
    
    // Remove any existing theme classes from the body
    document.body.classList.remove(...themeClasses, 'theme-profil', 'theme-settings', 'theme-wardrobe'); 

    // Find the current section and add its theme class
    let nextThemeColor = '#A98DDE';
    if (pathname.startsWith('/stylek')) {
      document.body.classList.add('theme-stylek');
    } else if (pathname.startsWith('/tfarrej')) {
      document.body.classList.add('theme-tfarrej');
      nextThemeColor = '#28303d';
    } else if (pathname.startsWith('/5amem')) {
      document.body.classList.add('theme-5amem');
      nextThemeColor = document.documentElement.classList.contains('dark') ? '#020617' : '#e0f2fe';
    } else if (pathname.startsWith('/khrouj')) {
      const season = getKhroujCurrentSeason();
      document.body.classList.add('theme-khrouj', `theme-khrouj-${season}`);
    } else {
      document.body.classList.add('theme-stylek');
    }

    // Harmonise la barre système mobile (évite la bande violette Stylek au-dessus de 5amem)
    let metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.setAttribute('name', 'theme-color');
      document.head.appendChild(metaTheme);
    }
    metaTheme.setAttribute('content', nextThemeColor);
  }, [pathname]);

  const isStylekActive = pathname.startsWith('/stylek');
  const isTfarrejActive = pathname.startsWith('/tfarrej');
  const is5amemActive = pathname.startsWith('/5amem');
  const isOnKhrouj = pathname.startsWith('/khrouj');
  const isKhroujActive = isOnKhrouj && !pathname.includes('open=add-pepite');
  const showSeasonalCrest = Boolean((is5amemActive || isOnKhrouj) && activeSeason);

  return (
    <nav
      className={cn(
        'sticky bottom-0 z-40 bg-background/85 backdrop-blur-md border-t border-border/60 shadow-lg transition-all duration-700',
        showSeasonalCrest && activeSeason ? NAV_SEASON_BORDER[activeSeason] : null
      )}
    >
      {showSeasonalCrest && activeSeason && (
        <SeasonalNavAccumulation key={activeSeason} season={activeSeason} />
      )}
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
            <BrainCircuit className="h-5 w-5" strokeWidth={is5amemActive ? 2.5 : 2} />
            <span className="text-[11px]">5amem</span>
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
