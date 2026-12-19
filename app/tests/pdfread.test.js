/* The app has no browser, so it reads PDF files with its own reader (src/core/pdfread.js) where the website uses pdf.js.
   The two PDFs here are the pieces the sheet tests use, as MuseScore saved them.  The drawing-data fixtures beside them
   were taken from the same files with pdf.js, so the app's reader has to arrive at the same score.  Run: npm test */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const E = require('../src/engine/engine.js');
const { readPdf } = require('../src/core/pdfread.js');

const fx = f => path.join(__dirname, 'fixtures', f);
const pdf = f => readPdf(new Uint8Array(fs.readFileSync(fx(f))));
const json = f => JSON.parse(fs.readFileSync(fx(f), 'utf8'));
/* positions agree to a small fraction of a point, so compare them to the nearest half point */
const r = v => Math.round(v * 2) / 2;
const flat = score => score.measures.map(m => ({
  page: m.page, x1: r(m.x1), x2: r(m.x2), len: m.len, startRepeat: !!m.startRepeat, endRepeat: !!m.endRepeat, volta: m.volta || 0,
  notes: m.notes.map(n => [n.t, n.dur, n.midi, n.staff, !!n.tied, r(n.x), r(n.y)]),
}));

for (const name of ['sheet-simple', 'sheet-repeats']) {
  test('the app reader and pdf.js give the same score: ' + name, () => {
    const mine = pdf(name + '.pdf'), theirs = json(name + '.json');
    assert.strictEqual(mine.length, theirs.length);
    mine.forEach((p, i) => {
      assert.strictEqual(r(p.w), r(theirs[i].w));
      assert.strictEqual(r(p.h), r(theirs[i].h));
      assert.strictEqual(p.glyphs.length, theirs[i].glyphs.length);
      assert.strictEqual(p.lines.length, theirs[i].lines.length);
    });
    const a = E.sheetRead(mine), b = E.sheetRead(theirs);
    assert.ok(a.found > 10);
    assert.strictEqual(a.title, b.title);
    assert.deepStrictEqual(flat(a), flat(b));
    assert.deepStrictEqual(E.sheetOrder(a, true), E.sheetOrder(b, true));
  });
}

test('a file that is not a PDF is refused with a plain message', () => {
  assert.throws(() => readPdf(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])), e => typeof e.message === 'string' && e.message.length > 0);
});
