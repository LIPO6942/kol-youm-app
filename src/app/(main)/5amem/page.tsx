'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles,
  Flame,
  Play,
  BookOpen,
  Loader2,
} from 'lucide-react';
import type { DailyCapsule, CompletedCapsuleRecord } from '@/lib/5amem/capsule-types';
import {
  getTodayDateString,
  isCapsuleCompletedToday,
  getTodayCompletedRecord,
  calculateCurrentStreak,
  getAllLearnedWords,
  getTimeUntilMidnight,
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
      } catch (err) {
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
    <div className="space-y-6 pb-8">
      {/* ── EN-TÊTE DE LA SECTION ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold font-headline tracking-tight flex items-center gap-2">
            <span>5amem (خمم)</span>
            <span className="text-sm font-normal text-muted-foreground font-sans">• La Capsule</span>
          </h2>
          <p className="text-muted-foreground text-xs sm:text-sm">
            4 minutes chaque jour pour affûter votre esprit et enrichir votre langage.
          </p>
        </div>

        {/* Badge Streak */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-yellow-500/15 border border-amber-500/30 text-amber-300 font-bold text-xs shadow-sm">
            <Flame className="h-4 w-4 text-orange-400 fill-orange-400 animate-pulse" />
            <span>{streak} jour{streak > 1 ? 's' : ''}</span>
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
        <div className="max-w-xl mx-auto space-y-5">
          {isLoadingCapsule ? (
            <Card className="p-10 rounded-3xl border-border/60 text-center flex flex-col items-center justify-center space-y-3 min-h-[300px]">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground font-medium animate-pulse">
                Préparation de votre capsule du jour...
              </p>
            </Card>
          ) : capsule ? (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <Card className="p-6 sm:p-7 rounded-3xl border-primary/25 bg-gradient-to-br from-card via-card to-primary/10 shadow-xl relative overflow-hidden space-y-5">
                <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

                {/* Badge Thème */}
                <div className="flex items-center justify-between">
                  <Badge className="bg-primary/15 text-primary border-primary/30 text-[10px] uppercase font-bold tracking-wider px-3 py-1">
                    ✨ Capsule du {todayDate}
                  </Badge>
                  <span className="text-xs text-muted-foreground font-mono">
                    1 rituel / jour
                  </span>
                </div>

                {/* Titre Thème */}
                <div className="space-y-1.5 text-center py-2">
                  <p className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">
                    Le Fil Rouge du Jour
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-headline font-black text-foreground tracking-tight">
                    {capsule.theme}
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground italic font-serif">
                    « {capsule.tagline} »
                  </p>
                </div>

                {/* Teaser des 5 étapes reliées */}
                <div className="p-4 rounded-2xl bg-muted/40 border border-border/60 space-y-2.5">
                  <p className="text-[10px] uppercase font-bold tracking-widest text-primary">
                    Au programme de votre tunnel :
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-2 text-foreground/90">
                      <span className="w-5 h-5 rounded-md bg-primary/15 text-primary flex items-center justify-center text-[10px] font-bold">1</span>
                      <span>Expression du jour</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground/90">
                      <span className="w-5 h-5 rounded-md bg-amber-500/15 text-amber-400 flex items-center justify-center text-[10px] font-bold">2</span>
                      <span>Mot rare & élégant</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground/90">
                      <span className="w-5 h-5 rounded-md bg-indigo-500/15 text-indigo-400 flex items-center justify-center text-[10px] font-bold">3</span>
                      <span>Gym cérébrale & logique</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground/90">
                      <span className="w-5 h-5 rounded-md bg-purple-500/15 text-purple-400 flex items-center justify-center text-[10px] font-bold">4</span>
                      <span>Test réflexe rapide</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground/90 sm:col-span-2 pt-1 border-t border-border/40">
                      <span className="w-5 h-5 rounded-md bg-emerald-500/15 text-emerald-400 flex items-center justify-center text-[10px] font-bold">5</span>
                      <span className="font-semibold text-emerald-400">Anecdote historique & Scrabble mystère</span>
                    </div>
                  </div>
                </div>

                {/* Bouton d'entrée dans le tunnel */}
                <div className="pt-2">
                  <Button
                    type="button"
                    onClick={() => setIsTunnelOpen(true)}
                    className="w-full h-12 rounded-2xl font-bold text-sm gap-2.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white shadow-lg shadow-amber-500/25 active:scale-[0.98] transition-all cursor-pointer animate-pulse"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    <span>Commencer le tunnel du jour (4 min)</span>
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
