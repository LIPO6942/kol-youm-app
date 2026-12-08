import type { DailyCapsule } from './capsule-types';

const PREFIX_APOSTROPHE_RX =
  /(?:^|[\s"'«»(,;:.!?])(?:l|d|s|qu|n|m|t|c|j)['’]/gi;

const INFLECTION_SUFFIXES = [
  'S',
  'X',
  'ES',
  'ED',
  'ER',
  'ERS',
  'ING',
  'INGS',
  'ION',
  'IONS',
  'MENT',
  'MENTS',
  'TE',
  'TES',
  'ITE',
  'ITES',
  'ABLE',
  'ABLES',
];

const SILENT_E_INFLECTION_SUFFIXES = [
  'ES',
  'ED',
  'ER',
  'ERS',
  'ING',
  'INGS',
  'ABLE',
  'ABLES',
  'ATION',
  'ATIONS',
  'ANT',
  'ANTS',
  'EUR',
  'EURS',
  'EUSE',
  'EUSES',
];

const DOUBLED_CONSONANT_SUFFIXES = ['ING', 'ED', 'ER', 'EUR', 'EURS', 'EMENT'];

const FUNCTION_STOPWORDS = new Set([
  'DANS', 'POUR', 'AVEC', 'SANS', 'TOUT', 'TOUS', 'TOUTE', 'TOUTES', 'TRES',
  'PLUS', 'MOINS', 'QUEL', 'QUELLE', 'CETTE', 'CEUX', 'ELLE', 'ELLES', 'NOUS',
  'VOUS', 'LEUR', 'LEURS', 'SONT', 'ETAIT', 'ETRE', 'AVOIR', 'FAIT', 'FAIRE',
  'DIRE', 'COMME', 'AINSI', 'MAIS', 'DONC', 'ALORS', 'MEME', 'AUSSI', 'ENTRE',
  'APRES', 'AVANT', 'PENDANT', 'BIEN', 'JOUR', 'JOURS',
  'THIS', 'THAT', 'WITH', 'FROM', 'THEY', 'THEM', 'THEIR', 'HAVE', 'BEEN',
  'WERE', 'WHEN', 'WHAT', 'WHICH', 'WHERE', 'YOUR', 'MORE', 'MOST', 'SOME',
  'ONLY', 'VERY', 'INTO', 'OVER', 'ABOUT', 'THERE', 'HERE', 'DOES', 'WILL',
  'JUST', 'MUCH', 'SUCH', 'EACH', 'BOTH', 'BEING', 'MADE', 'MAKE', 'SAID',
]);

/**
 * Normalise un mot ou identifiant en lettres ASCII majuscules A-Z sans accents ni ligatures.
 */
export function normalizeWordASCII(raw: string): string {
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

/**
 * Extrait tous les tokens alphabétiques normalisés (>= minLen lettres) d'un texte.
 */
export function extractAlphaTokens(text?: string | null, minLen = 4): string[] {
  if (!text) return [];
  const cleaned = String(text)
    .replace(PREFIX_APOSTROPHE_RX, ' ')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  const matches = cleaned.match(/[A-Z]+/g) || [];
  return matches.filter((tok) => tok.length >= minLen && !FUNCTION_STOPWORDS.has(tok));
}

function commonPrefixLength(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let i = 0;
  while (i < limit && a.charCodeAt(i) === b.charCodeAt(i)) {
    i++;
  }
  return i;
}

/**
 * Détecte si deux mots sont identiques, flexion l'un de l'autre (pluriel/féminin/conjugaison)
 * ou clairement de la même famille lexicale.
 */
export function areWordsRelated(rawA?: string | null, rawB?: string | null): boolean {
  const a = normalizeWordASCII(rawA || '');
  const b = normalizeWordASCII(rawB || '');
  if (a.length < 4 || b.length < 4) return false;
  if (a === b) return true;

  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];

  for (const suffix of INFLECTION_SUFFIXES) {
    if (longer === shorter + suffix) return true;
  }

  // Féminin français simple (ex: SEREIN / SEREINE) à partir de 5 lettres
  if (shorter.length >= 5 && longer === `${shorter}E`) {
    return true;
  }

  // Élision du E final avant suffixe (ex: CODE -> CODING, OBSERVE -> OBSERVATION)
  if (shorter.endsWith('E') && shorter.length >= 4) {
    const stem = shorter.slice(0, -1);
    if (stem.length >= 3) {
      for (const suffix of SILENT_E_INFLECTION_SUFFIXES) {
        if (longer === stem + suffix) return true;
      }
    }
  }

  // Redoublement de consonne finale (ex: SPARK / STEP -> STEPPING)
  const lastChar = shorter.charAt(shorter.length - 1);
  for (const suffix of DOUBLED_CONSONANT_SUFFIXES) {
    if (longer === shorter + lastChar + suffix) return true;
  }

  // Racine lexicale forte partagée (ex: PERSPICACE / PERSPICACITE, TEMERITE / TEMERAIRE, AURORE / AURORES)
  const prefixLen = commonPrefixLength(shorter, longer);
  if (shorter.length === 5 && prefixLen === 5 && longer.length <= 9) {
    return true;
  }
  if (shorter.length >= 6 && prefixLen >= 5) {
    const suffixTailLen = longer.length - prefixLen;
    if (
      suffixTailLen <= 5 &&
      (prefixLen >= shorter.length - 2 || prefixLen / longer.length >= 0.55)
    ) {
      return true;
    }
  }

  return false;
}

export interface CapsuleCollisionReport {
  hasCollision: boolean;
  source?: 'rareWord' | 'prior_step' | 'climax_leak' | 'history_target' | 'history_rareWord';
  collidedWith?: string;
  reason?: string;
}

/**
 * Vérifie qu'un mot du Puzzle Scrabble (Étape 5 Climax) ne coïncide JAMAIS avec :
 * 1) le mot rare de l'Étape 2,
 * 2) aucun mot/réponse présent dans les jeux antérieurs de la capsule (Étapes 1 à 4),
 * 3) les textes/indices affichés avant résolution dans le Climax lui-même,
 * 4) l'historique des mots déjà joués (rareWord ou scrabbleWord) dans cette langue.
 */
export function findCapsuleWordCollisions(
  capsule: DailyCapsule,
  excludeWords: string[] = []
): CapsuleCollisionReport {
  const targetRaw = capsule?.climax?.targetWord || '';
  const targetClean = normalizeWordASCII(targetRaw);
  const rareRaw = capsule?.rareWord?.word || '';

  if (areWordsRelated(targetClean, rareRaw)) {
    return {
      hasCollision: true,
      source: 'rareWord',
      collidedWith: rareRaw,
      reason: `Climax targetWord "${targetClean}" matches Step 2 rareWord "${rareRaw}".`,
    };
  }

  // Rassembler tous les textes visibles/jouables des étapes 1 à 4 (toujours antérieures au Climax)
  const priorStepTexts: Array<string | undefined> = [
    capsule.expression?.expression,
    capsule.expression?.dialogueTarget,
    ...(capsule.expression?.distractorExpressions || []),
    capsule.expression?.howToUse?.context,
    capsule.expression?.howToUse?.dialogue?.speakerA?.text,
    capsule.expression?.howToUse?.dialogue?.speakerB?.text,
    ...(capsule.expression?.meaningDistractors || []),
    ...(capsule.expressionReview
      ? [
          capsule.expressionReview.storyTitle,
          capsule.expressionReview.storyContext,
          capsule.expressionReview.endingText,
          ...capsule.expressionReview.targetPhrases,
          ...capsule.expressionReview.distractorPhrases,
          ...capsule.expressionReview.segments.flatMap((s) => [
            s.textBefore,
            s.expectedPhrase,
            s.insertedForm,
          ]),
        ]
      : []),
    capsule.rareWord?.word,
    capsule.rareWord?.definition,
    capsule.rareWord?.usageExample,
    ...(capsule.rareWord?.distractorWords || []),
    capsule.rareWord?.nuanceQuestion?.prompt,
    ...(capsule.rareWord?.nuanceQuestion?.choices || []),
    capsule.brainGym?.title,
    capsule.brainGym?.prompt,
    ...(capsule.brainGym?.options || []),
    capsule.flashQuiz?.question,
    ...(capsule.flashQuiz?.options || []),
    ...((capsule.flashQuiz?.swipeCards || []).map((c) => c.statement)),
  ];

  for (const text of priorStepTexts) {
    for (const token of extractAlphaTokens(text, 4)) {
      if (areWordsRelated(targetClean, token)) {
        return {
          hasCollision: true,
          source: 'prior_step',
          collidedWith: token,
          reason: `Climax targetWord "${targetClean}" appeared in an earlier game of the capsule ("${token}").`,
        };
      }
    }
  }

  // Vérifier aussi les fuites directes dans l'énoncé du puzzle Climax lui-même
  const climaxPromptTexts: Array<string | undefined> = [
    capsule.climax?.storyTitle,
    capsule.climax?.storyContext,
    capsule.climax?.storyText,
    capsule.climax?.mysteryClue,
    capsule.climax?.secondaryClue,
  ];
  for (const text of climaxPromptTexts) {
    for (const token of extractAlphaTokens(text, 4)) {
      if (areWordsRelated(targetClean, token)) {
        return {
          hasCollision: true,
          source: 'climax_leak',
          collidedWith: token,
          reason: `Climax targetWord "${targetClean}" leaked in Step 5 prompt/clue ("${token}").`,
        };
      }
    }
  }

  // Vérifier l'historique des capsules antérieures dans cette langue (rareWord et scrabbleWord)
  for (const prev of excludeWords) {
    if (areWordsRelated(targetClean, prev)) {
      return {
        hasCollision: true,
        source: 'history_target',
        collidedWith: prev,
        reason: `Climax targetWord "${targetClean}" already played in previous capsule ("${prev}").`,
      };
    }
    if (areWordsRelated(rareRaw, prev)) {
      return {
        hasCollision: true,
        source: 'history_rareWord',
        collidedWith: prev,
        reason: `Step 2 rareWord "${rareRaw}" already played in previous capsule ("${prev}").`,
      };
    }
  }

  return { hasCollision: false };
}
