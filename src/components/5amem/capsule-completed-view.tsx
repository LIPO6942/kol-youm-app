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
  Gem,
  MessageCircle,
  Puzzle,
  ExternalLink,
  Play,
  Loader2,
  Sparkles,
  Globe,
  ArrowRight,
  Film,
  Tv,
  Clapperboard,
  UtensilsCrossed,
  User,
  Star,
} from 'lucide-react';
import type { CompletedCapsuleRecord, ExpressionLanguage, ReserveChallengeKind } from '@/lib/5amem/capsule-types';
import { getTimeUntilMidnight } from '@/lib/5amem/capsule-storage';
import { useToast } from '@/hooks/use-toast';
import { toPng } from 'html-to-image';

interface CapsuleCompletedViewProps {
  record: CompletedCapsuleRecord;
  otherTrackCompleted?: boolean;
  onSwitchLanguage?: (lang: ExpressionLanguage) => void;
  bonusUnlocked?: boolean;
  bonusRecord?: CompletedCapsuleRecord | null;
  isLoadingBonus?: boolean;
  onStartBonus?: () => void;
  onOpenCarnet: () => void;
}

export default function CapsuleCompletedView({
  record,
  otherTrackCompleted = true,
  onSwitchLanguage,
  bonusUnlocked = false,
  bonusRecord = null,
  isLoadingBonus = false,
  onStartBonus,
  onOpenCarnet,
}: CapsuleCompletedViewProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [countdown, setCountdown] = useState(getTimeUntilMidnight().formatted);
  const souvenirCardRef = useRef<HTMLDivElement>(null);

  const lang: ExpressionLanguage = record.language || record.expression?.lang || 'fr';
  const isEn = lang === 'en';
  const otherLang: ExpressionLanguage = isEn ? 'fr' : 'en';

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(getTimeUntilMidnight().formatted);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleShareText = async () => {
    const shareText = `Capsule 5amem (${lang.toUpperCase()}) • Kol Youm
Série : ${record.streak} jour${record.streak > 1 ? 's' : ''}
Thème : ${record.theme}${record.tagline ? `\n« ${record.tagline} »` : ''}
Mot : "${record.rareWord.word}"
Expression : "${record.expression.phrase}"
Mot clé : "${record.scrabbleWord}"${record.revealedReward ? `\nRévélation Réserve : ${record.revealedReward.title}` : ''}`;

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
        title: isEn ? 'Copied to clipboard' : 'Copié dans le presse-papier',
        description: isEn ? 'Ready to share.' : 'Votre résumé est prêt à être partagé.',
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
      const file = new File([blob], `5amem-${record.date}-${lang}.png`, { type: 'image/png' });

      if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `Capsule 5amem • ${record.rareWord.word}`,
          files: [file],
        });
      } else {
        const link = document.createElement('a');
        link.download = `5amem-${record.date}-${lang}.png`;
        link.href = dataUrl;
        link.click();
        toast({
          title: isEn ? 'Souvenir card saved' : 'Carte souvenir téléchargée',
          description: isEn ? 'Image ready to share.' : 'Image prête à être partagée.',
        });
      }
    } catch {
      await handleShareText();
    } finally {
      setIsExportingImage(false);
    }
  };

  return (
    <div className="space-y-3.5 max-w-xl mx-auto py-1">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
      >
        <div ref={souvenirCardRef}>
          <Card className="p-5 sm:p-6 rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-white/85 dark:border-white/15 shadow-[0_12px_40px_rgba(37,99,235,0.1)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] relative overflow-hidden text-center space-y-4">
            <div className="absolute -top-12 -right-12 w-44 h-44 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-center justify-center gap-2 flex-wrap relative z-10">
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/[0.06] dark:bg-white/10 border border-slate-900/10 dark:border-white/15 text-slate-800 dark:text-slate-100 font-black text-[10px] uppercase">
                <Globe className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                <span>{lang === 'en' ? 'English' : 'Français'}</span>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-700 dark:text-blue-300 font-bold text-xs backdrop-blur-md">
                <Flame className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>{record.streak} j</span>
              </div>

              {record.comboScore && record.comboScore > 1 && (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 font-bold text-xs backdrop-blur-md">
                  <Zap className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Combo x{record.comboScore}</span>
                </div>
              )}
            </div>

            <div className="space-y-1 relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center mx-auto shadow-lg shadow-blue-500/25">
                <Trophy className="h-6 w-6 text-white" />
              </div>
              <h2 className="text-xl sm:text-2xl font-headline font-black text-slate-900 dark:text-white pt-1">
                {isEn ? 'Capsule Complete' : 'Capsule Accomplie'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {record.theme} • {record.date}
              </p>
              {record.tagline && (
                <p className="text-xs text-slate-500 dark:text-slate-300 italic font-serif pt-0.5">
                  « {record.tagline} »
                </p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/[0.08] dark:border-white/10 text-left space-y-2.5 relative z-10 backdrop-blur-md">
              <div className="flex items-start gap-2.5 text-xs">
                <div className="w-6 h-6 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Gem className="h-3.5 w-3.5" />
                </div>
                <div>
                  <span className="font-headline font-black text-blue-700 dark:text-blue-300 text-sm">
                    {record.rareWord.word}
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5 leading-snug">
                    {record.rareWord.definition}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-2 border-t border-slate-900/10 dark:border-white/10 text-xs">
                <div className="w-6 h-6 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                  <MessageCircle className="h-3.5 w-3.5" />
                </div>
                <div>
                  <span className="font-semibold text-sky-700 dark:text-sky-300">
                    « {record.expression.phrase} »
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5 leading-snug">
                    {record.expression.meaning}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-900/10 dark:border-white/10 text-xs">
                <span className="text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Puzzle className="h-3.5 w-3.5" />
                  </span>
                  <span>{isEn ? 'Key word unlocked' : 'Mot-clé débloqué'}</span>
                </span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tracking-wider">
                  {record.scrabbleWord}
                </span>
              </div>

              {record.revealedReward && (() => {
                const rev = record.revealedReward;
                const kindLabelMap: Record<ReserveChallengeKind, string> = {
                  movie: isEn ? 'Film revealed' : 'Film révélé',
                  series: isEn ? 'Series revealed' : 'Série révélée',
                  documentary: isEn ? 'Documentary' : 'Docu révélé',
                  dish: isEn ? 'Dish revealed' : 'Plat révélé',
                  actor: isEn ? 'Actor revealed' : 'Acteur / Actrice',
                };
                const RewardIcon =
                  rev.kind === 'dish'
                    ? UtensilsCrossed
                    : rev.kind === 'series'
                      ? Tv
                      : rev.kind === 'documentary'
                        ? Clapperboard
                        : rev.kind === 'actor'
                          ? User
                          : Film;
                return (
                  <div className="pt-2.5 mt-1 border-t border-amber-500/25 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        <RewardIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{kindLabelMap[rev.kind] || 'Révélation'}</span>
                      </span>
                      {rev.rating && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          <span>{rev.rating}/10</span>
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-headline font-black text-slate-900 dark:text-white">
                      {rev.title}
                    </p>
                    {rev.recommendedWorkTitle && (
                      <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        À voir : « {rev.recommendedWorkTitle} »
                      </p>
                    )}
                    {rev.capsuleRelation && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                        {rev.capsuleRelation}
                      </p>
                    )}
                    {rev.visitedCountryWink && (
                      <p className="text-[11px] text-amber-800 dark:text-amber-200 italic leading-snug">
                        {rev.visitedCountryWink}
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          </Card>
        </div>

        {/* Invitation vers la seconde capsule (FR <-> EN) du jour */}
        {!otherTrackCompleted && onSwitchLanguage && (
          <Card className="mt-3 p-4 rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-sky-500/30 shadow-[0_8px_28px_rgba(14,165,233,0.1)] flex items-center justify-between gap-3">
            <div className="space-y-0.5 text-left min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                <Globe className="h-3.5 w-3.5" />
                <span>{otherLang === 'en' ? 'English Capsule' : 'Capsule Français'}</span>
              </div>
              <p className="text-xs sm:text-sm font-headline font-bold text-slate-900 dark:text-white truncate">
                {otherLang === 'en'
                  ? 'Votre capsule English du jour est prête'
                  : 'Votre capsule Français du jour est prête'}
              </p>
            </div>
            <Button
              type="button"
              onClick={() => onSwitchLanguage(otherLang)}
              className="rounded-2xl h-10 px-4 text-xs font-bold gap-1.5 bg-gradient-to-r from-sky-600 to-blue-600 hover:brightness-110 text-white shadow-md shrink-0 cursor-pointer"
            >
              <span>{otherLang === 'en' ? 'Jouer EN' : 'Jouer FR'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Card>
        )}

        {/* Récompense Série x3 : Capsule supplémentaire débloquée */}
        {bonusUnlocked && !bonusRecord && onStartBonus && (
          <Card className="mt-3 p-4 rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-indigo-500/35 shadow-[0_8px_28px_rgba(79,70,229,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 text-left">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Série de {record.streak} jours réussis</span>
              </div>
              <p className="text-sm font-headline font-black text-slate-900 dark:text-white">
                Capsule supplémentaire débloquée
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                3 victoires de suite : profitez d&apos;une capsule bonus inédite aujourd&apos;hui.
              </p>
            </div>
            <Button
              type="button"
              onClick={onStartBonus}
              disabled={isLoadingBonus}
              className="rounded-2xl h-10 px-4 text-xs font-bold gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:brightness-110 text-white shadow-md shrink-0 cursor-pointer"
            >
              {isLoadingBonus ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-white" />
              )}
              <span>{isLoadingBonus ? 'Préparation...' : 'Jouer le Bonus'}</span>
            </Button>
          </Card>
        )}

        {bonusRecord && (
          <Card className="mt-3 p-4 rounded-2xl bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl border border-emerald-500/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-3 w-3" />
                <span>Capsule Bonus accomplie</span>
              </span>
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                {bonusRecord.theme}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-headline font-bold text-blue-700 dark:text-blue-300">
                {bonusRecord.rareWord.word}
              </span>
              <span className="text-slate-600 dark:text-slate-300 truncate">
                « {bonusRecord.expression.phrase} »
              </span>
            </div>
            {bonusRecord.storyUrl && (
              <a
                href={bonusRecord.storyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline"
              >
                <BookOpen className="h-3 w-3" />
                <span>Lire l&apos;histoire bonus sur Wikipédia</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </Card>
        )}

        {record.storyUrl && (
          <a
            href={record.storyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 px-4 py-2.5 rounded-2xl bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl border border-white/80 dark:border-white/10 hover:border-blue-500/40 flex items-center justify-between gap-2 text-xs transition-all shadow-sm group"
          >
            <span className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100 truncate">
              <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">
                {isEn ? 'Continue the story' : 'Continuer l’histoire'}
                {record.storyTitle ? ` : ${record.storyTitle}` : ''}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-blue-300 shrink-0 group-hover:translate-x-0.5 transition-transform">
              <span>{isEn ? 'Wikipedia' : 'Wikipédia'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </span>
          </a>
        )}

        <div className="mt-3 space-y-2.5">
          <div className="py-2 px-4 rounded-2xl bg-white/65 dark:bg-slate-900/55 backdrop-blur-xl border border-white/80 dark:border-white/10 flex items-center justify-between">
            <span className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>{isEn ? 'Next capsule in:' : 'Prochaine capsule :'}</span>
            </span>
            <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100 tracking-wider bg-slate-900/[0.05] dark:bg-white/10 px-2.5 py-1 rounded-lg">
              {countdown}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onOpenCarnet}
              className="h-10 rounded-xl text-xs font-bold gap-1.5 bg-white/65 dark:bg-white/5 border-slate-200 dark:border-white/15 backdrop-blur-md"
            >
              <BookOpen className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Carnet</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleShareText}
              className="h-10 rounded-xl text-xs font-bold gap-1.5 bg-white/65 dark:bg-white/5 border-slate-200 dark:border-white/15 backdrop-blur-md"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copié' : 'Texte'}</span>
            </Button>

            <Button
              type="button"
              onClick={handleShareSouvenirImage}
              disabled={isExportingImage}
              className="h-10 rounded-xl text-xs font-bold gap-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-110 text-white shadow-md active:scale-95 transition-all"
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
