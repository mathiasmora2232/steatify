import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateReturnProb, momentumScore } from './trends-scoring.util';

test('momentumScore ranks meaningful surges above tiny-sample spikes', () => {
  const realSurge = momentumScore(80, 40); // +100%, +40 plays
  const tinySpike = momentumScore(3, 1); // +200%, +2 plays
  assert.ok(realSurge > tinySpike, `expected ${realSurge} > ${tinySpike}`);
  assert.ok(momentumScore(10, 30) < 0);
});

test('estimateReturnProb rewards durability (spanDays) and decays over silence', () => {
  const staple = estimateReturnProb(60, 90, 400, 18);
  const fling = estimateReturnProb(60, 90, 20, 45);
  const ancient = estimateReturnProb(60, 700, 20, 45);
  assert.ok(staple > fling, `expected staple (${staple}) > fling (${fling})`);
  assert.ok(fling > ancient, `expected fling (${fling}) > ancient (${ancient})`);
  assert.ok(ancient >= 5 && staple <= 95);
});
