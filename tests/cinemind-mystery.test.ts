import assert from 'node:assert/strict';
import {
  createEmptyCineMindState,
  recordCapsuleCompletionForCineMind,
  attachGeneratedCineMindChallenge,
  submitCineMindAnswer,
  dismissAnsweredCineMindChallenge,
  computeAdaptiveDifficulty,
  extractTfarrejCineMindWorks,
  buildLocalMetadataFallbackChallenge,
  mergeCineMindStates,
  getCanonicalCapsuleCompletionId,
  getCanonicalPairCompletionId,
} from '../src/lib/5amem/cinemind-challenge';
import { extractShortVerifiedQuotesFromWikitext } from '../src/lib/5amem/cinemind-wikiquote';
import { hasCompletedBothLanguagesForDate } from '../src/lib/5amem/capsule-storage';
import {
  createEmptyLetterReserveState,
  accumulateLettersOnCapsuleFinish,
  completePendingReserveReward,
  mergeLetterReserveStates,
  MAX_LETTER_BANK_SIZE,
  MAX_CARRYOVER_LETTERS_AFTER_REWARD,
} from '../src/lib/5amem/letter-reserve';
import {
  computeCapsuleSchoolGrade,
  computeOrderSequencePenalty,
  getOrderPenaltyForNthMistake,
  computeScrabbleHintPenalty,
  getScrabbleHintPenaltyForNthHint,
  computeScrabbleWrongAttemptPenalty,
  getScrabbleWrongAttemptPenaltyForNthMistake,
  computeMonthlyGradeCertificate,
  formatSchoolGradeScore,
} from '../src/lib/5amem/capsule-grading';
import type { CompletedCapsuleRecord } from '../src/lib/5amem/capsule-types';
import {
  FALLBACK_EN_CAPSULES,
  FALLBACK_FR_CAPSULES,
  findUnplayedFallbackCapsule,
  getFallbackCapsuleForDate,
} from '../src/lib/5amem/capsule-fallback-db';
import {
  areStoryTitlesTooSimilar,
  areWikiTermsTooSimilar,
  extractWikiEntityFromUrl,
  findCapsuleWordCollisions,
  isCapsuleAlreadyPlayed,
  isHardReplayCollision,
  isLetterGiveawayClue,
  looksLikeWrongLanguage,
  resolveStrictRecordLanguage,
  sanitizeClueNoLetterGiveaway,
} from '../src/lib/5amem/word-guard';
import { extractLearnedWordItemsForLanguage } from '../src/lib/5amem/word-recall';
import {
  __resetGroqGuardForTests,
  computeCapsuleRetryCooldownSeconds,
  getKeyCooldownRemainingSeconds,
  getNextRetryAfterSeconds,
  isGroqModelAvailable,
  recordGroqModelStatus,
  setKeyCooldown,
  withInFlightDedup,
} from '../src/lib/5amem/groq-guard';
import {
  computeNextDifficultyLevel,
  deriveCapsuleDifficultyState,
  DEFAULT_CAPSULE_DIFFICULTY_LEVEL,
} from '../src/lib/5amem/capsule-difficulty';

console.log('--- STARTING CINEMIND MYSTERY TESTS ---\n');

// TEST 1: Déclenchement strict tous les 3 paliers + réinitialisation compteur + anti-doublon
{
  let state = createEmptyCineMindState();

  const id1 = getCanonicalCapsuleCompletionId({ date: '2026-12-10', language: 'fr', isBonus: false });
  const id2 = getCanonicalCapsuleCompletionId({ date: '2026-12-10', language: 'en', isBonus: false });
  const id3 = getCanonicalCapsuleCompletionId({ date: '2026-12-11', language: 'fr', isBonus: false });

  // 1ère capsule
  let res = recordCapsuleCompletionForCineMind({ state, capsuleId: id1 });
  state = res.state;
  assert.equal(res.triggered, false);
  assert.equal(state.capsulesInCycle, 1);

  // Rejouer la même capsule ne doit pas re-incrémenter (protection rafraîchissement)
  res = recordCapsuleCompletionForCineMind({ state, capsuleId: id1 });
  assert.equal(res.triggered, false);
  assert.equal(res.state.capsulesInCycle, 1);

  // 2ème capsule
  res = recordCapsuleCompletionForCineMind({ state, capsuleId: id2 });
  state = res.state;
  assert.equal(res.triggered, false);
  assert.equal(state.capsulesInCycle, 2);

  // 3ème capsule -> déclenche le défi #1 et remet le compteur à 0
  res = recordCapsuleCompletionForCineMind({ state, capsuleId: id3 });
  state = res.state;
  assert.equal(res.triggered, true);
  assert.equal(state.capsulesInCycle, 0);
  assert.equal(state.cyclesCompletedCount, 1);
  assert.equal(state.pendingTrigger?.cycleNumber, 1);

  // Double appel sur la 3ème capsule -> ignoré
  const dup = recordCapsuleCompletionForCineMind({ state, capsuleId: id3 });
  assert.equal(dup.triggered, false);
  assert.equal(dup.state.cyclesCompletedCount, 1);

  console.log('✅ TEST 1 PASSED: Compteur 3 capsules, réinitialisation et idempotence validés.');
}

