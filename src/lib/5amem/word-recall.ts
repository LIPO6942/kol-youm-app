import type {
  CompletedCapsuleRecord,
  DailyWordRecall,
  ExpressionLanguage,
  WordRecallBlankSegment,
  WordRecallMode,
} from './capsule-types';
import {
  areWordsRelated,
  extractAlphaTokens,
  looksLikeWrongLanguage,
  normalizeWordASCII,
  resolveStrictRecordLanguage,
} from './word-guard';

export interface LearnedWordItem {
  word: string;
  definition: string;
  theme: string;
  date: string;
  language: ExpressionLanguage;
}

export interface WordRecallContext {
  mode: WordRecallMode;
  language: ExpressionLanguage;
  targetWords: LearnedWordItem[];
  distractorWords: LearnedWordItem[];
  distractorDefinitions: Array<{ word: string; definition: string }>;
}

export const ALL_WORD_RECALL_MODES: WordRecallMode[] = [
  'place_in_context',
  'find_definition',
  'find_word_from_definition',
];

const FALLBACK_DEFS_FR = [
  'Attitude consistant à différer chaque décision par prudence excessive ou hésitation.',
  'Élan soudain qui pousse à agir vite sans prendre le temps de peser les conséquences.',
  'Art d’exagérer un détail mineur pour masquer un fait bien plus essentiel.',
  'Souvenir confus d’un événement ancien dont on a oublié l’origine exacte.',
];

const FALLBACK_DEFS_EN = [
  'A habit of rushing ahead quickly without checking small details first.',
  'A quiet pause taken to repeat familiar routines from the past.',
  'A loud distraction used to hide a very simple underlying truth.',
  'An old borrowed rule that no longer fits modern daily life.',
];

const FALLBACK_DECOY_WORDS_FR = ['Laconique', 'Désinvolture', 'Fugacité', 'Éloquence', 'Alacrité'];
const FALLBACK_DECOY_WORDS_EN = ['Resilience', 'Momentum', 'Clarity', 'Subtle', 'Venture'];

function getRecordLang(c: CompletedCapsuleRecord): ExpressionLanguage | null {
  return resolveStrictRecordLanguage(c);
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
 * Extrait les mots découverts avec leur définition dans la langue active (triés du plus récent au plus ancien).
 */
export function extractLearnedWordItemsForLanguage(
  completedCapsules: CompletedCapsuleRecord[] = [],
  language: ExpressionLanguage
): LearnedWordItem[] {
  const sorted = [...completedCapsules]
    .filter((c) => getRecordLang(c) === language)
    .sort((a, b) => {
      const dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
      if (dateCmp !== 0) return dateCmp;
      return (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0);
    });

  const seen = new Set<string>();
  const result: LearnedWordItem[] = [];

  for (const rec of sorted) {
    const word = rec.rareWord?.word?.trim();
    const def = rec.rareWord?.definition?.trim();
    if (!word || !def || def.length < 8) continue;
    // Isolation stricte FR <-> EN : ignorer tout mot ou définition manifestement dans l'autre langue
    if (looksLikeWrongLanguage(word, language) || looksLikeWrongLanguage(def, language)) {
      continue;
    }
    const key = normalizeWordASCII(word);
    if (key.length < 3 || seen.has(key)) continue;
    seen.add(key);

    result.push({
      word,
      definition: def,
      theme: rec.theme || '',
      date: rec.date || '',
      language,
    });
  }

  return result;
}

/**
 * Sélectionne UN unique jeu diversifié de réactivation de mots appris pour la capsule courante.
 * Retourne undefined si l'utilisateur n'a pas encore découvert au moins 2 mots dans cette langue
 * ou si la capsule est déjà une capsule de révision #10 (pour garder strictement 1 jeu de rappel max).
 */
export function selectWordRecallContext(params: {
  completedCapsules: CompletedCapsuleRecord[];
  language: ExpressionLanguage;
  preferredMode?: WordRecallMode;
  isExpressionReview?: boolean;
}): WordRecallContext | undefined {
  const { completedCapsules, language, preferredMode, isExpressionReview } = params;
  if (isExpressionReview) return undefined;

  const pool = extractLearnedWordItemsForLanguage(completedCapsules, language);
  if (pool.length < 2) return undefined;

  const availableModes: WordRecallMode[] =
    pool.length >= 3
      ? ['place_in_context', 'find_definition', 'find_word_from_definition']
      : ['find_definition', 'find_word_from_definition'];

  const completedInLangCount = completedCapsules.filter(
    (c) => getRecordLang(c) === language
  ).length;

  const chosenMode: WordRecallMode =
    preferredMode && availableModes.includes(preferredMode)
      ? preferredMode
      : availableModes[completedInLangCount % availableModes.length];

  const seed = `recall:${language}:${completedInLangCount}:${chosenMode}:${pool.map((p) => p.word).join('|')}`;
  const shuffledPool = deterministicShuffle(pool, seed);

  if (chosenMode === 'place_in_context') {
    const targetCount = pool.length >= 4 ? 3 : 2;
    const maxDecoys = pool.length >= 5 ? 2 : pool.length === 4 ? 1 : 0;
    const targetWords = shuffledPool.slice(0, targetCount);
    const distractorWords = shuffledPool.slice(targetCount, targetCount + maxDecoys);
    return {
      mode: 'place_in_context',
      language,
      targetWords,
      distractorWords,
      distractorDefinitions: [],
    };
  }

  const focusWord = shuffledPool[0];
  const others = shuffledPool.slice(1);
  return {
    mode: chosenMode,
    language,
    targetWords: [focusWord],
    distractorWords: others.slice(0, 3),
    distractorDefinitions: others.slice(0, 3).map((o) => ({
      word: o.word,
      definition: o.definition,
    })),
  };
}

function maskWordInsideText(text: string, word: string): string {
  const cleanWord = word.trim();
  if (!cleanWord) return text;
  const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '_____');
}

