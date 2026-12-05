'use client';

import React, { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, BookOpen, ExternalLink, Cloud } from 'lucide-react';
import { getCompletedCapsules, getRecordLanguage, mergeCompletedCapsules } from '@/lib/5amem/capsule-storage';
import { useAuth } from '@/hooks/use-auth';

interface CarnetSavoirsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function CarnetSavoirsModal({
  isOpen,
  onOpenChange,
}: CarnetSavoirsModalProps) {
  const { user, userProfile } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'words' | 'expressions' | 'history'>('words');

  const records = useMemo(() => {
    return mergeCompletedCapsules(
      getCompletedCapsules(),
      userProfile?.completedCapsules || []
    );
  }, [isOpen, userProfile?.completedCapsules]);

  const filteredRecords = useMemo(() => {
    if (!searchQuery.trim()) return records;
    const q = searchQuery.toLowerCase().trim();
    return records.filter(
      (r) =>
        r.rareWord?.word?.toLowerCase().includes(q) ||
        r.rareWord?.definition?.toLowerCase().includes(q) ||
        r.expression?.phrase?.toLowerCase().includes(q) ||
        r.expression?.meaning?.toLowerCase().includes(q) ||
        r.theme?.toLowerCase().includes(q) ||
        r.tagline?.toLowerCase().includes(q) ||
        r.revealedReward?.title?.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col p-4 sm:p-6 rounded-3xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-2xl border border-white/80 dark:border-white/15 shadow-2xl">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="text-xl font-headline font-black flex items-center gap-2 text-slate-900 dark:text-white">
            <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <span>Mon Carnet de Savoirs</span>
            {user?.uid && (
              <Badge variant="outline" className="ml-auto text-[10px] font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 gap-1">
                <Cloud className="h-3 w-3" />
                Cloud
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Vos acquis et pépites culturelles accumulés sur 5amem.
          </DialogDescription>
        </DialogHeader>

        <div className="relative mt-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un mot, une expression, un thème..."
            className="pl-9 h-9 text-xs rounded-xl bg-white/70 dark:bg-white/5 border-slate-200 dark:border-white/10"
          />
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as any)}
          className="flex-1 flex flex-col overflow-hidden mt-2"
        >
          <TabsList className="grid grid-cols-3 w-full bg-slate-900/[0.05] dark:bg-white/[0.06] p-1 rounded-xl">
            <TabsTrigger value="words" className="text-xs py-1.5">
              Mots ({records.length})
            </TabsTrigger>
            <TabsTrigger value="expressions" className="text-xs py-1.5">
              Expressions
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs py-1.5">
              Capsules
            </TabsTrigger>
          </TabsList>

          <div className="flex-1 overflow-y-auto pr-1 mt-3 space-y-2.5 max-h-[50vh]">
            {filteredRecords.length === 0 ? (
              <div className="text-center py-10 space-y-2 text-slate-500 dark:text-slate-400">
                <BookOpen className="h-8 w-8 mx-auto opacity-30" />
                <p className="text-xs">
                  {searchQuery
                    ? 'Aucun résultat trouvé.'
                    : 'Votre carnet est vide pour le moment. Validez vos capsules quotidiennes pour le remplir.'}
                </p>
              </div>
            ) : (
              <>
                <TabsContent value="words" className="mt-0 space-y-2.5">
                  {filteredRecords.map((r, idx) => {
                    const lang = getRecordLanguage(r);
                    return (
                      <div
                        key={`word_${r.date}_${lang}_${r.isBonus ? 'bonus' : 'main'}_${idx}`}
                        className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 hover:border-blue-500/40 transition-all space-y-1 backdrop-blur-md"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-headline font-black text-blue-700 dark:text-blue-300 text-sm">
                              {r.rareWord?.word}
                            </span>
                            <Badge variant="outline" className="text-[9px] uppercase px-1.5 py-0">
                              {lang}
                            </Badge>
                            {r.isBonus && (
                              <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-indigo-500/30 text-indigo-700 dark:text-indigo-300">
                                Bonus
                              </Badge>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            {r.date}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                          {r.rareWord?.definition}
                        </p>
                        <span className="text-[10px] text-indigo-600 dark:text-indigo-300 font-medium block pt-0.5">
                          Thème : {r.theme}
                        </span>
                      </div>
                    );
                  })}
                </TabsContent>

                <TabsContent value="expressions" className="mt-0 space-y-2.5">
                  {filteredRecords.map((r, idx) => {
                    const lang = getRecordLanguage(r);
                    return (
                      <div
                        key={`exp_${r.date}_${lang}_${r.isBonus ? 'bonus' : 'main'}_${idx}`}
                        className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 hover:border-sky-500/40 transition-all space-y-1 backdrop-blur-md"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white text-xs">
                            « {r.expression?.phrase} »
                          </span>
                          <Badge variant="outline" className="text-[9px] uppercase px-1.5 py-0 shrink-0">
                            {lang === 'en' ? 'English' : 'Français'}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {r.expression?.meaning}
                        </p>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block pt-0.5">
                          {r.date} • {r.theme}
                        </span>
                      </div>
                    );
                  })}
                </TabsContent>

                <TabsContent value="history" className="mt-0 space-y-2.5">
                  {filteredRecords.map((r, idx) => {
                    const lang = getRecordLanguage(r);
                    return (
                      <div
                        key={`hist_${r.date}_${lang}_${r.isBonus ? 'bonus' : 'main'}_${idx}`}
                        className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-1.5 backdrop-blur-md"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Badge variant="outline" className="text-[9px] uppercase px-1.5 py-0 shrink-0">
                              {lang}
                            </Badge>
                            <span className="font-bold text-xs text-blue-700 dark:text-blue-300 truncate">
                              {r.isBonus ? `Bonus • ${r.theme}` : r.theme}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                            {r.date}
                          </span>
                        </div>
                        {r.tagline && (
                          <p className="text-[11px] italic font-serif text-slate-500 dark:text-slate-300">
                            « {r.tagline} »
                          </p>
                        )}
                        <div className="text-xs space-y-0.5 text-slate-700 dark:text-slate-200">
                          <p>
                            <strong className="text-blue-700 dark:text-blue-300">Mot :</strong>{' '}
                            {r.rareWord?.word}
                          </p>
                          <p>
                            <strong className="text-sky-700 dark:text-sky-300">Expression :</strong>{' '}
                            « {r.expression?.phrase} »
                          </p>
                          <p>
                            <strong className="text-emerald-700 dark:text-emerald-300">Mot-clé :</strong>{' '}
                            {r.scrabbleWord}
                          </p>
                          {r.revealedReward && (
                            <p className="text-amber-700 dark:text-amber-300 pt-0.5">
                              <strong>Révélation Réserve :</strong> {r.revealedReward.title}
                              {r.revealedReward.recommendedWorkTitle
                                ? ` (à voir : ${r.revealedReward.recommendedWorkTitle})`
                                : ''}
                            </p>
                          )}
                        </div>
                        {r.storyUrl && (
                          <a
                            href={r.storyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline pt-1"
                          >
                            <BookOpen className="h-3 w-3" />
                            <span>{lang === 'en' ? 'Read on Wikipedia' : 'Lire la suite sur Wikipédia'}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </TabsContent>
              </>
            )}
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
