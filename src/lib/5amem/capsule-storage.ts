import type {
  CapsuleDifficultyLevel,
  CompletedCapsuleRecord,
  DailyCapsule,
  ExpressionLanguage,
  RevealedCapsuleRewardSummary,
  SimilarUnseenSuggestion,
} from './capsule-types';
import {
  canonicalizeExpressionPhraseKey,
  checkClimaxCoherence,
  extractWikiEntityFromUrl,
  hasRealChronologicalDate,
  isCapsuleAlreadyPlayed,
  isGenericFillerTargetWord,
  isPlaceholderWord,
  looksLikeForeignTargetWord,
  looksLikeWrongLanguage,
  normalizeWordASCII,
} from './word-guard';

const COMPLETED_CAPSULES_KEY = 'kolyoum_completed_capsules';
const FAVORITES_SAVOIR_KEY = 'kolyoum_favorites_savoir';
// v4 : purge tout ancien brouillon sans dates réelles sur Frise Swap ou avec mot cible > 12 lettres (ex: PHENAKISTISCOPE)
const DRAFT_CAPSULES_KEY = 'kolyoum_5amem_draft_capsules_v4';
const AI_COOLDOWN_KEY = 'kolyoum_5amem_ai_cooldown_v1';

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getRecordLanguage(c: CompletedCapsuleRecord): ExpressionLanguage {
  return c.language || c.expression?.lang || 'fr';
}