// TEST 2: Réponse, anti double-points, archivage et difficulté adaptative
{
  let state = createEmptyCineMindState();
  state = recordCapsuleCompletionForCineMind({ state, capsuleId: 'c1' }).state;
  state = recordCapsuleCompletionForCineMind({ state, capsuleId: 'c2' }).state;
  state = recordCapsuleCompletionForCineMind({ state, capsuleId: 'c3' }).state;

  const mockChallenge = buildLocalMetadataFallbackChallenge({
    cycleNumber: 1,
    triggerCapsuleId: 'c3',
    difficulty: computeAdaptiveDifficulty(state),
  });

  state = attachGeneratedCineMindChallenge(state, mockChallenge);
  assert.equal(state.pendingTrigger, null);
  assert.ok(state.activeChallenge);

  // Bonne réponse
  state = submitCineMindAnswer(state, mockChallenge.correctOptionId);
  assert.equal(state.totalAnswered, 1);
  assert.equal(state.totalCorrect, 1);
  assert.equal(state.totalPoints, mockChallenge.pointsValue);
  assert.equal(state.history.length, 1);

  // Deuxième clic / rafraîchissement -> zéro point supplémentaire
  const afterSecondSubmit = submitCineMindAnswer(state, mockChallenge.correctOptionId);
  assert.equal(afterSecondSubmit.totalPoints, mockChallenge.pointsValue);
  assert.equal(afterSecondSubmit.totalAnswered, 1);

  const dismissed = dismissAnsweredCineMindChallenge(state);
  state = dismissed.state;
  assert.equal(state.activeChallenge, null);

  // Vérifier progression adaptative de difficulté
  assert.equal(
    computeAdaptiveDifficulty({ recentResults: [true, true, true], currentStreak: 3, totalAnswered: 3 }),
    'hard'
  );
  assert.equal(
    computeAdaptiveDifficulty({ recentResults: [false, false], currentStreak: 0, totalAnswered: 2 }),
    'easy'
  );
  assert.equal(
    computeAdaptiveDifficulty({ recentResults: [true, false], currentStreak: 0, totalAnswered: 2 }),
    'medium'
  );

  console.log('✅ TEST 2 PASSED: Points uniques, historique persistant et difficulté adaptative vérifiés.');
}

// TEST 3: Filtrage Wikiquote (expressions courtes, droits d'auteur, anti-spoilers, personnage vérifié)
{
  const sampleWikitext = `
== Citations ==
* '''Walter White''': Say my name.
* '''Unknown Extra''': I am the danger and you cannot stop me now!
* '''Walter White''': Breaking Bad is the best title ever written for television.
* '''Jesse Pinkman''': Yeah Mr. White! Yeah science!
* '''Walter White''': Hank is dead and killed in the desert ending spoiler.
* '''Walter White''': Ceci est une très longue réplique qui dépasse largement la limite autorisée afin de protéger les droits d'auteur et éviter de copier un long script complet.
* '''Skyler''': Line one of dialogue
: '''Walter White''': Line two reply making this a dialogue block
== External links ==
* '''Archive''': External quote note
`;

  const extracted = extractShortVerifiedQuotesFromWikitext({
    wikitext: sampleWikitext,
    language: 'fr',
    titles: ['Breaking Bad'],
    tmdbCharacters: ["Walter 'Heisenberg' White", 'Jesse Pinkman'],
    usedExpressionHashes: ['say my name'],
  });

  // "Say my name." exclu car hash déjà utilisé ; titre exclu ; spoiler exclu ; trop long exclu ; dialogue multi-ligne exclu ; section External links exclue
  assert.equal(extracted.length, 2);
  const jesseQuote = extracted.find((q) => q.expression.includes('Yeah science'));
  const unknownSpeakerQuote = extracted.find((q) => q.expression.includes('danger'));
  assert.ok(jesseQuote);
  assert.equal(jesseQuote?.character, 'Jesse Pinkman');
  // Unknown Extra absent du cast TMDB -> character doit être null (uniquement si vérifié!)
  assert.equal(unknownSpeakerQuote?.character, null);

  console.log('✅ TEST 3 PASSED: Filtrage strict Wikiquote (courtes, non réutilisées, sans spoiler ni dialogue long, personnage vérifié).');
}

// TEST 4: Lecture seule Tfarrej, mélange Films/Séries, et masquage de l'indice Film/Série si mixte
{
  const fakeProfile: any = {
    uid: 'u1',
    email: 'test@kolyoum.app',
    personalizationComplete: true,
    createdAt: Date.now(),
    seenMoviesData: [
      { title: 'Inception', year: 2010, genres: ['Science-Fiction'], rating: 9 },
      { title: 'test00', year: 2020 },
    ],
    seenSeriesData: [{ title: 'Dark', year: 2017, genres: ['Mystère'], rating: 9 }],
    moviesToWatch: ['Dune'],
  };

  const { watched, watchlist } = extractTfarrejCineMindWorks(fakeProfile);
  assert.equal(watched.length, 2);
  assert.equal(watched.some((w) => w.title === 'test00'), false);
  assert.equal(watchlist.length, 1);
  // Tfarrej non modifié
  assert.equal(fakeProfile.seenMoviesData.length, 2);

  // Contrôle cohérence showMediaTypeHint : ne doit être true que si les 4 choix ont le même mediaType
  const challenge = buildLocalMetadataFallbackChallenge({
    cycleNumber: 2,
    triggerCapsuleId: 'c6',
    difficulty: 'medium',
    userProfile: fakeProfile,
  });
  assert.equal(challenge.options.length, 4);
  const allSame = challenge.options.every((o) => o.mediaType === challenge.answerMediaType);
  assert.equal(challenge.showMediaTypeHint, allSame);

  console.log('✅ TEST 4 PASSED: Lecture seule Tfarrej et règle showMediaTypeHint validées.');
}

