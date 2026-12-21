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

/* ---- lessons ---- */
const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

test('a lesson goes through the piece in sections, each hand alone and then together', () => {
  const score = E.sheetRead(load('sheet-repeats.json'));
  const steps = E.sheetLessonSteps(score, 4, true);
  /* nine measures in fours; the pickup's section has both hands, so it gets all three steps */
  assert.deepStrictEqual(steps.map(s => s.from + ':' + s.count + ':' + s.hand),
    ['0:4:right', '0:4:left', '0:4:both', '4:4:right', '4:4:left', '4:4:both', '8:1:right', '8:1:left', '8:1:both']);
  assert.deepStrictEqual(E.sheetLessonSteps(score, 4, false).map(s => s.hand), ['both', 'both', 'both']);
  /* a section is laid out as printed, in strict time, whatever repeats surround it */
  const tl = E.sheetTimeline(score, false, [1, 2, 3]);
  assert.strictEqual(tl.total, 9);
  assert.deepStrictEqual(tl.marks.map(k => k.m), [1, 2, 3]);
});

test('notes are named as written, key signature included, and the quiz offers the tempting wrong answers', () => {
  const score = E.sheetRead(load('sheet-repeats.json'));
  const notes = E.sheetTimeline(score, false, [1, 2, 3, 4]).notes;
  const names = new Set(notes.map(E.sheetNoteName));
  ['B♭', 'E♭', 'F♯', 'D', 'F', 'C', 'A'].forEach(n => assert.ok(names.has(n), n));
  const quiz = E.sheetQuiz(notes.filter(n => n.staff === 0), 6, rng(7));
  assert.ok(quiz.length >= 4 && quiz.length <= 6);
  quiz.forEach(q => {
    assert.strictEqual(q.answer, E.sheetNoteName(q.note));
    assert.strictEqual(q.options.length, 4);
    assert.strictEqual(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.answer));
    /* a flat or sharp note always has its plain letter among the choices */
    if (q.answer.length > 1) assert.ok(q.options.includes(q.answer[0]));
  });
  assert.ok(quiz.some(q => q.answer === 'B♭') && quiz.some(q => q.answer === 'E♭'));
});

test('a played run is judged note by note', () => {
  const want = [0, 1, 2, 3].flatMap(t => [{ t, midi: 60 + t }, { t, midi: 72 + t }]);
  const exact = E.sheetJudge(want, want.map(n => ({ t: n.t + 0.1, midi: n.midi })), 0.25);
  assert.ok(exact.clean);
  assert.strictEqual(exact.hits, 8);
  assert.ok(Math.abs(exact.offset - 0.1) < 1e-9);
  /* one wrong key: the written note is missed and the key played is an extra */
  const slip = E.sheetJudge(want, want.map(n => ({ t: n.t, midi: n.midi === 61 ? 62 : n.midi })), 0.25);
  assert.strictEqual(slip.clean, false);
  assert.deepStrictEqual(slip.missed.map(n => n.midi), [61]);
  assert.deepStrictEqual(slip.wrong.map(n => n.midi), [62]);
  /* right keys, far too late */
  assert.strictEqual(E.sheetJudge(want, want.map(n => ({ t: n.t + 0.6, midi: n.midi })), 0.25).hits, 0);
  /* a repeated note is matched to its own beat, not the nearest one already taken */
  const rep = [{ t: 0, midi: 60 }, { t: 0.5, midi: 60 }, { t: 1, midi: 60 }];
  assert.ok(E.sheetJudge(rep, rep.map(n => ({ t: n.t + 0.05, midi: 60 })), 0.25).clean);
  /* long sections forgive one slip in sixteen notes */
  const long = Array.from({ length: 32 }, (_, i) => ({ t: i / 2, midi: 60 + (i % 5) }));
  assert.ok(E.sheetJudge(long, long.slice(2), 0.25).clean);
  assert.strictEqual(E.sheetJudge(long, long.slice(3), 0.25).clean, false);
  assert.strictEqual(E.sheetJudge([], [], 0.25).clean, false);
});

