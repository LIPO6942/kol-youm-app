import type {
  CapsuleSchoolGrade,
  CompletedCapsuleRecord,
  ExpressionLanguage,
} from '@/lib/5amem/capsule-types';

export interface CapsuleGradingInput {
  language: ExpressionLanguage;
  step1FirstTry: boolean;
  /** Nombre total de tentatives incorrectes à l'étape 1 (expression / révision 10e capsule) */
  step1Mistakes?: number;
  step2FirstTry: boolean;
  /** Nombre total de tentatives incorrectes / lettres erronées / retournement direct à l'étape 2 */
  step2Mistakes?: number;
  step3FirstTry: boolean;
  /** Nombre d'erreurs sur une séquence logique complète (pénalité progressive : -0,5, -1, -2, -3...) */
  step3OrderMistakes?: number;
  /** Nombre d'erreurs en mode Élimination ou grille BrainGym */
  step3Mistakes?: number;
  /** True si l'utilisateur a activé l'indice 50/50 à l'étape 3 (−0,5 pt) */
  step3FiftyFiftyUsed?: boolean;
  /** True si le quiz réflexe (étape 4) était présent dans les 5 jeux tirés */
  hasFlashQuiz?: boolean;
  step4CorrectCount: number;
  step4TotalCount: number;
  hasWordRecall: boolean;
  step6FirstTry?: boolean;
  /** Nombre total de tentatives incorrectes dans le jeu Rappel de mots (étape 6) */
  step6Mistakes?: number;
  /** True si le jeu Associations Express (étape 7) était présent dans les 5 jeux tirés */
  hasMatchingPairs?: boolean;
  step7FirstTry?: boolean;
  /** Nombre total de mauvaises paires dans Associations Express (étape 7) */
  step7Mistakes?: number;
  scrabbleHintsUsed?: number;
  scrabbleWrongAttempts?: number;
  scrabbleRevealedSolution?: boolean;
  /** Graine optionnelle (ex: id capsule) pour varier l'appréciation manuscrite selon la note */
  remarkSeed?: string;
  /** Nom ou email de l'utilisateur pour glisser de temps en temps son prénom avec une touche rigolote */
  userName?: string;
}

/**
 * Pénalité marginale appliquée lors de la N-ième erreur de séquence logique :
 * 1re erreur : 0.5 pt, 2e : 1 pt, 3e : 2 pts, 4e : 3 pts, 5e+ : 4 pts.
 */
export function getOrderPenaltyForNthMistake(nthMistake: number): number {
  if (!Number.isFinite(nthMistake) || nthMistake <= 0) return 0;
  const n = Math.floor(nthMistake);
  if (n === 1) return 0.5;
  if (n === 2) return 1;
  if (n === 3) return 2;
  if (n === 4) return 3;
  return 4;
}

/**
 * Pénalité cumulée pour `mistakeCount` erreurs en mode Séquence Logique
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 3.5, 4 -> 6.5, plafonnée à 8 pts).
 */
export function computeOrderSequencePenalty(mistakeCount: number): number {
  if (!Number.isFinite(mistakeCount) || mistakeCount <= 0) return 0;
  const count = Math.floor(mistakeCount);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getOrderPenaltyForNthMistake(i);
    if (total >= 8) return 8;
  }
  return Math.min(8, Math.round(total * 2) / 2);
}

/**
 * Pénalité marginale appliquée lors du N-ième indice (hint) dans le puzzle final Scrabble :
 * 1er indice : 0.5 pt, 2e indice : 1 pt (cumul 1.5), 3e+ : 0.5 pt chacun (plafond 3 pts).
 */
export function getScrabbleHintPenaltyForNthHint(nthHint: number): number {
  if (!Number.isFinite(nthHint) || nthHint <= 0) return 0;
  const n = Math.floor(nthHint);
  if (n === 1) return 0.5;
  if (n === 2) return 1;
  return 0.5;
}

/**
 * Pénalité cumulée pour `hintsUsed` indices utilisés au puzzle final Scrabble
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 2.0, 4 -> 2.5, 5+ -> 3.0).
 */
export function computeScrabbleHintPenalty(hintsUsed: number): number {
  if (!Number.isFinite(hintsUsed) || hintsUsed <= 0) return 0;
  const count = Math.floor(hintsUsed);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getScrabbleHintPenaltyForNthHint(i);
    if (total >= 3) return 3;
  }
  return Math.min(3, Math.round(total * 2) / 2);
}

/**
 * Pénalité marginale appliquée lors de la N-ième tentative complète erronée au Scrabble final :
 * 1re erreur : 0.5 pt, 2e et suivantes : 1 pt chacune (plafond 5 pts).
 */
