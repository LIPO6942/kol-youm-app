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
} from '../src/lib/5amem/cinemind-challenge';
import { extractShortVerifiedQuotesFromWikitext } from '../src/lib/5amem/cinemind-wikiquote';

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

console.log('\n🎉 ALL CINEMIND MYSTERY TESTS PASSED!');
