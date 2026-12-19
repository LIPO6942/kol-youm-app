import assert from 'node:assert/strict';
import {
  normalizeMovieTitleKey,
  isApproximateViewingDate,
  formatReunionViewingDate,
  convertLegacyCastEntryToCompact,
  findMovieReunions,
  type CompactMovieCredits,
} from '../src/lib/tfarrej/movie-reunion-utils';
import type { SeenMovie } from '../src/lib/firebase/firestore';

console.log('--- STARTING MOVIE REUNION TESTS ---\n');

// TEST 1: Normalisation des titres
{
  assert.equal(normalizeMovieTitleKey('Inception (2010)'), 'inception');
  assert.equal(normalizeMovieTitleKey('Le Fabuleux Destin [VF]'), 'lefabuleuxdestin');
  assert.equal(normalizeMovieTitleKey("Schindler's List"), 'schindlerslist');
  console.log('✅ TEST 1 PASSED: Normalisation des titres.');
}

// TEST 2: Dates approximatives vs exactes
{
  const approxJun = new Date(2024, 5, 1, 0, 0, 0).getTime();
  const approxJul = new Date(2023, 6, 1, 12, 0, 0).getTime();
  const exact = new Date(2026, 2, 14, 21, 15, 0).getTime();

  assert.equal(isApproximateViewingDate(approxJun), true);
  assert.equal(isApproximateViewingDate(approxJul), true);
  assert.equal(isApproximateViewingDate(exact), false);

  assert.equal(formatReunionViewingDate(approxJun), 'vers 2024');
  assert.equal(formatReunionViewingDate(approxJul), 'vers 2023');
  assert.match(formatReunionViewingDate(exact), /14/);
  assert.match(formatReunionViewingDate(exact), /2026/);
  assert.equal(formatReunionViewingDate(undefined), 'date non précisée');
  console.log('✅ TEST 2 PASSED: Formatage dates approximatives et exactes.');
}

// TEST 3: Conversion cache legacy localStorage -> compact sans photos
{
  const legacy = {
    director: { id: 525, name: 'Christopher Nolan', profilePath: 'https://img/nolan.jpg' },
    cast: [
      { id: 6193, name: 'Leonardo DiCaprio', character: 'Cobb', profilePath: 'https://img/leo.jpg', order: 0 },
      { id: 24045, name: 'Joseph Gordon-Levitt', order: 1 },
    ],
    countryCode: 'us',
  };
  const compact = convertLegacyCastEntryToCompact(legacy, 'Inception', 'movie');
  assert.ok(compact);
  assert.equal(compact!.director?.id, 525);
  assert.equal(compact!.topCast.length, 2);
  assert.equal(compact!.countryCode, 'US');
  assert.equal('profilePath' in (compact!.director as any), false);
  assert.equal('profilePath' in (compact!.topCast[0] as any), false);
  console.log('✅ TEST 3 PASSED: Conversion cache legacy compacte sans photos.');
}

