'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ArrowLeftRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Globe,
  History,
  Landmark,
  Lightbulb,
  Lock,
  Rocket,
  Sparkles,
} from 'lucide-react';
import type {
  DailyCapsule,
  DailyTimelineSwap,
  ExpressionLanguage,
  TimelineSwapCard,
  TimelineSwapIcon,
} from '@/lib/5amem/capsule-types';
import { soundFX } from '@/lib/5amem/sound-fx';
import { cn } from '@/lib/utils';

interface StepTimelineSwapProps {
  capsule: DailyCapsule;
  bannerImageUrl?: string;
  language?: ExpressionLanguage;
  onSolved: (firstTry: boolean, mistakesCount: number, hintsCount: number) => void;
}

const STAGE_META: Array<{
  labelFr: string;
  labelEn: string;
  accent: string;
}> = [
  {
    labelFr: 'Origine',
    labelEn: 'Origin',
    accent: 'from-amber-500/25 via-orange-500/10 to-slate-900/65',
  },
  {
    labelFr: 'Étape',
    labelEn: 'Step',
    accent: 'from-sky-500/25 via-blue-500/10 to-slate-900/65',
  },
  {
    labelFr: 'Tournant',
    labelEn: 'Twist',
    accent: 'from-fuchsia-500/25 via-violet-500/10 to-slate-900/65',
  },
  {
    labelFr: 'Héritage',
    labelEn: 'Legacy',
    accent: 'from-emerald-500/25 via-teal-500/10 to-slate-900/65',
  },
];

// Pool de visuels éditoriaux réellement distincts pour qu'aucune carte ne répète la même photo filtrée
const ICON_ARTWORK_MAP: Record<TimelineSwapIcon, string[]> = {
  compass: ['/images/5amem/hero-atlas-night.jpg', '/images/5amem/hero-medina-horizon.jpg'],
  globe: ['/images/5amem/hero-medina-horizon.jpg', '/images/5amem/step-world-mosaic.jpg'],
  book: ['/images/5amem/hero-library-mystery.jpg', '/images/5amem/step-curiosity-desk.jpg'],
  landmark: ['/images/5amem/hero-medina-horizon.jpg', '/images/5amem/hero-library-mystery.jpg'],
  lightbulb: ['/images/5amem/step-curiosity-desk.jpg', '/images/5amem/step-clockwork-mind.jpg'],
  clock: ['/images/5amem/step-clockwork-mind.jpg', '/images/5amem/step3-braingym.jpg'],
  flame: ['/images/5amem/step3-braingym.jpg', '/images/5amem/step1-expression.jpg'],
  sparkles: ['/images/5amem/step2-rareword.jpg', '/images/5amem/step-world-mosaic.jpg'],
  award: ['/images/5amem/step-world-mosaic.jpg', '/images/5amem/capsule-hero.jpg'],
  rocket: ['/images/5amem/step4-swipe.jpg', '/images/5amem/hero-atlas-night.jpg'],
};

const CURATED_TIMELINE_POOL = [
  '/images/5amem/hero-atlas-night.jpg',
  '/images/5amem/hero-library-mystery.jpg',
  '/images/5amem/step-clockwork-mind.jpg',
  '/images/5amem/step-curiosity-desk.jpg',
  '/images/5amem/hero-medina-horizon.jpg',
  '/images/5amem/step-world-mosaic.jpg',
  '/images/5amem/step1-expression.jpg',
  '/images/5amem/step2-rareword.jpg',
  '/images/5amem/step3-braingym.jpg',
  '/images/5amem/step4-swipe.jpg',
];

function selectDistinctCardImages(
  cards: TimelineSwapCard[],
  primaryArchiveUrl: string,
  seedStr: string
): string[] {
  const used = new Set<string>();
  const rng = makeRng(seedStr);
  const startOffset = Math.floor(rng() * CURATED_TIMELINE_POOL.length);
  const result: string[] = [];

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    // La vraie photo d'archive est réservée à UNE seule carte (trueOrder === 0) si distincte
    if (card.trueOrder === 0 && primaryArchiveUrl && !used.has(primaryArchiveUrl)) {
      used.add(primaryArchiveUrl);
      result.push(primaryArchiveUrl);
      continue;
    }

    const iconPrefs = ICON_ARTWORK_MAP[card.stageIcon || 'compass'] || [];
    let picked = iconPrefs.find((url) => !used.has(url));
    if (!picked) {
      for (let off = 0; off < CURATED_TIMELINE_POOL.length; off++) {
        const cand = CURATED_TIMELINE_POOL[(startOffset + off + i * 2) % CURATED_TIMELINE_POOL.length];
        if (!used.has(cand)) {
          picked = cand;
          break;
        }
      }
    }
    const finalImg = picked || CURATED_TIMELINE_POOL[i % CURATED_TIMELINE_POOL.length];
    used.add(finalImg);
    result.push(finalImg);
  }

  return result;
}

