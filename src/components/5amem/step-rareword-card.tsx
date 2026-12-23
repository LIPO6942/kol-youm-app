'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RotateCw, Sparkles, Compass, ChevronDown, CheckCircle2, XCircle, Gem } from 'lucide-react';
import type { DailyRareWord, ExpressionLanguage, Step2Variant } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';
import WordRevealText from './word-reveal-text';

interface StepRareWordCardProps {
  rareWord: DailyRareWord;
  variant?: Step2Variant;
  bannerImageUrl?: string;
  language?: ExpressionLanguage;
  onSolved: (firstTry: boolean, mistakesCount?: number) => void;
}

function normalizeLetterUpper(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

export default function StepRareWordCard({
  rareWord,
  variant = 'guess_nuance',
  bannerImageUrl = '/images/5amem/step2-rareword.jpg',
  language = 'fr',
  onSolved,
}: StepRareWordCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedNuance, setSelectedNuance] = useState<number | null>(null);
  const [selectedWordGuess, setSelectedWordGuess] = useState<string | null>(null);
  const [showEtymology, setShowEtymology] = useState(false);
  const [showFrenchAid, setShowFrenchAid] = useState(false);
  const [hasReported, setHasReported] = useState(false);
  const [bannerSrc, setBannerSrc] = useState(bannerImageUrl || '/images/5amem/step2-rareword.jpg');
  const [guessedLetters, setGuessedLetters] = useState<string[]>([]);
  const [letterMistakes, setLetterMistakes] = useState(0);
  const letterMistakesRef = React.useRef(0);

  const isEn = language === 'en';
  const initialLetter = rareWord.word.trim().charAt(0).toUpperCase();

  const wordHuntChoices = useMemo(() => {
    const rawDistractors =
      rareWord.distractorWords && rareWord.distractorWords.length >= 1
        ? rareWord.distractorWords
        : isEn
          ? ['Resilience', 'Momentum', 'Clarity']
          : ['Fugacité', 'Sérénité', 'Éloquence'];
    const filtered = rawDistractors
      .filter((w) => w.trim().toLowerCase() !== rareWord.word.trim().toLowerCase())
      .slice(0, 2);
    const pool = [rareWord.word, ...filtered];
    let hash = 0;
    for (let i = 0; i < rareWord.word.length; i++) {
      hash = (hash << 5) - hash + rareWord.word.charCodeAt(i);
    }
    return [...pool].sort((a, b) => {
      const ha = (a.charCodeAt(0) + Math.abs(hash)) % 19;
      const hb = (b.charCodeAt(0) + Math.abs(hash)) % 19;
      return ha - hb;
    });
  }, [rareWord.word, rareWord.distractorWords, isEn]);

  const maskedExample = useMemo(() => {
    const clean = rareWord.word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!clean) return rareWord.usageExample;
    return rareWord.usageExample.replace(new RegExp(clean, 'gi'), '_____');
  }, [rareWord.word, rareWord.usageExample]);

  const cleanNormalizedWord = useMemo(
    () => normalizeLetterUpper(rareWord.word || ''),
    [rareWord.word]
  );

  const revealedAnchorIndices = useMemo(() => {
    const anchors = new Set<number>([0]);
    if (cleanNormalizedWord.length >= 5) {
      anchors.add(cleanNormalizedWord.length - 1);
    }
    if (cleanNormalizedWord.length >= 8) {
      anchors.add(Math.floor(cleanNormalizedWord.length / 2));
    }
    return anchors;
  }, [cleanNormalizedWord]);

  const missingLetterPool = useMemo(() => {
    const needed = new Set<string>();
    for (let i = 0; i < cleanNormalizedWord.length; i++) {
      if (!revealedAnchorIndices.has(i)) {
        needed.add(cleanNormalizedWord[i]);
      }
    }
    const decoys = ['R', 'N', 'T', 'S', 'L', 'M', 'A', 'E', 'O'];
    const pool = Array.from(needed);
    for (const d of decoys) {
      if (pool.length >= Math.min(10, needed.size + 3)) break;
      if (!pool.includes(d)) pool.push(d);
    }
    return pool.sort();
  }, [cleanNormalizedWord, revealedAnchorIndices]);

  const activeMode: Step2Variant =
    variant === 'missing_letters' && cleanNormalizedWord.length >= 4
      ? 'missing_letters'
      : variant === 'guess_word_from_clue'
        ? 'guess_word_from_clue'
        : 'guess_nuance';

  const handlePickMysteryLetter = (letter: string) => {
    if (guessedLetters.includes(letter)) return;
    const nextGuessed = [...guessedLetters, letter];
    setGuessedLetters(nextGuessed);

    const isInWord = cleanNormalizedWord.split('').some(
      (ch, idx) => !revealedAnchorIndices.has(idx) && ch === letter
    );
    if (isInWord) {
      soundFX.playTileClick();
    } else {
      soundFX.playError();
      letterMistakesRef.current += 1;
      setLetterMistakes(letterMistakesRef.current);
    }

    const allFound = cleanNormalizedWord.split('').every(
      (ch, idx) => revealedAnchorIndices.has(idx) || nextGuessed.includes(ch)
    );
    if (allFound) {
      soundFX.playSuccess();
      if (!hasReported) {
        setHasReported(true);
        const mistakes = letterMistakesRef.current;
        onSolved(mistakes === 0, mistakes);
      }
      setTimeout(() => {
        soundFX.playTileClick();
        setIsFlipped(true);
      }, 650);
    }
  };

  const handleWordGuessSelect = (wordChoice: string) => {
    if (selectedWordGuess !== null) return;
    setSelectedWordGuess(wordChoice);
    const isCorrect = wordChoice.trim().toLowerCase() === rareWord.word.trim().toLowerCase();
    if (isCorrect) soundFX.playSuccess();
    else soundFX.playError();
    if (!hasReported) {
      setHasReported(true);
      onSolved(isCorrect, isCorrect ? 0 : 1);
    }
    setTimeout(() => {
      soundFX.playTileClick();
      setIsFlipped(true);
    }, 650);
  };

  const handleNuanceSelect = (idx: number) => {
    if (selectedNuance !== null) return;
    setSelectedNuance(idx);

    const isCorrect =
      rareWord.nuanceQuestion ? idx === rareWord.nuanceQuestion.correctIndex : true;

    if (isCorrect) {
      soundFX.playSuccess();
    } else {
      soundFX.playError();
    }

    if (!hasReported) {
      setHasReported(true);
      onSolved(isCorrect, isCorrect ? 0 : 1);
    }

    setTimeout(() => {
      soundFX.playTileClick();
      setIsFlipped(true);
    }, 650);
  };

  const handleFlipDirect = () => {
    soundFX.playTileClick();
    setIsFlipped((prev) => !prev);
    if (!hasReported) {
      setHasReported(true);
      const hasInteractiveChallenge =
        activeMode === 'missing_letters' ||
        activeMode === 'guess_word_from_clue' ||
        Boolean(rareWord.nuanceQuestion);
      // Retourner la carte sans tenter le jeu compte comme une erreur (pas de 20/20 gratuit)
      onSolved(!hasInteractiveChallenge, hasInteractiveChallenge ? 1 : 0);
    }
  };

  return (
    <div className="space-y-3" style={{ perspective: 1100 }}>
      <div className="flex items-center justify-between">
        <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Gem className="h-3 w-3" />
          <span>{isEn ? 'Collector Card' : 'Pièce de Collection'}</span>
        </Badge>
        <button
          type="button"
          onClick={handleFlipDirect}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-300 hover:underline cursor-pointer"
        >
          <RotateCw className="h-3 w-3" />
          <span>
            {isFlipped
              ? isEn
                ? 'Show front'
                : 'Voir le recto'
              : isEn
              ? 'Flip card'
              : 'Retourner la carte'}
          </span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        {!isFlipped ? (
          <motion.div
            key="card-front"
            initial={{ rotateY: -90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: 90, opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            <Card className="rounded-3xl bg-white/70 dark:bg-slate-900/60 backdrop-blur-2xl border border-white/80 dark:border-white/10 shadow-[0_8px_32px_rgba(37,99,235,0.08)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] relative overflow-hidden">
              <div className="relative h-20 sm:h-24 w-full overflow-hidden">
                <img
                  src={bannerSrc}
                  alt={isEn ? 'Word of the day' : 'Mot rare du jour'}
                  onError={() => setBannerSrc('/images/5amem/step2-rareword.jpg')}
                  className="w-full h-full object-cover object-center opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent dark:from-slate-900/95 dark:via-slate-900/35" />
              </div>

              <div
                aria-hidden
                className="pointer-events-none select-none absolute right-2 top-14 text-[110px] font-headline font-black text-blue-600/[0.06] dark:text-blue-400/[0.08] leading-none"
              >
                {initialLetter}
              </div>

              <div className="p-5 sm:p-6 pt-1 space-y-4 relative z-10">
                <div className="text-center space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300 text-[11px] font-semibold">
                    <span>{rareWord.grammaticalType}</span>
                    {rareWord.phonetic && activeMode !== 'guess_word_from_clue' && (
                      <span className="opacity-75">• {rareWord.phonetic}</span>
                    )}
                    {isEn && rareWord.meaningFR && (
                      <button
                        type="button"
                        onClick={() => setShowFrenchAid((v) => !v)}
                        className="ml-1 underline text-[10px] font-bold cursor-pointer"
                      >
                        {showFrenchAid ? 'Hide FR' : 'Aide FR'}
                      </button>
                    )}
                  </div>

                  {isEn && showFrenchAid && rareWord.meaningFR && (
                    <p className="text-[11px] text-blue-800 dark:text-blue-200 bg-blue-500/10 rounded-xl px-2.5 py-1 inline-block">
                      FR : {rareWord.meaningFR}
                    </p>
                  )}

                  {activeMode === 'missing_letters' ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap justify-center gap-1 py-1">
                        {cleanNormalizedWord.split('').map((ch, idx) => {
                          const isShown =
                            revealedAnchorIndices.has(idx) || guessedLetters.includes(ch);
                          return (
                            <span
                              key={idx}
                              className={cn(
                                'w-7 h-9 rounded-lg border font-headline font-black text-sm flex items-center justify-center transition-all',
                                isShown
                                  ? 'bg-blue-600/15 border-blue-500/45 text-blue-800 dark:text-blue-200'
                                  : 'bg-white/60 dark:bg-white/[0.04] border-dashed border-slate-400/60 text-transparent'
                              )}
                            >
                              {isShown ? ch : '_'}
                            </span>
                          );
                        })}
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                        {rareWord.definition}
                      </p>
                    </div>
                  ) : activeMode === 'guess_word_from_clue' ? (
                    <div className="space-y-1.5">
                      <h2 className="text-2xl sm:text-3xl font-headline font-black tracking-tight text-blue-600/85 dark:text-blue-300/90">
                        {selectedWordGuess !== null ? rareWord.word : '[ ??? ]'}
                      </h2>
                      <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                        {rareWord.definition}
                      </p>
                      <p className="text-[11px] italic font-serif text-slate-600 dark:text-slate-300">
                        « {selectedWordGuess !== null ? rareWord.usageExample : maskedExample} »
                      </p>
                    </div>
                  ) : (
                    <h2 className="text-3xl sm:text-4xl font-headline font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 dark:from-blue-300 dark:via-indigo-300 dark:to-violet-300 py-1">
                      {rareWord.word}
                    </h2>
                  )}
                </div>

                {activeMode === 'missing_letters' ? (
                  <div className="space-y-2 pt-2 border-t border-slate-900/10 dark:border-white/10">
                    <p className="text-xs font-semibold text-center text-slate-800 dark:text-slate-100">
                      {isEn
                        ? 'Tap the missing letters to uncover today’s word:'
                        : 'Touchez les lettres manquantes pour révéler le mot du jour :'}
                    </p>
                    {letterMistakes > 0 && (
                      <p className="text-[11px] font-semibold text-center text-rose-600 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-2.5 py-1">
                        {isEn
                          ? `${letterMistakes} wrong letter${letterMistakes > 1 ? 's' : ''} (−${letterMistakes} pt)`
                          : `${letterMistakes} lettre${letterMistakes > 1 ? 's' : ''} incorrecte${letterMistakes > 1 ? 's' : ''} (−${letterMistakes} pt)`}
                      </p>
                    )}
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {missingLetterPool.map((letter) => {
                        const alreadyPicked = guessedLetters.includes(letter);
                        const isHit =
                          alreadyPicked &&
                          cleanNormalizedWord
                            .split('')
                            .some((ch, idx) => !revealedAnchorIndices.has(idx) && ch === letter);
                        return (
                          <button
                            key={letter}
                            type="button"
                            disabled={alreadyPicked}
                            onClick={() => handlePickMysteryLetter(letter)}
                            className={cn(
                              'w-9 h-9 rounded-xl font-headline font-black text-xs border transition-all cursor-pointer',
                              !alreadyPicked
                                ? 'bg-white/85 dark:bg-slate-800 border-slate-200 dark:border-white/15 hover:border-blue-500 text-slate-900 dark:text-white shadow-xs'
                                : isHit
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-500/10 border-rose-500/30 text-rose-500/60 line-through opacity-55'
                            )}
                          >
                            {letter}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : activeMode === 'guess_word_from_clue' ? (
                  <div className="space-y-2 pt-2 border-t border-slate-900/10 dark:border-white/10">
                    <p className="text-xs font-semibold text-center text-slate-800 dark:text-slate-100">
                      {isEn
                        ? 'Which word matches this definition and example?'
                        : 'Quel mot correspond à cette définition et cet exemple ?'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      {wordHuntChoices.map((w) => {
                        const isPicked = selectedWordGuess === w;
                        const isCorrect = w.trim().toLowerCase() === rareWord.word.trim().toLowerCase();
                        const answered = selectedWordGuess !== null;
                        return (
                          <button
                            key={w}
                            type="button"
                            onClick={() => handleWordGuessSelect(w)}
                            className={cn(
                              'w-full px-3 py-2.5 rounded-xl text-center text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer backdrop-blur-md',
                              !answered &&
                                'bg-white/75 dark:bg-white/[0.05] hover:bg-blue-500/10 border-slate-200/80 dark:border-white/15 hover:border-blue-500/40 text-slate-800 dark:text-slate-100 active:scale-[0.98]',
                              answered &&
                                isCorrect &&
                                'bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300',
                              answered &&
                                isPicked &&
                                !isCorrect &&
                                'bg-rose-500/15 border-rose-500/50 text-rose-700 dark:text-rose-300',
                              answered && !isPicked && !isCorrect && 'opacity-45'
                            )}
                          >
                            <span>{w}</span>
                            {answered && isCorrect && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                            {answered && isPicked && !isCorrect && (
                              <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : rareWord.nuanceQuestion ? (
                  <div className="space-y-2 pt-2 border-t border-slate-900/10 dark:border-white/10">
                    <p className="text-xs font-semibold text-center text-slate-800 dark:text-slate-100">
                      {rareWord.nuanceQuestion.prompt}
                    </p>
                    <div className="space-y-1.5">
                      {rareWord.nuanceQuestion.choices.map((choice, idx) => {
                        const isPicked = selectedNuance === idx;
                        const isCorrect = idx === rareWord.nuanceQuestion!.correctIndex;
                        const answered = selectedNuance !== null;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleNuanceSelect(idx)}
                            className={cn(
                              'w-full px-3.5 py-2.5 rounded-xl text-left text-xs font-medium border transition-all flex items-center justify-between gap-2 cursor-pointer backdrop-blur-md',
                              !answered &&
                                'bg-white/75 dark:bg-white/[0.05] hover:bg-blue-500/10 border-slate-200/80 dark:border-white/15 hover:border-blue-500/40 text-slate-800 dark:text-slate-100 active:scale-[0.98]',
                              answered &&
                                isCorrect &&
                                'bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300 font-bold',
                              answered &&
                                isPicked &&
                                !isCorrect &&
                                'bg-rose-500/15 border-rose-500/50 text-rose-700 dark:text-rose-300',
                              answered && !isPicked && !isCorrect && 'opacity-45'
                            )}
                          >
                            <span>{choice}</span>
                            {answered && isCorrect && (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                            {answered && isPicked && !isCorrect && (
                              <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="text-center pt-2">
                    <Button
                      type="button"
                      onClick={handleFlipDirect}
                      className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold text-xs gap-2"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Reveal definition' : 'Révéler le sens caché'}</span>
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          </motion.div>
        ) : (
          <motion.div
            key="card-back"
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -90, opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            <Card className="p-5 rounded-3xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl border border-white/80 dark:border-white/10 shadow-[0_8px_32px_rgba(37,99,235,0.08)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-900/10 dark:border-white/10 pb-2.5">
                <h3 className="text-xl font-headline font-black text-blue-700 dark:text-blue-300">
                  {rareWord.word}
                </h3>
                <Badge
                  variant="outline"
                  className="text-[10px] border-blue-500/30 text-blue-700 dark:text-blue-300"
                >
                  {rareWord.grammaticalType}
                </Badge>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20">
                <p className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-300 tracking-wider mb-1">
                  {isEn ? 'Definition' : 'Définition'}
                </p>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                  <WordRevealText text={rareWord.definition} wordDelayMs={38} />
                </p>
                {isEn && rareWord.meaningFR && (
                  <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 mt-1.5 pt-1.5 border-t border-blue-500/15">
                    FR : {rareWord.meaningFR}
                  </p>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/[0.07] dark:border-white/10">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1">
                  {isEn ? 'In context' : 'En situation'}
                </p>
                <p className="text-xs sm:text-sm italic font-serif text-slate-800 dark:text-slate-100 leading-relaxed">
                  « <WordRevealText text={rareWord.usageExample} wordDelayMs={34} /> »
                </p>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowEtymology((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline cursor-pointer"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>
                    {showEtymology
                      ? isEn
                        ? 'Hide details'
                        : 'Masquer l’étymologie'
                      : isEn
                      ? 'Etymology & edge'
                      : 'Étymologie & atout secret'}
                  </span>
                  <ChevronDown
                    className={cn('h-3 w-3 transition-transform', showEtymology && 'rotate-180')}
                  />
                </button>

                {showEtymology && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-2 p-2.5 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5"
                  >
                    {rareWord.etymology && (
                      <p className="flex items-start gap-1.5">
                        <Compass className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>{rareWord.etymology}</span>
                      </p>
                    )}
                    <p className="text-indigo-700 dark:text-indigo-300 flex items-start gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{rareWord.whyItsCool}</span>
                    </p>
                  </motion.div>
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
