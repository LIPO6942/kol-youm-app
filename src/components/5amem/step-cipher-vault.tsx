'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Lock, LockOpen, ShieldCheck, KeyRound, Sparkles, CheckCircle2 } from 'lucide-react';
import type { DailyCapsule, ExpressionLanguage } from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface VaultLock {
  id: string;
  labelFr: string;
  labelEn: string;
  prompt: string;
  options: string[];
  correctOption: string;
  explanation: string;
}

interface StepCipherVaultProps {
  capsule: DailyCapsule;
  skippedStepIds?: number[];
  bannerImageUrl?: string;
  language?: ExpressionLanguage;
  onSolved: (firstTry: boolean, mistakesCount: number) => void;
}

function normalizeCmp(raw?: string | null): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function compactText(raw?: string | null, maxLen = 88): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSp = cut.lastIndexOf(' ');
  return `${(lastSp > maxLen * 0.6 ? cut.slice(0, lastSp) : cut).trim()}…`;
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

export function buildVaultLocksForCapsule(params: {
  capsule: DailyCapsule;
  language: ExpressionLanguage;
  skippedStepIds?: number[];
}): VaultLock[] {
  const { capsule, language, skippedStepIds = [] } = params;
  const isEn = language === 'en';
  const skipped = new Set(skippedStepIds);
  const targetNorm = normalizeCmp(capsule.climax?.targetWord);
  const locks: VaultLock[] = [];
  const usedIds = new Set<string>();

  const isSafeOption = (opt: string) => {
    const clean = opt.trim();
    if (!clean) return false;
    const norm = normalizeCmp(clean);
    if (!norm) return false;
    if (targetNorm && targetNorm.length >= 4 && norm.includes(targetNorm)) return false;
    return true;
  };

  const pushLock = (lock: VaultLock) => {
    if (usedIds.has(lock.id)) return;
    const uniqueOpts: string[] = [];
    const seen = new Set<string>();
    for (const rawOpt of lock.options) {
      const opt = compactText(rawOpt, 76);
      const k = normalizeCmp(opt);
      if (!opt || !k || seen.has(k) || !isSafeOption(opt)) continue;
      seen.add(k);
      uniqueOpts.push(opt);
    }
    const cleanCorrect = compactText(lock.correctOption, 76);
    if (!cleanCorrect || !isSafeOption(cleanCorrect)) return;
    if (!seen.has(normalizeCmp(cleanCorrect))) return;
    if (uniqueOpts.length < 2) return;

    usedIds.add(lock.id);
    locks.push({
      ...lock,
      correctOption: cleanCorrect,
      options: deterministicShuffle(uniqueOpts.slice(0, 3), `${capsule.id}:${lock.id}:${language}`),
    });
  };

  const addRareWordLock = () => {
    const rw = capsule.rareWord;
    if (!rw?.word || !rw.definition) return;
    const distractors = Array.isArray(rw.distractorWords) && rw.distractorWords.length > 0
      ? rw.distractorWords
      : isEn
        ? ['Momentum', 'Paradox', 'Clarity']
        : ['Éloquence', 'Paradoxe', 'Sérénité'];
    pushLock({
      id: 'rare_word_code',
      labelFr: 'Verrou Lexique',
      labelEn: 'Lexicon Lock',
      prompt: isEn
        ? `Which word matches: "${compactText(rw.definition, 96)}"?`
        : `Quel mot correspond exactement à : « ${compactText(rw.definition, 96)} » ?`,
      options: [rw.word, ...distractors.slice(0, 2)],
      correctOption: rw.word,
      explanation: isEn
        ? `${rw.word}: ${compactText(rw.definition, 100)}`
        : `${rw.word} : ${compactText(rw.definition, 100)}`,
    });
  };

  const addRareNuanceLock = () => {
    const nq = capsule.rareWord?.nuanceQuestion;
    if (!nq?.prompt || !Array.isArray(nq.choices) || nq.choices.length < 2) return;
    const right = nq.choices[nq.correctIndex];
    if (!right) return;
    pushLock({
      id: 'rare_nuance_code',
      labelFr: 'Verrou Nuance',
      labelEn: 'Nuance Lock',
      prompt: compactText(nq.prompt, 100),
      options: nq.choices,
      correctOption: right,
      explanation: `${capsule.rareWord.word} — ${compactText(capsule.rareWord.definition, 90)}`,
    });
  };

  const addBrainGymLock = () => {
    const bg = capsule.brainGym;
    if (!bg || bg.mechanic === 'order' || !Array.isArray(bg.options) || bg.options.length < 2) return;
    const right = bg.options[bg.correctIndex];
    if (!right) return;
    const wrongs = bg.options.filter((_, i) => i !== bg.correctIndex).slice(0, 2);
    pushLock({
      id: 'brain_code',
      labelFr: 'Verrou Logique',
      labelEn: 'Logic Lock',
      prompt: compactText(bg.prompt, 110),
      options: [right, ...wrongs],
      correctOption: right,
      explanation: compactText(bg.explanation, 110),
    });
  };

  const addFlashQuizLock = () => {
    const fq = capsule.flashQuiz;
    if (!fq?.question || !Array.isArray(fq.options) || fq.options.length < 2) return;
    const right = fq.options[fq.correctIndex];
    if (!right) return;
    const wrongs = fq.options.filter((_, i) => i !== fq.correctIndex).slice(0, 2);
    pushLock({
      id: 'quiz_code',
      labelFr: 'Verrou Enquête',
      labelEn: 'Case Lock',
      prompt: compactText(fq.question, 110),
      options: [right, ...wrongs],
      correctOption: right,
      explanation: compactText(fq.explanation, 110),
    });
  };

  const addCaptionLock = () => {
    const caption = capsule.climax?.imageCaption?.trim();
    const title = capsule.climax?.storyTitle?.trim();
    if (!caption || !title || caption.length < 4) return;
    const decoys = isEn
      ? ['Reykjavík, 1882', 'Kyoto, 1964', 'Lisbon, 1927', 'Lima, 1953']
      : ['Reykjavík, 1882', 'Kyoto, 1964', 'Lisbonne, 1927', 'Lima, 1953'];
    const filteredDecoys = decoys.filter((d) => normalizeCmp(d) !== normalizeCmp(caption));
    pushLock({
      id: 'archive_stamp',
      labelFr: 'Verrou Archive',
      labelEn: 'Archive Lock',
      prompt: isEn
        ? `Which place & era anchor the story "${compactText(title, 54)}"?`
        : `Quel repère lieu/époque correspond au dossier « ${compactText(title, 54)} » ?`,
      options: [caption, ...filteredDecoys.slice(0, 2)],
      correctOption: caption,
      explanation: isEn ? `Archive stamp: ${caption}.` : `Tampon d’archive : ${caption}.`,
    });
  };

  const addExpressionCategoryLock = () => {
    if (capsule.expressionReview) return;
    const exp = capsule.expression;
    const meaning = isEn ? exp?.meaningEN || exp?.meaningFR : exp?.meaningFR;
    const distractors = Array.isArray(exp?.meaningDistractors) ? exp.meaningDistractors : [];
    if (!exp?.expression || !meaning) return;
    const backup = isEn
      ? ['Refusing to speak to anyone for a whole week.', 'Winning a prize purely by luck without effort.']
      : ['Refuser de parler à son entourage pendant une semaine.', 'Gagner un pari par pur hasard sans réfléchir.'];
    pushLock({
      id: 'expr_meaning_code',
      labelFr: 'Verrou Expression',
      labelEn: 'Idiom Lock',
      prompt: isEn
        ? `Confirm the true meaning of "${exp.expression}":`
        : `Validez le vrai sens de « ${exp.expression} » :`,
      options: [meaning, ...(distractors.length >= 2 ? distractors.slice(0, 2) : backup)],
      correctOption: meaning,
      explanation: `${exp.expression} : ${compactText(meaning, 95)}`,
    });
  };

  const addWordTypeLock = () => {
    const rw = capsule.rareWord;
    if (!rw?.word || !rw.grammaticalType) return;
    let g = rw.grammaticalType.trim();
    const isVerb = /verb/i.test(g);
    const isAdj = /adj/i.test(g);
    const isAdv = /adv/i.test(g);
    // Normalise les libellés si une capsule en cache contenait la nature grammaticale dans l'autre langue
    if (isEn) {
      if (/^nom\b/i.test(g)) g = 'noun';
      else if (/^verbe\b/i.test(g)) g = 'verb';
      else if (/^adjectif\b/i.test(g)) g = 'adjective';
      else if (/^adverbe\b/i.test(g)) g = 'adverb';
    } else {
      if (/^noun\b/i.test(g)) g = 'nom commun';
      else if (/^verb\b/i.test(g)) g = 'verbe';
      else if (/^adjective\b/i.test(g)) g = 'adjectif';
      else if (/^adverb\b/i.test(g)) g = 'adverbe';
    }
    const decoys = isEn
      ? isVerb
        ? ['noun', 'adjective']
        : isAdj
          ? ['verb', 'noun']
          : isAdv
            ? ['noun', 'verb']
            : ['verb', 'adverb']
      : isVerb
        ? ['nom commun', 'adjectif']
        : isAdj
          ? ['verbe', 'nom commun']
          : isAdv
            ? ['nom commun', 'verbe']
            : ['verbe', 'adverbe'];
    pushLock({
      id: 'word_grammar_code',
      labelFr: 'Verrou Nature',
      labelEn: 'Grammar Lock',
      prompt: isEn
        ? `What grammatical role does "${rw.word}" play?`
        : `Quelle est la nature grammaticale du mot « ${rw.word} » ?`,
      options: [g, ...decoys],
      correctOption: g,
      explanation: isEn ? `"${rw.word}" is a ${g}.` : `« ${rw.word} » : ${g}.`,
    });
  };

  const addYearEraLock = () => {
    const source = `${capsule.climax?.imageCaption || ''} ${capsule.climax?.storyContext || ''}`;
    const yearMatch = source.match(/\b(1[4-9]\d{2}|20[0-2]\d)\b/);
    const title = capsule.climax?.storyTitle?.trim();
    if (!yearMatch || !title) return;
    const realYear = parseInt(yearMatch[1], 10);
    const candidates = [realYear - 17, realYear + 14, realYear - 31].filter(
      (y) => y >= 1400 && y <= new Date().getFullYear() && y !== realYear
    );
    if (candidates.length < 2) return;
    pushLock({
      id: 'story_year_lock',
      labelFr: 'Verrou Époque',
      labelEn: 'Era Lock',
      prompt: isEn
        ? `Which year belongs to the case "${compactText(title, 52)}"?`
        : `Quelle année correspond au dossier « ${compactText(title, 52)} » ?`,
      options: [String(realYear), String(candidates[0]), String(candidates[1])],
      correctOption: String(realYear),
      explanation: isEn ? `Recorded year: ${realYear}.` : `Année repère : ${realYear}.`,
    });
  };

  const addStoryThemeLock = () => {
    const tagline = capsule.tagline?.trim();
    const title = capsule.climax?.storyTitle?.trim();
    if (!tagline || !title || tagline.length < 8) return;
    const decoys = isEn
      ? ['A forgotten recipe invented for royal winter banquets.', 'Two rival sailors racing silently across a frozen canal.']
      : ['Une recette oubliée conçue pour les banquets d’hiver.', 'Deux marins rivaux traversant un canal gelé en silence.'];
    pushLock({
      id: 'story_tagline_lock',
      labelFr: 'Verrou Fil Rouge',
      labelEn: 'Thread Lock',
      prompt: isEn
        ? `Which headline echoes the story "${compactText(title, 48)}"?`
        : `Quelle accroche résume le fil rouge de « ${compactText(title, 48)} » ?`,
      options: [tagline, ...decoys],
      correctOption: tagline,
      explanation: isEn ? `Thread clue: "${compactText(tagline, 80)}"` : `Fil rouge : « ${compactText(tagline, 80)} »`,
    });
  };

  // 1. Priorité aux étapes NON tirées dans la session pour maximiser la nouveauté
  if (skipped.has(2)) addRareNuanceLock();
  if (skipped.has(3)) addBrainGymLock();
  if (skipped.has(4)) addFlashQuizLock();

  // 2. Compléter avec les verrous complémentaires propres à la capsule (0 token IA supplémentaire)
  if (locks.length < 3) addCaptionLock();
  if (locks.length < 3) addWordTypeLock();
  if (locks.length < 3) addRareWordLock();
  if (locks.length < 3) addExpressionCategoryLock();
  if (locks.length < 3) addBrainGymLock();
  if (locks.length < 3) addFlashQuizLock();
  if (locks.length < 3) addRareNuanceLock();
  if (locks.length < 3) addYearEraLock();
  if (locks.length < 3) addStoryThemeLock();

  return locks.slice(0, 3);
}

