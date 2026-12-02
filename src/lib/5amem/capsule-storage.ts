import type { CompletedCapsuleRecord, ExpressionLanguage } from './capsule-types';

const COMPLETED_CAPSULES_KEY = 'kolyoum_completed_capsules';
const FAVORITES_SAVOIR_KEY = 'kolyoum_favorites_savoir';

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

export function getLearnedWordsForMonth(year: number, monthIndex: number): MonthLearnedWordsSummary {
  const all = getCompletedCapsules();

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

export function getAllLearnedWords(): Array<{ word: string; definition: string; date: string }> {
  const all = getCompletedCapsules();
  return all
    .filter(c => c.rareWord && c.rareWord.word)
    .map(c => ({
      word: c.rareWord.word,
      definition: c.rareWord.definition || '',
      date: c.date,
    }));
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