// TEST 4: Retrouvailles réalisateur + acteur + compositeur + saga + pays + lecture seule
{
  const oppenheimerTs = new Date(2026, 2, 10, 20, 0, 0).getTime();
  const inceptionTs = new Date(2024, 6, 1, 12, 0, 0).getTime(); // approx 2024
  const duneTs = new Date(2026, 0, 5, 19, 30, 0).getTime();
  const addedTs = new Date(2026, 11, 19, 21, 0, 0).getTime();

  const seenItems: SeenMovie[] = [
    {
      title: 'Inception',
      viewedAt: inceptionTs,
      addedAt: inceptionTs,
      country: 'États-Unis',
      countryCode: 'US',
    },
    {
      title: 'Oppenheimer',
      viewedAt: oppenheimerTs,
      addedAt: oppenheimerTs,
      country: 'États-Unis',
      countryCode: 'US',
    },
    {
      title: 'Dune',
      viewedAt: duneTs,
      addedAt: duneTs,
      country: 'États-Unis',
      countryCode: 'US',
      collection: { id: 726871, name: 'Dune (Saga)' },
    },
  ];
  const snapshotBefore = JSON.stringify(seenItems);

  const creditsByTitle: Record<string, CompactMovieCredits> = {
    inception: {
      tmdbId: 27205,
      type: 'movie',
      title: 'Inception',
      director: { id: 525, name: 'Christopher Nolan' },
      topCast: [{ id: 6193, name: 'Leonardo DiCaprio', order: 0 }],
      composer: { id: 947, name: 'Hans Zimmer' },
      countryCode: 'US',
    },
    oppenheimer: {
      tmdbId: 872585,
      type: 'movie',
      title: 'Oppenheimer',
      director: { id: 525, name: 'Christopher Nolan' },
      topCast: [{ id: 2037, name: 'Cillian Murphy', order: 0 }],
      countryCode: 'US',
    },
    dune: {
      tmdbId: 438631,
      type: 'movie',
      title: 'Dune',
      director: { id: 137427, name: 'Denis Villeneuve' },
      topCast: [{ id: 1190668, name: 'Timothée Chalamet', order: 0 }],
      composer: { id: 947, name: 'Hans Zimmer' },
      countryCode: 'US',
    },
  };

  const targetCredits: CompactMovieCredits = {
    tmdbId: 693134,
    type: 'movie',
    title: 'Dune : Deuxième Partie',
    director: { id: 137427, name: 'Denis Villeneuve' },
    topCast: [{ id: 1190668, name: 'Timothée Chalamet', order: 0 }],
    composer: { id: 947, name: 'Hans Zimmer' },
    countryCode: 'US',
  };

  const res = findMovieReunions({
    targetTitle: 'Dune : Deuxième Partie',
    targetType: 'movie',
    targetTmdbId: 693134,
    targetCountry: 'US',
    targetCollection: { id: 726871, name: 'Dune (Saga)' },
    targetViewedAt: addedTs,
    targetCredits,
    seenItems,
    creditsByTitle,
  });

  // Garantie lecture seule absolue
  assert.equal(JSON.stringify(seenItems), snapshotBefore);

  const dirMatch = res.matches.find((m) => m.role === 'director');
  assert.ok(dirMatch);
  assert.equal(dirMatch!.personName, 'Denis Villeneuve');
  assert.equal(dirMatch!.previousTitle, 'Dune');

  const actorMatch = res.matches.find((m) => m.role === 'actor');
  assert.ok(actorMatch);
  assert.equal(actorMatch!.personName, 'Timothée Chalamet');
  assert.equal(actorMatch!.previousTitle, 'Dune');

  const compMatch = res.matches.find((m) => m.role === 'composer');
  assert.ok(compMatch);
  assert.equal(compMatch!.personName, 'Hans Zimmer');
  assert.equal(compMatch!.previousTitle, 'Dune');

  const sagaMatch = res.matches.find((m) => m.role === 'saga');
  assert.ok(sagaMatch);
  assert.equal(sagaMatch!.previousTitle, 'Dune');

  const countryMatch = res.matches.find((m) => m.role === 'country');
  assert.ok(countryMatch);
  assert.equal(countryMatch!.previousTitle, 'Oppenheimer');

  assert.equal(res.indexedHistoryCount, 3);
  assert.equal(res.missingHistoryCount, 0);
  console.log('✅ TEST 4 PASSED: Retrouvailles multi-rôles + saga + pays + lecture seule validées.');
}

// TEST 5: Exclusion du film ajouté & préférence aux films vus AVANT la date saisie
{
  const seenItems: SeenMovie[] = [
    { title: 'Memento', viewedAt: new Date(2021, 5, 1, 0, 0, 0).getTime(), addedAt: 1 },
    { title: 'Interstellar', viewedAt: new Date(2023, 3, 2, 20, 0, 0).getTime(), addedAt: 2 },
    { title: 'Oppenheimer', viewedAt: new Date(2026, 2, 10, 20, 0, 0).getTime(), addedAt: 3 },
  ];
  const creditsByTitle: Record<string, CompactMovieCredits> = {
    memento: { type: 'movie', title: 'Memento', director: { id: 525, name: 'Christopher Nolan' }, topCast: [] },
    interstellar: { type: 'movie', title: 'Interstellar', director: { id: 525, name: 'Christopher Nolan' }, topCast: [] },
    oppenheimer: { type: 'movie', title: 'Oppenheimer', director: { id: 525, name: 'Christopher Nolan' }, topCast: [] },
  };
  const res = findMovieReunions({
    targetTitle: 'Interstellar',
    targetType: 'movie',
    targetViewedAt: new Date(2023, 3, 2, 20, 0, 0).getTime(),
    targetCredits: creditsByTitle.interstellar,
    seenItems,
    creditsByTitle,
  });
  const dirMatch = res.matches.find((m) => m.role === 'director');
  assert.ok(dirMatch);
  assert.equal(dirMatch!.previousTitle, 'Memento');
  assert.equal(dirMatch!.previousDateLabel, 'vers 2021');
  assert.equal(dirMatch!.isEarlierThanTarget, true);
  console.log('✅ TEST 5 PASSED: Exclusion du film ajouté et priorité antéchronologique.');
}

console.log('\n🎉 ALL MOVIE REUNION TESTS PASSED!');