export default function StepCipherVault({
  capsule,
  skippedStepIds = [],
  bannerImageUrl = '/images/5amem/step-clockwork-mind.jpg',
  language = 'fr',
  onSolved,
}: StepCipherVaultProps) {
  const isEn = language === 'en';
  const [bannerSrc, setBannerSrc] = useState(
    bannerImageUrl || '/images/5amem/step-clockwork-mind.jpg'
  );

  const locks = useMemo(
    () => buildVaultLocksForCapsule({ capsule, language, skippedStepIds }),
    [capsule, language, skippedStepIds]
  );

  const [currentLockIdx, setCurrentLockIdx] = useState(0);
  const [wrongChoices, setWrongChoices] = useState<string[]>([]);
  const [mistakesCount, setMistakesCount] = useState(0);
  const [crackedSummaries, setCrackedSummaries] = useState<Array<{ label: string; text: string }>>([]);
  const [vaultOpened, setVaultOpened] = useState(false);
  const [shakeVault, setShakeVault] = useState(false);
  const mistakesRef = React.useRef(0);

  const activeLock = locks[currentLockIdx];

  const handlePickOption = (opt: string) => {
    if (!activeLock || vaultOpened || wrongChoices.includes(opt)) return;

    if (opt === activeLock.correctOption) {
      soundFX.playSuccess();
      const nextSummaries = [
        ...crackedSummaries,
        {
          label: isEn ? activeLock.labelEn : activeLock.labelFr,
          text: activeLock.explanation,
        },
      ];
      setCrackedSummaries(nextSummaries);
      setWrongChoices([]);

      if (currentLockIdx + 1 >= locks.length) {
        setVaultOpened(true);
        onSolved(mistakesRef.current === 0, mistakesRef.current);
      } else {
        setCurrentLockIdx((i) => i + 1);
      }
    } else {
      soundFX.playError();
      mistakesRef.current += 1;
      setMistakesCount(mistakesRef.current);
      setWrongChoices((prev) => [...prev, opt]);
      setShakeVault(true);
      window.setTimeout(() => setShakeVault(false), 380);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-cyan-500/12 text-cyan-800 dark:text-cyan-300 border-cyan-500/30 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <KeyRound className="h-3 w-3" />
          <span>{isEn ? 'Clue Vault • Crack 3 Locks' : 'Coffre à Indices • 3 verrous'}</span>
        </Badge>

        {/* 3 voyants cylindres de serrure */}
        <div className="flex items-center gap-1.5">
          {locks.map((lk, idx) => {
            const cracked = vaultOpened || idx < currentLockIdx;
            const current = !vaultOpened && idx === currentLockIdx;
            return (
              <motion.span
                key={lk.id}
                animate={cracked ? { scale: [1, 1.25, 1] } : current ? { scale: 1.08 } : { scale: 1 }}
                transition={{ duration: 0.25 }}
                className={cn(
                  'w-6 h-6 rounded-full flex items-center justify-center border transition-colors',
                  cracked
                    ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-600 dark:text-emerald-300'
                    : current
                      ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-700 dark:text-cyan-200 shadow-xs'
                      : 'bg-slate-200/60 dark:bg-white/10 border-slate-300/70 dark:border-white/15 text-slate-400'
                )}
              >
                {cracked ? <LockOpen className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              </motion.span>
            );
          })}
        </div>
      </div>

      <motion.div
        animate={shakeVault ? { x: [0, -7, 7, -4, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.34 }}
      >
        <Card className="rounded-3xl border border-white/80 dark:border-white/15 bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl shadow-[0_10px_34px_rgba(6,182,212,0.12)] overflow-hidden">
          <div className="relative h-16 w-full overflow-hidden">
            <img
              src={bannerSrc}
              alt={isEn ? 'Clue Vault' : 'Coffre à Indices'}
              onError={() => setBannerSrc('/images/5amem/step-clockwork-mind.jpg')}
              className="w-full h-full object-cover object-center opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/35 to-transparent dark:from-slate-900/95 dark:via-slate-900/35" />
            <p className="absolute bottom-1.5 left-4 right-4 text-[10px] font-black uppercase tracking-wider text-cyan-800 dark:text-cyan-200 truncate">
              {vaultOpened
                ? isEn
                  ? 'Vault unlocked!'
                  : 'Coffre déverrouillé !'
                : `${isEn ? 'Lock' : 'Verrou'} ${currentLockIdx + 1} / ${locks.length} • ${isEn ? activeLock?.labelEn : activeLock?.labelFr}`}
            </p>
          </div>

          <div className="p-4 sm:p-5 space-y-3.5">
            {!vaultOpened && activeLock ? (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeLock.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                    {activeLock.prompt}
                  </p>

                  {wrongChoices.length > 0 && (
                    <p className="text-[11px] font-semibold text-center text-rose-600 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-2.5 py-1">
                      {isEn
                        ? 'That tumbler didn’t click — try another code!'
                        : 'Ce code ne déclenche pas la serrure — tentez une autre piste !'}
                    </p>
                  )}

                  <div className="space-y-2">
                    {activeLock.options.map((opt, idx) => {
                      const isWrong = wrongChoices.includes(opt);
                      return (
                        <motion.button
                          key={opt}
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          disabled={isWrong}
                          onClick={() => handlePickOption(opt)}
                          className={cn(
                            'w-full px-3.5 py-2.5 rounded-2xl border text-left text-xs font-semibold flex items-center gap-2.5 transition-all',
                            isWrong
                              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600/60 dark:text-rose-400/60 line-through cursor-not-allowed'
                              : 'bg-white/85 dark:bg-white/[0.06] hover:bg-cyan-500/15 border-slate-200/80 dark:border-white/15 hover:border-cyan-500/55 text-slate-900 dark:text-slate-100 cursor-pointer shadow-xs'
                          )}
                        >
                          <span className="w-6 h-6 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-800 dark:text-cyan-200 font-mono font-black text-[11px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="leading-snug">{opt}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              </AnimatePresence>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-3"
              >
                <div className="text-center space-y-1">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 to-emerald-500 flex items-center justify-center mx-auto shadow-md shadow-emerald-500/20">
                    <ShieldCheck className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="text-base font-headline font-black text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-emerald-500" />
                    <span>{isEn ? 'All 3 Locks Cracked!' : 'Les 3 verrous ont cédé !'}</span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {mistakesCount === 0
                      ? isEn
                        ? 'Master safecracker — first-try sweep!'
                        : 'Coffre ouvert d’un trait, zéro fausse note !'
                      : isEn
                        ? 'Vault wide open — clue dossier secured.'
                        : 'Coffre ouvert — indices sécurisés.'}
                  </p>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-900/10 dark:border-white/10">
                  {crackedSummaries.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl p-2.5 border border-emerald-500/25 bg-emerald-500/[0.07] text-[11px] leading-snug flex items-start gap-2"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="font-bold text-emerald-800 dark:text-emerald-200">
                          {item.label} :{' '}
                        </span>
                        <span className="text-slate-700 dark:text-slate-200">{item.text}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
