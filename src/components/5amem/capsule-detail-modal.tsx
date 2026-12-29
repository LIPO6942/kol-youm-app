'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import {
  Gem,
  MessageCircle,
  Puzzle,
  BookOpen,
  ExternalLink,
  Flame,
  Zap,
  Globe,
  Film,
  Tv,
  Clapperboard,
  UtensilsCrossed,
  User,
  Star,
  Compass,
} from 'lucide-react';
import type {
  CompletedCapsuleRecord,
  ExpressionLanguage,
  ReserveChallengeKind,
} from '@/lib/5amem/capsule-types';
import { getRecordLanguage } from '@/lib/5amem/capsule-storage';
import SchoolGradeStamp from './school-grade-stamp';
import WatchedMovieMemoryPanel from './watched-movie-memory-panel';
import ModalFrostFrame from './modal-frost-frame';

interface CapsuleDetailModalProps {
  record: CompletedCapsuleRecord | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const REWARD_META: Record<
  ReserveChallengeKind,
  { labelFr: string; labelEn: string; icon: typeof Film }
> = {
  movie: { labelFr: 'Film révélé', labelEn: 'Film revealed', icon: Film },
  series: { labelFr: 'Série révélée', labelEn: 'Series revealed', icon: Tv },
  documentary: { labelFr: 'Documentaire', labelEn: 'Documentary', icon: Clapperboard },
  dish: { labelFr: 'Plat révélé', labelEn: 'Dish revealed', icon: UtensilsCrossed },
  actor: { labelFr: 'Acteur / Actrice', labelEn: 'Actor / Actress', icon: User },
};

export default function CapsuleDetailModal({
  record,
  isOpen,
  onOpenChange,
}: CapsuleDetailModalProps) {
  if (!record) return null;

  const lang: ExpressionLanguage = getRecordLanguage(record);
  const isEn = lang === 'en';
  const quoteText = record.tagline?.trim() || record.storyTitle?.trim();
  const reward = record.revealedReward;
  const rewardMeta = reward ? REWARD_META[reward.kind] || REWARD_META.movie : null;
  const RewardIcon = rewardMeta ? rewardMeta.icon : Film;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="z-[155] bg-slate-900/35 backdrop-blur-sm"
        className="z-[160] max-w-md max-h-[85vh] overflow-hidden p-0 gap-0 rounded-3xl bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 backdrop-blur-2xl border border-slate-200/80 dark:border-white/15 shadow-2xl"
      >
        <ModalFrostFrame variant="dialog" />
        <div className="overflow-y-auto max-h-[85vh] p-5 space-y-3">
        <DialogHeader className="text-left space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap pr-6">
            <Badge variant="outline" className="text-[10px] uppercase font-bold gap-1">
              <Globe className="h-3 w-3 text-blue-600 dark:text-blue-400" />
              <span>{isEn ? 'English' : 'Français'}</span>
            </Badge>
            <Badge variant="outline" className="text-[10px] font-mono">
              {record.date}
            </Badge>
            {record.isBonus && (
              <Badge className="bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 text-[10px]">
                Bonus
              </Badge>
            )}
            <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25 text-[10px] gap-1">
              <Flame className="h-3 w-3" />
              <span>{record.streak} j</span>
            </Badge>
            {record.comboScore && record.comboScore > 1 && (
              <Badge className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25 text-[10px] gap-1">
                <Zap className="h-3 w-3" />
                <span>x{record.comboScore}</span>
              </Badge>
            )}
          </div>

          <DialogTitle className="text-lg font-headline font-black text-slate-900 dark:text-white leading-snug">
            {record.theme}
          </DialogTitle>
          <DialogDescription asChild>
            <div>
              {quoteText ? (
                <p className="text-xs italic font-serif text-slate-500 dark:text-slate-300">
                  « {quoteText} »
                </p>
              ) : (
                <span className="sr-only">Détails de la capsule du {record.date}</span>
              )}
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 text-xs">
          {record.schoolGrade && (
            <SchoolGradeStamp grade={record.schoolGrade} language={lang} />
          )}

          {/* Expression du jour mise en vedette */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-sky-500/12 to-blue-500/[0.07] border border-sky-500/30 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{isEn ? 'Expression of the Day' : 'Expression du Jour'}</span>
            </div>
            <p className="text-base font-headline font-black text-slate-900 dark:text-white leading-snug">
              « {record.expression?.phrase} »
            </p>
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
              {record.expression?.meaning}
            </p>
          </div>

          {/* Mot rare (affiché uniquement s'il faisait partie des 5 jeux tirés) */}
          {record.rareWord?.word && (
            <div className="p-3 rounded-2xl bg-blue-500/[0.07] border border-blue-500/20 space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                <Gem className="h-3.5 w-3.5" />
                <span>{isEn ? 'Key Word' : 'Mot du jour'}</span>
              </div>
              <p className="text-sm font-headline font-black text-slate-900 dark:text-white">
                {record.rareWord.word}
              </p>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {record.rareWord.definition}
              </p>
            </div>
          )}

          {/* Climax Scrabble & Histoire */}
          <div className="p-3 rounded-2xl bg-emerald-500/[0.07] border border-emerald-500/20 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <Puzzle className="h-3.5 w-3.5" />
                <span>{isEn ? 'Story Key Word' : 'Mot-clé Scrabble'}</span>
              </span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tracking-wider">
                {record.scrabbleWord}
              </span>
            </div>
            {record.storyTitle && record.storyTitle !== quoteText && (
              <p className="text-slate-700 dark:text-slate-200 font-medium">
                {record.storyTitle}
              </p>
            )}
            {record.storyUrl && (
              <a
                href={record.storyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline pt-0.5"
              >
                <BookOpen className="h-3 w-3" />
                <span>{isEn ? 'Read full story on Wikipedia' : 'Lire la suite sur Wikipédia'}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {/* Souvenir Tfarrej & suggestion similaire si capsule Ciné/Série */}
          {(record.specialKind === 'cine_climax' ||
            record.specialKind === 'serie_climax' ||
            record.watchedMemory) &&
            (record.specialReference || record.watchedMemory?.title) && (
              <WatchedMovieMemoryPanel
                title={record.watchedMemory?.title || record.specialReference || ''}
                mediaType={record.specialKind === 'serie_climax' ? 'tv' : 'movie'}
                language={lang}
                watchedMemory={record.watchedMemory}
                initialSuggestion={record.similarSuggestion || null}
                compact
              />
            )}

          {/* Révélation Réserve liée à cette capsule */}
          {reward && rewardMeta && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-200">
                  <RewardIcon className="h-3.5 w-3.5" />
                  <span>{isEn ? rewardMeta.labelEn : rewardMeta.labelFr}</span>
                </span>
                {reward.rating && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    <span>{reward.rating}/10</span>
                  </span>
                )}
              </div>

              <div className="flex items-start gap-2.5">
                {reward.posterUrl && (
                  <img
                    src={reward.posterUrl}
                    alt={reward.title}
                    className="w-12 h-16 rounded-lg object-cover border border-white/60 shrink-0"
                  />
                )}
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-headline font-black text-slate-900 dark:text-white">
                    {reward.title}
                  </p>
                  {reward.recommendedWorkTitle && (
                    <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      Proposition à voir : « {reward.recommendedWorkTitle} »
                    </p>
                  )}
                  {reward.capsuleRelation && (
                    <p className="text-[11px] text-slate-700 dark:text-slate-200 flex items-start gap-1 leading-snug">
                      <Compass className="h-3 w-3 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                      <span>{reward.capsuleRelation}</span>
                    </p>
                  )}
                  {reward.visitedCountryWink && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-200 italic leading-snug">
                      {reward.visitedCountryWink}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