// TEST 5: Fusion sans perte local <-> Firestore
{
  const local = submitCineMindAnswer(
    attachGeneratedCineMindChallenge(
      recordCapsuleCompletionForCineMind({
        state: recordCapsuleCompletionForCineMind({
          state: recordCapsuleCompletionForCineMind({ state: createEmptyCineMindState(), capsuleId: 'a1' }).state,
          capsuleId: 'a2',
        }).state,
        capsuleId: 'a3',
      }).state,
      buildLocalMetadataFallbackChallenge({ cycleNumber: 1, triggerCapsuleId: 'a3', difficulty: 'medium' })
    ),
    'invalid'
  );

  const remote = createEmptyCineMindState();
  const merged = mergeCineMindStates(local, remote);
  assert.equal(merged.processedCapsuleIds.length, 3);
  assert.equal(merged.history.length, 1);
  assert.equal(merged.usedExpressionHashes.length, 1);

  console.log('✅ TEST 5 PASSED: Fusion bidirectionnelle local/Firestore sans perte.');
}

// TEST 6: Règle FR + EN = 1 capsule jouée (CinéMind + Réserve de Lettres)
{
  const makeRec = (date: string, language: 'fr' | 'en', isBonus = false): any => ({
    date,
    completedAt: Date.now(),
    language,
    theme: 'Test',
    rareWord: { word: 'Test', definition: 'Def' },
    expression: { phrase: 'Expr', meaning: 'Meaning', lang: language },
    scrabbleWord: 'MOT',
    quizSuccess: true,
    streak: 1,
    isBonus,
  });

  // Seulement FR -> pas encore 1 capsule complète
  assert.equal(hasCompletedBothLanguagesForDate([makeRec('2026-12-13', 'fr')], '2026-12-13'), false);
  // Seulement EN -> pas encore 1 capsule complète
  assert.equal(hasCompletedBothLanguagesForDate([makeRec('2026-12-13', 'en')], '2026-12-13'), false);
  // Bonus ne remplace pas la paire quotidienne
  assert.equal(
    hasCompletedBothLanguagesForDate([makeRec('2026-12-13', 'fr'), makeRec('2026-12-13', 'en', true)], '2026-12-13'),
    false
  );
  // FR + EN -> 1 capsule complète validée !
  assert.equal(
    hasCompletedBothLanguagesForDate([makeRec('2026-12-13', 'fr'), makeRec('2026-12-13', 'en')], '2026-12-13'),
    true
  );

  let reserve = createEmptyLetterReserveState();
  reserve = accumulateLettersOnCapsuleFinish({
    state: reserve,
    extraLetters: ['A', 'B'],
    capsuleId: '2026-12-13-fr',
    shouldIncrementCycle: false,
    cycleCapsuleId: getCanonicalPairCompletionId('2026-12-13'),
  });
  assert.equal(reserve.letterBank.length, 2);
  assert.equal(reserve.capsulesInCycle, 0);

  reserve = accumulateLettersOnCapsuleFinish({
    state: reserve,
    extraLetters: ['C', 'D'],
    capsuleId: '2026-12-13-en',
    shouldIncrementCycle: true,
    cycleCapsuleId: getCanonicalPairCompletionId('2026-12-13'),
  });
  assert.equal(reserve.letterBank.length, 4);
  assert.equal(reserve.capsulesInCycle, 1);

  console.log('✅ TEST 6 PASSED: Une capsule jouée exige bien FR + EN dans la même journée.');
}

// TEST 7: Note scolaire /20 distincte pour Français et English
{
  const frPerfect = computeCapsuleSchoolGrade({
    language: 'fr',
    step1FirstTry: true,
    step2FirstTry: true,
    step3FirstTry: true,
    step4CorrectCount: 3,
    step4TotalCount: 3,
    hasWordRecall: false,
    scrabbleHintsUsed: 0,
    scrabbleRevealedSolution: false,
  });
  assert.equal(frPerfect.score, 20);
  assert.equal(formatSchoolGradeScore(18.5, 'fr'), '18,5');
  assert.equal(frPerfect.mention, 'Félicitations');

  const enWithHintAndRetry = computeCapsuleSchoolGrade({
    language: 'en',
    step1FirstTry: false, // -1
    step2FirstTry: true,
    step3FirstTry: true,
    step4CorrectCount: 3,
    step4TotalCount: 3,
    hasWordRecall: false,
    scrabbleHintsUsed: 1, // -0.5
    scrabbleRevealedSolution: false,
  });
  assert.equal(enWithHintAndRetry.score, 18.5);
  assert.equal(formatSchoolGradeScore(enWithHintAndRetry.score, 'en'), '18.5');
  assert.equal(enWithHintAndRetry.mention, 'Excellent');

  const solvedWithSolution = computeCapsuleSchoolGrade({
    language: 'fr',
    step1FirstTry: true,
    step2FirstTry: true,
    step3FirstTry: true,
    step4CorrectCount: 2,
    step4TotalCount: 3, // -1
    hasWordRecall: false,
    scrabbleRevealedSolution: true, // -3.5
  });
  assert.equal(solvedWithSolution.score, 15.5);
  assert.equal(formatSchoolGradeScore(solvedWithSolution.score, 'fr'), '15,5');

  console.log('✅ TEST 7 PASSED: Calcul des notes /20 par langue (FR et EN) validé.');
}

