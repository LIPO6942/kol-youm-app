import type {
  CompletedCapsuleRecord,
  DailyExpressionReview,
  ExpressionLanguage,
  ExpressionReviewBlankSegment,
} from './capsule-types';
import {
  canonicalizeExpressionPhraseKey,
  looksLikeWrongLanguage,
  resolveStrictRecordLanguage,
  sanitizeBlankArticleOverlap,
} from './word-guard';

/** Déclenche le jeu de placement des expressions apprises toutes les 10 capsules dans la langue choisie */
export const EXPRESSION_REVIEW_CADENCE = 10;

export interface LearnedExpressionItem {
  phrase: string;
  meaning: string;
  date: string;
  theme: string;
  language: ExpressionLanguage;
}

export interface ExpressionReviewContext {
  capsuleNumber: number;
  language: ExpressionLanguage;
  targetExpressions: LearnedExpressionItem[];
  distractorExpressions: LearnedExpressionItem[];
}

function getRecordLang(c: CompletedCapsuleRecord): ExpressionLanguage | null {
  return resolveStrictRecordLanguage(c);
}

function normalizePhraseKey(raw: string): string {
  return canonicalizeExpressionPhraseKey(raw);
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
 * Extrait les expressions apprises uniques d'une langue donnée (les plus récentes d'abord),
 * en ignorant les capsules qui étaient elles-mêmes des révisions.
 */
export function extractLearnedExpressionsForLanguage(
  completedCapsules: CompletedCapsuleRecord[] = [],
  language: ExpressionLanguage
): LearnedExpressionItem[] {
  const sorted = [...completedCapsules]
    .filter((c) => getRecordLang(c) === language && !c.isExpressionReview)
    .sort((a, b) => {
      const dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
      if (dateCmp !== 0) return dateCmp;
      return (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0);
    });

  const seen = new Set<string>();
  const result: LearnedExpressionItem[] = [];

  for (const record of sorted) {
    const phrase = record.expression?.phrase?.trim();
    if (!phrase || phrase.length < 3) continue;
    if (looksLikeWrongLanguage(phrase, language)) continue;
    const key = normalizePhraseKey(phrase);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    result.push({
      phrase,
      meaning: (record.expression?.meaning || '').trim(),
      date: record.date,
      theme: record.theme || '',
      language,
    });
  }

  return result;
}

/**
 * Détermine si la prochaine capsule dans la langue choisie (10e, 20e, 30e...)
 * doit remplacer l'étape Expression par une histoire continue à trous (Format B)
 * utilisant les expressions apprises des capsules précédentes de cette langue.
 */
export function selectExpressionReviewContext(params: {
  completedCapsules: CompletedCapsuleRecord[];
  language: ExpressionLanguage;
}): ExpressionReviewContext | undefined {
  const { completedCapsules, language } = params;
  const completedInLang = completedCapsules.filter(
    (c) => getRecordLang(c) === language
  );
  const capsuleNumber = completedInLang.length + 1;

  if (
    capsuleNumber < EXPRESSION_REVIEW_CADENCE ||
    capsuleNumber % EXPRESSION_REVIEW_CADENCE !== 0
  ) {
    return undefined;
  }

  const pool = extractLearnedExpressionsForLanguage(completedCapsules, language);
  if (pool.length < 3) {
    return undefined;
  }

  // Privilégier la fenêtre récente (~9 dernières expressions du cycle en cours), puis compléter si besoin
  const recentWindow = pool.slice(0, Math.min(pool.length, 10));
  const olderReserve = pool.slice(recentWindow.length);

  const targetCount =
    pool.length >= 7 ? 5 : pool.length >= 4 ? 4 : 3;
  const maxDecoys =
    pool.length >= 6 ? 2 : pool.length === 5 ? 1 : 0;

  const seed = `${language}:${capsuleNumber}:${recentWindow.map((x) => x.phrase).join('|')}`;
  const orderedRecent = deterministicShuffle(recentWindow, seed);
  const combinedPool = [...orderedRecent, ...olderReserve];

  const targetExpressions = combinedPool.slice(0, targetCount);
  const distractorExpressions = combinedPool.slice(
    targetCount,
    targetCount + maxDecoys
  );

  return {
    capsuleNumber,
    language,
    targetExpressions,
    distractorExpressions,
  };
}

export interface RawExpressionReviewBlankInput {
  index?: number;
  phrase?: string;
  insertedForm?: string;
}

/**
 * Analyse et normalise la réponse structurée de l'IA pour une histoire continue avec marqueurs [[1]]..[[N]].
 * Retourne null si un marqueur manque ou si l'IA a inventé une expression hors de la liste apprise.
 */
