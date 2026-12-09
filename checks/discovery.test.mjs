import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cuts, makeSong, scoreStep, totalBars } from '../public/modules/music/score.js';
import {
  bookmarkKey,
  catalog,
  editions,
  editionAt,
  preview,
  loadBookmarks,
} from '../public/modules/discovery/catalog.js';

test('three curated editions contain all twelve credited cuts, with four different covers each', async () => {
  const photos = JSON.parse(await readFile(new URL('../public/modules/world/gallery.json', import.meta.url)));
  const ids = editions.flatMap((e) => e.ids);
  assert.equal(ids.length, 12);
  assert.deepEqual([...new Set(ids)].sort(), cuts.map((c) => c.id).sort());
  assert.equal(new Set(catalog.map((c) => c.photo)).size, 12);
  for (const cut of catalog) {
    const photo = photos.find((p) => p.id === cut.photo);
    assert(photo?.credit && photo.license && photo.sourceUrl.startsWith('https://commons.wikimedia.org/'));
    assert(cut.note && cut.headline && cut.story.url.startsWith('https://'));
  }
});

test('weeks rotate on Monday UTC, including the dates before the cycle anchor', () => {
  for (const [date, expected] of [
    ['2026-12-06T23:59:59Z', 2],
    ['2026-12-07T00:00:00Z', 0],
    ['2026-12-14T00:00:00Z', 1],
    ['2026-12-21T00:00:00Z', 2],
    ['2026-12-28T00:00:00Z', 0],
  ])
    assert.equal(editionAt(new Date(date)), editions[expected]);
});

test('each preview plays the exact 64-step opening of its stage and jukebox score', () => {
  for (const cut of catalog) {
    const { song, steps, seconds } = preview(cut),
      long = makeSong(cut, true);
    assert.equal(steps, 64);
    assert.equal(totalBars(song), totalBars(long));
    assert(seconds >= 9 && seconds <= 15);
    assert.equal(song.bpm, long.bpm);
    for (let i = 0; i < 64; i++)
      assert.deepEqual(scoreStep(song, i), scoreStep(long, i), cut.id + ' step ' + i);
  }
});

test('bookmarks keep profile ordering, discard obsolete IDs and recover from a broken save', () => {
  const store = (value) => ({ getItem: (key) => (key === bookmarkKey ? value : null) });
  assert.deepEqual(loadBookmarks(store('["roof","roof","missing","harbour"]')), ['roof', 'harbour']);
  assert.deepEqual(loadBookmarks(store(null)), []);
  assert.deepEqual(loadBookmarks(store('{broken')), []);
});