/* ---------- practice tools ---------- */
/* a made-up score: one measure per chord, four beats, all notes held for the bar */
const chordScore = (fifths, bars) => ({
  staves: 2,
  measures: bars.map((ns, i) => ({ i, len: 4, fifths, page: 0, x1: 0, x2: 10, notes: ns.map(m => ({ t: 0, dur: 4, midi: m, staff: m < 60 ? 1 : 0, d: 0 })) })),
});

test('names the chords over the bars, with Roman numerals and secondary dominants', () => {
  const sc = chordScore(0, [[48, 64, 67, 72], [45, 61, 64, 67], [50, 65, 69, 74], [43, 59, 62, 65], [48, 64, 67, 72]]);
  const h = E.sheetHarmony(sc, 0);
  assert.strictEqual(h.key.label, 'C major');
  assert.deepStrictEqual(h.chords.map(c => c.sym + ' ' + c.rn), ['C I', 'A7 V7/ii', 'Dm ii', 'G7 V7', 'C I']);
  /* up a whole step, everything moves with it */
  assert.deepStrictEqual(E.sheetHarmony(sc, 2).chords.map(c => c.sym + ' ' + c.rn), ['D I', 'B7 V7/ii', 'Em ii', 'A7 V7', 'D I']);
});

test('reads the chords of the test piece in its key', () => {
  const h = E.sheetHarmony(E.sheetRead(load('sheet-simple.json')), 0);
  assert.strictEqual(h.key.label, 'D major');
  assert.deepStrictEqual(h.chords.map(c => c.sym), ['D', 'D', 'G', 'Bm']);
});

test('makes a skeleton, an outline, other keys and left hand voicings from the score', () => {
  const score = E.sheetRead(load('sheet-simple.json')), tl = E.sheetTimeline(score, true);
  const at = (notes, t, s) => notes.filter(n => n.t === t && n.staff === s).map(n => name(n.midi));
  /* bar 2 beat 3 has a three-note right hand chord over a two-note left hand */
  assert.deepStrictEqual(at(tl.notes, 7, 0), ['D4', 'F#4', 'A4']);
  const skel = E.sheetArrange(tl, score, { rh: 'top', lh: 'low' });
  assert.deepStrictEqual(at(skel.notes, 7, 0), ['A4']);
  assert.deepStrictEqual(at(skel.notes, 4, 1), ['D3']);
  const outline = E.sheetArrange(tl, score, { rh: 'outer', lh: 'outer' });
  assert.deepStrictEqual(at(outline.notes, 7, 0), ['D4', 'A4']);
  assert.deepStrictEqual(at(outline.notes, 4, 1), ['D3', 'A3']);
  const up = E.sheetArrange(tl, score, { shift: 3 });
  assert.deepStrictEqual(at(up.notes, 7, 0), ['F4', 'A4', 'C5']);
  /* shells follow the shell drill's rule: G and above go low with root and 7th, D sits higher with root and 3rd */
  const shells = E.sheetArrange(tl, score, { lh: 'shell' }, E.sheetHarmony(score, 0));
  assert.deepStrictEqual(at(shells.notes, 0, 1), ['D3', 'F#3']);
  assert.deepStrictEqual(at(shells.notes, 8, 1), ['G2', 'F#3']);
  assert.ok(shells.notes.filter(n => n.staff === 1).every(n => n.gen));
  const rootless = E.sheetArrange(tl, score, { lh: 'rootless' }, E.sheetHarmony(score, 0));
  assert.strictEqual(at(rootless.notes, 0, 1).length, 4);
});

