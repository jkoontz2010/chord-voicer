/* The app must run the same music engine as the website. These tests load the engine straight out of ../index.html
   and the copy the app bundles, and check that the two give identical answers.  Run: npm test */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
const siteSrc = html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const app = require('../src/engine/engine.js');
/* the site's engine, with every name the app's copy exports */
const site = new Function('module', siteSrc + '\nreturn {' + Object.keys(app).join(',') + '};')({ exports: {} });

const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const same = (a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
/* Ode to Joy, one note every half second */
const melody = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62].map((midi, i) => ({ midi, on: i * 500, off: i * 500 + 450 }));

test('the bundled engine is the one in index.html', () => {
  execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'sync-engine.js'), '--check']);
});

test('every name the app uses exists', () => {
  const used = new Set();
  for (const f of ['controller.ts', 'svg.ts', 'audio.ts']) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', f), 'utf8');
    for (const m of src.matchAll(/const \{([^}]+)\}\s*=\s*E\b/g)) m[1].split(',').forEach(n => { n = n.split(':')[0].trim(); if (n) used.add(n); });
    for (const m of src.matchAll(/\bE\.([A-Za-z_$][\w$]*)/g)) used.add(m[1]);
  }
  assert.ok(used.size > 20, 'found the names the app takes from the engine');
  const missing = [...used].filter(n => !(n in app));
  assert.deepStrictEqual(missing, []);
});

test('voicings match the website for every genre, free form and score', () => {
  for (const g of Object.keys(app.GENRES)) {
    for (const score of [null, { beats: 4, grid: 2, scale: 1, chordEvery: 'bar', q: 0 }]) {
      const o = { now: 9000, keySel: 'auto', seg: 'auto', vocab: null, strategies: null, pins: {}, score, song: null };
      const a = app.analyze(melody.map(n => ({ ...n })), { ...o, vocab: app.GENRES[g].vocab, strategies: app.GENRES[g].strategies });
      const b = site.analyze(melody.map(n => ({ ...n })), { ...o, vocab: site.GENRES[g].vocab, strategies: site.GENRES[g].strategies });
      assert.ok(a.segs && a.segs.length, g + ' gives chords');
      same(a, b, g + (score ? ' score' : ' free form'));
    }
  }
});

test('every flash card matches the website', () => {
  let n = 0;
  for (const d of app.flashDecks()) {
    for (const key of app.flashKeys(d.id)) {
      same(app.flashCard(d.id, key, rng(7)), site.flashCard(d.id, key, rng(7)), d.id + ' ' + key);
      n++;
    }
  }
  assert.ok(n > 200, n + ' cards checked');
  same(app.KEY_PATHS, site.KEY_PATHS);
});

test('every drill has the same items as the website', () => {
  same(Object.keys(app.DRILLS), Object.keys(site.DRILLS));
  for (const id of Object.keys(app.DRILLS)) same(app.drillKeys(id), site.drillKeys(id), id);
});

