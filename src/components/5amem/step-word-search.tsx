'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Grid3X3, Lightbulb, Sparkles, CheckCircle2 } from 'lucide-react';
import type { DailyCapsule, ExpressionLanguage } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface SearchTarget {
  word: string;
  clue: string;
  startRow: number;
  startCol: number;
  dr: number;
  dc: number;
  cells: string[]; // "r,c"
}

interface StepWordSearchProps {
  capsule: DailyCapsule;
  bannerImageUrl?: string;
  language?: ExpressionLanguage;
  onSolved: (firstTry: boolean, mistakesCount: number) => void;
}

const GRID_SIZE = 7;

const STOP_WORDS = new Set([
  'DANS', 'POUR', 'AVEC', 'SANS', 'PLUS', 'TOUT', 'TOUS', 'ELLE', 'ELLES', 'NOUS',
  'VOUS', 'LEUR', 'CETTE', 'COMME', 'MAIS', 'DONC', 'QUAND', 'ETRE', 'AVOIR', 'FAIT',
  'FAIRE', 'SONT', 'DONT', 'TRES', 'BIEN', 'JOUR', 'HEURE', 'MONDE', 'HISTOIRE',
  'THAT', 'WITH', 'FROM', 'THIS', 'HAVE', 'WILL', 'YOUR', 'THEY', 'THEM', 'BEEN',
  'WERE', 'WHAT', 'WHEN', 'INTO', 'OVER', 'SOME', 'MORE', 'ONLY', 'VERY', 'ABOUT',
  'THEIR', 'THERE', 'COULD', 'WOULD', 'STORY', 'DAILY',
]);