export function getScrabbleWrongAttemptPenaltyForNthMistake(nthMistake: number): number {
  if (!Number.isFinite(nthMistake) || nthMistake <= 0) return 0;
  const n = Math.floor(nthMistake);
  if (n === 1) return 0.5;
  return 1;
}

/**
 * Pénalité cumulée pour `wrongAttempts` mots complets soumis incorrects au Scrabble final
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 2.5, 4 -> 3.5, 5 -> 4.5, 6+ -> 5.0).
 */
export function computeScrabbleWrongAttemptPenalty(wrongAttempts: number): number {
  if (!Number.isFinite(wrongAttempts) || wrongAttempts <= 0) return 0;
  const count = Math.floor(wrongAttempts);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getScrabbleWrongAttemptPenaltyForNthMistake(i);
    if (total >= 5) return 5;
  }
  return Math.min(5, Math.round(total * 2) / 2);
}

const GENERIC_USER_NAMES = new Set([
  'user',
  'anon',
  'anonymous',
  'guest',
  'admin',
  'test',
  'email',
  'utilisateur',
  'invite',
  'invité',
]);

function extractFirstName(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.trim().split(/[\s._\-@]+/)[0] || '';
  const lettersOnly = cleaned.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  if (lettersOnly.length < 2 || lettersOnly.length > 20) return '';
  if (GENERIC_USER_NAMES.has(lettersOnly.toLowerCase())) return '';
  return lettersOnly.charAt(0).toUpperCase() + lettersOnly.slice(1).toLowerCase();
}