export function parseGeneratedExpressionReview(params: {
  raw: any;
  context: ExpressionReviewContext;
}): DailyExpressionReview | null {
  const { raw, context } = params;
  if (!raw || typeof raw.storyWithBlanks !== 'string') return null;

  const storyRaw = raw.storyWithBlanks.trim();
  if (storyRaw.length < 40) return null;

  const useDoubleBrackets = /\[\[\s*\d+\s*\]\]/.test(storyRaw);
  const markerRx = useDoubleBrackets ? /\[\[\s*(\d+)\s*\]\]/g : /\[\s*(\d+)\s*\]/g;

  const matches: Array<{ indexNum: number; start: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = markerRx.exec(storyRaw)) !== null) {
    const idxNum = parseInt(m[1], 10);
    if (!Number.isFinite(idxNum) || idxNum < 1) continue;
    matches.push({
      indexNum: idxNum,
      start: m.index,
      end: m.index + m[0].length,
    });
  }

  const expectedCount = context.targetExpressions.length;
  if (matches.length !== expectedCount) {
    return null;
  }

  const seenIndices = new Set<number>();
  for (const match of matches) {
    if (
      match.indexNum < 1 ||
      match.indexNum > expectedCount ||
      seenIndices.has(match.indexNum)
    ) {
      return null;
    }
    seenIndices.add(match.indexNum);
  }

  // Associer chaque index 1..N à son expression apprise exacte
  const rawBlanks: RawExpressionReviewBlankInput[] = Array.isArray(raw.blanks)
    ? raw.blanks
    : [];
  const targetByKey = new Map<string, LearnedExpressionItem>();
  for (const item of context.targetExpressions) {
    targetByKey.set(normalizePhraseKey(item.phrase), item);
  }

  const resolvedByIndex = new Map<
    number,
    { item: LearnedExpressionItem; insertedForm: string }
  >();

  for (const b of rawBlanks) {
    const idxNum = Number(b?.index);
    if (!Number.isInteger(idxNum) || idxNum < 1 || idxNum > expectedCount) continue;
    const rawPhraseKey = normalizePhraseKey(String(b?.phrase || ''));
    const matchedItem =
      targetByKey.get(rawPhraseKey) || context.targetExpressions[idxNum - 1];
    if (!matchedItem) continue;

    // Éviter qu'une même expression soit assignée à deux trous distincts
    const alreadyUsed = Array.from(resolvedByIndex.values()).some(
      (v) => normalizePhraseKey(v.item.phrase) === normalizePhraseKey(matchedItem.phrase)
    );
    if (alreadyUsed) continue;

    const inserted =
      typeof b?.insertedForm === 'string' && b.insertedForm.trim().length >= 2
        ? b.insertedForm.trim()
        : matchedItem.phrase;

    resolvedByIndex.set(idxNum, {
      item: matchedItem,
      insertedForm: inserted,
    });
  }

  // Compléter par position 1..N si raw.blanks était partiel mais valide
  for (let idxNum = 1; idxNum <= expectedCount; idxNum++) {
    if (!resolvedByIndex.has(idxNum)) {
      const candidate = context.targetExpressions[idxNum - 1];
      const alreadyUsed = Array.from(resolvedByIndex.values()).some(
        (v) => normalizePhraseKey(v.item.phrase) === normalizePhraseKey(candidate.phrase)
      );
      if (alreadyUsed || !candidate) return null;
      resolvedByIndex.set(idxNum, {
        item: candidate,
        insertedForm: candidate.phrase,
      });
    }
  }

  // Construire les segments strictement dans l'ordre d'apparition dans storyWithBlanks
  const segments: ExpressionReviewBlankSegment[] = [];
  let cursor = 0;
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const resolved = resolvedByIndex.get(match.indexNum);
    if (!resolved) return null;

    const rawTextBefore = storyRaw.slice(cursor, match.start);
    cursor = match.end;
    const sanitized = sanitizeBlankArticleOverlap(rawTextBefore, resolved.insertedForm);

    segments.push({
      blankIndex: i,
      textBefore: sanitized.textBefore,
      expectedPhrase: resolved.item.phrase,
      insertedForm: sanitized.insertedPhrase,
      meaning: resolved.item.meaning,
    });
  }
  const endingText = storyRaw.slice(cursor);

  // Vérifier qu'aucune expression cible n'a fuité en clair dans le texte autour des trous
  const proseNormalized = normalizePhraseKey(
    segments.map((s) => s.textBefore).join(' ') + ' ' + endingText
  );
  for (const seg of segments) {
    const phraseKey = normalizePhraseKey(seg.expectedPhrase);
    const formKey = normalizePhraseKey(seg.insertedForm);
    if (
      (phraseKey.length >= 6 && proseNormalized.includes(phraseKey)) ||
      (formKey.length >= 6 && proseNormalized.includes(formKey))
    ) {
      return null;
    }
  }

  return {
    capsuleNumber: context.capsuleNumber,
    language: context.language,
    storyTitle:
      (typeof raw.storyTitle === 'string' && raw.storyTitle.trim()) ||
      (context.language === 'en'
        ? `Capsule #${context.capsuleNumber} — Memory Story`
        : `Capsule n°${context.capsuleNumber} — Le Fil des Expressions`),
    storyContext:
      typeof raw.storyContext === 'string' && raw.storyContext.trim()
        ? raw.storyContext.trim()
        : undefined,
    segments,
    endingText,
    targetPhrases: segments.map((s) => s.expectedPhrase),
    distractorPhrases: context.distractorExpressions.map((d) => d.phrase),
    recapNote:
      typeof raw.recapNote === 'string' && raw.recapNote.trim()
        ? raw.recapNote.trim()
        : undefined,
  };
}

