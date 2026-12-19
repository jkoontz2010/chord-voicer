/* The sheet music reader turns what a PDF page draws (music-font characters and lines) into notes.
   The fixtures are that drawing data for two short pieces written for these tests and engraved by MuseScore;
   the expected notes below are the pieces as written.  Run: npm test */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const E = require('../src/engine/engine.js');

const N = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const name = m => N[m % 12] + (Math.floor(m / 12) - 1);
/* one line per staff per measure: "beat[note:length ...]", tied-over notes marked ~ */
const show = score => score.measures.map(m => [0, 1].map(s => {
  const by = {};
  m.notes.filter(n => n.staff === s).forEach(n => { (by[n.t] = by[n.t] || []).push(name(n.midi) + (n.tied ? '~' : '') + ':' + n.dur); });
  return Object.keys(by).sort((a, b) => a - b).map(t => t + '[' + by[t].join(' ') + ']').join(' ');
}).join(' / '));
const load = f => JSON.parse(JSON.stringify(require(path.join(__dirname, 'fixtures', f))));

const SIMPLE = [
  '0[D5:1] 1[E5:0.5] 1.5[F#5:0.5] 2[G5:1.5] 3.5[A5:0.5] / 0[D3:2] 2[A2:2]',
  '0[B4:0.25] 0.25[C#5:0.25] 0.5[D5:0.25] 0.75[E5:0.25] 1[F5:1] 3[D4:1 F#4:1 A4:1] / 0[D3:4 A3:4]',
  '0[A4:2] 2[Bb4:1] 3[B4:2] / 0[G2:1] 1.5[B2:0.5] 2[D3:2]',
  '0[B4~:1] 1[D5:3] / ',
];

test('reads notes, rhythm, key signature, accidentals and a tie', () => {
  const score = E.sheetRead(load('sheet-simple.json'));
  assert.strictEqual(score.title, 'Reader Test');
  assert.strictEqual(score.staves, 2);
  assert.deepStrictEqual(show(score), SIMPLE);
  assert.strictEqual(score.odd, 0);
  const tl = E.sheetTimeline(score, true);
  assert.strictEqual(tl.total, 16);
  /* the tied B sounds once, for three beats, and the note it is tied to is not struck again */
  const b = tl.notes.filter(n => n.midi === 71 && n.t >= 11);
  assert.deepStrictEqual(b.map(n => [n.t, n.dur]), [[11, 2]]);
});

test('reads the same piece from a Sibelius or Finale style font', () => {
  /* same drawing, with each symbol swapped for the character the older Sonata font layout uses */
  const sonata = { 0xE050: '&', 0xE062: '?', 0xE0A4: 'œ', 0xE0A3: '˙', 0xE0A2: 'w', 0xE260: 'b', 0xE261: 'n', 0xE262: '#', 0xE240: 'j', 0xE241: 'J',
    0xE4E3: '∑', 0xE4E5: 'Œ', 0xE4E6: '‰', 0xE1E7: 'k', 0xE084: '4' };
  const pages = load('sheet-simple.json');
  pages.forEach(p => p.glyphs.forEach(g => { const c = sonata[g.c.codePointAt(0)]; if (c) { g.c = c; g.f = 'Opus'; } }));
  assert.deepStrictEqual(show(E.sheetRead(pages)), SIMPLE);
});

test('follows a pickup, a repeat with two endings, two voices, and a key and clef change', () => {
  const score = E.sheetRead(load('sheet-repeats.json'));
  assert.deepStrictEqual(show(score), [
    '0[F4:1] / ',
    '0[Bb4:1] 1[D5:1] 2[F5:1] / 0[Bb2:1] 1[F3:1] 2[D3:1]',
    '0[Eb5:2] 2[C5:0.5] 2.5[A4:0.5] / 0[F2:1] 1[C3:1] 2[A2:1]',
    '0[Bb4:3] / 0[Bb2:1] 1[F3:1] 2[Bb2:1]',
    '0[Bb4:2] 2[F#4:1] / 0[Bb2:1] 1[D3:1] 2[D2:1]',
    '0[D4:1 G4:3] 1[Eb4:1] 2[D4:1] / 0[G2:3]',
    '0[A4:0.75] 0.75[Bb4:0.25] 1[C5:0.25] 1.25[D5:0.25] 1.5[Eb5:0.25] 1.75[F5:0.25] / 0[F2:2] 2[F3:1]',
    '0[G5:1] 1[F#5:1] 2[E5:1] / 0[B3:3 D4:3]',
    '0[B4:3 D5:3] / 0[G3:3]',
  ]);
  assert.strictEqual(score.odd, 0);
  assert.deepStrictEqual(E.sheetOrder(score, true).map(i => i + 1), [1, 2, 3, 4, 2, 3, 5, 6, 7, 8, 9]);
  assert.deepStrictEqual(E.sheetOrder(score, false).map(i => i + 1), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('plays D.C. al Coda: repeats first, then back to the top and out at the coda sign', () => {
  const m = (o = {}) => Object.assign({ notes: [], cols: [], holds: [], len: 3 }, o);
  /* 1 2 |1. 3 :| 2. 4(to coda) | 5 6 D.C. al Coda | coda 7 */
  const score = { measures: [m(), m(), m({ volta: [1], endRepeat: true }), m({ volta: [2], lastVolta: true, toCoda: 'start' }), m(), m({ jump: 'dc', al: 'coda' }), m({ codaStart: true })] };
  assert.deepStrictEqual(E.sheetOrder(score, true).map(i => i + 1), [1, 2, 3, 1, 2, 4, 5, 6, 1, 2, 7]);
});

test('a fermata holds its notes and pushes the rest of the measure back', () => {
  const score = { measures: [{ page: 0, len: 3, cols: [{ t: 0, x: 0 }, { t: 1, x: 1 }, { t: 2, x: 2 }], holds: [{ t: 1, extra: 1 }],
    notes: [{ t: 0, dur: 1, midi: 60, staff: 0 }, { t: 1, dur: 1, midi: 62, staff: 0 }, { t: 2, dur: 1, midi: 64, staff: 0 }, { t: 0, dur: 3, midi: 48, staff: 1 }] }] };
  const tl = E.sheetTimeline(score, true);
  assert.strictEqual(tl.total, 4);
  assert.deepStrictEqual(tl.notes.map(n => [n.midi, n.t, n.dur]), [[48, 0, 4], [60, 0, 1], [62, 1, 2], [64, 3, 1]]);
});