test('finds the tricky bars and builds a lesson from them', () => {
  const score = E.sheetRead(load('sheet-repeats.json')), tr = E.sheetTricky(score);
  assert.strictEqual(tr.cells[0].from, 5);
  assert.ok(tr.cells[0].why.includes('fast notes'));
  const steps = E.sheetLessonSteps(score, 4, true, { cells: tr.cells.slice(0, 1), layers: true });
  assert.deepStrictEqual(steps.map(s => s.from + ':' + (s.layer || s.hand)), ['5:skel', '5:outline', '5:right', '5:left', '5:both']);
});

test('brush up offers the refresher that fits the step', () => {
  const score = E.sheetRead(load('sheet-simple.json'));
  assert.deepStrictEqual(E.sheetBrushFor(score, { hand: 'right' }), ['treble', 'keysig']);
  assert.deepStrictEqual(E.sheetBrushFor(score, { hand: 'left' }), ['bass', 'keysig']);
  assert.deepStrictEqual(E.sheetBrushFor(score, { hand: 'both', layer: 'skel' }), ['chords', 'treble', 'bass', 'keysig']);
  assert.deepStrictEqual(E.sheetBrushFor(score, { hand: 'left', lh: 'shell' }), ['voicing', 'bass', 'keysig']);
  /* away from a lesson every topic is there, the ones the settings point to first */
  assert.deepStrictEqual(E.sheetBrushFor(score, { chords: 'sym' }), ['chords', 'treble', 'bass', 'keysig', 'voicing']);
});

test('brush up cards: clef notes from the music, key signatures, chords and voicings with near-miss options', () => {
  const score = E.sheetRead(load('sheet-repeats.json')), harm = E.sheetHarmony(score, 0), r = rng(11);
  const own = new Set(score.measures.slice(0, 2).flatMap(m => m.notes.filter(n => n.staff === 1).map(n => n.midi)));
  const bass = E.sheetBrushCards(score, 'bass', { from: 0, count: 2 }, r);
  assert.strictEqual(bass.length, 8);
  bass.forEach(c => {
    assert.strictEqual(c.clef, 'f');
    assert.ok(c.d >= 13 && c.d <= 30, 'on or near the bass staff');
    assert.strictEqual(new Set(c.options).size, 4);
    assert.ok(c.options.includes(c.answer));
    assert.strictEqual(c.answer, E.sheetNoteName({ d: c.d, midi: c.midi }));
  });
  assert.ok(bass.some(c => own.has(c.midi)), 'some notes come from the left hand of these bars');
  /* B flat major: the signature's own key first, then its notes */
  const ks = E.sheetBrushCards(score, 'keysig', {}, r);
  assert.strictEqual(ks[0].answer, 'B♭ major');
  assert.ok(ks[0].options.includes('F major') && ks[0].options.includes('E♭ major'));
  assert.strictEqual(ks[1].answer, 'B♭ E♭');
  const ch = E.sheetBrushCards(score, 'chords', { from: 0, count: 4, harm }, r);
  assert.ok(ch.length >= 2);
  const f7 = ch.find(c => c.sym === 'F7');
  assert.ok(f7, 'the V7 in these bars');
  assert.strictEqual(f7.answer, 'F A C E♭');
  assert.ok(f7.options.includes('F A♭ C E♭') && f7.options.includes('F A C E'), 'wrong 3rd and wrong 7th');
  assert.strictEqual(E.sheetBrushHeld(f7, [53, 69, 72, 75]), 'yes');
  assert.strictEqual(E.sheetBrushHeld(f7, [65, 69]), 'wait');
  assert.strictEqual(E.sheetBrushHeld(f7, [65, 68, 72, 75]), 'no');
  const vo = E.sheetBrushCards(score, 'voicing', { from: 0, count: 4, harm, lh: 'shell' }, r);
  vo.forEach(c => {
    assert.strictEqual(E.sheetBrushHeld(c, c.midis), 'yes');
    assert.strictEqual(E.sheetBrushHeld(c, c.midis.slice(1).concat(c.midis[0] + 12)), 'no', 'a voicing needs its own bottom note');
  });
  assert.strictEqual(vo.find(c => c.sym === 'F7').as, 'F7');
});
