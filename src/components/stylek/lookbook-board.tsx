'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sun, 
  CloudSun, 
  Cloud, 
  CloudRain, 
  Snowflake, 
  Wind, 
  Sparkles, 
  RotateCcw, 
  MapPin, 
  Calendar, 
  SlidersHorizontal,
  Shirt,
  Umbrella,
  Glasses,
  Layers,
  Footprints,
  Sparkle,
  UserCheck,
  GripVertical,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { DayWeather } from '@/lib/weather/open-meteo';
import type { StylistRecommendationResult } from '@/lib/stylek/stylist-rules';
import type { WardrobeItem } from '@/lib/firebase/firestore';
import { getImageFromCache } from '@/lib/stylek/image-cache-db';
import { GeneratedOutfitImage } from './generated-outfit-image';
import { VirtualTryOnDialog } from './virtual-try-on-dialog';

interface LookbookBoardProps {
  weather: DayWeather;
  gender?: 'Homme' | 'Femme';
  wardrobe?: WardrobeItem[];
  fullBodyPhotoUrl?: string;
  closeupPhotoUrl?: string;
  heightCm?: number;
  weightKg?: number;
  recommendation: StylistRecommendationResult;
  selectedDay: 'today' | 'tomorrow';
  onSelectDay: (day: 'today' | 'tomorrow') => void;
  onRegenerate: () => void;
  isRegenerating: boolean;
  onToggleCustomForm?: () => void;
  isCustomFormOpen?: boolean;
}