const ICON_MAP: Record<TimelineSwapIcon, React.ComponentType<{ className?: string }>> = {
  compass: Compass,
  sparkles: Sparkles,
  book: BookOpen,
  landmark: Landmark,
  flame: Flame,
  clock: Clock,
  award: Award,
  globe: Globe,
  lightbulb: Lightbulb,
  rocket: Rocket,
};

const DEFAULT_ICONS: TimelineSwapIcon[] = ['compass', 'lightbulb', 'flame', 'award'];

function maskTargetWord(raw?: string | null, targetWord?: string | null): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const target = String(targetWord || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '');
  if (target.length < 4) return clean;
  return clean.replace(new RegExp(`\\b${target}\\b`, 'gi'), '•••');
}

function compactText(raw?: string | null, maxLen = 96): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSp = cut.lastIndexOf(' ');
  return `${(lastSp > maxLen * 0.55 ? cut.slice(0, lastSp) : cut).trim()}…`;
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

/**
 * Repli 0-token si une capsule Standard (ou un brouillon en cache sans `timelineSwap`) est ouverte.
 * Construit 4 jalons chronologiques cohérents à partir des données réelles déjà présentes.
 */
export function buildFallbackTimelineSwap(
  capsule: DailyCapsule,
  language: ExpressionLanguage
): DailyTimelineSwap {
  const isEn = language === 'en';
  const target = capsule.climax?.targetWord;
  const caption = maskTargetWord(capsule.climax?.imageCaption, target);
  const scanBlob = [
    caption,
    capsule.climax?.storyContext,
    capsule.climax?.storyText,
    capsule.rareWord?.etymology,
    capsule.brainGym?.prompt,
    capsule.flashQuiz?.explanation,
  ]
    .filter(Boolean)
    .join(' ');
  const extractedYears = Array.from(
    new Set(
      Array.from(scanBlob.matchAll(/\b(1[2-9]\d{2}|20[0-2]\d)\b/g)).map((m) => parseInt(m[1], 10))
    )
  ).sort((a, b) => a - b);

  const anchorYear = extractedYears[0];
  const dateSlots: [string, string, string, string] =
    extractedYears.length >= 4
      ? [
          String(extractedYears[0]),
          String(extractedYears[1]),
          String(extractedYears[2]),
          String(extractedYears[3]),
        ]
      : anchorYear
        ? isEn
          ? [`Before ${anchorYear}`, String(anchorYear), `After ${anchorYear}`, 'Today']
          : [`Avant ${anchorYear}`, String(anchorYear), `Après ${anchorYear}`, 'Aujourd’hui']
        : isEn
          ? ['Antiquity', '18th–19th c.', '20th c.', 'Today']
          : ['Origines anciennes', 'XVIIIe–XIXe s.', 'XXe siècle', 'Aujourd’hui'];

  const contextClean = compactText(
    maskTargetWord(
      capsule.climax?.storyContext ||
        capsule.expression?.howToUse?.context ||
        capsule.tagline,
      target
    ),
    90
  );
  const storyClean = compactText(
    maskTargetWord(
      (capsule.climax?.storyText || '').replace(/(?:\.{3}|…)\s*$/, ''),
      target
    ),
    90
  );
  const themeClean = compactText(maskTargetWord(capsule.theme, target), 78);
  const titleClean = compactText(maskTargetWord(capsule.climax?.storyTitle, target), 72);

  const cards: TimelineSwapCard[] = isEn
    ? [
        {
          id: 'fb_0',
          label: `Long before the main event, the setting of "${titleClean}" takes shape.`,
          dateLabel: dateSlots[0],
          revealNote: contextClean || `Theme: ${themeClean}.`,
          stageIcon: 'compass',
          trueOrder: 0,
        },
        {
          id: 'fb_1',
          label: contextClean || `The backdrop opens around "${titleClean}".`,
          dateLabel: dateSlots[1],
          revealNote: caption ? `Archive marker: ${caption}.` : 'Key milestone anchoring the story.',
          stageIcon: 'lightbulb',
          trueOrder: 1,
        },
        {
          id: 'fb_2',
          label: storyClean || `Tension rises inside "${titleClean}".`,
          dateLabel: dateSlots[2],
          revealNote: 'Right here, the surprising turn reshapes the entire story.',
          stageIcon: 'flame',
          trueOrder: 2,
        },
        {
          id: 'fb_3',
          label: 'The legacy of this true story still echoes in modern culture today.',
          dateLabel: dateSlots[3],
          revealNote: `Open the final puzzle to uncover the missing word of "${titleClean}".`,
          stageIcon: 'award',
          trueOrder: 3,
        },
      ]
    : [
        {
          id: 'fb_0',
          label: `Bien avant le fait marquant, le terreau de « ${titleClean} » se prépare.`,
          dateLabel: dateSlots[0],
          revealNote: contextClean || `Fil rouge : ${themeClean}.`,
          stageIcon: 'compass',
          trueOrder: 0,
        },
        {
          id: 'fb_1',
          label: contextClean || `Le décor s’installe autour de « ${titleClean} ».`,
          dateLabel: dateSlots[1],
          revealNote: caption ? `Repère d’archive : ${caption}.` : 'Date charnière qui ancre toute l’anecdote.',
          stageIcon: 'lightbulb',
          trueOrder: 1,
        },
        {
          id: 'fb_2',
          label: storyClean || `La tension monte autour de « ${titleClean} ».`,
          dateLabel: dateSlots[2],
          revealNote: 'C’est ici que le rebondissement renverse toute l’histoire.',
          stageIcon: 'flame',
          trueOrder: 2,
        },
        {
          id: 'fb_3',
          label: 'L’héritage de cette histoire insolite résonne encore aujourd’hui.',
          dateLabel: dateSlots[3],
          revealNote: `Ouvre le dénouement final pour révéler la clé de « ${titleClean} ».`,
          stageIcon: 'award',
          trueOrder: 3,
        },
      ];

  return {
    title: isEn ? 'From origin to legacy' : 'Lignée chronologique',
    summary: isEn
      ? `Hold this sequence in mind for "${titleClean}".`
      : `Garde cette lignée chronologique en tête pour « ${titleClean} ».`,
    cards,
  };
}

