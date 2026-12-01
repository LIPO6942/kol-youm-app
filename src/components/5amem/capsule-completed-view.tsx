'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Trophy,
  Share2,
  BookOpen,
  Flame,
  Clock,
  Check,
  Download,
  Zap,
} from 'lucide-react';
import type { CompletedCapsuleRecord } from '@/lib/5amem/capsule-types';
import { getTimeUntilMidnight } from '@/lib/5amem/capsule-storage';
import { useToast } from '@/hooks/use-toast';
import { toPng } from 'html-to-image';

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
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [countdown, setCountdown] = useState(getTimeUntilMidnight().formatted);
  const souvenirCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(getTimeUntilMidnight().formatted);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleShareText = async () => {
    const shareText = `🧠 Capsule 5amem validée sur Kol Youm !
🔥 Série : ${record.streak} jour${record.streak > 1 ? 's' : ''}
✨ Thème : ${record.theme}
💎 Mot rare : "${record.rareWord.word}"
🗣️ Expression : "${record.expression.phrase}"
🧩 Mot clé : "${record.scrabbleWord}"`;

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

  const handleShareSouvenirImage = async () => {
    if (!souvenirCardRef.current || isExportingImage) return;
    setIsExportingImage(true);
    try {
      const dataUrl = await toPng(souvenirCardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
      });

      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `5amem-${record.date}.png`, { type: 'image/png' });

      if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `Ma Capsule 5amem • ${record.rareWord.word}`,
          files: [file],
        });
      } else {
        const link = document.createElement('a');
        link.download = `5amem-${record.date}.png`;
        link.href = dataUrl;
        link.click();
        toast({
          title: 'Carte souvenir téléchargée !',
          description: 'Image prête à être partagée.',
        });
      }
    } catch {
      await handleShareText();
    } finally {
      setIsExportingImage(false);
    }
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto py-1">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
      >
        {/* Carte Souvenir Capture-Ready */}
        <div ref={souvenirCardRef}>
          <Card className="p-5 sm:p-6 rounded-3xl border-amber-500/30 bg-gradient-to-br from-slate-950 via-card to-amber-950/25 shadow-xl relative overflow-hidden text-center space-y-4">
            <div className="absolute top-0 right-0 w-40 h-40 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Badges Streak & Combo */}
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/40 text-amber-300 font-bold text-xs">
                <Flame className="h-3.5 w-3.5 text-orange-400 fill-orange-400" />
                <span>
                  Série : {record.streak} j
                </span>
              </div>

              {record.comboScore && record.comboScore > 1 && (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-bold text-xs">
                  <Zap className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Combo x{record.comboScore}</span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/30">
                <Trophy className="h-6 w-6 text-white drop-shadow" />
              </div>
              <h2 className="text-xl sm:text-2xl font-headline font-black text-foreground pt-1">
                Capsule Accomplie !
              </h2>
              <p className="text-xs text-muted-foreground">
                {record.theme} • {record.date}
              </p>
            </div>

            {/* Fiche récapitulative */}
            <div className="p-4 rounded-2xl bg-muted/40 border border-border/60 text-left space-y-2.5">
              <div className="flex items-start gap-2.5 text-xs">
                <span className="text-sm">💎</span>
                <div>
                  <span className="font-headline font-black text-amber-400 text-sm">
                    {record.rareWord.word}
                  </span>
                  <p className="text-muted-foreground text-[11px] mt-0.5 leading-snug">
                    {record.rareWord.definition}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-2 border-t border-border/40 text-xs">
                <span className="text-sm">🗣️</span>
                <div>
                  <span className="font-semibold text-cyan-300">
                    « {record.expression.phrase} »
                  </span>
                  <p className="text-muted-foreground text-[11px] mt-0.5 leading-snug">
                    {record.expression.meaning}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border/40 text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <span>🧩</span>
                  <span>Mot-clé débloqué</span>
                </span>
                <span className="font-mono font-bold text-emerald-400 tracking-wider">
                  {record.scrabbleWord}
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Barre sous carte (hors capture PNG) */}
        <div className="mt-3 space-y-3">
          <div className="py-2 px-4 rounded-2xl bg-card/70 border border-border/50 flex items-center justify-between">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-primary" />
              <span>Prochaine capsule :</span>
            </span>
            <span className="text-xs font-mono font-bold text-foreground tracking-wider bg-muted/60 px-2.5 py-1 rounded-lg">
              {countdown}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onOpenCarnet}
              className="rounded-xl text-xs font-bold gap-1.5 border-border/70 hover:bg-muted"
            >
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <span>Carnet</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleShareText}
              className="rounded-xl text-xs font-bold gap-1.5 border-border/70 hover:bg-muted"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copié' : 'Texte'}</span>
            </Button>

            <Button
              type="button"
              onClick={handleShareSouvenirImage}
              disabled={isExportingImage}
              className="rounded-xl text-xs font-bold gap-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-md active:scale-95 transition-all"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExportingImage ? '...' : 'Carte PNG'}</span>
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