function hashRemarkSeed(seedStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function pickVariedRemark(options: string[], seedStr: string): string {
  if (options.length === 0) return '';
  return options[hashRemarkSeed(seedStr) % options.length];
}

function pickBracketRemark(params: {
  classic: string[];
  playfulWithName?: (name: string) => string[];
  seed: string;
  userName?: string;
}): string {
  const firstName = extractFirstName(params.userName);
  // Inclut le prénom de temps en temps (~40 % des notes : 2 sur 5 de façon déterministe)
  if (firstName && params.playfulWithName) {
    const roll = hashRemarkSeed(`${params.seed}:name`) % 5;
    if (roll < 2) {
      return pickVariedRemark(params.playfulWithName(firstName), `${params.seed}:named`);
    }
  }
  return pickVariedRemark(params.classic, params.seed);
}

export function getGradeMentionAndAppreciation(
  score: number,
  language: ExpressionLanguage,
  remarkSeed = '',
  userName?: string
): { mention: string; appreciation: string } {
  const isEn = language === 'en';
  const seed = `${language}:${score}:${remarkSeed}`;

  if (score === 20) {
    return {
      mention: isEn ? 'Flawless' : 'Félicitations',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Outstanding work! Not a single slip.',
              'Flawless copy — sharp instinct from start to finish.',
              'Perfect 20/20! Every clue, idiom, and letter clicked.',
              'Masterclass! Zero hesitation, pure precision.',
              'Textbook perfection — ready for a tougher challenge!',
            ]
          : [
              'Copie parfaite ! Zéro faute du début à la fin.',
              'Un sans-faute remarquable, esprit vif et rigoureux !',
              '20/20 mérité ! Une maîtrise impressionnante à chaque étape.',
              'Chapeau bas : finesse d’analyse et précision absolue.',
              'Perfection totale ! Prêt(e) pour le palier supérieur.',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Easy ${name}, leave some brains for the rest of us!`,
                `Flawless ${name}! Frame this one on the fridge.`,
                `20/20, ${name} — did you peek at the answers?`,
              ]
            : [
                `Doucement ${name}, tu vas faire jalouser le dictionnaire !`,
                `Parfait ${name} ! On encadre cette copie ?`,
                `Zéro faute, ${name}… même pas un soupçon de bluff !`,
              ],
      }),
    };
  }
  if (score >= 18) {
    return {
      mention: isEn ? 'Excellent' : 'Félicitations',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Excellent work! Sharp mind & fluency.',
              'Brilliant run — barely a scratch on the whole capsule!',
              'Impressive command of nuance and vocabulary.',
              'Top-tier effort! Just a hair away from perfection.',
              'Superb focus and quick reasoning throughout.',
            ]
          : [
              'Excellent travail ! Belle rigueur et intuition.',
              'Très haute volée, à un souffle de la copie parfaite !',
              'Une aisance remarquable sur le fond comme sur la forme.',
              'Bravo ! Votre culture et votre flair font la différence.',
              'Magnifique régularité, continuez sur cette belle lancée !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Sharp as ever, ${name} — pure brainpower!`,
                `Almost flawless, ${name}! Save some glory for tomorrow.`,
                `Nice flex, ${name} — barely a single wobble!`,
              ]
            : [
                `Chapeau ${name}, ton cerveau avait mis le turbo !`,
                `Presque parfait ${name} — le dictionnaire applaudit.`,
                `Joli coup ${name}, tu frôles la légende !`,
              ],
      }),
    };
  }
  if (score >= 16) {
    return {
      mention: isEn ? 'Very Good' : 'Très Bien',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Very good grasp, keep this pace!',
              'Strong showing — you caught almost every subtlety.',
              'Solid command of today’s idioms and story clues.',
              'Great instincts! A couple of slips won’t hold you back.',
              'Well done — confident, thoughtful, and consistent.',
            ]
          : [
              'Très bien ! Ensemble solide et maîtrisé.',
              'Jolie copie ! L’essentiel est compris avec finesse.',
              'Belle intuition sur l’ensemble des défis du jour.',
              'Très bon niveau, seulement quelques légères hésitations.',
              'Travail sérieux et fluide — très encourageant !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Nice one, ${name} — your instincts are on point!`,
                `Strong run, ${name}! That brain’s wide awake today.`,
                `Smooth sailing, ${name} — dodged almost every trap!`,
              ]
            : [
                `Bien joué ${name}, la mémoire chauffe déjà !`,
                `Très solide ${name} — un vrai flair de détective !`,
                `Joli score ${name}, on sent le talent !`,
              ],
      }),
    };
  }
  if (score >= 14) {
    return {
      mention: isEn ? 'Good' : 'Bien',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Good effort — steady progress.',
              'Nice work! You’re building real momentum.',
              'Respectable score — watch the trickier clues next time.',
              'Good instincts overall, keep sharpening the details.',
              'Balanced run — every capsule strengthens your memory.',
            ]
          : [
              'Bien ! Travail sérieux et régulier.',
              'Bonne copie ! Quelques détours, mais le raisonnement tient.',
              'Jolis réflexes, continuez à affiner les nuances.',
              'Ensemble satisfaisant : vos acquis s’ancrent solidement.',
              'Beau parcours ! Encore un peu d’attention sur les pièges.',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Solid, ${name}! One more coffee and that’s an 18.`,
                `Good hustle, ${name} — nice dodge on the twists!`,
                `Respectable, ${name}! Curious mind at work.`,
              ]
            : [
                `Propre ${name} ! Un café de plus et c’était 18 !`,
                `Bien vu ${name}, jolis réflexes sur les pièges.`,
                `Joli parcours ${name}, ton radar chauffe !`,
              ],
      }),
    };
  }
  if (score >= 12) {
    return {
      mention: isEn ? 'Fair' : 'Assez Bien',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Solid attempt, watch the subtle traps.',
              'Decent effort — slow down slightly on the twists.',
              'You’ve got the core idea; review the idioms once more.',
              'Fair run — curiosity beats haste every time.',
              'Promising base! The next capsule is yours to nail.',
            ]
          : [
              'Assez bien ! Attention aux petits pièges.',
              'Effort honorable : prenez le temps de relire chaque indice.',
              'Les bases sont là, quelques nuances restent à apprivoiser.',
              'Copie honnête ! Un peu plus de calme paiera vite.',
              'Encourageant — la prochaine sera nettement plus fluide !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Not bad, ${name}! Those traps played dirty today.`,
                `Decent run, ${name} — brains need warm-ups too!`,
                `Fair play, ${name}! Almost outsmarted the twist.`,
              ]
            : [
                `Pas mal ${name}, les pièges étaient fourbes aujourd’hui !`,
                `Honnête ${name} ! Le mot final t’a donné du fil à retordre ?`,
                `Correct ${name} — ton flair est juste en mode sieste.`,
              ],
      }),
    };
  }
  if (score >= 10) {
    return {
      mention: isEn ? 'Keep Going' : 'Encouragements',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Tricky capsule today — keep practicing, it clicks fast!',
              'You crossed the pass mark! Now build from these clues.',
              'Tough round, good grit finishing it all the way.',
              'Take a quick glance at your Notebook and bounce back!',
              'Every stumble teaches something memorable for next time.',
            ]
          : [
              'Moyenne atteinte ! Relisez les explications pour ancrer ces acquis.',
              'Capsule corsée aujourd’hui, bravo d’être allé(e) jusqu’au bout.',
              'C’est en trébuchant qu’on mémorise vraiment les expressions rares !',
              'Persévérez : le déclic arrive très vite au fil des capsules.',
              'Un petit coup d’œil au Carnet et la prochaine brillera !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Phew, ${name} — passed with style and suspense!`,
                `Tough one, ${name}! Feels like a Monday quiz.`,
                `You made it, ${name}! Comeback arc starts now.`,
              ]
            : [
                `Ça passe ${name} ! Ambiance capsule du lundi matin.`,
                `Ouf ${name}, sauvée de justesse — mais c’est validé !`,
                `Bien battu(e) ${name}, la revanche arrive vite !`,
              ],
      }),
    };
  }
  return {
    mention: isEn ? 'Keep Going' : 'À retravailler',
    appreciation: pickBracketRemark({
      seed,
      userName,
      classic: isEn
        ? [
            'Tough session — the next capsule will be gentler to help you rebound.',
            'Don’t mind the score! What matters is every new word you unlocked.',
            'Rough ride today, but finishing strong shows real persistence.',
            'Save these tricky idioms in mind — your comeback starts tomorrow.',
          ]
        : [
            'Séance difficile — la prochaine sera adaptée pour vous relancer en douceur.',
            'Ne vous arrêtez pas au chiffre : vous venez d’ajouter de vraies pépites !',
            'Courage ! Finir une capsule exigeante forge la mémoire durable.',
            'Peut mieux faire, persévère : le rebond est tout proche !',
          ],
      playfulWithName: (name) =>
        isEn
          ? [
              `Ouch, ${name} — rough twist, comeback tomorrow!`,
              `Chin up, ${name}! Even geniuses whiff a round.`,
              `Forget the score, ${name} — cool words unlocked!`,
            ]
          : [
              `Aïe ${name}, celle-là était piégée — revanche demain !`,
              `Courage ${name}, même les génies ont un jour sans !`,
              `Oublie le chiffre ${name}, garde les pépites !`,
            ],
    }),
  };
}

