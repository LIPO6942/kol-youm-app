'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Globe, Plus, X, Loader2 } from 'lucide-react';

interface MomentyPassportModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  countries: string[];
  canSave: boolean;
  onSaveCountries: (countries: string[]) => Promise<void>;
}

export default function MomentyPassportModal({
  isOpen,
  onOpenChange,
  countries,
  canSave,
  onSaveCountries,
}: MomentyPassportModalProps) {
  const [inputVal, setInputVal] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputVal.trim();
    if (!cleaned || !canSave || isSaving) return;
    if (countries.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      setInputVal('');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveCountries([...countries, cleaned]);
      setInputVal('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async (target: string) => {
    if (!canSave || isSaving) return;
    setIsSaving(true);
    try {
      await onSaveCountries(countries.filter((c) => c !== target));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl border-white/80 dark:border-white/15">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-headline font-black text-lg">
            <Globe className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <span>Passeport Momenty (Pays visités)</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Ces pays inspirent occasionnellement vos capsules 5amem (FR &amp; EN). Synchronisé
            automatiquement via Momenty ou modifiable ici.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {canSave && (
            <form onSubmit={handleAdd} className="flex items-center gap-2">
              <Input
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder="Ex: Japon, Italie, Espagne..."
                className="rounded-xl h-10 text-xs"
              />
              <Button
                type="submit"
                disabled={!inputVal.trim() || isSaving}
                size="sm"
                className="h-10 rounded-xl px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white gap-1 shrink-0"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Ajouter</span>
              </Button>
            </form>
          )}

          <div className="min-h-[64px] rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-900/[0.03] dark:bg-white/[0.04] p-3">
            {countries.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-2">
                Aucun pays synchronisé pour l’instant. Ajoutez-en un ou synchronisez depuis Passeport Momenty.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {countries.map((country) => (
                  <Badge
                    key={country}
                    variant="outline"
                    className="rounded-full pl-2.5 pr-1.5 py-1 text-xs font-semibold bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200 gap-1.5"
                  >
                    <span>{country}</span>
                    {canSave && (
                      <button
                        type="button"
                        onClick={() => handleRemove(country)}
                        disabled={isSaving}
                        aria-label={`Retirer ${country}`}
                        className="rounded-full hover:bg-emerald-500/20 p-0.5 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