// TEST 8: Difficulté adaptative indépendante par langue (> 18 monte, 15..18 garde, < 15 baisse)
{
  assert.equal(computeNextDifficultyLevel(2, 18.5), 3);
  assert.equal(computeNextDifficultyLevel(2, 18), 2);
  assert.equal(computeNextDifficultyLevel(2, 15), 2);
  assert.equal(computeNextDifficultyLevel(2, 14.5), 1);
  assert.equal(computeNextDifficultyLevel(4, 20), 4);
  assert.equal(computeNextDifficultyLevel(1, 8), 1);

  const history: any[] = [
    {
      date: '2026-12-10',
      completedAt: 1000,
      language: 'fr',
      theme: 'T1',
      rareWord: { word: 'A', definition: 'B' },
      expression: { phrase: 'E1', meaning: 'M1', lang: 'fr' },
      scrabbleWord: 'MOT',
      quizSuccess: true,
      streak: 1,
      schoolGrade: { score: 19, outOf: 20, appreciation: 'Excellent' }, // FR: 2 -> 3
    },
    {
      date: '2026-12-10',
      completedAt: 2000,
      language: 'en',
      theme: 'T2',
      rareWord: { word: 'C', definition: 'D' },
      expression: { phrase: 'E2', meaning: 'M2', lang: 'en' },
      scrabbleWord: 'WORD',
      quizSuccess: true,
      streak: 1,
      schoolGrade: { score: 13.5, outOf: 20, appreciation: 'Keep Going' }, // EN: 2 -> 1
    },
    {
      date: '2026-12-11',
      completedAt: 3000,
      language: 'fr',
      theme: 'T3',
      rareWord: { word: 'E', definition: 'F' },
      expression: { phrase: 'E3', meaning: 'M3', lang: 'fr' },
      scrabbleWord: 'CLAIR',
      quizSuccess: true,
      streak: 2,
      schoolGrade: { score: 16.5, outOf: 20, appreciation: 'Très Bien' }, // FR reste 3 (entre 15 et 18)
    },
  ];

  const derived = deriveCapsuleDifficultyState(history);
  assert.equal(DEFAULT_CAPSULE_DIFFICULTY_LEVEL, 2);
  assert.equal(derived.fr.level, 3);
  assert.equal(derived.en.level, 1);

  console.log('✅ TEST 8 PASSED: Difficulté adaptative par langue (>18, 15..18, <15) validée.');
}

// TEST 9 & 10: Plafond strict de lettres (< alphabet) & clôture sans résurrection de Réserve
{
  let reserve = createEmptyLetterReserveState();
  const alphabetLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  for (let i = 0; i < 15; i++) {
    reserve = accumulateLettersOnCapsuleFinish({
      state: reserve,
      extraLetters: alphabetLetters.slice(i % 10, (i % 10) + 6),
      capsuleId: `cap-${i}-fr`,
      shouldIncrementCycle: true,
      cycleCapsuleId: `pair-${i}`,
    });
  }
  assert.ok(
    reserve.letterBank.length <= MAX_LETTER_BANK_SIZE,
    `La réserve (${reserve.letterBank.length}) ne doit jamais dépasser ${MAX_LETTER_BANK_SIZE}`
  );
  assert.ok(reserve.letterBank.length < 26, 'Doit rester strictement inférieur aux 26 lettres de l’alphabet');

  assert.ok(reserve.pendingReward, 'Une récompense devrait être débloquée après >= 8 capsules');
  const staleRemoteWithPending = { ...reserve, updatedAt: Date.now() + 5000 };

  const finalized = completePendingReserveReward({
    state: reserve,
    assembledByUser: true,
    addedToWatchlist: true,
  });
  assert.equal(finalized.pendingReward, null);
  assert.equal(finalized.capsulesInCycle, 0);
  assert.ok(
    finalized.letterBank.length <= MAX_CARRYOVER_LETTERS_AFTER_REWARD,
    `Le reliquat après finalisation (${finalized.letterBank.length}) doit être compacté`
  );

  // Fusion avec un snapshot Firestore retardataire ayant encore l'ancienne pendingReward
  const mergedAfterSync = mergeLetterReserveStates(finalized, staleRemoteWithPending);
  assert.equal(
    mergedAfterSync.pendingReward,
    null,
    'Un défi déjà finalisé ne doit jamais réapparaître après synchronisation Firestore'
  );
  assert.ok(mergedAfterSync.letterBank.length <= MAX_LETTER_BANK_SIZE);

  console.log('✅ TEST 9 & 10 PASSED: Plafond de lettres (< 26) et finalisation anti-résurrection validés.');
}

// TEST 11: Pénalités progressives sur les erreurs de Séquence Logique (-0,5, -1, -2, -3...)
{
  assert.equal(getOrderPenaltyForNthMistake(0), 0);
  assert.equal(getOrderPenaltyForNthMistake(1), 0.5);
  assert.equal(getOrderPenaltyForNthMistake(2), 1);
  assert.equal(getOrderPenaltyForNthMistake(3), 2);
  assert.equal(getOrderPenaltyForNthMistake(4), 3);

  assert.equal(computeOrderSequencePenalty(0), 0);
  assert.equal(computeOrderSequencePenalty(1), 0.5);
  assert.equal(computeOrderSequencePenalty(2), 1.5);
  assert.equal(computeOrderSequencePenalty(3), 3.5);
  assert.equal(computeOrderSequencePenalty(4), 6.5);
  assert.equal(computeOrderSequencePenalty(10), 8);

  const grade1 = computeCapsuleSchoolGrade({
    language: 'fr',
    step1FirstTry: true,
    step2FirstTry: true,
    step3FirstTry: false,
    step3OrderMistakes: 1,
    step4CorrectCount: 3,
    step4TotalCount: 3,
    hasWordRecall: false,
  });
  assert.equal(grade1.score, 19.5);

  const grade2 = computeCapsuleSchoolGrade({
    language: 'fr',
    step1FirstTry: true,
    step2FirstTry: true,
    step3FirstTry: false,
    step3OrderMistakes: 2,
    step4CorrectCount: 3,
    step4TotalCount: 3,
    hasWordRecall: false,
  });
  assert.equal(grade2.score, 18.5);

  const grade3 = computeCapsuleSchoolGrade({
    language: 'fr',
    step1FirstTry: true,
    step2FirstTry: true,
    step3FirstTry: false,
    step3OrderMistakes: 3,
    step4CorrectCount: 3,
    step4TotalCount: 3,
    hasWordRecall: false,
  });
  assert.equal(grade3.score, 16.5);

  console.log('✅ TEST 11 PASSED: Pénalités progressives Séquence Logique (-0,5 / -1 / -2...) validées.');
}

