import { normalizeCineMindHash } from '@/lib/5amem/cinemind-challenge';

export interface VerifiedWikiquoteCandidate {
  expression: string;
  character: string | null;
  language: 'fr' | 'en';
  expressionHash: string;
}

const SKIP_SECTION_PATTERNS = [
  /external\s*links?/i,
  /see\s*also/i,
  /notes?/i,
  /references?/i,
  /liens?\s*externes?/i,
  /voir\s*aussi/i,
  /références?/i,
  /about/i,
  /tagline/i,
  /cast/i,
  /distribution/i,
  /misattributed/i,
  /erreurs?/i,
  /bibliograph/i,
];

const SPOILER_WORDS = [
  'killed',
  'murdered',
  'murderer',
  'killer',
  'dies at',
  'is dead',
  'spoiler',
  'est mort',
  'est morte',
  'a tué',
  'meurtrier',
  'assassin',
  'finale',
];

const SKIP_SPEAKER_PREFIXES = new Set([
  'note',
  'notes',
  'context',
  'contexte',
  'tagline',
  'citation',
  'quote',
  'narrator',
  'narrateur',
  'voiceover',
  'voice over',
  'title',
  'titre',
  'episode',
  'épisode',
  'season',
  'saison',
  'scene',
  'scène',
]);

