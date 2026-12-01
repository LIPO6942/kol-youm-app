'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Flame,
  Play,
  BookOpen,
  Loader2,
  MessageCircle,
  Gem,
  Brain,
  Zap,
  Puzzle,
} from 'lucide-react';
import type { DailyCapsule, CompletedCapsuleRecord } from '@/lib/5amem/capsule-types';
import {
  getTodayDateString,
  isCapsuleCompletedToday,
  getTodayCompletedRecord,
  calculateCurrentStreak,
  getAllLearnedWords,
} from '@/lib/5amem/capsule-storage';
import { generateDailyCapsuleAction } from '@/app/actions/generate-daily-capsule';
import { getFallbackCapsuleForDate } from '@/lib/5amem/capsule-fallback-db';
import CapsuleTunnel from '@/components/5amem/capsule-tunnel';
import CapsuleCompletedView from '@/components/5amem/capsule-completed-view';
import CarnetSavoirsModal from '@/components/5amem/carnet-savoirs-modal';
import { motion } from 'framer-motion';

export default function AmemPage() {
  const [todayDate] = useState(() => getTodayDateString());
  const [completedRecord, setCompletedRecord] = useState<CompletedCapsuleRecord | null>(null);
  const [streak, setStreak] = useState(0);

  const [capsule, setCapsule] = useState<DailyCapsule | null>(null);
  const [isLoadingCapsule, setIsLoadingCapsule] = useState(true);
  const [isTunnelOpen, setIsTunnelOpen] = useState(false);
  const [isCarnetOpen, setIsCarnetOpen] = useState(false);

  // Charger l'état local (complété aujourd'hui ? streak ?)
  useEffect(() => {
    const isCompleted = isCapsuleCompletedToday();
    if (isCompleted) {
      setCompletedRecord(getTodayCompletedRecord());
    }
    setStreak(calculateCurrentStreak());
  }, []);

  // Charger la capsule du jour
  useEffect(() => {
    let isMounted = true;

    async function loadCapsule() {
      setIsLoadingCapsule(true);
      const learned = getAllLearnedWords().map((w) => w.word);

      try {
        const clientGroqKey =
          typeof window !== 'undefined'
            ? localStorage.getItem('kolyoum_groq_api_key') || undefined
            : undefined;

        const res = await generateDailyCapsuleAction(todayDate, learned, clientGroqKey);
        if (isMounted) {
          if (res.success && res.capsule) {
            setCapsule(res.capsule);
          } else {
            setCapsule(getFallbackCapsuleForDate(todayDate));
          }
        }
      } catch {
        if (isMounted) {
          setCapsule(getFallbackCapsuleForDate(todayDate));
        }
      } finally {
        if (isMounted) setIsLoadingCapsule(false);
      }
    }

    loadCapsule();

    return () => {
      isMounted = false;
    };
  }, [todayDate]);

  // Callback de fin du tunnel
  const handleCapsuleCompleted = useCallback((record: CompletedCapsuleRecord) => {
    setCompletedRecord(record);
    setStreak(record.streak);
    setIsTunnelOpen(false);
  }, []);

  return (
    <div className="space-y-5 pb-8">
      {/* ── EN-TÊTE DE LA SECTION ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold font-headline tracking-tight flex items-center gap-2">
            <span>5amem</span>
            <span className="text-sm font-normal text-muted-foreground font-sans">• La Capsule</span>
          </h2>
          <p className="text-muted-foreground text-xs sm:text-sm">
            5 mini-jeux visuels en 4 minutes pour affûter votre esprit.
          </p>
        </div>

        {/* Badge Streak + Carnet */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-yellow-500/15 border border-amber-500/30 text-amber-300 font-bold text-xs shadow-sm">
            <Flame className="h-4 w-4 text-orange-400 fill-orange-400 animate-pulse" />
            <span>
              {streak} jour{streak > 1 ? 's' : ''}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsCarnetOpen(true)}
            className="rounded-xl text-xs font-semibold gap-1.5 border-border/80"
          >
            <BookOpen className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline">Mon Carnet</span>
          </Button>
        </div>
      </div>

      {/* ── CAS 1 : CAPSULE DU JOUR DÉJÀ COMPLÉTÉE ── */}
      {completedRecord ? (
        <CapsuleCompletedView
          record={completedRecord}
          onOpenCarnet={() => setIsCarnetOpen(true)}
        />
      ) : (
        /* ── CAS 2 : CAPSULE À FAIRE AUJOURD'HUI ── */
        <div className="max-w-xl mx-auto">
          {isLoadingCapsule ? (
            <Card className="p-10 rounded-3xl border-border/60 text-center flex flex-col items-center justify-center space-y-3 min-h-[280px]">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground font-medium animate-pulse">
                Préparation de votre capsule du jour...
              </p>
            </Card>
          ) : capsule ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="rounded-3xl border-primary/25 bg-gradient-to-br from-card via-card to-primary/10 shadow-xl overflow-hidden">
                {/* Bannière visuelle compacte (h-24/h-28 max) */}
                <div className="relative h-24 sm:h-28 w-full bg-slate-950 overflow-hidden">
                  <img
                    src="/images/5amem/capsule-hero.jpg"
                    alt="Capsule 5amem"
                    className="w-full h-full object-cover object-center opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-card via-card/45 to-transparent" />
                  <div className="absolute top-3 left-4 right-4 flex items-center justify-between">
                    <Badge className="bg-black/55 backdrop-blur-md text-amber-300 border-amber-400/35 text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5">
                      ✨ {todayDate}
                    </Badge>
                    <span className="text-[10px] font-mono bg-black/50 backdrop-blur-md text-slate-200 px-2 py-0.5 rounded-full border border-white/10">
                      1 rituel / jour
                    </span>
                  </div>
                </div>

                <div className="p-5 sm:p-6 pt-2 space-y-4">
                  {/* Titre Thème */}
                  <div className="space-y-1 text-center">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">
                      Le Fil Rouge du Jour
                    </p>
                    <h3 className="text-2xl sm:text-3xl font-headline font-black text-foreground tracking-tight">
                      {capsule.theme}
                    </h3>
                    <p className="text-xs text-muted-foreground italic font-serif">
                      « {capsule.tagline} »
                    </p>
                  </div>

                  {/* Parcours visuel compact des 5 mini-jeux */}
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {[
                      { icon: MessageCircle, label: 'Chat', color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25' },
                      { icon: Gem, label: 'Carte 3D', color: 'text-amber-400 bg-amber-500/10 border-amber-500/25' },
                      { icon: Brain, label: 'Puzzle', color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/25' },
                      { icon: Zap, label: 'Swipe', color: 'text-rose-400 bg-rose-500/10 border-rose-500/25' },
                      { icon: Puzzle, label: 'Scrabble', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25' },
                    ].map((step) => {
                      const Icon = step.icon;
                      return (
                        <div
                          key={step.label}
                          className={`rounded-2xl border p-2 flex flex-col items-center justify-center gap-1 ${step.color}`}
                        >
                          <Icon className="h-4 w-4" />
                          <span className="text-[10px] font-bold text-foreground/90 leading-none">
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bouton d'entrée dans le tunnel */}
                  <Button
                    type="button"
                    onClick={() => setIsTunnelOpen(true)}
                    className="w-full h-12 rounded-2xl font-bold text-sm gap-2.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white shadow-lg shadow-amber-500/25 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    <span>Lancer le tunnel du jour</span>
                  </Button>
                </div>
              </Card>
            </motion.div>
          ) : null}
        </div>
      )}

      {/* ── MODALE TUNNEL PLEIN ÉCRAN IMMERSIF ── */}
      {isTunnelOpen && capsule && (
        <CapsuleTunnel
          capsule={capsule}
          onComplete={handleCapsuleCompleted}
          onClose={() => setIsTunnelOpen(false)}
        />
      )}

      {/* ── MODALE MON CARNET DE SAVOIRS ── */}
      <CarnetSavoirsModal
        isOpen={isCarnetOpen}
        onOpenChange={setIsCarnetOpen}
      />
    </div>
  );
}