function doesTextLeakWord(text: string, word: string): boolean {
  const targetNorm = normalizeWordASCII(word);
  if (targetNorm.length < 4) return false;
  return extractAlphaTokens(text, 4).some((tok) => areWordsRelated(tok, targetNorm));
}

/**
 * Valide et normalise la réponse structurée de l'IA pour le jeu unique de rappel de mots.
 */
export function parseGeneratedWordRecall(params: {
  raw: any;
  context: WordRecallContext;
}): DailyWordRecall | null {
  const { raw, context } = params;
  if (!raw || typeof raw !== 'object') return null;

  const { mode, language } = context;
  const isEn = language === 'en';

  if (mode === 'place_in_context') {
    if (typeof raw.storyWithBlanks !== 'string') return null;
    const storyRaw = raw.storyWithBlanks.trim();
    if (storyRaw.length < 30) return null;

    const useDouble = /\[\[\s*\d+\s*\]\]/.test(storyRaw);
    const rx = useDouble ? /\[\[\s*(\d+)\s*\]\]/g : /\[\s*(\d+)\s*\]/g;
    const matches: Array<{ indexNum: number; start: number; end: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = rx.exec(storyRaw)) !== null) {
      const idx = parseInt(m[1], 10);
      if (Number.isFinite(idx) && idx >= 1) {
        matches.push({ indexNum: idx, start: m.index, end: m.index + m[0].length });
      }
    }

    const expectedCount = context.targetWords.length;
    if (matches.length !== expectedCount) return null;

    const seenIndices = new Set<number>();
    for (const match of matches) {
      if (match.indexNum < 1 || match.indexNum > expectedCount || seenIndices.has(match.indexNum)) {
        return null;
      }
      seenIndices.add(match.indexNum);
    }

    const byKey = new Map<string, LearnedWordItem>();
    for (const item of context.targetWords) {
      byKey.set(normalizeWordASCII(item.word), item);
    }

    const rawBlanks: Array<{ index?: number; word?: string; insertedForm?: string }> = Array.isArray(
      raw.blanks
    )
      ? raw.blanks
      : [];

    const resolvedByIndex = new Map<number, { item: LearnedWordItem; insertedForm: string }>();
    for (const b of rawBlanks) {
      const idxNum = Number(b?.index);
      if (!Number.isInteger(idxNum) || idxNum < 1 || idxNum > expectedCount) continue;
      const item =
        byKey.get(normalizeWordASCII(String(b?.word || ''))) ||
        context.targetWords[idxNum - 1];
      if (!item) continue;
      const dup = Array.from(resolvedByIndex.values()).some(
        (v) => normalizeWordASCII(v.item.word) === normalizeWordASCII(item.word)
      );
      if (dup) continue;
      const insertedForm =
        typeof b?.insertedForm === 'string' && b.insertedForm.trim().length >= 2
          ? b.insertedForm.trim()
          : item.word;
      resolvedByIndex.set(idxNum, { item, insertedForm });
    }

    for (let idxNum = 1; idxNum <= expectedCount; idxNum++) {
      if (!resolvedByIndex.has(idxNum)) {
        const candidate = context.targetWords[idxNum - 1];
        const dup = Array.from(resolvedByIndex.values()).some(
          (v) => normalizeWordASCII(v.item.word) === normalizeWordASCII(candidate.word)
        );
        if (!candidate || dup) return null;
        resolvedByIndex.set(idxNum, { item: candidate, insertedForm: candidate.word });
      }
    }

    const segments: WordRecallBlankSegment[] = [];
    let cursor = 0;
    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      const resolved = resolvedByIndex.get(match.indexNum);
      if (!resolved) return null;
      segments.push({
        blankIndex: i,
        textBefore: storyRaw.slice(cursor, match.start),
        expectedWord: resolved.item.word,
        insertedForm: resolved.insertedForm,
        definition: resolved.item.definition,
      });
      cursor = match.end;
    }
    const endingText = storyRaw.slice(cursor);

    // Zéro fuite dans le texte autour des trous
    const proseAround = segments.map((s) => s.textBefore).join(' ') + ' ' + endingText;
    for (const seg of segments) {
      if (doesTextLeakWord(proseAround, seg.expectedWord)) {
        return null;
      }
    }

    return {
      mode: 'place_in_context',
      language,
      title:
        (typeof raw.title === 'string' && raw.title.trim()) ||
        (isEn ? 'Memory Slot: Place Old Words' : 'Rappel : Replacer les mots appris'),
      intro:
        typeof raw.intro === 'string' && raw.intro.trim()
          ? raw.intro.trim()
          : undefined,
      segments,
      endingText,
      targetWords: segments.map((s) => s.expectedWord),
      distractorWords: context.distractorWords.map((d) => d.word),
      explanation:
        typeof raw.explanation === 'string' && raw.explanation.trim()
          ? raw.explanation.trim()
          : undefined,
    };
  }

  const focus = context.targetWords[0];
  if (!focus) return null;

  if (mode === 'find_definition') {
    const rawWrongs: string[] = Array.isArray(raw.wrongDefinitions)
      ? raw.wrongDefinitions.map((x: unknown) => String(x || '').trim()).filter((x: string) => x.length >= 10)
      : [];
    const safeWrongs = rawWrongs.filter(
      (d) =>
        d.toLowerCase() !== focus.definition.toLowerCase() &&
        !doesTextLeakWord(d, focus.word) &&
        !looksLikeWrongLanguage(d, language)
    );
    const poolWrongs =
      safeWrongs.length >= 2
        ? safeWrongs.slice(0, 2)
        : [
            ...safeWrongs,
            ...context.distractorDefinitions
              .map((x) => x.definition)
              .filter((d) => d.toLowerCase() !== focus.definition.toLowerCase()),
            ...(isEn ? FALLBACK_DEFS_EN : FALLBACK_DEFS_FR),
          ].slice(0, 2);

    const labeled = [
      { text: focus.definition, isCorrect: true },
      ...poolWrongs.map((text) => ({ text, isCorrect: false })),
    ];
    const shuffled = deterministicShuffle(
      labeled,
      `fdef:${focus.word}:${language}:${poolWrongs.join('|')}`
    );

    return {
      mode: 'find_definition',
      language,
      title:
        (typeof raw.title === 'string' && raw.title.trim()) ||
        (isEn ? 'Memory Check: True Meaning' : 'Mémoire : Retrouver le sens'),
      focusWord: focus.word,
      focusDefinition: focus.definition,
      sourceTheme: focus.theme,
      sourceDate: focus.date,
      prompt:
        (typeof raw.prompt === 'string' && raw.prompt.trim()) ||
        (isEn
          ? `You already unlocked "${focus.word}". Which definition matches it best?`
          : `Vous avez déjà découvert « ${focus.word} ». Quelle est sa vraie définition ?`),
      choices: shuffled.map((x) => x.text),
      correctIndex: Math.max(0, shuffled.findIndex((x) => x.isCorrect)),
      explanation:
        (typeof raw.explanation === 'string' && raw.explanation.trim()) ||
        `${focus.word} : ${focus.definition}`,
    };
  }

  // mode === 'find_word_from_definition'
  const rawWrongWords: string[] = Array.isArray(raw.wrongWords)
    ? raw.wrongWords.map((x: unknown) => String(x || '').trim()).filter((x: string) => x.length >= 3)
    : [];
  const mergedWrongWords: string[] = [];
  const seenKey = new Set<string>([normalizeWordASCII(focus.word)]);
  for (const w of [
    ...context.distractorWords.map((d) => d.word),
    ...rawWrongWords.filter((item) => !looksLikeWrongLanguage(item, language)),
    ...(isEn ? FALLBACK_DECOY_WORDS_EN : FALLBACK_DECOY_WORDS_FR),
  ]) {
    const k = normalizeWordASCII(w);
    if (k.length < 3 || seenKey.has(k)) continue;
    seenKey.add(k);
    mergedWrongWords.push(w);
    if (mergedWrongWords.length >= 3) break;
  }

  const maskedDef = maskWordInsideText(focus.definition, focus.word);
  const labeled = [
    { text: focus.word, isCorrect: true },
    ...mergedWrongWords.slice(0, 3).map((text) => ({ text, isCorrect: false })),
  ];
  const shuffled = deterministicShuffle(
    labeled,
    `fwdef:${focus.word}:${language}:${mergedWrongWords.join('|')}`
  );

  return {
    mode: 'find_word_from_definition',
    language,
    title:
      (typeof raw.title === 'string' && raw.title.trim()) ||
      (isEn ? 'Memory Check: Recall the Word' : 'Mémoire : Retrouver le mot'),
    focusWord: focus.word,
    focusDefinition: maskedDef,
    sourceTheme: focus.theme,
    sourceDate: focus.date,
    prompt:
      (typeof raw.prompt === 'string' && raw.prompt.trim()) ||
      (isEn
        ? 'Which previously learned word corresponds to this definition?'
        : 'Quel mot déjà appris correspond exactement à cette définition ?'),
    choices: shuffled.map((x) => x.text),
    correctIndex: Math.max(0, shuffled.findIndex((x) => x.isCorrect)),
    explanation:
      (typeof raw.explanation === 'string' && raw.explanation.trim()) ||
      `${focus.word} : ${focus.definition}`,
  };
}

