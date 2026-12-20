'use client';

import React from 'react';
import type { CapsuleSchoolGrade, ExpressionLanguage } from '@/lib/5amem/capsule-types';
import { formatSchoolGradeScore } from '@/lib/5amem/capsule-grading';
import { cn } from '@/lib/utils';

interface SchoolGradeStampProps {
  grade: CapsuleSchoolGrade;
  language: ExpressionLanguage;
  compact?: boolean;
  mini?: boolean;
  className?: string;
}

/**
 * Tampon manuscrit de note scolaire /20 à l'encre rouge façon copie de lycée.
 */
export default function SchoolGradeStamp({
  grade,
  language,
  compact = false,
  mini = false,
  className,
}: SchoolGradeStampProps) {
  const formattedScore = formatSchoolGradeScore(grade.score, language);
  const langLabel = language === 'en' ? 'English' : 'Français';

  if (compact) {
    return (
      <span
        className={cn(
          'inline-flex items-baseline gap-0.5 rounded-lg border border-red-500/35 bg-red-500/[0.06] dark:bg-red-500/10 text-red-600 dark:text-red-400 font-manuscript font-bold -rotate-2 shadow-2xs leading-none shrink-0',
          mini ? 'px-1.5 py-0.5' : 'px-2 py-0.5',
          className
        )}
        title={grade.appreciation}
      >
        <span className={cn('tracking-tight', mini ? 'text-sm' : 'text-base sm:text-lg')}>
          {formattedScore}
        </span>
        <span className={cn('opacity-80', mini ? 'text-[10px]' : 'text-xs')}>/20</span>
      </span>
    );
  }

  return (
    <div
      className={cn(
        'relative rounded-2xl border border-red-500/30 bg-gradient-to-br from-red-50/85 via-rose-50/45 to-amber-50/40 dark:from-red-950/35 dark:via-slate-900/60 dark:to-rose-950/20 px-4 py-3 text-left overflow-hidden shadow-xs',
        className
      )}
    >
      {/* Lignes discrètes façon feuille de copie / cahier de lycée */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20 dark:opacity-10"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0px, transparent 19px, rgba(59, 130, 246, 0.35) 20px)',
        }}
      />

      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {language === 'en' ? `Note ${langLabel} • Appréciation` : `Note ${langLabel} • Appréciation`}
          </p>
          <p className="font-manuscript text-lg sm:text-xl font-bold text-red-600 dark:text-red-400 leading-snug -rotate-1">
            « {grade.appreciation} »
          </p>
          {grade.mention && (
            <p className="font-manuscript text-sm font-semibold text-red-700/85 dark:text-red-300/90 leading-none">
              {grade.mention}
            </p>
          )}
        </div>

        {/* Note manuscrite entourée à la main au stylo rouge */}
        <div className="relative shrink-0 px-3 py-1.5 -rotate-6 select-none flex flex-col items-center justify-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 120 68"
            className="absolute inset-0 w-full h-full text-red-600/75 dark:text-red-400/75 pointer-events-none"
            fill="none"
          >
            <path
              d="M14 35 C 12 14, 42 5, 74 7 C 103 9, 114 23, 110 40 C 106 56, 75 63, 44 60 C 18 57, 7 45, 16 28"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M28 57 C 52 55, 84 53, 102 49"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <div className="relative z-10 font-manuscript font-bold text-red-600 dark:text-red-400 leading-none flex items-baseline">
            <span className="text-3xl sm:text-4xl tracking-tight">{formattedScore}</span>
            <span className="text-lg sm:text-xl opacity-85 ml-0.5">/20</span>
          </div>
        </div>
      </div>
    </div>
  );
}
