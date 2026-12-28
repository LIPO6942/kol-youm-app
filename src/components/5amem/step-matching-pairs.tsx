'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Link2, CheckCircle2, Sparkles } from 'lucide-react';
import type { DailyCapsule, ExpressionLanguage } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface MatchPairItem {
  id: string;
  leftText: string;
  rightText: string;
  tagFr: string;
  tagEn: string;
}

interface StepMatchingPairsProps {
  capsule: DailyCapsule;
  skippedStepIds?: number[];
  priorStepIds?: number[];
  bannerImageUrl?: string;
  language?: ExpressionLanguage;
  onSolved: (firstTry: boolean, mistakesCount: number) => void;
}

function compactText(raw?: string | null, maxLen = 74): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const copy = [...items];
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Détermine si le jeu d'associations peut réutiliser une étape sans jamais spoiler une étape future.
 */
export function buildMatchingPairsForCapsule(params: {
  capsule: DailyCapsule;
  language: ExpressionLanguage;
  skippedStepIds?: number[];
  priorStepIds?: number[];
}): MatchPairItem[] {
  const { capsule, language, skippedStepIds = [], priorStepIds = [] } = params;
  const isEn = language === 'en';
  const skipped = new Set(skippedStepIds);
  const prior = new Set(priorStepIds);
  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();

  const pushPair = (item: MatchPairItem) => {
    const lk = item.leftText.toLowerCase().trim();
    const rk = item.rightText.toLowerCase().trim();
    if (!lk || !rk || lk === rk || usedLeft.has(lk) || usedRight.has(rk)) return;
    usedLeft.add(lk);
    usedRight.add(rk);
    pairs.push(item);
  };

  const addExpressionPair = () => {
    if (capsule.expressionReview) return;
    const expr = compactText(capsule.expression?.expression, 48);
    const meaning = compactText(
      isEn
        ? capsule.expression?.meaningEN || capsule.expression?.meaningFR
        : capsule.expression?.meaningFR,
      74
    );
    if (expr && meaning) {
      pushPair({
        id: 'expr',
        leftText: expr,
        rightText: meaning,
        tagFr: 'Expression',
        tagEn: 'Idiom',
      });
    }
  };

  const addRareWordPair = () => {
    const w = compactText(capsule.rareWord?.word, 36);
    const def = compactText(capsule.rareWord?.definition, 74);
    if (w && def) {
      pushPair({
        id: 'rare',
        leftText: w,
        rightText: def,
        tagFr: 'Mot',
        tagEn: 'Word',
      });
    }
  };

  const addBrainGymPair = () => {
    const bg = capsule.brainGym;
    if (!bg || bg.mechanic === 'order' || !Array.isArray(bg.options)) return;
    const ans = compactText(bg.options[bg.correctIndex], 68);
    const promptShort = compactText(bg.title || bg.prompt, 48);
    if (ans && promptShort) {
      pushPair({
        id: 'brain',
        leftText: promptShort,
        rightText: ans,
        tagFr: 'Énigme',
        tagEn: 'Puzzle',
      });
    }
  };

  const addFlashQuizPair = () => {
    const card = capsule.flashQuiz?.swipeCards?.[0];
    if (card?.statement && card.feedback) {
      pushPair({
        id: 'quiz',
        leftText: compactText(card.statement, 58),
        rightText: compactText(card.feedback, 74),
        tagFr: 'Fait clé',
        tagEn: 'Key fact',
      });
    }
  };

  const addRecallPairs = () => {
    const wr = capsule.wordRecall;
    if (!wr) return;
    if (wr.segments && wr.segments.length > 0) {
      for (const seg of wr.segments) {
        if (pairs.length >= 4) break;
        const w = compactText(seg.expectedWord, 36);
        const def = compactText(seg.definition, 72);
        if (w && def) {
          pushPair({
            id: `wr_${seg.blankIndex}`,
            leftText: w,
            rightText: def,
            tagFr: 'Acquis',
            tagEn: 'Learned',
          });
        }
      }
    } else if (wr.focusWord && wr.focusDefinition) {
      pushPair({
        id: 'wr_focus',
        leftText: compactText(wr.focusWord, 36),
        rightText: compactText(wr.focusDefinition, 72),
        tagFr: 'Acquis',
        tagEn: 'Learned',
      });
    }
  };

  const addReviewPairs = () => {
    const rev = capsule.expressionReview;
    if (!rev || !Array.isArray(rev.segments)) return;
    for (const seg of rev.segments.slice(0, 2)) {
      if (pairs.length >= 4) break;
      const p = compactText(seg.expectedPhrase, 44);
      const m = compactText(seg.meaning, 70);
      if (p && m) {
        pushPair({
          id: `rev_${seg.blankIndex}`,
          leftText: p,
          rightText: m,
          tagFr: 'Acquis',
          tagEn: 'Learned',
        });
      }
    }
  };

  // 1. Priorité absolue aux étapes NON retenues dans cette session (0 doublon, 0 spoiler)
  if (skipped.has(1)) addExpressionPair();
  if (skipped.has(2)) addRareWordPair();
  if (skipped.has(6)) addRecallPairs();
  if (skipped.has(3)) addBrainGymPair();
  if (skipped.has(4)) addFlashQuizPair();

  // 2. Compléter jusqu'à 3–4 paires avec les étapes DÉJÀ jouées avant ce jeu
  if (pairs.length < 4 && prior.has(1)) {
    if (capsule.expressionReview) addReviewPairs();
    else addExpressionPair();
  }
  if (pairs.length < 4 && prior.has(2)) addRareWordPair();
  if (pairs.length < 4 && prior.has(6)) addRecallPairs();
  if (pairs.length < 4 && prior.has(3)) addBrainGymPair();
  if (pairs.length < 4 && prior.has(4)) addFlashQuizPair();

  // 3. Complément sûr sur les métadonnées culturelles du récit (sans jamais révéler targetWord)
  if (pairs.length < 3) {
    const title = compactText(capsule.climax?.storyTitle, 44);
    const caption = compactText(capsule.climax?.imageCaption, 68);
    if (title && caption) {
      pushPair({
        id: 'story_meta',
        leftText: title,
        rightText: caption,
        tagFr: 'Repère',
        tagEn: 'Archive',
      });
    }
  }
  if (pairs.length < 3 && capsule.rareWord?.word && capsule.rareWord?.etymology) {
    pushPair({
      id: 'rare_ety',
      leftText: `${compactText(capsule.rareWord.word, 28)} (${isEn ? 'origin' : 'origine'})`,
      rightText: compactText(capsule.rareWord.etymology, 74),
      tagFr: 'Origine',
      tagEn: 'Origin',
    });
  }
  if (pairs.length < 3 && capsule.expression?.expression && capsule.expression?.howToUse?.tip) {
    pushPair({
      id: 'expr_tip',
      leftText: `${compactText(capsule.expression.expression, 30)}`,
      rightText: compactText(capsule.expression.howToUse.tip, 74),
      tagFr: 'Astuce',
      tagEn: 'Tip',
    });
  }
  if (pairs.length < 3 && capsule.brainGym?.prompt && capsule.brainGym?.explanation) {
    pushPair({
      id: 'bg_exp',
      leftText: compactText(capsule.brainGym.title || capsule.theme, 44),
      rightText: compactText(capsule.brainGym.explanation, 74),
      tagFr: 'Clé',
      tagEn: 'Key',
    });
  }
  // Ultime filet de sécurité pour atteindre au moins 2 paires valides
  if (pairs.length < 2) {
    addExpressionPair();
    addRareWordPair();
    addFlashQuizPair();
  }

  return pairs.slice(0, 4);
}

