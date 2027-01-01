import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanSteamNewsText, countSinceDate, isGameUpdatePost } from './steam-news.util';

test('detects patch/update posts by title and tags', () => {
  assert.equal(isGameUpdatePost('Build 42.12.1 Unstable Released'), true);
  assert.equal(isGameUpdatePost('Hotfix #3 - crash fixes'), true);
  assert.equal(isGameUpdatePost('Project Zomboid Patch Notes v1.4.2'), true);
  assert.equal(isGameUpdatePost('Notas del parche 2.1'), true);
  assert.equal(isGameUpdatePost('Community Spotlight', 'General dev chat', ['patchnotes']), true);
});

test('ignores obvious promo/sale posts when body has no update cues', () => {
  assert.equal(isGameUpdatePost('Summer Sale 50% off!', 'Grab it while it lasts on Steam.'), false);
  assert.equal(isGameUpdatePost('New plushie merch available', 'Limited run this month.'), false);
});

test('detects update cues in body when title is generic', () => {
  assert.equal(isGameUpdatePost('Thursday Blog', 'Here are the full patch notes and bug fixes for today.'), true);
});

test('cleanSteamNewsText strips BBCode, images and HTML and truncates cleanly', () => {
  const raw =
    '{STEAM_CLAN_IMAGE}/1234/banner.png [h1]Hello[/h1] Check [url=https://example.com]our notes[/url] <b>now</b> &amp; enjoy [img]https://x/y.png[/img]';
  assert.equal(cleanSteamNewsText(raw, 200), 'Hello Check our notes now & enjoy');

  const long = 'Word '.repeat(80);
  const clipped = cleanSteamNewsText(long, 50);
  assert.ok(clipped.endsWith('…'));
  assert.ok(clipped.length <= 51);
});

test('countSinceDate counts only items strictly newer than lastPlayedAt', () => {
  const items = [
    { publishedAt: new Date('2026-12-20T00:00:00Z'), isUpdate: true },
    { publishedAt: new Date('2026-12-10T00:00:00Z'), isUpdate: false },
    { publishedAt: new Date('2026-12-05T00:00:00Z'), isUpdate: true },
    { publishedAt: new Date('2026-11-01T00:00:00Z'), isUpdate: true },
  ];
  assert.equal(countSinceDate(items, new Date('2026-12-05T00:00:00Z'), true), 1);
  assert.equal(countSinceDate(items, new Date('2026-12-05T00:00:00Z'), false), 2);
  assert.equal(countSinceDate(items, null, true), 0);
});