// TEST 12: Aléatoire par joueur + anti-rejeu sur histoires quasi-identiques
{
  const seenIds = new Set<string>();
  for (const player of ['uid-alpha', 'uid-beta', 'uid-gamma', 'uid-delta', 'uid-epsilon', 'uid-zeta']) {
    const cap = getFallbackCapsuleForDate('2026-12-19', 'fr', [], {}, 2, player);
    seenIds.add(cap.climax.storyTitle);
  }
  assert.ok(seenIds.size >= 2, `Les joueurs devraient obtenir des capsules variées le même jour (obtenu: ${seenIds.size})`);

  const first = getFallbackCapsuleForDate('2026-12-19', 'fr', [], {}, 2, 'uid-alpha');
  const second = getFallbackCapsuleForDate(
    '2026-12-20',
    'fr',
    [first.rareWord.word, first.climax.targetWord],
    {
      storyTitles: [first.climax.storyTitle],
      expressions: [first.expression.expression],
    },
    2,
    'uid-alpha'
  );
  assert.notEqual(
    second.climax.storyTitle,
    first.climax.storyTitle,
    'Une histoire déjà jouée ne doit jamais être rejouée'
  );

  // Détection de titre d'histoire quasi-identique
  const reworded = {
    ...first,
    climax: { ...first.climax, storyTitle: `Le mystère du ${first.climax.storyTitle}` },
  };
  const collision = findCapsuleWordCollisions(reworded, [], {
    storyTitles: [first.climax.storyTitle],
  });
  assert.equal(collision.hasCollision, true);
  assert.equal(collision.source, 'history_storyTitle');

  console.log('✅ TEST 12 PASSED: Aléatoire par joueur et blocage anti-rejeu (titres proches inclus) validés.');
}

// TEST 13: Pénalités progressives des indices (hint) du puzzle final Scrabble
{
  assert.equal(getScrabbleHintPenaltyForNthHint(0), 0);
  assert.equal(getScrabbleHintPenaltyForNthHint(1), 0.5);
  assert.equal(getScrabbleHintPenaltyForNthHint(2), 1);
  assert.equal(getScrabbleHintPenaltyForNthHint(3), 0.5);

  assert.equal(computeScrabbleHintPenalty(0), 0);
  assert.equal(computeScrabbleHintPenalty(1), 0.5);
  assert.equal(computeScrabbleHintPenalty(2), 1.5);
  assert.equal(computeScrabbleHintPenalty(3), 2);
  assert.equal(computeScrabbleHintPenalty(10), 3, 'Plafond des pénalités d’indices à 3 pts');

  const baseInput = {
    language: 'fr' as const,
    step1FirstTry: true,
    step2FirstTry: true,
    step3FirstTry: true,
    step4CorrectCount: 3,
    step4TotalCount: 3,
    hasWordRecall: false,
  };

  assert.equal(
    computeCapsuleSchoolGrade({ ...baseInput, scrabbleHintsUsed: 1 }).score,
    19.5,
    '1er indice Scrabble : -0,5 pt'
  );
  assert.equal(
    computeCapsuleSchoolGrade({ ...baseInput, scrabbleHintsUsed: 2 }).score,
    18.5,
    '2e indice Scrabble : -0,5 puis -1 pt (cumul -1,5 pt)'
  );
  assert.equal(
    computeCapsuleSchoolGrade({
      ...baseInput,
      scrabbleHintsUsed: 2,
      scrabbleRevealedSolution: true,
    }).score,
    16.5,
    'Solution révélée après 2 indices : pénalité max(3,5, 1,5) = -3,5 pts'
  );

  console.log('✅ TEST 13 PASSED: Pénalités d’indices Scrabble (1er: -0,5, 2e: -1, plafond 3) validées.');
}

// TEST 14: Attestation mensuelle des moyennes par langue (Wrap-Up)
{
  const makeRecord = (
    date: string,
    language: 'fr' | 'en',
    score?: number
  ): CompletedCapsuleRecord => ({
    date,
    language,
    completedAt: Date.now(),
    theme: 'Test',
    rareWord: { word: 'Test', definition: 'Test' },
    expression: { phrase: 'Test', meaning: 'Test', lang: language },
    scrabbleWord: 'TEST',
    quizSuccess: true,
    streak: 1,
    ...(typeof score === 'number'
      ? {
          schoolGrade: {
            score,
            outOf: 20,
            mention: 'Bien',
            appreciation: 'Ok',
          },
        }
      : {}),
  });

  const cert = computeMonthlyGradeCertificate(
    [
      makeRecord('2026-12-01', 'fr', 18),
      makeRecord('2026-12-02', 'fr', 19.5),
      makeRecord('2026-12-03', 'en', 14),
      makeRecord('2026-12-04', 'en', 16),
      makeRecord('2026-12-05', 'en', 15),
      makeRecord('2026-12-06', 'fr'), // non notée : ignorée
      makeRecord('2026-11-30', 'fr', 10), // autre mois : ignorée
    ],
    2026,
    11 // Décembre (0-indexed)
  );

  assert.equal(cert.totalGraded, 5);
  assert.ok(cert.fr && cert.en);
  assert.equal(cert.fr.count, 2);
  assert.equal(cert.fr.average, 18.8);
  assert.equal(cert.fr.best, 19.5);
  assert.equal(cert.fr.mention, 'Félicitations');

  assert.equal(cert.en.count, 3);
  assert.equal(cert.en.average, 15);
  assert.equal(cert.en.best, 16);
  assert.equal(cert.en.mention, 'Good');

  const emptyCert = computeMonthlyGradeCertificate([], 2026, 11);
  assert.equal(emptyCert.totalGraded, 0);
  assert.equal(emptyCert.fr, null);
  assert.equal(emptyCert.en, null);

  console.log('✅ TEST 14 PASSED: Attestation mensuelle FR/EN (moyennes, meilleures notes, filtrage mois) validée.');
}