export default function StepMatchingPairs({
  capsule,
  skippedStepIds = [],
  priorStepIds = [],
  bannerImageUrl = '/images/5amem/step-curiosity-desk.jpg',
  language = 'fr',
  onSolved,
}: StepMatchingPairsProps) {
  const isEn = language === 'en';
  const [bannerSrc, setBannerSrc] = useState(
    bannerImageUrl || '/images/5amem/step-curiosity-desk.jpg'
  );

  const pairs = useMemo(
    () =>
      buildMatchingPairsForCapsule({
        capsule,
        language,
        skippedStepIds,
        priorStepIds,
      }),
    [capsule, language, skippedStepIds, priorStepIds]
  );

  const shuffledLeft = useMemo(
    () => deterministicShuffle(pairs, `${capsule.id}:left:${language}`),
    [pairs, capsule.id, language]
  );
  const shuffledRight = useMemo(() => {
    const base = deterministicShuffle(pairs, `${capsule.id}:right:${language}`);
    // Éviter que toutes les paires tombent déjà exactement en face
    if (base.length >= 2 && base.every((item, i) => item.id === shuffledLeft[i]?.id)) {
      return [...base.slice(1), base[0]];
    }
    return base;
  }, [pairs, shuffledLeft, capsule.id, language]);

  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPairKey, setWrongPairKey] = useState<string | null>(null);
  const [mistakesCount, setMistakesCount] = useState(0);
  const [completed, setCompleted] = useState(false);

  const matchedSet = useMemo(() => new Set(matchedIds), [matchedIds]);

  const handleSelectLeft = (id: string) => {
    if (matchedSet.has(id) || completed) return;
    soundFX.playTileClick();
    setSelectedLeftId((prev) => (prev === id ? null : id));
    setWrongPairKey(null);
  };

  const handleSelectRight = (rightId: string) => {
    if (!selectedLeftId || matchedSet.has(rightId) || completed) return;

    if (selectedLeftId === rightId) {
      soundFX.playSuccess();
      const nextMatched = [...matchedIds, rightId];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setWrongPairKey(null);
      if (nextMatched.length >= pairs.length) {
        setCompleted(true);
        onSolved(mistakesCount === 0, mistakesCount);
      }
    } else {
      soundFX.playError();
      setMistakesCount((c) => c + 1);
      setWrongPairKey(`${selectedLeftId}::${rightId}`);
      window.setTimeout(() => {
        setWrongPairKey(null);
      }, 650);
    }
  };

  const isWrongLeft = (id: string) => Boolean(wrongPairKey?.startsWith(`${id}::`));
  const isWrongRight = (id: string) => Boolean(wrongPairKey?.endsWith(`::${id}`));

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/25 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <Link2 className="h-3 w-3" />
          <span>{isEn ? 'Quick Match • Link the Pairs' : 'Associations Express • Reliez les paires'}</span>
        </Badge>
        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
          {matchedIds.length} / {pairs.length}
        </span>
      </div>

      <Card className="rounded-3xl border border-white/80 dark:border-white/15 bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl shadow-[0_8px_32px_rgba(6,182,212,0.1)] overflow-hidden">
        <div className="relative h-16 w-full overflow-hidden">
          <img
            src={bannerSrc}
            alt={isEn ? 'Quick Match game' : 'Jeu Associations Express'}
            onError={() => setBannerSrc('/images/5amem/step-curiosity-desk.jpg')}
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent dark:from-slate-900/95 dark:via-slate-900/30" />
          <p className="absolute bottom-1.5 left-4 right-4 text-[10px] font-semibold text-cyan-800 dark:text-cyan-200 truncate">
            {isEn
              ? 'Tap one card on the left, then its exact match on the right.'
              : 'Touchez une carte à gauche, puis sa correspondance à droite.'}
          </p>
        </div>

        <div className="p-3.5 sm:p-4 space-y-3">
          {!completed ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                <div className="space-y-2 min-w-0">
                  {shuffledLeft.map((item) => {
                    const isMatched = matchedSet.has(item.id);
                    const isSelected = selectedLeftId === item.id;
                    const isWrong = isWrongLeft(item.id);
                    return (
                      <motion.button
                        key={`L_${item.id}`}
                        type="button"
                        disabled={isMatched}
                        onClick={() => handleSelectLeft(item.id)}
                        animate={isWrong ? { x: [0, -5, 5, -3, 0] } : { x: 0 }}
                        transition={{ duration: 0.28 }}
                        className={cn(
                          'w-full min-h-[64px] p-2.5 rounded-2xl border text-left transition-all flex flex-col justify-center gap-1 break-words',
                          isMatched
                            ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-900 dark:text-emerald-100 opacity-85 cursor-default'
                            : isWrong
                              ? 'bg-rose-500/12 border-rose-500/50 text-rose-900 dark:text-rose-100'
                              : isSelected
                                ? 'bg-cyan-500/18 border-cyan-500 ring-2 ring-cyan-500/35 text-slate-900 dark:text-white shadow-sm cursor-pointer'
                                : 'bg-white/80 dark:bg-white/[0.06] border-slate-200/80 dark:border-white/15 hover:border-cyan-400/70 text-slate-900 dark:text-slate-100 cursor-pointer'
                        )}
                      >
                        <span className="text-[9px] font-black uppercase tracking-wider text-cyan-700 dark:text-cyan-300 flex items-center gap-1">
                          {isMatched && <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                          <span>{isEn ? item.tagEn : item.tagFr}</span>
                        </span>
                        <span className="text-[11px] sm:text-xs font-bold leading-snug">
                          {item.leftText}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="space-y-2 min-w-0">
                  {shuffledRight.map((item) => {
                    const isMatched = matchedSet.has(item.id);
                    const isWrong = isWrongRight(item.id);
                    const canPick = Boolean(selectedLeftId) && !isMatched;
                    return (
                      <motion.button
                        key={`R_${item.id}`}
                        type="button"
                        disabled={isMatched || !selectedLeftId}
                        onClick={() => handleSelectRight(item.id)}
                        animate={isWrong ? { x: [0, 5, -5, 3, 0] } : { x: 0 }}
                        transition={{ duration: 0.28 }}
                        className={cn(
                          'w-full min-h-[64px] p-2.5 rounded-2xl border text-left transition-all flex items-center break-words',
                          isMatched
                            ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-900 dark:text-emerald-100 opacity-85 cursor-default'
                            : isWrong
                              ? 'bg-rose-500/12 border-rose-500/50 text-rose-900 dark:text-rose-100'
                              : canPick
                                ? 'bg-white/90 dark:bg-white/[0.08] border-cyan-400/55 hover:bg-cyan-500/12 text-slate-800 dark:text-slate-100 cursor-pointer'
                                : 'bg-white/60 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300 cursor-default'
                        )}
                      >
                        <span className="text-[10.5px] sm:text-[11px] font-medium leading-snug">
                          {item.rightText}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {wrongPairKey && (
                <p className="text-center text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                  {isEn
                    ? 'Not quite the right pair — try another clue!'
                    : 'Pas la bonne paire — essayez une autre piste !'}
                </p>
              )}
            </>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-3"
            >
              <div className="text-center space-y-1">
                <Sparkles className="h-6 w-6 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <h3 className="text-base font-headline font-black text-slate-900 dark:text-white">
                  {isEn ? 'All Pairs Connected!' : 'Toutes les paires sont reliées !'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {mistakesCount === 0
                    ? isEn
                      ? 'Clean sweep — sharp memory!'
                      : 'Sans fausse note — mémoire affûtée !'
                    : isEn
                      ? 'Every link is now locked in.'
                      : 'Chaque association est maintenant ancrée.'}
                </p>
              </div>
              <div className="space-y-1.5 pt-1 border-t border-slate-900/10 dark:border-white/10">
                {pairs.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl p-2.5 border border-emerald-500/25 bg-emerald-500/[0.07] text-[11px] leading-snug flex flex-col gap-0.5"
                  >
                    <span className="font-bold text-slate-900 dark:text-white">{p.leftText}</span>
                    <span className="text-slate-600 dark:text-slate-300">→ {p.rightText}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      </Card>
    </div>
  );
}