function stripWikiMarkup(raw: string): string {
  let out = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/'''+/g, '')
    .replace(/''/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  out = out.replace(/^[«"“]+|[»"”]+$/g, '').trim();
  return out;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWorkTitle(quote: string, titles: string[]): boolean {
  const normQuote = normalizeCineMindHash(quote);
  if (!normQuote) return true;

  for (const title of titles) {
    const normTitle = normalizeCineMindHash(title);
    if (!normTitle || normTitle.length < 2) continue;

    // Correspondance exacte de mot ou de titre complet
    const fullRx = new RegExp(`(?:^|\\s)${escapeRegExp(normTitle)}(?:$|\\s)`, 'i');
    if (fullRx.test(normQuote)) return true;

    const words = normTitle.split(/\s+/).filter((w) => w.length >= 5);
    for (const word of words) {
      if (['dans', 'pour', 'avec', 'sans', 'entre', 'about', 'after', 'before', 'their', 'there', 'where', 'which', 'house', 'world', 'night', 'story'].includes(word)) {
        continue;
      }
      const wRx = new RegExp(`(?:^|\\s)${escapeRegExp(word)}(?:$|\\s)`, 'i');
      if (wRx.test(normQuote)) return true;
    }
  }
  return false;
}

function matchVerifiedCharacter(
  rawSpeaker: string,
  tmdbCharacters: string[]
): string | null {
  const cleanSpeaker = stripWikiMarkup(rawSpeaker).trim();
  if (!cleanSpeaker || cleanSpeaker.length < 2 || cleanSpeaker.length > 40) return null;
  const normSpeaker = normalizeCineMindHash(cleanSpeaker);
  if (!normSpeaker || SKIP_SPEAKER_PREFIXES.has(normSpeaker)) return null;

  if (!tmdbCharacters || tmdbCharacters.length === 0) {
    return null;
  }

  for (const charEntry of tmdbCharacters) {
    if (!charEntry || typeof charEntry !== 'string') continue;
    // TMDB character strings can be "Walter White" or "Sarah / Laura (voice)"
    const variants = charEntry
      .split(/[\/(]/)
      .map((v) => v.replace(/\)/g, '').trim())
      .filter((v) => v.length >= 2);

    for (const variant of variants) {
      const normVar = normalizeCineMindHash(variant);
      if (!normVar) continue;
      if (normVar === normSpeaker) return variant;

      const speakerTokens = normSpeaker.split(/\s+/).filter((t) => t.length >= 3);
      const varTokens = normVar.split(/\s+/).filter((t) => t.length >= 3);
      if (
        speakerTokens.length > 0 &&
        varTokens.length > 0 &&
        speakerTokens.some((t) => varTokens.includes(t))
      ) {
        return variant;
      }
    }
  }

  return null;
}

/**
 * Extrait uniquement des expressions très courtes (16 à 90 caractères), mono-locuteur,
 * sans dialogue long ni spoiler, à partir d'un wikitext Wikiquote préalablement vérifié par Wikidata.
 */
export function extractShortVerifiedQuotesFromWikitext(params: {
  wikitext: string;
  language: 'fr' | 'en';
  titles: string[];
  tmdbCharacters: string[];
  usedExpressionHashes?: string[];
}): VerifiedWikiquoteCandidate[] {
  const { wikitext, language, titles, tmdbCharacters, usedExpressionHashes = [] } = params;
  if (!wikitext || typeof wikitext !== 'string') return [];

  const usedSet = new Set(usedExpressionHashes);
  const lines = wikitext.split(/\r?\n/);
  const results: VerifiedWikiquoteCandidate[] = [];
  const seenHashes = new Set<string>();

  let skipSection = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;

    // Détection de titre de section wiki
    const headingMatch = rawLine.match(/^={2,5}\s*(.+?)\s*={2,5}$/);
    if (headingMatch) {
      const headingText = stripWikiMarkup(headingMatch[1]);
      skipSection = SKIP_SECTION_PATTERNS.some((rx) => rx.test(headingText));
      continue;
    }

    if (skipSection) continue;

    // Accepter uniquement les puces simples "* ..." qui ne font PAS partie d'un dialogue multi-lignes (: ou ** sur la ligne suivante)
    if (!rawLine.startsWith('* ') && !rawLine.startsWith('*«') && !rawLine.startsWith("*'") && !rawLine.startsWith('*[')) {
      continue;
    }
    if (rawLine.startsWith('**')) continue;

    const nextNonEmpty = lines
      .slice(i + 1, i + 3)
      .map((l) => l.trim())
      .find(Boolean);
    if (nextNonEmpty && (nextNonEmpty.startsWith(':') || nextNonEmpty.startsWith('**'))) {
      // C'est le début d'un dialogue multi-répliques -> ignorer par précaution
      continue;
    }

    const withoutBullet = rawLine.replace(/^\*+\s*/, '').trim();
    if (!withoutBullet || withoutBullet.includes('http://') || withoutBullet.includes('https://')) {
      continue;
    }
    // Rejeter indications scéniques / didascalies ou annotations multiples
    if (/\[[^\]]{3,}\]/.test(withoutBullet) || withoutBullet.includes('{{')) {
      continue;
    }

    let rawSpeaker = '';
    let rawQuote = withoutBullet;

    // Pattern 1 : '''Personnage''' : citation ou [[Personnage]]: citation
    const boldSpeakerMatch = withoutBullet.match(
      /^(?:'''([^']{2,45})'''|\[\[([^\]]{2,45})\]\])\s*:\s*(.+)$/
    );
    if (boldSpeakerMatch) {
      rawSpeaker = boldSpeakerMatch[1] || boldSpeakerMatch[2] || '';
      rawQuote = boldSpeakerMatch[3] || '';
    } else {
      // Pattern 2 : Personnage : citation (prefixe court avant deux-points)
      const plainSpeakerMatch = withoutBullet.match(/^([A-ZÀ-ÖØ-Þ][^:]{1,32}):\s+(.+)$/);
      if (plainSpeakerMatch && !plainSpeakerMatch[1].includes('"') && !plainSpeakerMatch[1].includes('«')) {
        rawSpeaker = plainSpeakerMatch[1];
        rawQuote = plainSpeakerMatch[2];
      }
    }

    const cleanQuote = stripWikiMarkup(rawQuote);
    // Privilégier strictement les expressions très courtes (16..90 caractères, 3..15 mots)
    if (cleanQuote.length < 16 || cleanQuote.length > 90) continue;
    const wordCount = cleanQuote.split(/\s+/).filter(Boolean).length;
    if (wordCount < 3 || wordCount > 15) continue;

    // Éviter toute réplique contenant plusieurs locuteurs sur la même ligne
    if ((cleanQuote.match(/:/g) || []).length > 1) continue;
    if (/^(episode|season|saison|épisode|act|acte|chapter|chapitre)\s+\d+/i.test(cleanQuote)) continue;

    // Exclure spoilers majeurs et mentions du titre
    const lowerQuote = cleanQuote.toLowerCase();
    if (SPOILER_WORDS.some((w) => lowerQuote.includes(w))) continue;
    if (containsWorkTitle(cleanQuote, titles)) continue;

    const hash = normalizeCineMindHash(cleanQuote);
    if (!hash || usedSet.has(hash) || seenHashes.has(hash)) continue;
    seenHashes.add(hash);

    const verifiedCharacter = rawSpeaker
      ? matchVerifiedCharacter(rawSpeaker, tmdbCharacters)
      : null;

    results.push({
      expression: cleanQuote,
      character: verifiedCharacter,
      language,
      expressionHash: hash,
    });
  }

  // Trier en privilégiant : personnage vérifié par TMDB + longueur concise idéale (25..65 caractères)
  return results.sort((a, b) => {
    const aScore =
      (a.character ? 10 : 0) +
      (a.expression.length >= 24 && a.expression.length <= 68 ? 5 : 0);
    const bScore =
      (b.character ? 10 : 0) +
      (b.expression.length >= 24 && b.expression.length <= 68 ? 5 : 0);
    return bScore - aScore;
  });
}