/**
 * Construit un mini-jeu déterministe 100 % hors-ligne si l'IA n'est pas disponible ou échoue.
 */
export function buildLocalFallbackWordRecall(context: WordRecallContext): DailyWordRecall {
  const { mode, language, targetWords, distractorWords, distractorDefinitions } = context;
  const isEn = language === 'en';

  if (mode === 'place_in_context' && targetWords.length >= 2) {
    const ordered = deterministicShuffle(
      targetWords,
      `fb-recall:${language}:${targetWords.map((w) => w.word).join('|')}`
    );

    const compactDef = (def: string, w: string) =>
      maskWordInsideText(def, w)
        .replace(/[.!?]+$/, '')
        .slice(0, 95)
        .trim();

    const frLeads = [
      (item: LearnedWordItem) =>
        `Pour exprimer « ${compactDef(item.definition, item.word)} »${item.theme ? ` (souvenir : ${item.theme})` : ''}, on choisit le mot `,
      (item: LearnedWordItem) =>
        ` ; ensuite, pour désigner « ${compactDef(item.definition, item.word)} », le terme exact est `,
      (item: LearnedWordItem) =>
        ` ; et enfin, lorsque l’on évoque « ${compactDef(item.definition, item.word)} », on retrouve `,
    ];

    const enLeads = [
      (item: LearnedWordItem) =>
        `To describe "${compactDef(item.definition, item.word)}"${item.theme ? ` (from "${item.theme}")` : ''}, the exact word is `,
      (item: LearnedWordItem) =>
        `; next, when someone means "${compactDef(item.definition, item.word)}", they use `,
      (item: LearnedWordItem) =>
        `; and finally, for "${compactDef(item.definition, item.word)}", the word you learned is `,
    ];

    const leads = isEn ? enLeads : frLeads;
    const segments: WordRecallBlankSegment[] = ordered.map((item, idx) => ({
      blankIndex: idx,
      textBefore: leads[idx % leads.length](item),
      expectedWord: item.word,
      insertedForm: item.word,
      definition: item.definition,
    }));

    const endingText = isEn ? '.' : '.';

    return {
      mode: 'place_in_context',
      language,
      title: isEn ? 'Memory Check: Place Learned Words' : 'Mémoire : Replacer vos mots appris',
      intro: isEn
        ? 'Put these previously discovered English words back into their exact slots.'
        : 'Replacez ces mots déjà découverts dans vos précédentes capsules au bon endroit.',
      segments,
      endingText,
      targetWords: ordered.map((x) => x.word),
      distractorWords: distractorWords.map((d) => d.word),
      explanation: ordered.map((x) => `${x.word} : ${x.definition}`).join(' • '),
    };
  }

  const focus = targetWords[0];
  if (mode === 'find_definition') {
    const wrongPool: string[] = [];
    for (const d of distractorDefinitions) {
      if (
        d.definition &&
        d.definition.toLowerCase() !== focus.definition.toLowerCase() &&
        !doesTextLeakWord(d.definition, focus.word)
      ) {
        wrongPool.push(d.definition);
      }
      if (wrongPool.length >= 2) break;
    }
    for (const f of isEn ? FALLBACK_DEFS_EN : FALLBACK_DEFS_FR) {
      if (wrongPool.length >= 2) break;
      if (!wrongPool.includes(f)) wrongPool.push(f);
    }

    const labeled = [
      { text: focus.definition, isCorrect: true },
      ...wrongPool.slice(0, 2).map((text) => ({ text, isCorrect: false })),
    ];
    const shuffled = deterministicShuffle(labeled, `fb-fdef:${focus.word}:${language}`);

    return {
      mode: 'find_definition',
      language,
      title: isEn ? 'Memory Check: True Meaning' : 'Mémoire : Quelle est la définition ?',
      focusWord: focus.word,
      focusDefinition: focus.definition,
      sourceTheme: focus.theme,
      sourceDate: focus.date,
      prompt: isEn
        ? `Recall time! Which definition matches "${focus.word}"?`
        : `Petit rappel ! Laquelle de ces définitions correspond exactement à « ${focus.word} » ?`,
      choices: shuffled.map((x) => x.text),
      correctIndex: Math.max(0, shuffled.findIndex((x) => x.isCorrect)),
      explanation: `${focus.word} : ${focus.definition}`,
    };
  }

  // Fallback 'find_word_from_definition'
  const maskedDef = maskWordInsideText(focus.definition, focus.word);
  const wrongWords: string[] = [];
  const seen = new Set<string>([normalizeWordASCII(focus.word)]);
  for (const w of [
    ...distractorWords.map((d) => d.word),
    ...(isEn ? FALLBACK_DECOY_WORDS_EN : FALLBACK_DECOY_WORDS_FR),
  ]) {
    const k = normalizeWordASCII(w);
    if (seen.has(k)) continue;
    seen.add(k);
    wrongWords.push(w);
    if (wrongWords.length >= 3) break;
  }

  const labeled = [
    { text: focus.word, isCorrect: true },
    ...wrongWords.slice(0, 3).map((text) => ({ text, isCorrect: false })),
  ];
  const shuffled = deterministicShuffle(labeled, `fb-fwdef:${focus.word}:${language}`);

  return {
    mode: 'find_word_from_definition',
    language,
    title: isEn ? 'Memory Check: Name the Word' : 'Mémoire : Retrouvez le mot',
    focusWord: focus.word,
    focusDefinition: maskedDef,
    sourceTheme: focus.theme,
    sourceDate: focus.date,
    prompt: isEn
      ? 'Which learned word from your Notebook matches this definition?'
      : 'Quel mot déjà appris dans votre Carnet correspond à cette définition ?',
    choices: shuffled.map((x) => x.text),
    correctIndex: Math.max(0, shuffled.findIndex((x) => x.isCorrect)),
    explanation: `${focus.word} : ${focus.definition}`,
  };
}