export function getCompletedCapsules(): CompletedCapsuleRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(COMPLETED_CAPSULES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isCapsuleCompletedToday(language?: ExpressionLanguage): boolean {
  const today = getTodayDateString();
  const all = getCompletedCapsules();
  return all.some(c => {
    if (c.date !== today || c.isBonus) return false;
    return language ? getRecordLanguage(c) === language : true;
  });
}

export function getTodayCompletedRecord(language: ExpressionLanguage = 'fr'): CompletedCapsuleRecord | null {
  const today = getTodayDateString();
  const all = getCompletedCapsules();
  return all.find(c => c.date === today && !c.isBonus && getRecordLanguage(c) === language) || null;
}

interface StoredDraftCapsuleEntry {
  date: string;
  language: ExpressionLanguage;
  ownerSeed: string;
  difficultyLevel: CapsuleDifficultyLevel;
  hasExpressionReview: boolean;
  /** Les 5 étapes exactes tirées au sort lors de la génération IA sélective */
  selectedStepIds?: number[];
  isAiGenerated: boolean;
  aiModelUsed?: string;
  savedAt: number;
  capsule: DailyCapsule;
}

function getDraftMapKey(date: string, language: ExpressionLanguage, ownerSeed: string): string {
  return `${date}::${language}::${ownerSeed || 'anon'}`;
}

function readDraftStore(): Record<string, StoredDraftCapsuleEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(DRAFT_CAPSULES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Recharge une capsule IA non encore jouée mise en cache pour ce joueur/jour/langue
 * afin d'éviter un appel Groq superflu à chaque rafraîchissement de page.
 * Ne restaure JAMAIS un brouillon déjà joué, obsolète, d'un autre joueur ou issu du fallback.
 */
export function getDraftCapsuleFromLocal(params: {
  date: string;
  language: ExpressionLanguage;
  ownerSeed: string;
  difficultyLevel: CapsuleDifficultyLevel;
  hasExpressionReview: boolean;
  completedCapsules: CompletedCapsuleRecord[];
}): { capsule: DailyCapsule; aiModelUsed?: string; selectedStepIds?: number[] } | null {
  if (typeof window === 'undefined') return null;
  const store = readDraftStore();
  const key = getDraftMapKey(params.date, params.language, params.ownerSeed);
  const entry = store[key];
  if (!entry || !entry.capsule || !entry.isAiGenerated) return null;
  if (entry.date !== params.date || entry.language !== params.language) return null;
  if (entry.ownerSeed !== (params.ownerSeed || 'anon')) return null;
  if (entry.difficultyLevel !== params.difficultyLevel) return null;
  if (Boolean(entry.hasExpressionReview) !== Boolean(params.hasExpressionReview)) return null;
  const draftSteps = Array.isArray(entry.selectedStepIds)
    ? entry.selectedStepIds
    : Array.isArray(entry.capsule.generatedStepIds)
      ? entry.capsule.generatedStepIds
      : undefined;
  const expectsRareWord = !draftSteps || draftSteps.includes(2);
  const expectsFlashCards =
    !draftSteps || draftSteps.includes(4) || draftSteps.includes(8);
  const expectsTimelineSwap = Boolean(draftSteps && draftSteps.includes(9));
  const hasValidTimelineSwap = Boolean(
    entry.capsule.timelineSwap &&
      Array.isArray(entry.capsule.timelineSwap.cards) &&
      entry.capsule.timelineSwap.cards.length === 4 &&
      entry.capsule.timelineSwap.cards.every((c) => hasRealChronologicalDate(c.dateLabel))
  );
  const hasValidFlashCard = Boolean(
    (entry.capsule.flashQuiz?.swipeCards || []).filter(
      (c) =>
        c &&
        typeof c.statement === 'string' &&
        c.statement.replace(/[^\p{L}\p{N}]/gu, '').length >= 8
    ).length >= 2 ||
      (String(entry.capsule.flashQuiz?.question || '').trim().length >= 8 &&
        Array.isArray(entry.capsule.flashQuiz?.options) &&
        entry.capsule.flashQuiz.options.filter((o) => String(o || '').trim().length > 0).length >= 2)
  );
  if (
    (expectsRareWord && isPlaceholderWord(entry.capsule.rareWord?.word)) ||
    (expectsFlashCards && !hasValidFlashCard) ||
    (expectsTimelineSwap && !hasValidTimelineSwap) ||
    isPlaceholderWord(entry.capsule.climax?.targetWord) ||
    isGenericFillerTargetWord(entry.capsule.climax?.targetWord) ||
    !checkClimaxCoherence({
      targetWord: entry.capsule.climax?.targetWord || '',
      storyText: entry.capsule.climax?.storyText,
      mysteryClue: entry.capsule.climax?.mysteryClue,
      secondaryClue: entry.capsule.climax?.secondaryClue,
      wordExplanation: entry.capsule.climax?.wordExplanation,
      language: params.language,
      maxTargetLength: 12,
    }).ok ||
    looksLikeForeignTargetWord({
      targetWord: entry.capsule.climax?.targetWord || '',
      mysteryClue: entry.capsule.climax?.mysteryClue,
      secondaryClue: entry.capsule.climax?.secondaryClue,
      wordExplanation: entry.capsule.climax?.wordExplanation,
      language: params.language,
    })
  ) {
    clearDraftCapsuleFromLocal(params.date, params.language, params.ownerSeed);
    return null;
  }
  if (entry.capsule.expressionReview) {
    const rev = entry.capsule.expressionReview;
    const phrases = Array.isArray(rev.targetPhrases) ? rev.targetPhrases : [];
    const segPhrases = Array.isArray(rev.segments)
      ? rev.segments.map((s) => s.expectedPhrase || '')
      : [];
    const hasDup = (list: string[]) => {
      const seen = new Set<string>();
      for (const p of list) {
        const key = canonicalizeExpressionPhraseKey(p);
        if (!key || seen.has(key)) return true;
        seen.add(key);
      }
      return false;
    };
    if (
      rev.language !== params.language ||
      (phrases.length > 0 && hasDup(phrases)) ||
      (segPhrases.length > 0 && hasDup(segPhrases))
    ) {
      clearDraftCapsuleFromLocal(params.date, params.language, params.ownerSeed);
      return null;
    }
  }
  if (entry.capsule.wordRecall) {
    const wr = entry.capsule.wordRecall;
    const wrongLangItem =
      wr.language !== params.language ||
      looksLikeWrongLanguage(wr.focusWord, params.language) ||
      looksLikeWrongLanguage(wr.focusDefinition, params.language) ||
      (wr.targetWords || []).some((w) => looksLikeWrongLanguage(w, params.language)) ||
      (wr.distractorWords || []).some((w) => looksLikeWrongLanguage(w, params.language)) ||
      (wr.choices || []).some((c) => looksLikeWrongLanguage(c, params.language));
    if (wrongLangItem) {
      clearDraftCapsuleFromLocal(params.date, params.language, params.ownerSeed);
      return null;
    }
  }
  if (isCapsuleAlreadyPlayed(entry.capsule, params.completedCapsules).hasCollision) {
    clearDraftCapsuleFromLocal(params.date, params.language, params.ownerSeed);
    return null;
  }
  return { capsule: entry.capsule, aiModelUsed: entry.aiModelUsed, selectedStepIds: draftSteps };
}

export function saveDraftCapsuleToLocal(params: {
  date: string;
  language: ExpressionLanguage;
  ownerSeed: string;
  difficultyLevel: CapsuleDifficultyLevel;
  selectedStepIds?: number[];
  capsule: DailyCapsule;
  isAiGenerated: boolean;
  aiModelUsed?: string;
}): void {
  if (typeof window === 'undefined' || !params.isAiGenerated) return;
  const store = readDraftStore();
  // Purger les anciens jours pour garder localStorage léger
  const cleaned: Record<string, StoredDraftCapsuleEntry> = {};
  for (const [k, v] of Object.entries(store)) {
    if (v && v.date === params.date) {
      cleaned[k] = v;
    }
  }
  const key = getDraftMapKey(params.date, params.language, params.ownerSeed);
  cleaned[key] = {
    date: params.date,
    language: params.language,
    ownerSeed: params.ownerSeed || 'anon',
    difficultyLevel: params.difficultyLevel,
    hasExpressionReview: Boolean(params.capsule.expressionReview),
    selectedStepIds: params.selectedStepIds || params.capsule.generatedStepIds,
    isAiGenerated: true,
    aiModelUsed: params.aiModelUsed,
    savedAt: Date.now(),
    capsule: params.capsule,
  };
  try {
    localStorage.setItem(DRAFT_CAPSULES_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignorer si quota localStorage saturé
  }
}

export function clearDraftCapsuleFromLocal(
  date: string,
  language: ExpressionLanguage,
  ownerSeed?: string
): void {
  if (typeof window === 'undefined') return;
  const store = readDraftStore();
  let changed = false;
  for (const key of Object.keys(store)) {
    if (ownerSeed) {
      if (key === getDraftMapKey(date, language, ownerSeed)) {
        delete store[key];
        changed = true;
      }
    } else if (key.startsWith(`${date}::${language}::`)) {
      delete store[key];
      changed = true;
    }
  }
  if (!changed) return;
  try {
    localStorage.setItem(DRAFT_CAPSULES_KEY, JSON.stringify(store));
  } catch {
    // Silencieux
  }
}

export function getAiCooldownRemainingSeconds(
  date: string,
  language: ExpressionLanguage,
  ownerSeed?: string
): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(AI_COOLDOWN_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    const key = getDraftMapKey(date, language, ownerSeed || 'anon');
    const until = Number(map?.[key] || 0);
    if (!until || Date.now() >= until) return 0;
    return Math.max(1, Math.ceil((until - Date.now()) / 1000));
  } catch {
    return 0;
  }
}

export function setAiCooldownForDraft(
  date: string,
  language: ExpressionLanguage,
  ownerSeed: string,
  seconds: number
): void {
  if (typeof window === 'undefined' || !Number.isFinite(seconds) || seconds <= 0) return;
  try {
    const raw = localStorage.getItem(AI_COOLDOWN_KEY);
    const prev = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const cleaned: Record<string, number> = {};
    const now = Date.now();
    for (const [k, v] of Object.entries(prev || {})) {
      if (typeof v === 'number' && v > now) cleaned[k] = v;
    }
    const clampedSec = Math.max(15, Math.min(600, Math.round(seconds)));
    cleaned[getDraftMapKey(date, language, ownerSeed || 'anon')] = now + clampedSec * 1000;
    localStorage.setItem(AI_COOLDOWN_KEY, JSON.stringify(cleaned));
  } catch {
    // Silencieux
  }
}

export function clearAiCooldownForDraft(
  date: string,
  language: ExpressionLanguage,
  ownerSeed?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(AI_COOLDOWN_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, number>;
    let changed = false;
    for (const key of Object.keys(map || {})) {
      if (ownerSeed) {
        if (key === getDraftMapKey(date, language, ownerSeed)) {
          delete map[key];
          changed = true;
        }
      } else if (key.startsWith(`${date}::${language}::`)) {
        delete map[key];
        changed = true;
      }
    }
    if (changed) localStorage.setItem(AI_COOLDOWN_KEY, JSON.stringify(map));
  } catch {
    // Silencieux
  }
}

/**
 * Une capsule du jour est considérée comme entièrement jouée uniquement lorsque
 * la version Français ET la version English pour cette date ont été complétées.
 */
export function hasCompletedBothLanguagesForDate(
  capsules: CompletedCapsuleRecord[],
  date: string
): boolean {
  if (!date || !Array.isArray(capsules)) return false;
  let hasFr = false;
  let hasEn = false;
  for (const c of capsules) {
    if (!c || c.date !== date || c.isBonus) continue;
    const lang = getRecordLanguage(c);
    if (lang === 'fr') hasFr = true;
    if (lang === 'en') hasEn = true;
    if (hasFr && hasEn) return true;
  }
  return false;
}

export function isBonusCapsuleCompletedToday(language?: ExpressionLanguage): boolean {
  const today = getTodayDateString();
  const all = getCompletedCapsules();
  return all.some(c => {
    if (c.date !== today || !c.isBonus) return false;
    return language ? getRecordLanguage(c) === language : true;
  });
}

export function getTodayBonusRecord(language?: ExpressionLanguage): CompletedCapsuleRecord | null {
  const today = getTodayDateString();
  const all = getCompletedCapsules();
  return (
    all.find(c => {
      if (c.date !== today || !c.isBonus) return false;
      return language ? getRecordLanguage(c) === language : true;
    }) || null
  );
}

export function isBonusUnlockedForStreak(streak: number): boolean {
  return streak >= 3 && streak % 3 === 0;
}

export function calculateCurrentStreak(): number {
  const all = getCompletedCapsules();
  if (all.length === 0) return 0;

  // Trier les dates par ordre décroissant
  const dateSet = new Set(all.map(c => c.date));
  const today = new Date();

  // Vérifier si complété aujourd'hui ou hier
  let checkDate = new Date(today);
  let streak = 0;

  const formatDate = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const todayStr = formatDate(checkDate);
  const completedToday = dateSet.has(todayStr);

  if (!completedToday) {
    // Si pas encore complété aujourd'hui, vérifier si hier était complété
    checkDate.setDate(checkDate.getDate() - 1);
    if (!dateSet.has(formatDate(checkDate))) {
      return 0; // Streak brisée
    }
  }

  // Compter les jours consécutifs
  while (dateSet.has(formatDate(checkDate))) {
    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return streak;
}

export function saveCompletedCapsule(record: Omit<CompletedCapsuleRecord, 'streak'>): CompletedCapsuleRecord {
  const isBonus = Boolean(record.isBonus);
  const lang: ExpressionLanguage = record.language || record.expression?.lang || 'fr';
  const currentAll = getCompletedCapsules().filter(
    c => !(c.date === record.date && Boolean(c.isBonus) === isBonus && getRecordLanguage(c) === lang)
  );
  const currentStreak = calculateCurrentStreak();
  const anyMainCompletedToday = isCapsuleCompletedToday();
  const newStreak = isBonus
    ? currentStreak
    : currentStreak + (anyMainCompletedToday ? 0 : 1);

  const fullRecord: CompletedCapsuleRecord = {
    ...record,
    language: lang,
    isBonus,
    streak: Math.max(1, newStreak),
  };

  const updated = [fullRecord, ...currentAll];
  try {
    localStorage.setItem(COMPLETED_CAPSULES_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('[Capsule Storage] Erreur sauvegarde locale:', err);
  }

  return fullRecord;
}

export interface MonthLearnedWordsSummary {
  monthIndex: number; // 0 to 11
  year: number;
  totalWordsLearned: number;
  wordsList: Array<{
    word: string;
    definition: string;
    date: string;
  }>;
  totalDaysActive: number;
}

export function getLearnedWordsForMonth(
  year: number,
  monthIndex: number,
  extraCapsules: CompletedCapsuleRecord[] = []
): MonthLearnedWordsSummary {
  const all = mergeCompletedCapsules(getCompletedCapsules(), extraCapsules);

  const monthRecords = all.filter(c => {
    if (!c.date) return false;
    const parts = c.date.split('-');
    if (parts.length !== 3) return false;
    const rYear = parseInt(parts[0], 10);
    const rMonth = parseInt(parts[1], 10) - 1; // 0-indexed
    return rYear === year && rMonth === monthIndex;
  });

  const wordsList = monthRecords
    .filter(c => c.rareWord && c.rareWord.word)
    .map(c => ({
      word: c.rareWord.word,
      definition: c.rareWord.definition || '',
      date: c.date,
    }));

  return {
    monthIndex,
    year,
    totalWordsLearned: wordsList.length,
    wordsList,
    totalDaysActive: new Set(monthRecords.map(c => c.date)).size,
  };
}

export function getAllLearnedWords(language?: ExpressionLanguage): Array<{ word: string; definition: string; date: string }> {
  const all = getCompletedCapsules();
  return all
    .filter(c => c.rareWord && c.rareWord.word && (!language || getRecordLanguage(c) === language))
    .map(c => ({
      word: c.rareWord.word,
      definition: c.rareWord.definition || '',
      date: c.date,
    }));
}

/**
 * Retourne tous les mots déjà vus dans cette langue (rareWord ET scrabbleWord),
 * triés du plus récent au plus ancien et dédupliqués, afin d'éviter toute répétition
 * dans les mots rares ou puzzles Scrabble suivants.
 */
export function getExcludedVocabularyForLanguage(
  language: ExpressionLanguage,
  extraCapsules: CompletedCapsuleRecord[] = []
): string[] {
  const merged = mergeCompletedCapsules(getCompletedCapsules(), extraCapsules);
  const seen = new Set<string>();
  const excluded: string[] = [];

  const pushWord = (raw?: string) => {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed) return;
    const key = normalizeWordASCII(trimmed);
    if (key.length < 3 || seen.has(key)) return;
    seen.add(key);
    excluded.push(trimmed);
  };

  for (const record of merged) {
    if (getRecordLanguage(record) !== language) continue;
    pushWord(record.scrabbleWord);
    pushWord(record.rareWord?.word);
  }

  return excluded;
}

export interface ExcludedCapsuleSignatures {
  storyTitles: string[];
  wikiTerms: string[];
  taglines: string[];
  expressions: string[];
  themes: string[];
  specialReferences: string[];
}

/**
 * Retourne les signatures déjà accomplies par l'utilisateur (histoires, sujets Wikipédia,
 * citations, expressions, thèmes et références spéciales) afin qu'une capsule déjà jouée
 * ou trop proche d'un sujet déjà vu ne réapparaisse plus.
 * Les histoires, sujets Wikipédia, citations et références spéciales sont exclus toutes langues confondues.
 */
export function getExcludedCapsuleSignatures(
  language: ExpressionLanguage,
  extraCapsules: CompletedCapsuleRecord[] = []
): ExcludedCapsuleSignatures {
  const merged = mergeCompletedCapsules(getCompletedCapsules(), extraCapsules);
  const storyTitles = new Set<string>();
  const wikiTerms = new Set<string>();
  const taglines = new Set<string>();
  const expressions = new Set<string>();
  const themes = new Set<string>();
  const specialReferences = new Set<string>();

  for (const record of merged) {
    if (record.specialReference?.trim()) {
      specialReferences.add(record.specialReference.trim());
    }
    if (record.storyTitle?.trim()) {
      storyTitles.add(record.storyTitle.trim());
    }
    if (record.tagline?.trim()) {
      taglines.add(record.tagline.trim());
    }
    if (record.theme?.trim()) {
      themes.add(record.theme.trim());
    }
    if (record.wikiSearchTerm?.trim()) {
      wikiTerms.add(record.wikiSearchTerm.trim());
    }
    if (record.heroSearchTerm?.trim()) {
      wikiTerms.add(record.heroSearchTerm.trim());
    }
    const urlEntity = extractWikiEntityFromUrl(record.storyUrl);
    if (urlEntity) {
      wikiTerms.add(urlEntity);
    }

    if (getRecordLanguage(record) !== language) continue;
    if (!record.isExpressionReview && record.expression?.phrase?.trim()) {
      expressions.add(record.expression.phrase.trim());
    }
  }

  return {
    storyTitles: Array.from(storyTitles),
    wikiTerms: Array.from(wikiTerms),
    taglines: Array.from(taglines),
    expressions: Array.from(expressions),
    themes: Array.from(themes),
    specialReferences: Array.from(specialReferences),
  };
}

export function getTimeUntilMidnight(): { hours: number; minutes: number; seconds: number; formatted: string } {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  const diffMs = Math.max(0, tomorrow.getTime() - now.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatted = `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;

  return { hours, minutes, seconds, formatted };
}

// Gestion des favoris pour "Mon Carnet de Savoirs"
export interface SavedSavoirItem {
  id: string;
  type: 'word' | 'expression';
  title: string;
  subtitle: string;
  date: string;
  addedAt: number;
}

export function getSavedFavorites(): SavedSavoirItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FAVORITES_SAVOIR_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteSavoir(item: Omit<SavedSavoirItem, 'addedAt'>): boolean {
  const all = getSavedFavorites();
  const exists = all.some(i => i.id === item.id);
  let updated: SavedSavoirItem[];

  if (exists) {
    updated = all.filter(i => i.id !== item.id);
  } else {
    updated = [{ ...item, addedAt: Date.now() }, ...all];
  }

  try {
    localStorage.setItem(FAVORITES_SAVOIR_KEY, JSON.stringify(updated));
  } catch {}

  return !exists;
}

export function isFavoriteSavoir(id: string): boolean {
  return getSavedFavorites().some(i => i.id === id);
}

/**
 * Clé unique déterministe d'une capsule complétée (date + langue + main/bonus)
 */
export function getCapsuleRecordKey(c: CompletedCapsuleRecord): string {
  return `${c.date}_${getRecordLanguage(c)}_${c.isBonus ? 'bonus' : 'main'}`;
}

/**
 * Fusion sans perte entre les capsules locales et les capsules Firestore.
 */
export function mergeCompletedCapsules(
  localList: CompletedCapsuleRecord[] = [],
  remoteList: CompletedCapsuleRecord[] = []
): CompletedCapsuleRecord[] {
  const map = new Map<string, CompletedCapsuleRecord>();

  const upsert = (item: CompletedCapsuleRecord) => {
    if (!item || !item.date) return;
    const key = getCapsuleRecordKey(item);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        ...item,
        language: getRecordLanguage(item),
        isBonus: Boolean(item.isBonus),
      });
    } else {
      const existingTime = Number(existing.completedAt) || 0;
      const itemTime = Number(item.completedAt) || 0;
      const winner = itemTime >= existingTime ? item : existing;
      const other = itemTime >= existingTime ? existing : item;
      map.set(key, {
        ...other,
        ...winner,
        tagline: winner.tagline || other.tagline,
        storyTitle: winner.storyTitle || other.storyTitle,
        storyUrl: winner.storyUrl || other.storyUrl,
        wikiSearchTerm: winner.wikiSearchTerm || other.wikiSearchTerm,
        heroSearchTerm: winner.heroSearchTerm || other.heroSearchTerm,
        universe: winner.universe || other.universe,
        specialReference: winner.specialReference || other.specialReference,
        revealedReward: winner.revealedReward || other.revealedReward,
        schoolGrade: winner.schoolGrade || other.schoolGrade,
        language: getRecordLanguage(winner),
        isBonus: Boolean(winner.isBonus),
        streak: Math.max(Number(winner.streak) || 1, Number(other.streak) || 1),
      });
    }
  };

  (Array.isArray(remoteList) ? remoteList : []).forEach(upsert);
  (Array.isArray(localList) ? localList : []).forEach(upsert);

  return Array.from(map.values()).sort((a, b) => {
    const dateCmp = String(b.date).localeCompare(String(a.date));
    if (dateCmp !== 0) return dateCmp;
    return (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0);
  });
}

/**
 * Fusion sans perte des favoris Carnet de Savoirs.
 */
export function mergeFavoritesSavoir(
  localList: SavedSavoirItem[] = [],
  remoteList: SavedSavoirItem[] = []
): SavedSavoirItem[] {
  const map = new Map<string, SavedSavoirItem>();

  const upsert = (item: SavedSavoirItem) => {
    if (!item || !item.id) return;
    const existing = map.get(item.id);
    if (!existing || (Number(item.addedAt) || 0) >= (Number(existing.addedAt) || 0)) {
      map.set(item.id, item);
    }
  };

  (Array.isArray(remoteList) ? remoteList : []).forEach(upsert);
  (Array.isArray(localList) ? localList : []).forEach(upsert);

  return Array.from(map.values()).sort((a, b) => (Number(b.addedAt) || 0) - (Number(a.addedAt) || 0));
}

/**
 * Synchronise le localStorage avec les données Cloud reçues de Firestore sans aucune perte,
 * et indique si des capsules locales inédites doivent être renvoyées vers Firestore.
 */
export function mergeAndPersistCapsulesLocally(
  remoteCapsules?: CompletedCapsuleRecord[],
  remoteFavorites?: SavedSavoirItem[]
): {
  mergedCapsules: CompletedCapsuleRecord[];
  mergedFavorites: SavedSavoirItem[];
  needsCloudUpload: boolean;
} {
  const localCapsules = getCompletedCapsules();
  const localFavorites = getSavedFavorites();

  const mergedCapsules = mergeCompletedCapsules(localCapsules, remoteCapsules || []);
  const mergedFavorites = mergeFavoritesSavoir(localFavorites, remoteFavorites || []);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(COMPLETED_CAPSULES_KEY, JSON.stringify(mergedCapsules));
      localStorage.setItem(FAVORITES_SAVOIR_KEY, JSON.stringify(mergedFavorites));
    } catch (err) {
      console.warn('[Capsule Storage] Erreur persistance fusionnée:', err);
    }
  }

  const remoteKeys = new Set((remoteCapsules || []).map(getCapsuleRecordKey));
  const hasNewCapsulesForCloud = mergedCapsules.some(c => !remoteKeys.has(getCapsuleRecordKey(c)));

  const remoteFavIds = new Set((remoteFavorites || []).map(f => f.id));
  const hasNewFavoritesForCloud = mergedFavorites.some(f => !remoteFavIds.has(f.id));

  return {
    mergedCapsules,
    mergedFavorites,
    needsCloudUpload: hasNewCapsulesForCloud || hasNewFavoritesForCloud,
  };
}

/**
 * Associe la révélation (film, série, docu, plat ou acteur) directement à l'enregistrement
 * de la capsule complétée afin de l'afficher durablement avec la capsule et dans le Carnet.
 */
export function attachRevealedRewardToCompletedCapsule(params: {
  date: string;
  language: ExpressionLanguage;
  isBonus?: boolean;
  reward: RevealedCapsuleRewardSummary;
}): CompletedCapsuleRecord | null {
  if (typeof window === 'undefined') return null;
  const { date, language, isBonus = false, reward } = params;
  const all = getCompletedCapsules();
  const targetIdx = all.findIndex(
    (c) =>
      c.date === date &&
      Boolean(c.isBonus) === Boolean(isBonus) &&
      getRecordLanguage(c) === language
  );
  if (targetIdx === -1) return null;

  const updatedRecord: CompletedCapsuleRecord = {
    ...all[targetIdx],
    revealedReward: reward,
  };
  const nextAll = [...all];
  nextAll[targetIdx] = updatedRecord;
  try {
    localStorage.setItem(COMPLETED_CAPSULES_KEY, JSON.stringify(nextAll));
  } catch (err) {
    console.warn('[Capsule Storage] Erreur attachement révélation:', err);
  }
  return updatedRecord;
}

/**
 * Associe ou met à jour la suggestion similaire non vue liée à une capsule complétée.
 */
export function attachSimilarSuggestionToCompletedCapsule(params: {
  date: string;
  language: ExpressionLanguage;
  isBonus?: boolean;
  suggestion: SimilarUnseenSuggestion;
}): CompletedCapsuleRecord | null {
  if (typeof window === 'undefined') return null;
  const { date, language, isBonus = false, suggestion } = params;
  const all = getCompletedCapsules();
  const targetIdx = all.findIndex(
    (c) =>
      c.date === date &&
      Boolean(c.isBonus) === Boolean(isBonus) &&
      getRecordLanguage(c) === language
  );
  if (targetIdx === -1) return null;

  const updatedRecord: CompletedCapsuleRecord = {
    ...all[targetIdx],
    similarSuggestion: suggestion,
  };
  const nextAll = [...all];
  nextAll[targetIdx] = updatedRecord;
  try {
    localStorage.setItem(COMPLETED_CAPSULES_KEY, JSON.stringify(nextAll));
  } catch (err) {
    console.warn('[Capsule Storage] Erreur attachement suggestion similaire:', err);
  }
  return updatedRecord;
}