/**
 * Calcule une note scolaire authentique sur 20 (par demi-points, comme au lycée)
 * propre à la session jouée (Français ou English).
 */
export function computeCapsuleSchoolGrade(input: CapsuleGradingInput): CapsuleSchoolGrade {
  const {
    language,
    step1FirstTry,
    step1Mistakes,
    step2FirstTry,
    step2Mistakes,
    step3FirstTry,
    step3OrderMistakes,
    step3Mistakes,
    step3FiftyFiftyUsed = false,
    hasFlashQuiz = true,
    step4CorrectCount,
    step4TotalCount,
    hasWordRecall,
    step6FirstTry = true,
    step6Mistakes,
    hasMatchingPairs = false,
    step7FirstTry = true,
    step7Mistakes,
    scrabbleHintsUsed = 0,
    scrabbleWrongAttempts = 0,
    scrabbleRevealedSolution = false,
    remarkSeed = '',
    userName,
  } = input;

  let deduction = 0;

  // Étape 1 : chaque tentative erronée retire 1 pt (1re) puis 0,75/1 pt cumulé exact (1 pt par erreur)
  const effectiveStep1Mistakes =
    typeof step1Mistakes === 'number' && step1Mistakes > 0
      ? Math.floor(step1Mistakes)
      : !step1FirstTry
        ? 1
        : 0;
  if (effectiveStep1Mistakes > 0) {
    deduction += effectiveStep1Mistakes * 1;
  }

  // Étape 2 : chaque lettre/choix erroné ou retournement direct sans répondre retire 1 pt
  const effectiveStep2Mistakes =
    typeof step2Mistakes === 'number' && step2Mistakes > 0
      ? Math.floor(step2Mistakes)
      : !step2FirstTry
        ? 1
        : 0;
  if (effectiveStep2Mistakes > 0) {
    deduction += effectiveStep2Mistakes * 1;
  }

  // Étape 3 : séquence logique (pénalité progressive) OU élimination/grille (1 pt par erreur) + indice 50/50 (−0,5 pt)
  if (typeof step3OrderMistakes === 'number' && step3OrderMistakes > 0) {
    deduction += computeOrderSequencePenalty(step3OrderMistakes);
  } else if (typeof step3Mistakes === 'number' && step3Mistakes > 0) {
    deduction += Math.floor(step3Mistakes) * 1;
  } else if (!step3FirstTry) {
    deduction += 1;
  }
  if (step3FiftyFiftyUsed) {
    deduction += 0.5;
  }

  // Étape 6 (Rappel de mots) : chaque tentative incorrecte retire 1 pt
  if (hasWordRecall) {
    const effectiveStep6Mistakes =
      typeof step6Mistakes === 'number' && step6Mistakes > 0
        ? Math.floor(step6Mistakes)
        : !step6FirstTry
          ? 1
          : 0;
    if (effectiveStep6Mistakes > 0) {
      deduction += effectiveStep6Mistakes * 1;
    }
  }

  // Étape 7 (Associations Express) : chaque mauvaise paire retire 1 pt
  if (hasMatchingPairs) {
    const effectiveStep7Mistakes =
      typeof step7Mistakes === 'number' && step7Mistakes > 0
        ? Math.floor(step7Mistakes)
        : !step7FirstTry
          ? 1
          : 0;
    if (effectiveStep7Mistakes > 0) {
      deduction += effectiveStep7Mistakes * 1;
    }
  }

  // Étape 4 (Swipe / Mythes / Dossiers) : chaque carte erronée retire 1 pt (uniquement si tirée dans les 5 jeux)
  if (hasFlashQuiz) {
    const wrongCards = Math.max(0, (step4TotalCount || 0) - (step4CorrectCount || 0));
    deduction += wrongCards * 1;
  }

  // Étape 5 (Scrabble climax) : chaque indice et chaque tentative complète incorrecte sont pénalisés
  const hintPenalty = computeScrabbleHintPenalty(scrabbleHintsUsed);
  const wrongAttemptPenalty = computeScrabbleWrongAttemptPenalty(scrabbleWrongAttempts);
  if (scrabbleRevealedSolution) {
    deduction += Math.max(3.5, hintPenalty) + wrongAttemptPenalty;
  } else {
    deduction += hintPenalty + wrongAttemptPenalty;
  }

  const rawScore = Math.max(0, Math.min(20, 20 - deduction));
  const roundedScore = Math.round(rawScore * 2) / 2;
  const { mention, appreciation } = getGradeMentionAndAppreciation(
    roundedScore,
    language,
    remarkSeed || `${step1FirstTry}-${step2FirstTry}-${step4CorrectCount}-${scrabbleHintsUsed}-${scrabbleWrongAttempts}`,
    userName
  );

  return {
    score: roundedScore,
    outOf: 20,
    mention,
    appreciation,
  };
}