// TEST 15: Pénalités progressives des tentatives complètes erronées au Scrabble final
{
  assert.equal(getScrabbleWrongAttemptPenaltyForNthMistake(0), 0);
  assert.equal(getScrabbleWrongAttemptPenaltyForNthMistake(1), 0.5);
  assert.equal(getScrabbleWrongAttemptPenaltyForNthMistake(2), 1);
  assert.equal(getScrabbleWrongAttemptPenaltyForNthMistake(4), 1);

  assert.equal(computeScrabbleWrongAttemptPenalty(0), 0);
  assert.equal(computeScrabbleWrongAttemptPenalty(1), 0.5);
  assert.equal(computeScrabbleWrongAttemptPenalty(2), 1.5);
  assert.equal(computeScrabbleWrongAttemptPenalty(3), 2.5);
  assert.equal(computeScrabbleWrongAttemptPenalty(10), 5, 'Plafond des tentatives fausses à 5 pts');

  const baseInput = {
    language: 'fr' as const,
    step1FirstTry: true,
    step2FirstTry: true,
    step3FirstTry: true,
    step4CorrectCount: 3,
    step4TotalCount: 3,
    hasWordRecall: false,
  };

  assert.equal(
    computeCapsuleSchoolGrade({ ...baseInput, scrabbleWrongAttempts: 1 }).score,
    19.5,
    '1re tentative fausse au Scrabble : -0,5 pt'
  );
  assert.equal(
    computeCapsuleSchoolGrade({ ...baseInput, scrabbleWrongAttempts: 2 }).score,
    18.5,
    '2 tentatives fausses au Scrabble : -1,5 pt'
  );
  assert.equal(
    computeCapsuleSchoolGrade({
      ...baseInput,
      scrabbleHintsUsed: 2,
      scrabbleWrongAttempts: 2,
    }).score,
    17,
    '2 indices (-1,5) + 2 tentatives fausses (-1,5) = -3 pts'
  );
  assert.equal(
    computeCapsuleSchoolGrade({
      ...baseInput,
      scrabbleHintsUsed: 1,
      scrabbleWrongAttempts: 2,
      scrabbleRevealedSolution: true,
    }).score,
    15,
    'Solution révélée (-3,5) + 2 tentatives fausses (-1,5) = -5 pts'
  );

  console.log('✅ TEST 15 PASSED: Pénalités tentatives fausses Scrabble (1re: -0,5, 2e+: -1, plafond 5) validées.');
}

