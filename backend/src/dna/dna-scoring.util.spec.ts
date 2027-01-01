import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreMusicDna } from './dna-scoring.util';

const byKey = (scores: ReturnType<typeof scoreMusicDna>, k: string) =>
  scores.find((s) => s.key === k)?.score ?? -1;

test('keeps explorer fair for long histories with active discovery', () => {
  const scores = scoreMusicDna({
    plays: 50_000,
    uniqueTracks: 12_000,
    uniqueArtists: 1_800,
    activeDays: 1_100,
    nightRatio: 0.18,
    top5Share: 0.25,
    recentArtistDiversity: 0.48,
    newArtists30d: 45,
    avgTrackAgeYears: 6,
    churnShare: 0.45,
    tracksPerAlbum: 2.1,
  });
  assert.ok(byKey(scores, 'explorer') > 0.65, `expected explorer > 0.65, got ${byKey(scores, 'explorer')}`);
  assert.equal(scores.length, 8);
});

test('rewards obsessive repeaters and multi-track collectors appropriately', () => {
  const scores = scoreMusicDna({
    plays: 4_000,
    uniqueTracks: 600,
    uniqueArtists: 120,
    activeDays: 120,
    nightRatio: 0.62,
    top5Share: 0.78,
    recentArtistDiversity: 0.08,
    newArtists30d: 2,
    avgTrackAgeYears: 14,
    churnShare: 0.1,
    tracksPerAlbum: 7.5,
  });
  assert.ok(byKey(scores, 'obsessive') > 0.65);
  assert.ok(byKey(scores, 'nocturnal') > 0.6);
  assert.ok(byKey(scores, 'collector') > 0.65);
  assert.ok(byKey(scores, 'loyal') > 0.75);
});