function cleanAlphaUpper(raw?: string | null): string {
  return String(raw || '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

function makeRng(seedStr: string): () => number {
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function extractTargets(capsule: DailyCapsule, language: ExpressionLanguage): Array<{ word: string; clue: string }> {
  const isEn = language === 'en';
  const forbidden = cleanAlphaUpper(capsule.climax?.targetWord);
  const picked: Array<{ word: string; clue: string }> = [];
  const used = new Set<string>();

  const tryAdd = (rawWord: string, clue: string) => {
    const w = cleanAlphaUpper(rawWord);
    if (w.length < 4 || w.length > GRID_SIZE) return;
    if (used.has(w) || STOP_WORDS.has(w)) return;
    if (forbidden && (w === forbidden || (forbidden.length >= 4 && w.includes(forbidden)))) return;
    used.add(w);
    picked.push({ word: w, clue });
  };

  // 1. Le mot rare s'il tient dans la grille 7x7
  if (capsule.rareWord?.word) {
    tryAdd(
      capsule.rareWord.word,
      isEn ? 'Key word of the day' : 'Mot du jour'
    );
  }

  // 2. Mots significatifs de l'expression du jour
  if (!capsule.expressionReview && capsule.expression?.expression) {
    const tokens = capsule.expression.expression.split(/[\s'’\-.,!?;:]+/);
    for (const tok of tokens) {
      if (picked.length >= 2) break;
      tryAdd(tok, isEn ? 'From today’s idiom' : 'Mot de l’expression');
    }
  }

  // 3. Mots marquants du titre de l'histoire / thème / lieu
  const sources: Array<{ text?: string; clue: string }> = [
    { text: capsule.climax?.storyTitle, clue: isEn ? 'From the story title' : 'Titre du récit' },
    { text: capsule.climax?.imageCaption, clue: isEn ? 'Place / archive clue' : 'Repère d’archive' },
    { text: capsule.theme, clue: isEn ? 'From today’s theme' : 'Thème du jour' },
    { text: capsule.brainGym?.title, clue: isEn ? 'From the puzzle title' : 'Titre de l’énigme' },
  ];
  for (const src of sources) {
    if (picked.length >= 2) break;
    if (!src.text) continue;
    for (const tok of src.text.split(/[\s'’\-.,!?;:()«»"]+/)) {
      if (picked.length >= 2) break;
      tryAdd(tok, src.clue);
    }
  }

  // 4. Filet de sécurité si aucun mot 4..7 lettres n'était disponible
  const backups = isEn
    ? [
        { word: 'SPARK', clue: 'Flash of curiosity' },
        { word: 'LOGIC', clue: 'Mind tool' },
      ]
    : [
        { word: 'FLAIR', clue: 'Intuition vive' },
        { word: 'INDICE', clue: 'Piste secrète' },
      ];
  for (const b of backups) {
    if (picked.length >= 2) break;
    tryAdd(b.word, b.clue);
  }

  return picked.slice(0, 2);
}

function buildWordSearchGrid(
  rawTargets: Array<{ word: string; clue: string }>,
  seedStr: string,
  language: ExpressionLanguage
): { grid: string[][]; targets: SearchTarget[] } {
  const rng = makeRng(seedStr);
  const grid: string[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => '')
  );
  const dirs = [
    [0, 1], // horizontal →
    [1, 0], // vertical ↓
    [1, 1], // diagonal ↘
  ];
  const targets: SearchTarget[] = [];

  for (const item of rawTargets) {
    const word = item.word;
    let placed = false;
    for (let attempt = 0; attempt < 80 && !placed; attempt++) {
      const [dr, dc] = dirs[Math.floor(rng() * dirs.length)];
      const maxR = dr === 0 ? GRID_SIZE - 1 : GRID_SIZE - word.length;
      const maxC = dc === 0 ? GRID_SIZE - 1 : GRID_SIZE - word.length;
      if (maxR < 0 || maxC < 0) continue;
      const r0 = Math.floor(rng() * (maxR + 1));
      const c0 = Math.floor(rng() * (maxC + 1));

      let ok = true;
      for (let i = 0; i < word.length; i++) {
        const existing = grid[r0 + i * dr][c0 + i * dc];
        if (existing && existing !== word[i]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      const cells: string[] = [];
      for (let i = 0; i < word.length; i++) {
        const r = r0 + i * dr;
        const c = c0 + i * dc;
        grid[r][c] = word[i];
        cells.push(`${r},${c}`);
      }
      targets.push({ word, clue: item.clue, startRow: r0, startCol: c0, dr, dc, cells });
      placed = true;
    }

    // Placement déterministe garanti en ligne horizontale libre
    if (!placed) {
      const row = targets.length * 2;
      const cells: string[] = [];
      for (let i = 0; i < word.length; i++) {
        grid[row][i] = word[i];
        cells.push(`${row},${i}`);
      }
      targets.push({ word, clue: item.clue, startRow: row, startCol: 0, dr: 0, dc: 1, cells });
    }
  }

  const filler =
    language === 'en'
      ? 'ETAOINSHRDLCUMWFGYPBVKJX'
      : 'EASITNRULODCMPVQFBGHJXYZ';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!grid[r][c]) {
        grid[r][c] = filler[Math.floor(rng() * filler.length)];
      }
    }
  }

  return { grid, targets };
}

function getLineCells(r1: number, c1: number, r2: number, c2: number): string[] | null {
  const dr = r2 - r1;
  const dc = c2 - c1;
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  if (steps === 0) return null;
  const stepR = dr === 0 ? 0 : dr / Math.abs(dr);
  const stepC = dc === 0 ? 0 : dc / Math.abs(dc);
  const res: string[] = [];
  for (let i = 0; i <= steps; i++) {
    res.push(`${r1 + i * stepR},${c1 + i * stepC}`);
  }
  return res;
}

export default function StepWordSearch({
  capsule,
  bannerImageUrl = '/images/5amem/step-world-mosaic.jpg',
  language = 'fr',
  onSolved,
}: StepWordSearchProps) {
  const isEn = language === 'en';
  const [bannerSrc, setBannerSrc] = useState(
    bannerImageUrl || '/images/5amem/step-world-mosaic.jpg'
  );

  const { grid, targets } = useMemo(() => {
    const raw = extractTargets(capsule, language);
    return buildWordSearchGrid(raw, `${capsule.id}:radar:${language}`, language);
  }, [capsule, language]);

  const [anchorCell, setAnchorCell] = useState<{ r: number; c: number } | null>(null);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [hintedCell, setHintedCell] = useState<string | null>(null);
  const [mistakesCount, setMistakesCount] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [completed, setCompleted] = useState(false);
  const mistakesRef = React.useRef(0);

  const foundCellSet = useMemo(() => {
    const s = new Set<string>();
    for (const t of targets) {
      if (foundWords.includes(t.word)) {
        t.cells.forEach((cell) => s.add(cell));
      }
    }
    return s;
  }, [targets, foundWords]);

  const handleCellTap = (r: number, c: number) => {
    if (completed) return;
    if (!anchorCell) {
      soundFX.playTileClick();
      setAnchorCell({ r, c });
      return;
    }
    if (anchorCell.r === r && anchorCell.c === c) {
      setAnchorCell(null);
      return;
    }

    const line = getLineCells(anchorCell.r, anchorCell.c, r, c);
    setAnchorCell(null);
    if (!line) {
      soundFX.playError();
      mistakesRef.current += 1;
      setMistakesCount(mistakesRef.current);
      setWrongFlash(true);
      window.setTimeout(() => setWrongFlash(false), 500);
      return;
    }

    const matched = targets.find((t) => {
      if (foundWords.includes(t.word)) return false;
      const fwd = t.cells.join('|');
      const rev = [...t.cells].reverse().join('|');
      const candidate = line.join('|');
      return candidate === fwd || candidate === rev;
    });

    if (matched) {
      soundFX.playSuccess();
      const nextFound = [...foundWords, matched.word];
      setFoundWords(nextFound);
      setHintedCell(null);
      if (nextFound.length >= targets.length) {
        setCompleted(true);
        onSolved(mistakesRef.current === 0, mistakesRef.current);
      }
    } else {
      soundFX.playError();
      mistakesRef.current += 1;
      setMistakesCount(mistakesRef.current);
      setWrongFlash(true);
      window.setTimeout(() => setWrongFlash(false), 500);
    }
  };

  const handleHint = () => {
    if (completed) return;
    const unfound = targets.find((t) => !foundWords.includes(t.word));
    if (!unfound) return;
    soundFX.playTileClick();
    setHintedCell(unfound.cells[0]);
    mistakesRef.current += 1;
    setMistakesCount(mistakesRef.current);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-fuchsia-500/12 text-fuchsia-800 dark:text-fuchsia-300 border-fuchsia-500/30 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Grid3X3 className="h-3 w-3" />
          <span>{isEn ? 'Word Radar • Find 2 Words' : 'Mot-Mêlé Express • 2 mots'}</span>
        </Badge>

        {!completed && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleHint}
            className="h-7 px-2.5 text-[10px] font-bold rounded-full gap-1 border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 cursor-pointer"
          >
            <Lightbulb className="h-3 w-3" />
            <span>{isEn ? 'Hint' : 'Indice'}</span>
          </Button>
        )}
      </div>

      <Card className="rounded-3xl border border-white/80 dark:border-white/15 bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl shadow-[0_10px_34px_rgba(192,38,211,0.1)] overflow-hidden">
        <div className="relative h-14 w-full overflow-hidden">
          <img
            src={bannerSrc}
            alt={isEn ? 'Word Radar' : 'Mot-Mêlé Express'}
            onError={() => setBannerSrc('/images/5amem/step-world-mosaic.jpg')}
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent dark:from-slate-900/95 dark:via-slate-900/30" />
          <p className="absolute bottom-1.5 left-4 right-4 text-[10px] font-semibold text-fuchsia-900 dark:text-fuchsia-200 truncate">
            {isEn
              ? 'Tap the first letter, then the last letter of each hidden word.'
              : 'Touche la 1re lettre, puis la dernière lettre de chaque mot caché.'}
          </p>
        </div>

        <div className="p-3.5 sm:p-4 space-y-3">
          {/* Mots cibles */}
          <div className="flex flex-wrap gap-2 justify-center">
            {targets.map((t) => {
              const found = foundWords.includes(t.word);
              return (
                <div
                  key={t.word}
                  className={cn(
                    'px-3 py-1 rounded-2xl border text-[11px] flex items-center gap-1.5 transition-all',
                    found
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-800 dark:text-emerald-200 font-bold'
                      : 'bg-fuchsia-500/[0.08] border-fuchsia-500/25 text-slate-800 dark:text-slate-100'
                  )}
                >
                  {found && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                  <span className="font-mono font-black tracking-wider">{t.word}</span>
                  <span className="text-[9.5px] opacity-70">• {t.clue}</span>
                </div>
              );
            })}
          </div>

          {!completed ? (
            <>
              <motion.div
                animate={wrongFlash ? { x: [0, -5, 5, -3, 0] } : { x: 0 }}
                transition={{ duration: 0.28 }}
                className="grid grid-cols-7 gap-1 max-w-[300px] mx-auto select-none"
              >
                {grid.map((row, r) =>
                  row.map((letter, c) => {
                    const key = `${r},${c}`;
                    const isFound = foundCellSet.has(key);
                    const isAnchor = anchorCell?.r === r && anchorCell?.c === c;
                    const isHint = hintedCell === key && !isFound;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleCellTap(r, c)}
                        className={cn(
                          'aspect-square rounded-lg font-mono font-black text-xs sm:text-sm flex items-center justify-center border transition-all cursor-pointer active:scale-95',
                          isFound
                            ? 'bg-emerald-500/25 border-emerald-500/60 text-emerald-900 dark:text-emerald-100'
                            : isAnchor
                              ? 'bg-fuchsia-600 border-fuchsia-400 text-white scale-105 shadow-md'
                              : isHint
                                ? 'bg-amber-400/35 border-amber-500 text-amber-900 dark:text-amber-100 animate-pulse'
                                : 'bg-white/85 dark:bg-white/[0.06] border-slate-200/80 dark:border-white/15 hover:border-fuchsia-400/70 text-slate-900 dark:text-slate-100'
                        )}
                      >
                        {letter}
                      </button>
                    );
                  })
                )}
              </motion.div>

              {wrongFlash && (
                <p className="text-center text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                  {isEn
                    ? 'Not that line — try another straight row, column, or diagonal!'
                    : 'Pas cette ligne — essaie horizontal, vertical ou diagonal !'}
                </p>
              )}
            </>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-1.5 py-2"
            >
              <Sparkles className="h-6 w-6 text-emerald-600 mx-auto" />
              <h3 className="text-base font-headline font-black text-slate-900 dark:text-white">
                {isEn ? 'All Words Spotted!' : 'Mots repérés !'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {mistakesCount === 0
                  ? isEn
                    ? 'Eagle eyes — spotless scan!'
                    : 'Œil de lynx — sans faute !'
                  : isEn
                    ? 'Both hidden words locked in.'
                    : 'Les deux mots sont trouvés.'}
              </p>
            </motion.div>
          )}
        </div>
      </Card>
    </div>
  );
}
