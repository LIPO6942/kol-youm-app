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
import { Search, BookOpen, Cloud, ChevronRight, Sparkles } from 'lucide-react';
import type { CompletedCapsuleRecord } from '@/lib/5amem/capsule-types';
import { getCompletedCapsules, getRecordLanguage, mergeCompletedCapsules } from '@/lib/5amem/capsule-storage';
import { useAuth } from '@/hooks/use-auth';
import CapsuleDetailModal from './capsule-detail-modal';
import SchoolGradeStamp from './school-grade-stamp';
import ModalFrostFrame from './modal-frost-frame';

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
  const [selectedCapsuleDetail, setSelectedCapsuleDetail] = useState<CompletedCapsuleRecord | null>(
    null
  );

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
    <>
      <Dialog open={isOpen} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-hidden flex flex-col p-4 sm:p-6 rounded-3xl bg-white/90 dark:bg-slate-900/85 text-slate-900 dark:text-slate-100 backdrop-blur-2xl border border-white/80 dark:border-white/15 shadow-2xl">
        <ModalFrostFrame variant="dialog" />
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
                  {filteredRecords.filter((r) => Boolean(r.rareWord?.word?.trim())).map((r, idx) => {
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
                          <div className="flex items-center gap-1.5 shrink-0">
                            {r.schoolGrade && (
                              <SchoolGradeStamp grade={r.schoolGrade} language={lang} compact mini />
                            )}
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                              {r.date}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                          {r.rareWord?.definition}
                        </p>
                        <span className="text-[10px] text-indigo-600 dark:text-indigo-300 font-medium block pt-0.5">
                          Thème : {r.theme}
                        </span>
                        {(r.tagline || r.storyTitle) && (
                          <p className="text-[11px] italic font-serif text-slate-500 dark:text-slate-300 line-clamp-1">
                            « {r.tagline || r.storyTitle} »
                          </p>
                        )}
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
                          <div className="flex items-center gap-1.5 shrink-0">
                            {r.schoolGrade && (
                              <SchoolGradeStamp grade={r.schoolGrade} language={lang} compact mini />
                            )}
                            <Badge variant="outline" className="text-[9px] uppercase px-1.5 py-0 shrink-0">
                              {lang === 'en' ? 'English' : 'Français'}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {r.expression?.meaning}
                        </p>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block pt-0.5">
                          {r.date} • {r.theme}
                        </span>
                        {(r.tagline || r.storyTitle) && (
                          <p className="text-[11px] italic font-serif text-slate-500 dark:text-slate-300 line-clamp-1">
                            « {r.tagline || r.storyTitle} »
                          </p>
                        )}
                      </div>
                    );
                  })}
                </TabsContent>

                <TabsContent value="history" className="mt-0 space-y-2">
                  {filteredRecords.map((r, idx) => {
                    const lang = getRecordLanguage(r);
                    return (
                      <button
                        key={`hist_${r.date}_${lang}_${r.isBonus ? 'bonus' : 'main'}_${idx}`}
                        type="button"
                        onClick={() => setSelectedCapsuleDetail(r)}
                        className="w-full text-left p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 hover:border-blue-500/45 hover:bg-white/90 dark:hover:bg-white/[0.08] transition-all backdrop-blur-md space-y-1.5 cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Badge variant="outline" className="text-[9px] uppercase px-1.5 py-0 shrink-0">
                              {lang}
                            </Badge>
                            <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {r.isBonus ? `Bonus • ${r.theme}` : r.theme}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {r.schoolGrade && (
                              <SchoolGradeStamp grade={r.schoolGrade} language={lang} compact mini />
                            )}
                            <span>{r.date}</span>
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors" />
                          </div>
                        </div>

                        {(r.tagline || r.storyTitle) ? (
                          <p className="text-xs italic font-serif text-slate-600 dark:text-slate-300 line-clamp-2">
                            « {r.tagline || r.storyTitle} »
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {r.rareWord?.word ? `${r.rareWord.word} • ${r.scrabbleWord}` : r.scrabbleWord}
                          </p>
                        )}

                        {r.revealedReward && (
                          <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-full px-2 py-0.5">
                            <Sparkles className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate max-w-[230px]">
                              {r.revealedReward.title}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </TabsContent>
              </>
            )}
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>

      <CapsuleDetailModal
        record={selectedCapsuleDetail}
        isOpen={Boolean(selectedCapsuleDetail)}
        onOpenChange={(open) => {
          if (!open) setSelectedCapsuleDetail(null);
        }}
      />
    </>
  );
}
