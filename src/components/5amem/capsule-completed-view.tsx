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
  ChevronRight,
} from 'lucide-react';
import type {
  CompletedCapsuleRecord,
  ExpressionLanguage,
  ReserveChallengeKind,
  SimilarUnseenSuggestion,
} from '@/lib/5amem/capsule-types';
import { getTimeUntilMidnight } from '@/lib/5amem/capsule-storage';
import { useToast } from '@/hooks/use-toast';
import { toPng } from 'html-to-image';
import CapsuleDetailModal from './capsule-detail-modal';
import SchoolGradeStamp from './school-grade-stamp';
import WatchedMovieMemoryPanel from './watched-movie-memory-panel';
import { formatSchoolGradeScore } from '@/lib/5amem/capsule-grading';
import { describeDifficultyTransitionForScore } from '@/lib/5amem/capsule-difficulty';

interface CapsuleCompletedViewProps {
  record: CompletedCapsuleRecord;
  otherTrackCompleted?: boolean;
  onSwitchLanguage?: (lang: ExpressionLanguage) => void;
  bonusUnlocked?: boolean;
  bonusRecord?: CompletedCapsuleRecord | null;
  isLoadingBonus?: boolean;
  onStartBonus?: () => void;
  onOpenCarnet: () => void;
  onSaveSimilarSuggestion?: (suggestion: SimilarUnseenSuggestion) => void;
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
  onSaveSimilarSuggestion,
}: CapsuleCompletedViewProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [countdown, setCountdown] = useState(getTimeUntilMidnight().formatted);
  const [detailModalRecord, setDetailModalRecord] = useState<CompletedCapsuleRecord | null>(null);
  const souvenirCardRef = useRef<HTMLDivElement>(null);

  const lang: ExpressionLanguage = record.language || record.expression?.lang || 'fr';
  const isEn = lang === 'en';
  const otherLang: ExpressionLanguage = isEn ? 'fr' : 'en';
  const quoteText = record.tagline?.trim() || record.storyTitle?.trim();

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(getTimeUntilMidnight().formatted);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleShareText = async () => {
    const shareText = `Capsule 5amem (${lang.toUpperCase()}) • Kol Youm
Série : ${record.streak} jour${record.streak > 1 ? 's' : ''}
Thème : ${record.theme}${quoteText ? `\n« ${quoteText} »` : ''}${record.rareWord?.word ? `\nMot : "${record.rareWord.word}"` : ''}
Expression : "${record.expression.phrase}"
Mot clé : "${record.scrabbleWord}"${record.schoolGrade ? `\nNote : ${formatSchoolGradeScore(record.schoolGrade.score, lang)}/20` : ''}${record.revealedReward ? `\nRévélation Réserve : ${record.revealedReward.title}` : ''}`;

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
          title: `Capsule 5amem • ${record.rareWord?.word || record.scrabbleWord || record.theme}`,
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
              {quoteText && (
                <p className="text-xs text-slate-500 dark:text-slate-300 italic font-serif pt-0.5">
                  « {quoteText} »
                </p>
              )}
            </div>

            {record.schoolGrade && (
              <div className="relative z-10 space-y-1.5">
                <SchoolGradeStamp grade={record.schoolGrade} language={lang} />
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isEn
                    ? describeDifficultyTransitionForScore(record.schoolGrade.score, lang).messageEn
                    : describeDifficultyTransitionForScore(record.schoolGrade.score, lang).messageFr}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setDetailModalRecord(record)}
              className="w-full text-left p-4 rounded-2xl bg-gradient-to-br from-sky-500/[0.09] via-white/60 to-blue-500/[0.08] dark:from-sky-500/[0.14] dark:via-slate-900/60 dark:to-blue-500/[0.12] hover:brightness-[1.03] border border-sky-500/25 space-y-2.5 relative z-10 backdrop-blur-md transition-all cursor-pointer group"
            >
              {/* Expression du jour mise en vedette */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{isEn ? 'Expression of the Day' : 'Expression du Jour'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 group-hover:text-sky-600 dark:group-hover:text-sky-300">
                    <span>{isEn ? 'Details' : 'Voir détails'}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="text-sm sm:text-base font-headline font-black text-slate-900 dark:text-white leading-snug">
                  « {record.expression.phrase} »
                </p>
                {record.expression.meaning && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                    {record.expression.meaning}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-200 pt-2 border-t border-slate-900/10 dark:border-white/10">
                {record.rareWord?.word ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-blue-700 dark:text-blue-300 min-w-0 truncate">
                    <Gem className="h-3 w-3 shrink-0" />
                    <span className="truncate">{record.rareWord.word}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span className="truncate">{record.theme}</span>
                  </span>
                )}
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tracking-wider shrink-0 inline-flex items-center gap-1">
                  <Puzzle className="h-3 w-3" />
                  <span>{record.scrabbleWord}</span>
                </span>
              </div>

              {record.revealedReward && (() => {
                const rev = record.revealedReward;
                const kindLabelMap: Record<ReserveChallengeKind, string> = {
                  movie: 'Film',
                  series: isEn ? 'Series' : 'Série',
                  documentary: 'Docu',
                  dish: isEn ? 'Dish' : 'Plat',
                  actor: isEn ? 'Actor' : 'Acteur',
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
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-amber-500/20 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300 shrink-0">
                      <RewardIcon className="h-3.5 w-3.5" />
                      <span>{kindLabelMap[rev.kind] || 'Révélation'}</span>
                    </span>
                    <span className="font-headline font-black text-slate-900 dark:text-white truncate">
                      {rev.title}
                      {rev.recommendedWorkTitle ? ` • ${rev.recommendedWorkTitle}` : ''}
                    </span>
                  </div>
                );
              })()}
            </button>
          </Card>
        </div>

        {/* Souvenir Tfarrej + œuvre similaire non vue lorsque la capsule touche un film/série vu */}
        {(record.specialKind === 'cine_climax' ||
          record.specialKind === 'serie_climax' ||
          record.watchedMemory) &&
          (record.specialReference || record.watchedMemory?.title) && (
            <div className="mt-3">
              <WatchedMovieMemoryPanel
                title={record.watchedMemory?.title || record.specialReference || ''}
                mediaType={record.specialKind === 'serie_climax' ? 'tv' : 'movie'}
                language={lang}
                watchedMemory={record.watchedMemory}
                initialSuggestion={record.similarSuggestion || null}
                onSuggestionFound={onSaveSimilarSuggestion}
                onAddedToWatchlist={onSaveSimilarSuggestion}
                compact
              />
            </div>
          )}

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
              <div className="flex items-center gap-2 min-w-0">
                {bonusRecord.schoolGrade && (
                  <SchoolGradeStamp
                    grade={bonusRecord.schoolGrade}
                    language={bonusRecord.language || bonusRecord.expression?.lang || 'fr'}
                    compact
                  />
                )}
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {bonusRecord.theme}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-headline font-bold text-blue-700 dark:text-blue-300">
                {bonusRecord.rareWord?.word || bonusRecord.scrabbleWord}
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

      <CapsuleDetailModal
        record={detailModalRecord}
        isOpen={Boolean(detailModalRecord)}
        onOpenChange={(open) => {
          if (!open) setDetailModalRecord(null);
        }}
      />
    </div>
  );
}
