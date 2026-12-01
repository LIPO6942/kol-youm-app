'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface WordRevealTextProps {
  text: string;
  className?: string;
  /** Vitesse d'apparition en ms par mot (défaut 42ms) */
  wordDelayMs?: number;
  /** Longueur minimale en caractères pour déclencher l'effet mot à mot */
  minLengthToAnimate?: number;
  onComplete?: () => void;
}

export default function WordRevealText({
  text,
  className,
  wordDelayMs = 42,
  minLengthToAnimate = 40,
  onComplete,
}: WordRevealTextProps) {
  const words = useMemo(() => text.trim().split(/\s+/), [text]);
  const shouldAnimate = text.length >= minLengthToAnimate && words.length > 5;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [visibleCount, setVisibleCount] = useState<number>(shouldAnimate ? 1 : words.length);

  useEffect(() => {
    if (!shouldAnimate) {
      setVisibleCount(words.length);
      onCompleteRef.current?.();
      return;
    }

    setVisibleCount(1);
    let current = 1;
    const interval = setInterval(() => {
      current += 1;
      setVisibleCount(current);
      if (current >= words.length) {
        clearInterval(interval);
        onCompleteRef.current?.();
      }
    }, wordDelayMs);

    return () => clearInterval(interval);
  }, [text, words.length, shouldAnimate, wordDelayMs]);

  const isDone = visibleCount >= words.length;

  const handleSkip = () => {
    if (!isDone) {
      setVisibleCount(words.length);
      onCompleteRef.current?.();
    }
  };

  return (
    <span
      onClick={handleSkip}
      title={!isDone ? 'Toucher pour afficher tout le texte' : undefined}
      className={cn(!isDone && 'cursor-pointer', className)}
    >
      {words.slice(0, visibleCount).map((word, idx) => (
        <motion.span
          key={`${idx}_${word}`}
          initial={shouldAnimate ? { opacity: 0, y: 3 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="inline-block mr-[0.28em]"
        >
          {word}
        </motion.span>
      ))}
      {!isDone && (
        <span className="inline-block w-1.5 h-3.5 bg-amber-400/80 rounded-full align-middle animate-pulse ml-0.5" />
      )}
    </span>
  );
}