// TEST 16: Anti-rejeu strict & détection des sujets proches (inter-langues + exhaustion fallbacks)
{
  assert.equal(
    extractWikiEntityFromUrl('https://fr.wikipedia.org/wiki/Passage_du_Rubicon'),
    'Passage du Rubicon'
  );
  assert.equal(
    extractWikiEntityFromUrl('https://fr.wikipedia.org/w/index.php?search=Test'),
    undefined
  );

  // Sujets Wikipédia identiques ou proches (FR <-> EN inclus)
  assert.equal(areWikiTermsTooSimilar('La Joconde', 'Mona Lisa'), true);
  assert.equal(areWikiTermsTooSimilar('Passage du Rubicon', 'Crossing the Rubicon'), true);
  assert.equal(areWikiTermsTooSimilar('Islande', 'Iceland'), true);
  assert.equal(areWikiTermsTooSimilar('Hedy Lamarr', 'Ada Lovelace'), false);

  // Titres d'histoires quasi-identiques avec entité commune
  assert.equal(
    areStoryTitlesTooSimilar('Le Voleur de la Joconde', 'La Joconde disparue'),
    true
  );
  assert.equal(
    areStoryTitlesTooSimilar('La Réponse de César au Rubicon', 'César franchit le Rubicon'),
    true
  );
  assert.equal(
    areStoryTitlesTooSimilar('Le Secret du Kintsugi', 'Kintsugi et l’art de réparer'),
    true
  );
  assert.equal(
    areStoryTitlesTooSimilar('Les Flammes du Ciel Polaire', 'Le Manuscrit de Vienne'),
    false
  );

  // Capsule candidate bloquée contre un historique Firestore via storyUrl même sans wikiSearchTerm
  const firstFallback = FALLBACK_FR_CAPSULES[0]; // La Joconde
  const nearDuplicateCandidate = {
    ...firstFallback,
    id: 'capsule-new-en',
    language: 'en' as const,
    rareWord: { ...firstFallback.rareWord, word: 'Discerning' },
    expression: { ...firstFallback.expression, expression: 'See through the fog', language: 'en' as const },
    climax: {
      ...firstFallback.climax,
      storyTitle: 'The Missing Mona Lisa Painting',
      wikiSearchTerm: 'Mona Lisa',
      targetWord: 'FORGERY',
    },
  };
  const historicalRecord: CompletedCapsuleRecord = {
    date: '2026-12-01',
    completedAt: Date.now() - 86400000,
    language: 'fr',
    theme: firstFallback.theme,
    tagline: firstFallback.tagline,
    rareWord: { word: firstFallback.rareWord.word, definition: firstFallback.rareWord.definition },
    expression: { phrase: firstFallback.expression.expression, meaning: firstFallback.expression.meaningFR, lang: 'fr' },
    scrabbleWord: firstFallback.climax.targetWord,
    quizSuccess: true,
    streak: 1,
    storyTitle: firstFallback.climax.storyTitle,
    storyUrl: firstFallback.climax.storyUrl,
  };

  const replayCheck = isCapsuleAlreadyPlayed(nearDuplicateCandidate, [historicalRecord]);
  assert.equal(replayCheck.hasCollision, true);
  assert.equal(isHardReplayCollision(replayCheck.source), true);

  // Quand toutes les capsules de secours ont été jouées, findUnplayedFallbackCapsule DOIT retourner null
  const allPlayedWords = FALLBACK_FR_CAPSULES.flatMap((c) => [c.rareWord.word, c.climax.targetWord]);
  const allPlayedTitles = FALLBACK_FR_CAPSULES.map((c) => c.climax.storyTitle);
  const allPlayedWiki = FALLBACK_FR_CAPSULES.map((c) => c.climax.wikiSearchTerm || '');
  const exhausted = findUnplayedFallbackCapsule(
    '2026-12-20',
    'fr',
    allPlayedWords,
    { storyTitles: allPlayedTitles, wikiTerms: allPlayedWiki },
    2,
    'veteran-user'
  );
  assert.equal(
    exhausted,
    null,
    'Ne jamais retourner silencieusement une capsule déjà jouée quand tous les fallbacks sont épuisés'
  );

  console.log('✅ TEST 16 PASSED: Anti-rejeu strict inter-langues, détection sujets proches et blocage fallback épuisé validés.');
}

// TEST 17: Séparation stricte FR/EN dans le rappel de mots appris & indices Scrabble sans lettres données
{
  const mixedRecords: CompletedCapsuleRecord[] = [
    {
      date: '2026-12-01',
      completedAt: 1,
      language: 'fr',
      theme: 'Lucidité',
      rareWord: { word: 'Perspicacité', definition: 'Acuité permettant de discerner ce qui échappe au regard.' },
      expression: { phrase: 'Ne pas être dupe', meaning: 'Garder un esprit critique.', lang: 'fr' },
      scrabbleWord: 'SAGACITE',
      quizSuccess: true,
      streak: 1,
    },
    {
      date: '2026-12-02',
      completedAt: 2,
      language: 'en',
      theme: 'Mixed Bug Record',
      rareWord: { word: 'Tergiverser', definition: 'User de détours pour retarder une décision claire.' },
      expression: { phrase: 'Tourner autour du pot', meaning: 'Éviter le vrai sujet.', lang: 'en' },
      scrabbleWord: 'TEMERITE',
      quizSuccess: true,
      streak: 2,
    },
    {
      date: '2026-12-03',
      completedAt: 3,
      language: 'en',
      theme: 'Contradictory Lang',
      rareWord: { word: 'Sérénité', definition: 'Calme profond de l’esprit face au tumulte.' },
      expression: { phrase: 'Stay calm', meaning: 'Keep your cool.', lang: 'fr' },
      scrabbleWord: 'PEACE',
      quizSuccess: true,
      streak: 3,
    },
    {
      date: '2026-12-04',
      completedAt: 4,
      language: 'en',
      theme: 'Ocean Logic',
      rareWord: { word: 'Orbit', definition: 'The curved path a moon or satellite follows around a planet.' },
      expression: { phrase: 'Once in a blue moon', meaning: 'Happens very rarely.', lang: 'en' },
      scrabbleWord: 'ECLIPSE',
      quizSuccess: true,
      streak: 4,
    },
  ];

  assert.equal(resolveStrictRecordLanguage(mixedRecords[2]), null, 'Langue contradictoire doit être ignorée');
  assert.equal(looksLikeWrongLanguage('User de détours pour retarder une décision claire.', 'en'), true);
  assert.equal(looksLikeWrongLanguage('The curved path a moon follows around a planet.', 'fr'), true);

  const enPool = extractLearnedWordItemsForLanguage(mixedRecords, 'en');
  assert.deepEqual(enPool.map((w) => w.word), ['Orbit'], 'En anglais, aucun mot français ne doit apparaître');
  const frPool = extractLearnedWordItemsForLanguage(mixedRecords, 'fr');
  assert.deepEqual(frPool.map((w) => w.word), ['Perspicacité'], 'En français, aucun mot anglais ni contradictoire ne doit apparaître');

  // Indices Scrabble : zéro fuite "commence par..." / "starts with..."
  assert.equal(isLetterGiveawayClue('Commence par A et finit par E.'), true);
  assert.equal(isLetterGiveawayClue('Starts with L and glows softly.'), true);
  assert.equal(isLetterGiveawayClue('Un rideau de soie lumineuse dans le ciel polaire.'), false);

  const sanitizedFr = sanitizeClueNoLetterGiveaway({
    clue: 'Commence par E et finit par E.',
    fallbackExpression: 'Une œuvre de pierre bâtie pour traverser les siècles.',
    targetWord: 'EDIFICE',
    language: 'fr',
  });
  assert.equal(sanitizedFr, 'Une œuvre de pierre bâtie pour traverser les siècles.');

  const sanitizedEn = sanitizeClueNoLetterGiveaway({
    clue: 'Starts with C and has 4 letters.',
    targetWord: 'CODE',
    language: 'en',
  });
  assert.equal(isLetterGiveawayClue(sanitizedEn), false);

  const sanitizedCascade = sanitizeClueNoLetterGiveaway({
    clue: 'Commence par E et se termine par E.',
    fallbackExpressions: [
      'Un édifice désigne un grand monument de pierre.', // contient le mot cible -> ignoré
      'Grande construction monumentale bâtie pour traverser les siècles.', // propre -> retenu !
    ],
    targetWord: 'EDIFICE',
    language: 'fr',
  });
  assert.equal(sanitizedCascade, 'Grande construction monumentale bâtie pour traverser les siècles.');

  for (const cap of [...FALLBACK_FR_CAPSULES, ...FALLBACK_EN_CAPSULES]) {
    assert.equal(
      isLetterGiveawayClue(cap.climax.mysteryClue),
      false,
      `mysteryClue fallback invalide pour ${cap.id}: ${cap.climax.mysteryClue}`
    );
    assert.equal(
      isLetterGiveawayClue(cap.climax.secondaryClue),
      false,
      `secondaryClue fallback invalide pour ${cap.id}: ${cap.climax.secondaryClue}`
    );
  }

  console.log('✅ TEST 17 PASSED: Isolation stricte FR/EN du rappel de mots et indices expressifs sans lettres révélées validés.');
}