function compactMeaningClue(meaning: string, language: ExpressionLanguage): string {
  const cleaned = String(meaning || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.;:]+$/, '');
  if (!cleaned) {
    return language === 'en' ? 'the exact idea needed' : 'la formule juste';
  }
  // Retirer d'éventuelles guillemets d'expression et garder le sens essentiel
  const colonIdx = cleaned.indexOf(':');
  const usable =
    colonIdx > 0 && colonIdx < 32 ? cleaned.slice(colonIdx + 1).trim() : cleaned;
  return usable.length > 92 ? `${usable.slice(0, 89).trim()}…` : usable;
}

/**
 * Construit un récit continu déterministe (Format B) en français ou en anglais
 * si l'IA est indisponible ou échoue, à partir des vraies expressions apprises dans la langue active.
 */
export function buildLocalFallbackExpressionReview(
  context: ExpressionReviewContext,
  theme?: string
): DailyExpressionReview {
  const { capsuleNumber, language, targetExpressions, distractorExpressions } = context;
  const isEn = language === 'en';
  const orderedTargets = deterministicShuffle(
    targetExpressions,
    `fallback:${capsuleNumber}:${language}:${targetExpressions.map((t) => t.phrase).join(',')}`
  );

  const frConnectors = [
    (clue: string) =>
      `Dès le début de la soirée, quand le groupe cherche à briser le silence (en pensant à : « ${clue} »), Lina glisse avec naturel : « `,
    (clue: string) =>
      ` ». Plus tard, la discussion s'anime autour d'un imprévu ; sans hésiter, Sami résume la situation (« ${clue} ») en lançant : « `,
    (clue: string) =>
      ` ». Le lendemain matin, devant le nouveau défi du projet (« ${clue} »), Camille préfère agir franchement et conclut : « `,
    (clue: string) =>
      ` ». Contre toute attente, un détail change la donne (« ${clue} »), ce qui pousse Mehdi à sourire : « `,
    (clue: string) =>
      ` ». Au moment de dresser le bilan de cette semaine mémorable (« ${clue} »), toute l'équipe approuve d'une seule voix : « `,
  ];

  const enConnectors = [
    (clue: string) =>
      `Right as the workshop began, everyone needed the right words (${clue}), so Maya smiled and said: "`,
    (clue: string) =>
      `". Halfway through the afternoon, an unexpected twist came up (${clue}), and Leo jumped in calmly: "`,
    (clue: string) =>
      `". By evening, while reviewing their bold plan (${clue}), Nadia nodded and added: "`,
    (clue: string) =>
      `". On the walk home, one detail suddenly clicked (${clue}), making Sam laugh: "`,
    (clue: string) =>
      `". Looking back at everything they achieved (${clue}), the whole team agreed on one line: "`,
  ];

  const connectors = isEn ? enConnectors : frConnectors;
  const segments: ExpressionReviewBlankSegment[] = orderedTargets.map((item, idx) => {
    const clue = compactMeaningClue(item.meaning, language);
    const builder = connectors[idx % connectors.length];
    const sanitized = sanitizeBlankArticleOverlap(builder(clue), item.phrase);
    return {
      blankIndex: idx,
      textBefore: sanitized.textBefore,
      expectedPhrase: item.phrase,
      insertedForm: sanitized.insertedPhrase,
      meaning: item.meaning,
    };
  });

  return {
    capsuleNumber,
    language,
    storyTitle: isEn
      ? `Capsule #${capsuleNumber}: The Reunion Story`
      : `Capsule n°${capsuleNumber} : Le Récit des Acquis`,
    storyContext: isEn
      ? `Milestone story linking ${orderedTargets.length} idioms you unlocked in your English capsules${theme ? ` (echoing "${theme}")` : ''}.`
      : `Histoire spéciale reliant ${orderedTargets.length} expressions apprises dans vos capsules Français${theme ? ` (en écho à « ${theme} »)` : ''}.`,
    segments,
    endingText: isEn
      ? '". Every single expression you collected found its exact place in one shared story.'
      : ' ». Chaque expression apprise au fil de vos capsules vient de trouver sa place exacte.',
    targetPhrases: orderedTargets.map((t) => t.phrase),
    distractorPhrases: distractorExpressions.map((d) => d.phrase),
    recapNote: isEn
      ? `${orderedTargets.length} learned English idioms anchored in context!`
      : `${orderedTargets.length} expressions françaises réactivées en contexte !`,
  };
}
