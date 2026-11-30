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
import { Search, BookOpen, Sparkles, Calendar, Quote, Trophy } from 'lucide-react';
import { getCompletedCapsules } from '@/lib/5amem/capsule-storage';

interface CarnetSavoirsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function CarnetSavoirsModal({
  isOpen,
  onOpenChange,
}: CarnetSavoirsModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'words' | 'expressions' | 'history'>('words');

  const records = useMemo(() => {
    return getCompletedCapsules();
  }, [isOpen]);

  // Filtrage par recherche
  const filteredRecords = useMemo(() => {
    if (!searchQuery.trim()) return records;
    const q = searchQuery.toLowerCase().trim();
    return records.filter(
      (r) =>
        r.rareWord?.word?.toLowerCase().includes(q) ||
        r.rareWord?.definition?.toLowerCase().includes(q) ||
        r.expression?.phrase?.toLowerCase().includes(q) ||
        r.expression?.meaning?.toLowerCase().includes(q) ||
        r.theme?.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col p-4 sm:p-6 rounded-3xl">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="text-xl font-headline font-black flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <span>Mon Carnet de Savoirs</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            L'ensemble de vos acquis et pépites culturelles accumulés sur 5amem.
          </DialogDescription>
        </DialogHeader>

        {/* Barre de recherche */}
        <div className="relative mt-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un mot, une expression, un thème..."
            className="pl-9 h-9 text-xs rounded-xl"
          />
        </div>

        {/* Onglets : Mots Rares / Expressions / Historique */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as any)}
          className="flex-1 flex flex-col overflow-hidden mt-2"
        >
          <TabsList className="grid grid-cols-3 w-full bg-muted/60 p-1 rounded-xl">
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
              <div className="text-center py-10 space-y-2 text-muted-foreground">
                <BookOpen className="h-8 w-8 mx-auto opacity-30" />
                <p className="text-xs">
                  {searchQuery ? 'Aucun résultat trouvé.' : 'Votre carnet est vide pour le moment. Validez vos capsules quotidiennes pour le remplir !'}
                </p>
              </div>
            ) : (
              <>
                {/* ── LISTE DES MOTS RARES ── */}
                <TabsContent value="words" className="mt-0 space-y-2.5">
                  {filteredRecords.map((r) => (
                    <div
                      key={`word_${r.date}`}
                      className="p-3.5 rounded-2xl bg-card/60 border border-border/70 hover:border-amber-500/40 transition-all space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-headline font-black text-amber-400 text-sm">
                          {r.rareWord?.word}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {r.date}
                        </span>
                      </div>
                      <p className="text-xs text-foreground/90 leading-relaxed">
                        {r.rareWord?.definition}
                      </p>
                      <span className="text-[10px] text-primary/80 font-medium block pt-0.5">
                        Thème : {r.theme}
                      </span>
                    </div>
                  ))}
                </TabsContent>

                {/* ── LISTE DES EXPRESSIONS ── */}
                <TabsContent value="expressions" className="mt-0 space-y-2.5">
                  {filteredRecords.map((r) => (
                    <div
                      key={`exp_${r.date}`}
                      className="p-3.5 rounded-2xl bg-card/60 border border-border/70 hover:border-primary/40 transition-all space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground text-xs">
                          « {r.expression?.phrase} »
                        </span>
                        <Badge variant="outline" className="text-[9px] uppercase px-1.5 py-0">
                          {r.expression?.lang === 'en' ? 'Anglais' : 'Français'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {r.expression?.meaning}
                      </p>
                      <span className="text-[10px] text-muted-foreground font-mono block pt-0.5">
                        {r.date} • {r.theme}
                      </span>
                    </div>
                  ))}
                </TabsContent>

                {/* ── HISTORIQUE DES CAPSULES ── */}
                <TabsContent value="history" className="mt-0 space-y-2.5">
                  {filteredRecords.map((r) => (
                    <div
                      key={`hist_${r.date}`}
                      className="p-3.5 rounded-2xl bg-muted/40 border border-border/60 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-primary">{r.theme}</span>
                        <span className="text-[10px] font-mono text-muted-foreground">{r.date}</span>
                      </div>
                      <div className="text-xs space-y-0.5 text-foreground/80">
                        <p>
                          <strong className="text-amber-400">Mot :</strong> {r.rareWord?.word}
                        </p>
                        <p>
                          <strong className="text-primary">Expression :</strong> « {r.expression?.phrase} »
                        </p>
                        <p>
                          <strong className="text-emerald-400">Scrabble résolu :</strong> {r.scrabbleWord}
                        </p>
                      </div>
                    </div>
                  ))}
                </TabsContent>
              </>
            )}
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