// TEST 18: Circuit breaker Groq (403/404 6h, 429 Retry-After, dedup in-flight et cooldown par clé)
{
  __resetGroqGuardForTests();
  const t0 = 1_000_000;

  assert.equal(isGroqModelAvailable('openai/gpt-oss-120b', t0), true);
  recordGroqModelStatus('openai/gpt-oss-120b', 403, null, t0);
  assert.equal(isGroqModelAvailable('openai/gpt-oss-120b', t0 + 10_000), false, '403 doit bloquer immédiatement le modèle');
  assert.equal(isGroqModelAvailable('openai/gpt-oss-120b', t0 + 6 * 60 * 60 * 1000 + 1), true, 'Blocage 403 expiré après 6h');

  // Re-bloquer gpt-oss-120b à t0 pour vérifier que seul qwen (429, Retry-After 75s) fixe le cooldown
  recordGroqModelStatus('openai/gpt-oss-120b', 403, null, t0);
  recordGroqModelStatus('qwen/qwen3.8-27b', 429, '75', t0);
  assert.equal(isGroqModelAvailable('qwen/qwen3.8-27b', t0 + 30_000), false);
  assert.equal(getNextRetryAfterSeconds(['qwen/qwen3.8-27b', 'openai/gpt-oss-120b'], t0), 75);
  assert.equal(isGroqModelAvailable('qwen/qwen3.8-27b', t0 + 76_000), true);

  setKeyCooldown('2026-12-26::fr::uid1', 90, t0);
  assert.equal(getKeyCooldownRemainingSeconds('2026-12-26::fr::uid1', t0 + 10_000), 80);
  assert.equal(getKeyCooldownRemainingSeconds('2026-12-26::fr::uid1', t0 + 95_000), 0);

  let factoryRuns = 0;
  const runDedup = () =>
    withInFlightDedup('same-key', async () => {
      factoryRuns += 1;
      await new Promise((r) => setTimeout(r, 20));
      return 'ok';
    });
  Promise.all([runDedup(), runDedup(), runDedup()]).then((results) => {
    assert.deepEqual(results, ['ok', 'ok', 'ok']);
    assert.equal(factoryRuns, 1, '3 appels concurrents doivent partager 1 seule requête Groq');
  });

  console.log('✅ TEST 18 PASSED: Circuit breaker Groq (403/429), cooldown et déduplication in-flight validés.');
}

// TEST 19: Cooldown proportionné selon le type d'échec (validation vs 429/timeout vs blocage total)
{
  __resetGroqGuardForTests();
  const t0 = 2_000_000;
  const models = ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'];

  // Tous les modèles sont sains -> simple validation_error = 15s (au lieu de 90s)
  assert.equal(
    computeCapsuleRetryCooldownSeconds(models, ['qwen3.8-27b:validation_error', 'gpt-oss-120b:validation_error'], t0),
    15
  );
  // Modèles sains mais 429/timeout transitoire sur une tentative = 30s
  assert.equal(
    computeCapsuleRetryCooldownSeconds(models, ['qwen3.8-27b:rate_limited_429', 'gpt-oss-120b:validation_error'], t0),
    30
  );
  assert.equal(
    computeCapsuleRetryCooldownSeconds(models, ['qwen3.8-27b:timeout'], t0),
    30
  );
  // Tous les modèles bloqués en 429 -> délai exact du garde-fou
  recordGroqModelStatus(models[0], 429, '65', t0);
  recordGroqModelStatus(models[1], 429, '80', t0);
  recordGroqModelStatus(models[2], 429, '90', t0);
  assert.equal(
    computeCapsuleRetryCooldownSeconds(models, ['qwen3.8-27b:rate_limited_429'], t0),
    65
  );

  console.log('✅ TEST 19 PASSED: Cooldown proportionné (15s validation / 30s 429-timeout / exact si tout bloqué) validé.');
}

console.log('\n🎉 ALL CINEMIND MYSTERY TESTS PASSED!');