export function LookbookBoard({
  weather,
  gender = 'Homme',
  wardrobe = [],
  fullBodyPhotoUrl,
  closeupPhotoUrl,
  heightCm,
  weightKg,
  recommendation,
  selectedDay,
  onSelectDay,
  onRegenerate,
  isRegenerating,
  onToggleCustomForm,
  isCustomFormOpen,
}: LookbookBoardProps) {
  const [isTryOnOpen, setIsTryOnOpen] = useState(false);
  const [tryOnImage, setTryOnImage] = useState<string | null>(null);
  const [showTryOn, setShowTryOn] = useState(false);
  const [isHydratingHero, setIsHydratingHero] = useState(false);

  const heroTryOnPointerKey = `kolyoum_vto_hero_key_${weather.date}_${recommendation.dayPace}`;
  const heroModePointerKey = `kolyoum_vto_hero_mode_${weather.date}_${recommendation.dayPace}`;
  const WEATHER_PILL_POS_KEY = 'kolyoum_stylek_weather_pill_pos_v1';

  const heroCardRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startLeft: number;
    startTop: number;
    lastLeft: number;
    lastTop: number;
  } | null>(null);
  const [isDraggingPill, setIsDraggingPill] = useState(false);
  const [pillPosRatio, setPillPosRatio] = useState<{ rx: number; ry: number } | null>(null);
  const [pillPx, setPillPx] = useState<{ left: number; top: number } | null>(null);

  const clampAndComputePillPx = useCallback((ratio: { rx: number; ry: number } | null) => {
    const card = heroCardRef.current;
    const pill = pillRef.current;
    if (!card || !pill || !ratio) {
      setPillPx(null);
      return;
    }
    const margin = 12;
    const maxLeft = Math.max(margin, card.clientWidth - pill.offsetWidth - margin);
    const maxTop = Math.max(margin, card.clientHeight - pill.offsetHeight - 56);
    const left = margin + Math.max(0, Math.min(1, ratio.rx)) * Math.max(0, maxLeft - margin);
    const top = margin + Math.max(0, Math.min(1, ratio.ry)) * Math.max(0, maxTop - margin);
    setPillPx({ left, top });
  }, []);

  // Charge la position personnalisée de la pastille météo
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(WEATHER_PILL_POS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.rx === 'number' && typeof parsed?.ry === 'number') {
          setPillPosRatio({
            rx: Math.max(0, Math.min(1, parsed.rx)),
            ry: Math.max(0, Math.min(1, parsed.ry)),
          });
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    clampAndComputePillPx(pillPosRatio);
    if (!pillPosRatio) return;
    const onResize = () => clampAndComputePillPx(pillPosRatio);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [pillPosRatio, clampAndComputePillPx, weather.weatherLabel, weather.tempMax]);

  const handlePillPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const card = heroCardRef.current;
    const pill = pillRef.current;
    if (!card || !pill) return;
    const cardRect = card.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    const startLeft = pillRect.left - cardRect.left;
    const startTop = pillRect.top - cardRect.top;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startLeft,
      startTop,
      lastLeft: startLeft,
      lastTop: startTop,
    };
    setIsDraggingPill(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePillPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const card = heroCardRef.current;
    const pill = pillRef.current;
    if (!state || state.pointerId !== e.pointerId || !card || !pill) return;
    const margin = 12;
    const maxLeft = Math.max(margin, card.clientWidth - pill.offsetWidth - margin);
    const maxTop = Math.max(margin, card.clientHeight - pill.offsetHeight - 56);
    const nextLeft = Math.max(margin, Math.min(maxLeft, state.startLeft + (e.clientX - state.startClientX)));
    const nextTop = Math.max(margin, Math.min(maxTop, state.startTop + (e.clientY - state.startClientY)));
    state.lastLeft = nextLeft;
    state.lastTop = nextTop;
    setPillPx({ left: nextLeft, top: nextTop });
  };

  const handlePillPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const card = heroCardRef.current;
    const pill = pillRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setIsDraggingPill(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    if (!card || !pill) return;
    const margin = 12;
    const maxLeft = Math.max(margin, card.clientWidth - pill.offsetWidth - margin);
    const maxTop = Math.max(margin, card.clientHeight - pill.offsetHeight - 56);
    const spanX = Math.max(1, maxLeft - margin);
    const spanY = Math.max(1, maxTop - margin);
    const rx = Math.max(0, Math.min(1, (state.lastLeft - margin) / spanX));
    const ry = Math.max(0, Math.min(1, (state.lastTop - margin) / spanY));
    const nextRatio = { rx, ry };
    setPillPosRatio(nextRatio);
    try {
      localStorage.setItem(WEATHER_PILL_POS_KEY, JSON.stringify(nextRatio));
    } catch {}
  };

  const handlePillResetPosition = () => {
    setPillPosRatio(null);
    setPillPx(null);
    try {
      localStorage.removeItem(WEATHER_PILL_POS_KEY);
    } catch {}
  };

  // Restaure instantanément la tenue choisie pour aujourd'hui (Ma photo IA OU Lookbook)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedKey = localStorage.getItem(heroTryOnPointerKey);
    const savedMode = localStorage.getItem(heroModePointerKey); // 'tryon' | 'lookbook' | null
    if (!savedKey) {
      setTryOnImage(null);
      setShowTryOn(false);
      setIsHydratingHero(false);
      return;
    }
    const preferTryOn = savedMode !== 'lookbook';
    if (preferTryOn) {
      setIsHydratingHero(true);
    }
    let cancelled = false;
    getImageFromCache(savedKey).then((img) => {
      if (cancelled) return;
      if (img) {
        setTryOnImage(img);
        setShowTryOn(preferTryOn);
      } else {
        setTryOnImage(null);
        setShowTryOn(false);
      }
      setIsHydratingHero(false);
    });
    return () => {
      cancelled = true;
    };
  }, [heroTryOnPointerKey, heroModePointerKey]);
  const renderWeatherIcon = (iconType: DayWeather['weatherIconType'], className: string) => {
    switch (iconType) {
      case 'sun':
        return <Sun className={cn('text-amber-400', className)} />;
      case 'cloud-sun':
        return <CloudSun className={cn('text-amber-300', className)} />;
      case 'cloud':
        return <Cloud className={cn('text-slate-300', className)} />;
      case 'rain':
        return <CloudRain className={cn('text-blue-300', className)} />;
      case 'snow':
        return <Snowflake className={cn('text-sky-200', className)} />;
      case 'storm':
        return <Wind className={cn('text-purple-300', className)} />;
      default:
        return <CloudSun className={cn('text-amber-300', className)} />;
    }
  };

  const reflexes = recommendation.lifestyleReflexes;

  // Indice Lunettes de soleil : recommandé par temps ensoleillé ou clair sans forte pluie
  const isSunny = weather.weatherIconType === 'sun' || weather.weatherIconType === 'cloud-sun';
  const needsGlasses = isSunny && weather.precipitationProbMax < 40;

  return (
    <div className="space-y-4 max-w-3xl mx-auto w-full">
      {/* ========================================================================= */}
      {/* 1. HORS CADRE PHOTO (EN DESSUS) : "Ta tenue du jour" + Date & Lieu + Actions */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-card via-card/95 to-primary/10 p-3.5 sm:p-4 shadow-xs backdrop-blur-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Gauche : Mention "Ta tenue du jour" + Lieu & Date (Hors photo) */}
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {/* Mention "Ta tenue du jour" */}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#182a44] dark:bg-[#0f1d30] text-white text-xs font-serif italic border border-white/20 shadow-sm">
              <Sparkle className="h-3.5 w-3.5 text-amber-300" />
              Ta tenue du jour
            </span>

            {/* Lieu et Date */}
            <div className="flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-background/80 border border-border/60 text-foreground text-xs font-medium shadow-2xs">
              <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="font-semibold">{weather.cityName}</span>
              <span className="text-muted-foreground">·</span>
              <span className="text-muted-foreground">{weather.formattedDate}</span>
            </div>
          </div>

          {/* Droite : Switcher Jour, Autre inspiration, Personnaliser */}
          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            {/* Day Switcher */}
            <div className="flex items-center bg-muted/60 p-0.5 rounded-xl border border-border/40">
              <button
                type="button"
                onClick={() => onSelectDay('today')}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center space-x-1.5',
                  selectedDay === 'today'
                    ? 'bg-background text-foreground shadow-xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Calendar className="h-3 w-3" />
                <span>Aujourd'hui</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectDay('tomorrow')}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center space-x-1.5',
                  selectedDay === 'tomorrow'
                    ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Sparkles className="h-3 w-3" />
                <span>Demain ✨</span>
              </button>
            </div>

            {/* Bouton Autre inspiration */}
            <Button
              size="sm"
              variant="outline"
              onClick={onRegenerate}
              disabled={isRegenerating}
              className="text-xs h-8 border-border/70 hover:bg-secondary/70 gap-1.5"
            >
              <RotateCcw className={cn('h-3.5 w-3.5', isRegenerating && 'animate-spin')} />
              <span className="hidden sm:inline">Autre inspiration</span>
            </Button>

            {/* Bouton Personnaliser */}
            {onToggleCustomForm && (
              <Button
                size="sm"
                variant={isCustomFormOpen ? "secondary" : "ghost"}
                onClick={onToggleCustomForm}
                className="text-xs h-8 text-muted-foreground hover:text-foreground gap-1.5"
                title="Personnaliser une occasion spécifique"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Personnaliser</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. LA PHOTO DU LOOK EN PLEIN CADRE (100% VISIBLE, AUCUNE BANNIÈRE EN BAS) */}
      {/* ========================================================================= */}
      <div
        ref={heroCardRef}
        className="relative overflow-hidden rounded-3xl border border-primary/20 bg-secondary/80 shadow-2xl aspect-[3/4] sm:aspect-[4/5] md:aspect-[3/4] w-full flex flex-col justify-end group"
      >
        
        {/* Full-bleed Model Photo OR User Virtual Try-On */}
        <div className="absolute inset-0 z-0">
          {showTryOn && tryOnImage ? (
            <img
              src={tryOnImage}
              alt="Mon essayage virtuel IA"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-102"
            />
          ) : isHydratingHero ? (
            <div className="w-full h-full bg-secondary/80 animate-pulse" />
          ) : (
            <GeneratedOutfitImage
              description={`${recommendation.outfit.haut}, ${recommendation.outfit.bas}, ${recommendation.outfit.chaussures}`}
              gender={gender}
              category="model"
              occasion={recommendation.occasion}
              dayPace={recommendation.dayPace}
              weatherLabel={weather.weatherLabel}
              heightCm={heightCm}
              weightKg={weightKg}
              objectFit="cover"
              date={weather.date}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-102"
            />
          )}

          {/* Dégradé supérieur léger pour la lisibilité de la météo */}
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent pointer-events-none" />
        </div>

        {/* PASTILLE MÉTÉO DÉPLAÇABLE (glisser pour dégager le visage, double-clic pour recentrer) */}
        <div
          ref={pillRef}
          onPointerDown={handlePillPointerDown}
          onPointerMove={handlePillPointerMove}
          onPointerUp={handlePillPointerEnd}
          onPointerCancel={handlePillPointerEnd}
          onDoubleClick={handlePillResetPosition}
          style={
            pillPx
              ? { left: `${pillPx.left}px`, top: `${pillPx.top}px` }
              : { right: '14px', top: '14px' }
          }
          title="Glisser pour déplacer • Double-tap pour remettre en haut à droite"
          className={cn(
            'absolute z-20 flex items-center space-x-2 px-2.5 sm:px-3.5 py-2 rounded-2xl bg-black/60 backdrop-blur-md border border-white/20 text-white shadow-xl select-none touch-none max-w-[calc(100%-24px)]',
            isDraggingPill ? 'cursor-grabbing scale-[1.03] ring-2 ring-white/40' : 'cursor-grab transition-transform'
          )}
        >
          <GripVertical className="h-3.5 w-3.5 text-white/55 shrink-0 -ml-0.5" />
          {/* Icône météo */}
          <div className="p-1 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
            {renderWeatherIcon(weather.weatherIconType, 'h-5 w-5')}
          </div>

          {/* Température & Condition */}
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline space-x-1.5">
              <span className="text-lg sm:text-xl font-black tracking-tight font-headline text-white leading-none">
                {weather.tempMax}°C
              </span>
              <span className="text-[11px] text-white/80 font-medium capitalize truncate">
                {weather.weatherLabel}
              </span>
            </div>
            <span className="text-[9.5px] text-white/60 leading-none mt-0.5">
              Ressenti {weather.tempApparentMax}°C · Min {weather.tempMin}°C
            </span>
          </div>

          {/* Séparateur discret */}
          <div className="h-6 w-px bg-white/20 mx-0.5 shrink-0" />

          {/* % de pluie & INDICES PARAPLUIE & LUNETTES */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-semibold text-blue-200">
              💧 {weather.precipitationProbMax}%
            </span>

            {/* Indice Parapluie : parapluie si nécessaire, sinon parapluie barré */}
            {reflexes?.umbrella.needed ? (
              <div 
                className="p-1 rounded-md bg-blue-500/30 text-blue-200 border border-blue-400/30 shadow-xs flex items-center justify-center"
                title={reflexes.umbrella.text}
              >
                <Umbrella className="h-3.5 w-3.5 text-blue-300" />
              </div>
            ) : (
              <div 
                className="p-1 rounded-md bg-white/15 text-white/60 border border-white/20 shadow-xs relative flex items-center justify-center"
                title="Temps sec : pas besoin de parapluie"
              >
                <Umbrella className="h-3.5 w-3.5 text-white/50" />
                {/* Barre diagonale barrant le parapluie */}
                <span className="absolute w-4 h-[1.5px] bg-rose-400/90 -rotate-45 rounded-full pointer-events-none" />
              </div>
            )}

            {/* Indice Lunettes : lunettes de soleil si ensoleillé, sinon lunettes barrées */}
            {needsGlasses ? (
              <div 
                className="p-1 rounded-md bg-amber-500/25 text-amber-200 border border-amber-400/30 shadow-xs flex items-center justify-center"
                title="Soleil / luminosité : lunettes de soleil conseillées"
              >
                <Glasses className="h-3.5 w-3.5 text-amber-300" />
              </div>
            ) : (
              <div 
                className="p-1 rounded-md bg-white/15 text-white/60 border border-white/20 shadow-xs relative flex items-center justify-center"
                title="Ciel couvert ou pluie : pas besoin de lunettes de soleil"
              >
                <Glasses className="h-3.5 w-3.5 text-white/50" />
                {/* Barre diagonale barrant les lunettes */}
                <span className="absolute w-4 h-[1.5px] bg-rose-400/90 -rotate-45 rounded-full pointer-events-none" />
              </div>
            )}
          </div>
        </div>

        {/* BARRE BASSE DISCRÈTE : BOUTON PROTOTYPE ESSAYAGE VIRTUEL */}
        <div className="relative z-10 p-3.5 sm:p-4 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsTryOnOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-primary/90 text-white text-[11px] font-bold backdrop-blur-md border border-white/25 shadow-lg transition-colors cursor-pointer"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>{tryOnImage ? 'Changer ma tenue (IA)' : 'M’habiller (IA)'}</span>
            </button>

            {tryOnImage && (
              <button
                type="button"
                onClick={() =>
                  setShowTryOn((prev) => {
                    const next = !prev;
                    try {
                      localStorage.setItem(heroModePointerKey, next ? 'tryon' : 'lookbook');
                    } catch {}
                    return next;
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/85 hover:bg-white text-slate-900 text-[10.5px] font-bold backdrop-blur-md shadow-md transition-colors cursor-pointer"
              >
                <span>{showTryOn ? 'Voir Lookbook' : 'Voir Ma photo'}</span>
              </button>
            )}
          </div>

          {showTryOn && tryOnImage && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-600/90 text-white text-[9.5px] font-bold backdrop-blur-xs shadow-sm">
              Mon dressing • IA
            </span>
          )}
        </div>
      </div>

      <VirtualTryOnDialog
        isOpen={isTryOnOpen}
        onOpenChange={setIsTryOnOpen}
        fullBodyPhotoUrl={fullBodyPhotoUrl}
        closeupPhotoUrl={closeupPhotoUrl}
        heightCm={heightCm}
        weightKg={weightKg}
        gender={gender}
        wardrobe={wardrobe}
        dayPace={recommendation.dayPace}
        occasion={recommendation.occasion}
        weatherLabel={weather.weatherLabel}
        dateStr={weather.date}
        activeAppliedImage={showTryOn ? tryOnImage : null}
        onApplyToHero={(img, cacheKey) => {
          setTryOnImage(img);
          setShowTryOn(true);
          try {
            localStorage.setItem(heroTryOnPointerKey, cacheKey);
            localStorage.setItem(heroModePointerKey, 'tryon');
          } catch {}
        }}
        onClearHeroOverride={() => {
          setTryOnImage(null);
          setShowTryOn(false);
          try {
            localStorage.removeItem(heroTryOnPointerKey);
            localStorage.setItem(heroModePointerKey, 'lookbook');
          } catch {}
        }}
      />

      {/* ========================================================================= */}
      {/* 3. EN DESSOUS DE LA PHOTO : LES PIÈCES DE LA TENUE                       */}
      {/* ========================================================================= */}
      <div className="rounded-3xl border border-primary/20 bg-card p-4 sm:p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between pb-1 border-b border-border/40">
          <span className="text-xs font-bold tracking-tight text-foreground flex items-center gap-1.5 uppercase">
            <Shirt className="h-3.5 w-3.5 text-primary" />
            Les pièces de la tenue
          </span>
          <span className="text-[11px] text-muted-foreground font-medium">
            Packshots studio
          </span>
        </div>

        {/* GRILLE 2×2 PARFAITE EN DESSOUS DE LA PHOTO */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          
          {/* CASE 1 : HAUT */}
          <div className="group rounded-2xl bg-muted/40 hover:bg-muted/60 border border-border/60 p-2.5 sm:p-3 flex flex-col items-center justify-between transition-all shadow-2xs">
            <div className="relative w-full aspect-square max-w-[140px] rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-border/50 shadow-xs">
              {recommendation.packshots?.[0] && (
                <GeneratedOutfitImage
                  description={recommendation.packshots[0].query}
                  gender={gender}
                  category="haut"
                  date={weather.date}
                  objectFit="contain"
                />
              )}
            </div>
            <div className="mt-2 text-center w-full">
              <span className="text-[11px] font-bold text-foreground block truncate">
                {recommendation.packshots?.[0]?.label || 'Haut'}
              </span>
              <span className="inline-block mt-0.5 text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                Haut
              </span>
            </div>
          </div>

          {/* CASE 2 : BAS */}
          <div className="group rounded-2xl bg-muted/40 hover:bg-muted/60 border border-border/60 p-2.5 sm:p-3 flex flex-col items-center justify-between transition-all shadow-2xs">
            <div className="relative w-full aspect-square max-w-[140px] rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-border/50 shadow-xs">
              {recommendation.packshots?.[1] && (
                <GeneratedOutfitImage
                  description={recommendation.packshots[1].query}
                  gender={gender}
                  category="bas"
                  date={weather.date}
                  objectFit="contain"
                />
              )}
            </div>
            <div className="mt-2 text-center w-full">
              <span className="text-[11px] font-bold text-foreground block truncate">
                {recommendation.packshots?.[1]?.label || 'Bas'}
              </span>
              <span className="inline-block mt-0.5 text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                Bas
              </span>
            </div>
          </div>

          {/* CASE 3 : CHAUSSURES */}
          <div className="group rounded-2xl bg-muted/40 hover:bg-muted/60 border border-border/60 p-2.5 sm:p-3 flex flex-col items-center justify-between transition-all shadow-2xs">
            <div className="relative w-full aspect-square max-w-[140px] rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-border/50 shadow-xs">
              {recommendation.packshots?.[2] && (
                <GeneratedOutfitImage
                  description={recommendation.packshots[2].query}
                  gender={gender}
                  category="chaussures"
                  date={weather.date}
                  objectFit="contain"
                />
              )}
            </div>
            <div className="mt-2 text-center w-full">
              <span className="text-[11px] font-bold text-foreground block truncate">
                {recommendation.packshots?.[2]?.label || 'Chaussures'}
              </span>
              <span className="inline-block mt-0.5 text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                Chaussures
              </span>
            </div>
          </div>

          {/* CASE 4 : ACCESSOIRES (SANS CODES COULEURS) */}
          <div className="group rounded-2xl bg-muted/40 hover:bg-muted/60 border border-border/60 p-2.5 sm:p-3 flex flex-col items-center justify-between transition-all shadow-2xs">
            <div className="relative w-full aspect-square max-w-[140px] rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-border/50 shadow-xs">
              {recommendation.packshots?.[3] && (
                <GeneratedOutfitImage
                  description={recommendation.packshots[3].query}
                  gender={gender}
                  category="accessoires"
                  date={weather.date}
                  objectFit="contain"
                />
              )}
            </div>
            <div className="mt-2 text-center w-full">
              <span className="text-[11px] font-bold text-foreground block truncate">
                {recommendation.packshots?.[3]?.label || 'Accessoires'}
              </span>
              <span className="inline-block mt-0.5 text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                Accessoires
              </span>
            </div>
          </div>

        </div>

        {/* 4. BLOC RÉFLEXES PRATIQUES DU JOUR (VESTE, CHAUSSURES, PARFUM) */}
        {reflexes && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-border/40 text-xs">
            {/* Veste & Couches */}
            <div className="p-2 rounded-xl bg-muted/30 border border-border/40 flex items-start space-x-2">
              <div className="p-1 rounded-md bg-primary/10 text-primary shrink-0 mt-0.5">
                <Layers className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[9.5px] uppercase font-bold text-muted-foreground block leading-none mb-0.5">Veste & Couches</span>
                <span className="text-[10.5px] text-foreground/90 leading-tight block">
                  {reflexes.layering}
                </span>
              </div>
            </div>

            {/* Chaussures & Sol */}
            <div className="p-2 rounded-xl bg-muted/30 border border-border/40 flex items-start space-x-2">
              <div className="p-1 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                <Footprints className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[9.5px] uppercase font-bold text-muted-foreground block leading-none mb-0.5">Sol & Chaussures</span>
                <span className="text-[10.5px] text-foreground/90 leading-tight block">
                  {reflexes.shoesAlert}
                </span>
              </div>
            </div>

            {/* Parfum */}
            <div className="p-2 rounded-xl bg-muted/30 border border-border/40 flex items-start space-x-2">
              <div className="p-1 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[9.5px] uppercase font-bold text-purple-600 dark:text-purple-400 block leading-none mb-0.5">Parfum</span>
                <span className="text-[10.5px] italic text-muted-foreground leading-tight block">
                  {reflexes.fragranceNotes}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