export interface LanguageGradeSummary {
  language: ExpressionLanguage;
  count: number;
  average: number;
  best: number;
  mention: string;
  appreciation: string;
}

export interface MonthlyGradeCertificate {
  monthIndex: number; // 0 to 11
  year: number;
  fr: LanguageGradeSummary | null;
  en: LanguageGradeSummary | null;
  totalGraded: number;
}

/**
 * Calcule le bulletin / attestation mensuelle des notes moyennes par langue (FR et EN séparément).
 */
export function computeMonthlyGradeCertificate(
  capsules: CompletedCapsuleRecord[],
  year: number,
  monthIndex: number
): MonthlyGradeCertificate {
  const buckets: Record<ExpressionLanguage, number[]> = { fr: [], en: [] };

  for (const c of Array.isArray(capsules) ? capsules : []) {
    if (!c?.date || !c.schoolGrade || typeof c.schoolGrade.score !== 'number') continue;
    if (!Number.isFinite(c.schoolGrade.score)) continue;
    const parts = c.date.split('-');
    if (parts.length !== 3) continue;
    const rYear = parseInt(parts[0], 10);
    const rMonth = parseInt(parts[1], 10) - 1;
    if (rYear !== year || rMonth !== monthIndex) continue;

    const lang: ExpressionLanguage = c.language || c.expression?.lang || 'fr';
    buckets[lang === 'en' ? 'en' : 'fr'].push(c.schoolGrade.score);
  }

  const buildSummary = (lang: ExpressionLanguage): LanguageGradeSummary | null => {
    const scores = buckets[lang];
    if (scores.length === 0) return null;
    const sum = scores.reduce((acc, s) => acc + s, 0);
    const average = Math.round((sum / scores.length) * 10) / 10;
    const best = Math.max(...scores);
    const { mention, appreciation } = getGradeMentionAndAppreciation(average, lang);
    return {
      language: lang,
      count: scores.length,
      average,
      best,
      mention,
      appreciation,
    };
  };

  const fr = buildSummary('fr');
  const en = buildSummary('en');

  return {
    monthIndex,
    year,
    fr,
    en,
    totalGraded: buckets.fr.length + buckets.en.length,
  };
}

export function formatSchoolGradeScore(score: number, language: ExpressionLanguage = 'fr'): string {
  const formatted = Number.isInteger(score) ? String(score) : score.toFixed(1);
  return language === 'en' ? formatted : formatted.replace('.', ',');
}