test('the progression drill can be limited to chosen keys', () => {
  const tonics = k => [...new Set(app.drillKeys('progs', 'fifths', ['p251'], k).map(x => +x.split(':')[0]))];
  assert.deepStrictEqual(tonics([2]), [2]);
  assert.deepStrictEqual(tonics([5, 0, 7]), [0, 7, 5]);            /* round the circle of fifths */
  assert.deepStrictEqual(tonics([5, 0, 7].concat([2])).length, 4);
  assert.strictEqual(tonics(null).length, 12);                      /* none picked: all twelve */
  assert.strictEqual(tonics([]).length, 12);
  assert.strictEqual(tonics([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).length, 12);
  assert.strictEqual(app.drillKeys('progs', 'fifths', ['p251', 'p1564'], [9]).length, 2);
  assert.strictEqual(app.drillKeys('major', 'fifths', null, [9]).length, 12);   /* only drills with pickKeys */
  same(app.drillKeys('progs', 'chrom', ['p251'], [4, 9]), site.drillKeys('progs', 'chrom', ['p251'], [4, 9]));
});

test('the circle of 4ths keeps the shared note and moves the hand by step', () => {
  const { circleChords, drillItem, drillStart, drillPulseFeed, drillTimeFeed, CIRCLES, CIRCLE_LINES } = app;
  same(circleChords(0, 'root', 'rh').map(c => c.notes), [[60, 64, 67], [60, 65, 69], [58, 62, 65], [58, 63, 67], [56, 60, 63], [56, 61, 65], [54, 58, 61], [54, 59, 63], [52, 56, 59], [52, 57, 61], [50, 54, 57], [50, 55, 59], [48, 52, 55]]);
  same(circleChords(1, 'first', 'rh').slice(0, 3).map(c => c.notes), [[65, 68, 73], [66, 70, 73], [63, 66, 71]]);
  same(circleChords(0, 'second', 'lh').slice(0, 3).map(c => c.notes), [[67, 72, 76], [69, 72, 77], [65, 70, 74]]);
  for (const from of ['root', 'first', 'second']) for (const t of [0, 1]) {
    const cs = circleChords(t, from, 'rh');
    assert.strictEqual(new Set(cs.map(c => c.tonic)).size, 12);
    cs.forEach((c, j) => { if (j % 2) assert.ok(c.notes.some(m => cs[j - 1].notes.includes(m))); if (j) c.notes.forEach((m, i) => assert.ok(Math.abs(m - cs[j - 1].notes[i]) <= 4)); });
  }
  /* on the beat is clean; late is a slip; no click means no timing */
  const run = (per, late) => {
    const it = drillItem('circle', '0:rhroot', 'up'), st = drillStart(); let r, t = 0;
    it.seq.forEach((c, j) => { t = j * per * 1000 + (j === 3 ? late : 0); const held = []; c.notes.forEach(m => { held.push(m); r = drillPulseFeed(it, st, held, m, t, 1000, per); }); });
    return r;
  };
  same([run(4, 0).type, run(4, 0).clean, run(4, 200).clean, run(4, 400).clean, run(4, 400).slips, run(0, 9999).clean], ['done', true, true, false, 1, true]);
  /* the first key pressed starts the click, before the chord is complete, and the beat counts from it */
  const c1 = drillItem('circle', '0:rhroot', 'up'), s1 = drillStart(), n = c1.seq.map(c => c.notes);
  same([drillPulseFeed(c1, s1, [n[0][0]], n[0][0], 100, 1000, 4).start, s1.t0], [true, 100]);
  same(drillPulseFeed(c1, s1, n[0].slice(0, 2), n[0][1], 400, 1000, 4).start, false);
  same(drillPulseFeed(c1, s1, n[0], n[0][2], 700, 1000, 4).timing, null);
  let r1; n[1].forEach((m, i) => { r1 = drillPulseFeed(c1, s1, n[1].slice(0, i + 1), m, 4100, 1000, 4); });
  same([r1.type, r1.off, r1.timing], ['step', 0, null]);
  same(drillPulseFeed(c1, drillStart(), [n[0][0]], n[0][0], 100, 1000, 0).start, false);
  /* the other hand's chords pass through a line without counting */
  const it = drillItem('lines', '0:pass', 'up'), st = drillStart();
  same(it.comp[0].map(m => drillTimeFeed(it, st, m, 0, 500).type), ['ignore', 'ignore', 'ignore']);
  same(drillTimeFeed(it, st, 74, 0, 500).type, 'start');
  same(drillItem('lines', '0:bass', 'up').lhNotes.slice(0, 9), [36, 40, 43, 41, 45, 48, 34, 38, 41]);
  assert.strictEqual(Object.keys(CIRCLES).length + Object.keys(CIRCLE_LINES).length, 9);
});

test('quiet hands: the shared note keeps its finger', () => {
  for (const hand of ['rh', 'lh']) for (const from of ['root', 'first', 'second']) for (const t of [0, 1]) {
    const cs = app.circleChords(t, from, hand);
    cs.forEach((c, j) => {
      const f = [...c.fing].map(Number);
      f.slice(1).forEach((x, i) => assert.ok(hand === 'rh' ? x > f[i] : x < f[i], from + c.fing));
      if (j % 2) { const p = cs[j - 1], i = p.notes.findIndex(m => c.notes.includes(m)); assert.strictEqual(p.fing[i], c.fing[c.notes.indexOf(p.notes[i])]); }
    });
  }
  same(app.circleChords(0, 'root', 'rh').slice(0, 4).map(c => c.fing), ['124', '124', '124', '124']);
});

test('every drill has a trick, help and a first message', () => {
  for (const k of Object.keys(app.DRILLS)) for (const key of app.drillKeys(k)) {
    const it = app.drillItem(k, key, 'up');
    for (const t of [app.drillTrick(it), app.drillHelp(k), app.drillAsk(it, 'up'), app.drillPrompt(it, 4)]) assert.ok(t && !/undefined|NaN/.test(t), k + ' ' + key + ': ' + t);
  }
});

test('the play list covers a run in beats', () => {
  const run = app.drillPlayList(app.drillItem('circle', '0:rhroot', 'up'), 2);
  same([run.beats, run.ev.length, run.ev[1].at, run.click], [26, 13, 2, true]);
  same([app.drillPlayList(app.drillItem('circle', '0:rhroot', 'up'), 0).click, app.drillPlayList(app.drillItem('progs', '0:p251', 'up'), 4).ev[2].at], [false, 4]);
  const line = app.drillPlayList(app.drillItem('lines', '0:bass', 'up'), 4);
  same([line.beats, line.ev.filter(e => !e.soft).length, line.ev.filter(e => e.soft).length], [52, 39, 13]);
  line.ev.forEach((e, i) => assert.ok(e.len > 0 && (!i || e.at >= line.ev[i - 1].at)));
});

test('the reading drills put each note at its own key', () => {
  const { DRILLS, drillKeys, drillItem, drillStart, drillReadFeed } = app;
  const all = k => Object.keys(DRILLS[k].variants);
  /* treble: A3 to C6, with E4 on the bottom line and F5 on the top; bass: C2 to E4, G2 to A3 */
  const t = drillKeys('treble', 'smart', all('treble'), null).map(k => drillItem('treble', k, 'up'));
  const b = drillKeys('bass', 'smart', all('bass'), null).map(k => drillItem('bass', k, 'up'));
  same([t[0].midi, t[t.length - 1].midi], [57, 84]);
  same([b[0].midi, b[b.length - 1].midi], [36, 64]);
  same(drillKeys('treble', 'smart', ['lines'], null).map(k => drillItem('treble', k, 'up').short), ['E4', 'G4', 'B4', 'D5', 'F5']);
  same(drillKeys('bass', 'smart', ['spaces'], null).map(k => drillItem('bass', k, 'up').short), ['F2', 'A2', 'C3', 'E3', 'G3', 'B3']);
  /* sharps and flats only on black keys; key signature notes take the sharp or flat the signature gives them */
  assert.ok(t.filter(x => x.acc).every(x => [1, 3, 6, 8, 10].includes(x.midi % 12)));
  const fs = drillItem('treble', '31:1:1', 'up');
  same([fs.midi, fs.fifths, fs.short], [66, 1, 'F♯4 in G']);
  /* the octave counts */
  const it = drillItem('bass', '24:0:0', 'up'), st = drillStart();
  same(drillReadFeed(it, st, 65), { type: 'slip', i: 0, midi: 65, octave: true, up: false });
  same(drillReadFeed(it, st, 52).octave, false);
  same(drillReadFeed(it, st, 53), { type: 'done', clean: false, slips: 2 });
});

test('reading phrases stay near, keep one key signature and are read left to right', () => {
  const { DRILLS, drillKeys, drillStart, drillReadFeed, readPhrase } = app;
  const rand = rng(7), none = () => undefined;
  const keys = drillKeys('treble', 'smart', Object.keys(DRILLS.treble.variants), null);
  for (let n = 0; n < 200; n++) {
    const start = keys[Math.floor(rand() * keys.length)], p = readPhrase('treble', keys, start, 8, none, 0, rand);
    same([p.key, p.notes.length], [start, 8]);
    p.parts.forEach((x, i) => {
      if (i) assert.ok(x.d !== p.parts[i - 1].d && Math.abs(x.d - p.parts[i - 1].d) <= 4, 'near: ' + p.label);
      if (p.fifths) assert.ok(x.fifths === p.fifths || (!x.fifths && !x.acc), 'one signature: ' + p.label);
      else assert.ok(!x.fifths, 'no signature: ' + p.label);
    });
  }
  const p = readPhrase('bass', drillKeys('bass', 'smart', ['lines'], null), '18:0:0', 4, none, 0, rng(3)), st = drillStart();
  same(drillReadFeed(p, st, p.notes[0]).type, 'ok');
  same(drillReadFeed(p, st, p.notes[1] + 12).i, 1);
  p.notes.slice(1).forEach(m => drillReadFeed(p, st, m));
  same([st.done, st.slips, st.miss], [true, 1, { 1: 1 }]);
});