function buildInitialOrder(cards: TimelineSwapCard[], seedStr: string): number[] {
  const rng = makeRng(seedStr);
  const idxs = cards.map((_, i) => i);
  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = [...idxs];
    for (let i = candidate.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidate[i], candidate[j]] = [candidate[j], candidate[i]];
    }
    const fixed = candidate.filter((cardIdx, slotPos) => cards[cardIdx].trueOrder === slotPos).length;
    if (fixed <= 1) return candidate;
  }
  // Rotation garantie : 0 carte à sa vraie place
  return idxs.map((_, i) => (i + 1) % idxs.length);
}

export default function StepTimelineSwap({
  capsule,
  bannerImageUrl = '/images/5amem/step-world-mosaic.jpg',
  language = 'fr',
  onSolved,
}: StepTimelineSwapProps) {
  const isEn = language === 'en';
  const fallbackImg = '/images/5amem/step-world-mosaic.jpg';
  const preferredImg =
    capsule.climax?.imageUrl ||
    capsule.heroImageUrl ||
    bannerImageUrl ||
    fallbackImg;

  const [imgSrc, setImgSrc] = useState(preferredImg);

  const [failedCardImgs, setFailedCardImgs] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setImgSrc(preferredImg);
    setFailedCardImgs({});
    if (typeof window === 'undefined' || !preferredImg.startsWith('http')) return;
    let cancelled = false;
    const probe = new Image();
    probe.onerror = () => {
      if (!cancelled) setImgSrc(fallbackImg);
    };
    probe.src = preferredImg;
    return () => {
      cancelled = true;
    };
  }, [preferredImg]);

  const timeline = useMemo<DailyTimelineSwap>(() => {
    if (
      capsule.timelineSwap &&
      Array.isArray(capsule.timelineSwap.cards) &&
      capsule.timelineSwap.cards.length === 4
    ) {
      return {
        ...capsule.timelineSwap,
        cards: capsule.timelineSwap.cards.map((c, idx) => ({
          ...c,
          label: maskTargetWord(c.label, capsule.climax?.targetWord),
          revealNote: maskTargetWord(c.revealNote, capsule.climax?.targetWord),
          stageIcon: c.stageIcon || DEFAULT_ICONS[idx % DEFAULT_ICONS.length],
        })),
      };
    }
    return buildFallbackTimelineSwap(capsule, language);
  }, [capsule, language]);

  const cards = timeline.cards;

  // 4 photos distinctes (1 archive réelle max + 3 scènes éditoriales choisies selon stageIcon)
  const cardImages = useMemo(
    () => selectDistinctCardImages(cards, imgSrc, `${capsule.id}:tl-imgs:${language}`),
    [cards, imgSrc, capsule.id, language]
  );

  const initialSlots = useMemo(
    () => buildInitialOrder(cards, `${capsule.id}:timeline:${language}`),
    [cards, capsule.id, language]
  );

  // slots[slotPos] = index dans `cards`
  const [slots, setSlots] = useState<number[]>(initialSlots);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [lockedSlots, setLockedSlots] = useState<number[]>([]);
  const [wrongFlashSlots, setWrongFlashSlots] = useState<number[]>([]);
  const [completed, setCompleted] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const wrongChecksRef = useRef(0);
  const hintsRef = useRef(0);

  useEffect(() => {
    setSlots(initialSlots);
    setSelectedSlot(null);
    setLockedSlots([]);
    setWrongFlashSlots([]);
    setCompleted(false);
    setFeedbackBanner(null);
    wrongChecksRef.current = 0;
    hintsRef.current = 0;
  }, [initialSlots]);

  const handleSlotTap = (slotPos: number) => {
    if (completed || lockedSlots.includes(slotPos)) return;
    setWrongFlashSlots([]);

    if (selectedSlot === null) {
      soundFX.playTileClick();
      setSelectedSlot(slotPos);
      return;
    }

    if (selectedSlot === slotPos) {
      setSelectedSlot(null);
      return;
    }

    // Échange libre sans pénalité tant que l'utilisateur n'a pas cliqué sur Valider
    soundFX.playTileClick();
    const next = [...slots];
    [next[selectedSlot], next[slotPos]] = [next[slotPos], next[selectedSlot]];
    setSlots(next);
    setSelectedSlot(null);
    setFeedbackBanner(null);
  };

  const handleValidate = () => {
    if (completed) return;
    setSelectedSlot(null);

    const newlyLocked: number[] = [];
    const wrongSlots: number[] = [];

    for (let slotPos = 0; slotPos < cards.length; slotPos++) {
      const card = cards[slots[slotPos]];
      if (card.trueOrder === slotPos) {
        if (!lockedSlots.includes(slotPos)) newlyLocked.push(slotPos);
      } else {
        wrongSlots.push(slotPos);
      }
    }

    const updatedLocked = Array.from(new Set([...lockedSlots, ...newlyLocked]));
    if (newlyLocked.length > 0) {
      setLockedSlots(updatedLocked);
    }

    if (wrongSlots.length === 0) {
      soundFX.playSuccess();
      setWrongFlashSlots([]);
      setFeedbackBanner(null);
      setCompleted(true);
      onSolved(
        wrongChecksRef.current === 0 && hintsRef.current === 0,
        wrongChecksRef.current,
        hintsRef.current
      );
    } else {
      soundFX.playError();
      wrongChecksRef.current += 1;
      setWrongFlashSlots(wrongSlots);
      setFeedbackBanner(
        newlyLocked.length > 0
          ? isEn
            ? `${newlyLocked.length} card locked! Swap the remaining red-bordered cards.`
            : `${newlyLocked.length} carte verrouillée ! Échange les cartes encore encadrées en rouge.`
          : isEn
            ? 'Not quite in order yet — swap the unlocked cards and try again.'
            : 'Pas encore le bon ordre — échange les cartes non verrouillées puis revalide.'
      );
    }
  };

  const handleHint = () => {
    if (completed) return;
    const firstUnlockedSlot = [0, 1, 2, 3].find((s) => !lockedSlots.includes(s));
    if (firstUnlockedSlot === undefined) return;

    const targetCardIdx = cards.findIndex((c) => c.trueOrder === firstUnlockedSlot);
    if (targetCardIdx === -1) return;

    const currentPosOfTarget = slots.indexOf(targetCardIdx);
    const nextSlots = [...slots];
    if (currentPosOfTarget !== -1 && currentPosOfTarget !== firstUnlockedSlot) {
      [nextSlots[firstUnlockedSlot], nextSlots[currentPosOfTarget]] = [
        nextSlots[currentPosOfTarget],
        nextSlots[firstUnlockedSlot],
      ];
    }

    soundFX.playTileClick();
    hintsRef.current += 1;
    setSlots(nextSlots);
    setSelectedSlot(null);
    setWrongFlashSlots([]);

    const updatedLocked = Array.from(new Set([...lockedSlots, firstUnlockedSlot]));
    setLockedSlots(updatedLocked);

    if (updatedLocked.length >= cards.length) {
      soundFX.playSuccess();
      setCompleted(true);
      onSolved(false, wrongChecksRef.current, hintsRef.current);
    } else {
      setFeedbackBanner(
        isEn
          ? `Position ${firstUnlockedSlot + 1} revealed with its date!`
          : `Position ${firstUnlockedSlot + 1} révélée avec sa date !`
      );
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <Badge className="bg-fuchsia-500/12 text-fuchsia-800 dark:text-fuchsia-300 border-fuchsia-500/30 backdrop-blur-md text-[10px] uppercase font-bold gap-1.5">
          <History className="h-3 w-3" />
          <span>{isEn ? 'Timeline Swap • 4 Beats' : 'Frise Swap • 4 étapes'}</span>
        </Badge>

        {!completed && (
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
              {lockedSlots.length}/{cards.length}
            </span>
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
          </div>
        )}
      </div>

      <Card className="rounded-3xl border border-white/80 dark:border-white/15 bg-white/75 dark:bg-slate-900/65 backdrop-blur-2xl shadow-[0_10px_34px_rgba(192,38,211,0.12)] overflow-hidden p-3.5 sm:p-4 space-y-3">
        <div className="text-center space-y-0.5">
          <p className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white">
            {completed
              ? isEn
                ? 'Timeline unlocked!'
                : 'Frise chronologique reconstituée !'
              : timeline.title ||
                (isEn
                  ? 'Put these 4 moments back in order (1 → 4)'
                  : 'Remets ces 4 moments dans l’ordre (1 → 4)')}
          </p>
          {!completed && (
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Tap 2 polaroids to swap freely, then tap Check Order.'
                : 'Touche 2 polaroïds pour les échanger librement, puis valide l’ordre.'}
            </p>
          )}
        </div>

        {/* Grille 2×2 de polaroïds d'archive avec retournement 3D au verrouillage */}
        <div className="grid grid-cols-2 gap-2.5">
          {slots.map((cardIdx, slotPos) => {
            const card = cards[cardIdx];
            const stage = STAGE_META[slotPos] || STAGE_META[0];
            const IconComp = ICON_MAP[card.stageIcon || 'compass'] || Compass;
            const isLocked = lockedSlots.includes(slotPos) || completed;
            const isSelected = selectedSlot === slotPos;
            const isWrong = wrongFlashSlots.includes(slotPos) && !isLocked;

            return (
              <div
                key={`slot_${slotPos}`}
                className="relative min-h-[168px] sm:min-h-[178px]"
                style={{ perspective: '900px' }}
              >
                <motion.button
                  type="button"
                  disabled={isLocked}
                  onClick={() => handleSlotTap(slotPos)}
                  animate={
                    isWrong
                      ? { x: [0, -5, 5, -3, 0], rotateY: 0 }
                      : { x: 0, rotateY: isLocked ? 180 : 0 }
                  }
                  transition={{ duration: isWrong ? 0.32 : 0.5 }}
                  style={{ transformStyle: 'preserve-3d' }}
                  className={cn(
                    'relative w-full h-full min-h-[168px] sm:min-h-[178px] rounded-2xl text-left focus:outline-none',
                    isLocked ? 'cursor-default' : 'cursor-pointer active:scale-[0.98]'
                  )}
                >
                  {/* RECTO : vignette polaroïd sans date */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                    className={cn(
                      'absolute inset-0 rounded-2xl overflow-hidden flex flex-col justify-between p-2.5 border bg-white dark:bg-slate-900 shadow-sm transition-all',
                      isSelected
                        ? 'ring-[3px] ring-fuchsia-500 border-fuchsia-400 shadow-[0_0_16px_rgba(217,70,239,0.4)]'
                        : isWrong
                          ? 'border-rose-500 ring-2 ring-rose-400/70'
                          : 'border-slate-200/90 dark:border-white/15 hover:border-fuchsia-400/60'
                    )}
                  >
                    <div className="relative h-16 w-full rounded-xl overflow-hidden bg-slate-800 shrink-0">
                      <img
                        src={
                          failedCardImgs[cardIdx]
                            ? CURATED_TIMELINE_POOL[cardIdx % CURATED_TIMELINE_POOL.length]
                            : cardImages[cardIdx] || CURATED_TIMELINE_POOL[cardIdx % CURATED_TIMELINE_POOL.length]
                        }
                        alt=""
                        onError={() =>
                          setFailedCardImgs((prev) => ({ ...prev, [cardIdx]: true }))
                        }
                        className="w-full h-full object-cover object-center opacity-95"
                      />
                      <div
                        className={cn(
                          'absolute inset-0 bg-gradient-to-br',
                          stage.accent
                        )}
                      />
                      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-900/75 text-white text-[9px] font-black uppercase tracking-wider backdrop-blur-xs">
                        <span>{slotPos + 1}</span>
                        <span>• {isEn ? stage.labelEn : stage.labelFr}</span>
                      </span>
                      <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-white/85 dark:bg-slate-900/80 text-slate-800 dark:text-slate-100 flex items-center justify-center shadow-xs">
                        <IconComp className="h-3.5 w-3.5" />
                      </span>
                    </div>

                    <p className="text-[11px] sm:text-xs font-medium text-slate-800 dark:text-slate-100 leading-snug pt-2 flex-1 flex items-center">
                      {card.label}
                    </p>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-white/10">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        {isSelected
                          ? isEn
                            ? 'Pick 2nd card'
                            : 'Choisir 2e carte'
                          : isEn
                            ? 'Tap to swap'
                            : 'Échanger'}
                      </span>
                      <ArrowLeftRight className="h-3 w-3 text-slate-400" />
                    </div>
                  </div>

                  {/* VERSO : verrouillé en vert + vraie date + savoir */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                    className="absolute inset-0 rounded-2xl overflow-hidden flex flex-col justify-between p-2.5 border-2 border-emerald-500/70 bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-emerald-950/90 dark:via-slate-900 dark:to-teal-950/80 shadow-[0_0_18px_rgba(16,185,129,0.22)]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow-xs">
                        <span>{slotPos + 1}</span>
                        <span>• {card.dateLabel}</span>
                      </span>
                      <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    </div>

                    <div className="space-y-1.5 my-auto py-1">
                      <p className="text-[10.5px] font-bold text-slate-900 dark:text-white leading-tight line-clamp-2">
                        {card.label}
                      </p>
                      <p className="text-[10px] text-emerald-900/85 dark:text-emerald-100/90 leading-snug bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-2 py-1.5">
                        {card.revealNote}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-1 text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>{isEn ? stage.labelEn : stage.labelFr}</span>
                    </div>
                  </div>
                </motion.button>
              </div>
            );
          })}
        </div>

        {feedbackBanner && !completed && (
          <p className="text-center text-[11px] font-semibold text-amber-800 dark:text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-1.5">
            {feedbackBanner}
          </p>
        )}

        {!completed ? (
          <Button
            type="button"
            onClick={handleValidate}
            className="w-full h-11 rounded-2xl bg-gradient-to-r from-fuchsia-600 via-violet-600 to-indigo-600 hover:brightness-110 text-white font-bold text-xs gap-2 shadow-md cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{isEn ? 'Check Order (1 → 4)' : 'Valider l’ordre (1 → 4)'}</span>
          </Button>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl p-3 bg-emerald-500/10 border border-emerald-500/30 text-center space-y-1"
          >
            <p className="text-xs font-headline font-black text-emerald-800 dark:text-emerald-200 flex items-center justify-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {wrongChecksRef.current === 0 && hintsRef.current === 0
                  ? isEn
                    ? 'Spotless timeline — nailed on the first check!'
                    : 'Frise parfaite — validée du premier coup !'
                  : isEn
                    ? 'Full timeline revealed — ready for the next clue.'
                    : 'Chronologie complète révélée !'}
              </span>
            </p>
            {/* Lignée chronologique compacte */}
            <div className="flex items-center justify-center flex-wrap gap-1 py-0.5 text-[10px] font-mono font-bold text-emerald-800 dark:text-emerald-200">
              {cards
                .slice()
                .sort((a, b) => a.trueOrder - b.trueOrder)
                .map((c, idx, arr) => (
                  <React.Fragment key={`line_${c.id}`}>
                    <span className="px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-emerald-950/70 border border-emerald-500/30">
                      {c.dateLabel}
                    </span>
                    {idx < arr.length - 1 && <span className="opacity-60">→</span>}
                  </React.Fragment>
                ))}
            </div>
            {timeline.summary && (
              <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
                {timeline.summary}
              </p>
            )}
          </motion.div>
        )}
      </Card>
    </div>
  );
}
