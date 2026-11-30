'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Trophy,
  Share2,
  BookOpen,
  Sparkles,
  Flame,
  Clock,
  CheckCircle2,
  Quote,
  Check,
} from 'lucide-react';
import type { CompletedCapsuleRecord } from '@/lib/5amem/capsule-types';
import { getTimeUntilMidnight } from '@/lib/5amem/capsule-storage';
import { useToast } from '@/hooks/use-toast';

interface CapsuleCompletedViewProps {
  record: CompletedCapsuleRecord;
  onOpenCarnet: () => void;
}

export default function CapsuleCompletedView({
  record,
  onOpenCarnet,
}: CapsuleCompletedViewProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(getTimeUntilMidnight().formatted);

  // Mise à jour du compte à rebours chaque seconde
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(getTimeUntilMidnight().formatted);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleShare = async () => {
    const shareText = `🧠 Capsule 5amem validée sur Kol Youm !
🔥 Série active : ${record.streak} jour${record.streak > 1 ? 's' : ''} consécutifs
✨ Thème : ${record.theme}
💎 Mot rare appris : "${record.rareWord.word}"
🗣️ Expression : "${record.expression.phrase}"
🧩 Mot clé résolu : "${record.scrabbleWord}"

Affûtez votre esprit chaque jour sur Kol Youm !`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Capsule 5amem • ${record.theme}`,
          text: shareText,
        });
        return;
      } catch {}
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      toast({
        title: 'Copié dans le presse-papier !',
        description: 'Votre résumé est prêt à être partagé.',
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({ variant: 'destructive', title: 'Erreur lors de la copie' });
    }
  };

  return (
    <div className="space-y-6 max-w-xl mx-auto py-2">
      {/* ── BANNIÈRE DE FÉLICITATIONS AVEC FLAMME STREAK ── */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
      >
        <Card className="p-6 rounded-3xl border-amber-500/30 bg-gradient-to-br from-card via-card to-amber-950/20 shadow-xl relative overflow-hidden text-center space-y-4">
          <div className="absolute top-0 right-0 w-40 h-40 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Badge Streak */}
          <div className="flex justify-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/40 text-amber-300 font-bold text-xs shadow-sm">
              <Flame className="h-4 w-4 text-orange-400 fill-orange-400 animate-pulse" />
              <span>Série : {record.streak} jour{record.streak > 1 ? 's' : ''} consécutifs</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/30">
              <Trophy className="h-7 w-7 text-white drop-shadow" />
            </div>
            <h2 className="text-2xl font-headline font-black text-foreground pt-1">
              Capsule du Jour Accomplie !
            </h2>
            <p className="text-xs text-muted-foreground">
              Vos neurones sont affûtés pour aujourd'hui.
            </p>
          </div>

          {/* Fiche récapitulative du jour */}
          <div className="p-4 rounded-2xl bg-muted/40 border border-border/60 text-left space-y-3">
            <p className="text-[10px] uppercase font-bold tracking-widest text-primary">
              Vos acquis du jour • {record.theme}
            </p>

            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2.5">
                <span className="text-sm">💎</span>
                <div>
                  <span className="font-bold text-foreground">Mot rare : </span>
                  <span className="font-headline font-black text-amber-400 text-sm">
                    {record.rareWord.word}
                  </span>
                  <p className="text-muted-foreground text-[11px] mt-0.5 leading-snug">
                    {record.rareWord.definition}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-1.5 border-t border-border/40">
                <span className="text-sm">🗣️</span>
                <div>
                  <span className="font-bold text-foreground">Expression : </span>
                  <span className="font-semibold text-primary">
                    « {record.expression.phrase} »
                  </span>
                  <p className="text-muted-foreground text-[11px] mt-0.5 leading-snug">
                    {record.expression.meaning}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-1.5 border-t border-border/40">
                <span className="text-sm">🧩</span>
                <div>
                  <span className="font-bold text-foreground">Mot clé résolu : </span>
                  <span className="font-mono font-bold text-emerald-400">
                    {record.scrabbleWord}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Compte à rebours jusqu'à minuit */}
          <div className="py-2.5 px-4 rounded-2xl bg-background/50 border border-border/50 flex items-center justify-between">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-primary" />
              <span>Prochaine capsule :</span>
            </span>
            <span className="text-xs font-mono font-bold text-foreground tracking-wider bg-muted/60 px-2.5 py-1 rounded-lg">
              {countdown}
            </span>
          </div>

          {/* Boutons d'actions */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onOpenCarnet}
              className="rounded-xl text-xs font-bold gap-1.5 border-border/70 hover:bg-muted"
            >
              <BookOpen className="h-4 w-4 text-primary" />
              <span>Mon Carnet</span>
            </Button>

            <Button
              type="button"
              onClick={handleShare}
              className="rounded-xl text-xs font-bold gap-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-md active:scale-95 transition-all"
            >
              {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
              <span>{copied ? 'Copié !' : 'Partager'}</span>
            </Button>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
