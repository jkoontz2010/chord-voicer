/* Reads what a PDF page draws, without drawing it: the characters and their positions, and the lines and shapes.
   The website gets this from pdf.js; the app has no browser, so this is a small PDF reader of its own, in plain
   JavaScript. It returns the same data as the engine's sheetExtract, ready for sheetRead.
   It covers what notation software writes: classic and compressed object tables, Flate streams, simple and
   CID fonts with their encodings and ToUnicode maps, and form XObjects. It does not decrypt protected files. */
'use strict';
const { unzlibSync, inflateSync } = require('fflate');

const MAC = 'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ';
const WIN = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const GLYPH = { space: ' ', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  period: '.', comma: ',', hyphen: '-', colon: ':', semicolon: ';', slash: '/', parenleft: '(', parenright: ')', equal: '=', ampersand: '&',
  question: '?', numbersign: '#', percent: '%', quotesingle: "'", quotedbl: '"', exclam: '!', plus: '+', asterisk: '*', underscore: '_',
  quoteright: '’', quoteleft: '‘', endash: '–', emdash: '—', fi: 'ﬁ', fl: 'ﬂ', trademark: '™', oe: 'œ', OE: 'Œ', dotaccent: '˙', perthousand: '‰',
  approxequal: '≈', summation: '∑', integral: '∫', guilsinglleft: '‹', Oacute: 'Ó', Udieresis: 'Ü', registered: '®', braceleft: '{', braceright: '}' };

class Ref { constructor(n) { this.n = n; } }
class Name { constructor(s) { this.s = s; } }
class Stream { constructor(dict, start) { this.dict = dict; this.start = start; } }
class Op { constructor(s) { this.s = s; } }

const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);

/* one pass of a PDF tokenizer over a byte buffer */
function Lexer(buf, pos) {
  let p = pos || 0;
  const skip = () => {
    for (;;) {
      while (p < buf.length && WS.has(buf[p])) p++;
      if (buf[p] === 37) { while (p < buf.length && buf[p] !== 10 && buf[p] !== 13) p++; } else break;
    }
  };
  const next = () => {
    skip();
    if (p >= buf.length) return undefined;
    const c = buf[p];
    if (c === 47) {                                   /* /Name */
      let s = ''; p++;
      while (p < buf.length && !WS.has(buf[p]) && !DELIM.has(buf[p])) {
        if (buf[p] === 35 && p + 2 < buf.length) { s += String.fromCharCode(parseInt(String.fromCharCode(buf[p + 1], buf[p + 2]), 16)); p += 3; } else s += String.fromCharCode(buf[p++]);
      }
      return new Name(s);
    }
    if (c === 40) {                                   /* (string), kept as bytes */
      const out = []; let depth = 1; p++;
      while (p < buf.length && depth) {
        let b = buf[p++];
        if (b === 92) {
          b = buf[p++];
          if (b === 110) out.push(10); else if (b === 114) out.push(13); else if (b === 116) out.push(9); else if (b === 98) out.push(8); else if (b === 102) out.push(12);
          else if (b >= 48 && b <= 55) { let v = b - 48; for (let k = 0; k < 2 && buf[p] >= 48 && buf[p] <= 55; k++) v = v * 8 + buf[p++] - 48; out.push(v & 255); }
          else if (b === 13) { if (buf[p] === 10) p++; } else if (b !== 10) out.push(b);
        } else if (b === 40) { depth++; out.push(b); } else if (b === 41) { if (--depth) out.push(b); } else out.push(b);
      }
      return Uint8Array.from(out);
    }
    if (c === 60 && buf[p + 1] !== 60) {              /* <hex string> */
      const out = []; let hi = -1; p++;
      while (p < buf.length && buf[p] !== 62) {
        const v = parseInt(String.fromCharCode(buf[p++]), 16);
        if (isNaN(v)) continue;
        if (hi < 0) hi = v; else { out.push(hi * 16 + v); hi = -1; }
      }
      if (hi >= 0) out.push(hi * 16);
      p++;
      return Uint8Array.from(out);
    }
    if (c === 60) { p += 2; return new Op('<<'); }
    if (c === 62 && buf[p + 1] === 62) { p += 2; return new Op('>>'); }
    if (c === 91 || c === 93 || c === 123 || c === 125) { p++; return new Op(String.fromCharCode(c)); }
    if (c === 41 || c === 62) { p++; return next(); }
    let s = '';
    while (p < buf.length && !WS.has(buf[p]) && !DELIM.has(buf[p])) s += String.fromCharCode(buf[p++]);
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return parseFloat(s);
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null') return null;
    return new Op(s);
  };
  /* a whole object: arrays, dictionaries and "n g R" references folded in */
  const object = first => {
    const t = first === undefined ? next() : first;
    if (t instanceof Op) {
      if (t.s === '[') { const a = []; for (;;) { const v = next(); if (v === undefined || (v instanceof Op && v.s === ']')) break; a.push(object(v)); } return a; }
      if (t.s === '<<') {
        const d = {};
        for (;;) { const k = next(); if (k === undefined || (k instanceof Op && k.s === '>>')) break; if (k instanceof Name) d[k.s] = object(); }
        return d;
      }
      return t;
    }
    if (typeof t === 'number' && Number.isInteger(t) && t >= 0) {
      const save = p, g = next();
      if (typeof g === 'number' && Number.isInteger(g)) { const r = next(); if (r instanceof Op && r.s === 'R') return new Ref(t); }
      p = save;
    }
    return t;
  };
  return { next, object, get pos() { return p; }, set pos(v) { p = v; } };
}

function latin(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return s; }
function find(buf, needle, from) {
  outer: for (let i = from; i <= buf.length - needle.length; i++) { for (let j = 0; j < needle.length; j++) if (buf[i + j] !== needle.charCodeAt(j)) continue outer; return i; }
  return -1;
}

function openPdf(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const objs = new Map();
  /* every "n g obj" in the file, later ones replacing earlier ones, which is how PDFs are updated in place */
  const text = latin(buf), re = /(?:^|[\r\n\s])(\d+)\s+(\d+)\s+obj\b/g;
  let m;
  while ((m = re.exec(text))) objs.set(+m[1], { at: m.index + m[0].length });
  const cache = new Map();
  const get = v => {
    if (!(v instanceof Ref)) return v;
    if (cache.has(v.n)) return cache.get(v.n);
    const o = objs.get(v.n);
    let val = null;
    if (o && o.val !== undefined) val = o.val;
    else if (o) {
      const lx = Lexer(buf, o.at);
      val = lx.object();
      if (val && typeof val === 'object' && !(val instanceof Ref) && !Array.isArray(val) && !(val instanceof Uint8Array)) {
        const save = lx.pos, t = lx.next();
        if (t instanceof Op && t.s === 'stream') {
          let s = lx.pos;
          if (buf[s] === 13) s++;
          if (buf[s] === 10) s++;
          val = new Stream(val, s);
        } else lx.pos = save;
      }
    }
    cache.set(v.n, val);
    return val;
  };
  const data = st => {
    if (st.bytes) return st.bytes;
    let len = get(st.dict.Length), end = st.start + (typeof len === 'number' ? len : -1);
    if (typeof len !== 'number' || end > buf.length || find(buf, 'endstream', end) > end + 4 || find(buf, 'endstream', end) < 0) end = find(buf, 'endstream', st.start);
    let out = buf.subarray(st.start, end < 0 ? buf.length : end);
    let filters = get(st.dict.Filter), parms = get(st.dict.DecodeParms);
    filters = filters ? (Array.isArray(filters) ? filters : [filters]) : [];
    parms = parms ? (Array.isArray(parms) ? parms : [parms]) : [];
    filters.forEach((f, i) => {
      const name = get(f).s, pr = get(parms[i]) || {};
      if (name === 'FlateDecode' || name === 'Fl') {
        try { out = unzlibSync(out); } catch (e) { out = inflateSync(out.subarray(2)); }
        const pred = get(pr.Predictor) || 1;
        if (pred >= 10) out = unpredict(out, get(pr.Columns) || 1, get(pr.Colors) || 1, get(pr.BitsPerComponent) || 8);
      } else if (name === 'ASCIIHexDecode' || name === 'AHx') out = Lexer(Uint8Array.from([60, ...out]), 0).next();
      else if (name === 'ASCII85Decode' || name === 'A85') out = ascii85(out);
      else throw new Error('unsupported stream filter ' + name);
    });
    st.bytes = out;
    return out;
  };
  /* objects packed inside compressed object streams */
  for (const [n] of [...objs]) {
    const o = get(new Ref(n));
    if (!(o instanceof Stream) || !o.dict.Type || get(o.dict.Type).s !== 'ObjStm') continue;
    let body;
    try { body = data(o); } catch (e) { continue; }
    const count = get(o.dict.N), first = get(o.dict.First), head = Lexer(body, 0), table = [];
    for (let i = 0; i < count; i++) table.push([head.next(), head.next()]);
    table.forEach(([num, off]) => {
      const ex = objs.get(num);
      /* an object written directly later in the file wins over a packed copy */
      if (ex && ex.at !== undefined && ex.at > objs.get(n).at) return;
      objs.set(num, { val: Lexer(body, first + off).object() });
      cache.delete(num);
    });
  }
  let root = null, encrypted = false;
  /* the trailer names the catalog; with a damaged trailer, any catalog will do */
  const tr = /trailer\s*<<[\s\S]*?\/Root\s+(\d+)\s+\d+\s+R/g;
  while ((m = tr.exec(text))) root = new Ref(+m[1]);
  if (/\/Encrypt\s+\d+\s+\d+\s+R|\/Encrypt\s*<</.test(text.slice(Math.max(0, text.length - 4096))) || /trailer\s*<<[^>]*\/Encrypt/.test(text)) encrypted = true;
  for (const [n] of objs) {
    const o = get(new Ref(n)), d = o instanceof Stream ? o.dict : o;
    if (!d || typeof d !== 'object' || Array.isArray(d) || d instanceof Uint8Array) continue;
    const t = get(d.Type);
    if (t instanceof Name && t.s === 'XRef') { if (d.Root) root = d.Root; if (d.Encrypt) encrypted = true; }
    if (!root && t instanceof Name && t.s === 'Catalog') root = new Ref(n);
  }
  if (encrypted) throw new Error('This PDF is password protected.');
  const catalog = get(root);
  if (!catalog) throw new Error('Not a PDF.');
  const pages = [];
  const walk = (ref, inherit, depth) => {
    const node = get(ref);
    if (!node || depth > 40) return;
    const own = Object.assign({}, inherit);
    ['Resources', 'MediaBox', 'CropBox', 'Rotate'].forEach(k => { if (node[k] !== undefined) own[k] = node[k]; });
    const kids = get(node.Kids);
    if (Array.isArray(kids)) kids.forEach(k => walk(k, own, depth + 1));
    else pages.push(Object.assign({}, own, { Contents: node.Contents }));
  };
  walk(catalog.Pages, {}, 0);
  return { get, data, pages };
}

function unpredict(src, columns, colors, bits) {
  const bpp = Math.max(1, (colors * bits) >> 3), row = (columns * colors * bits + 7) >> 3, rows = Math.floor(src.length / (row + 1)), out = new Uint8Array(rows * row);
  for (let r = 0; r < rows; r++) {
    const t = src[r * (row + 1)], s = r * (row + 1) + 1, o = r * row;
    for (let i = 0; i < row; i++) {
      const a = i >= bpp ? out[o + i - bpp] : 0, b = r ? out[o - row + i] : 0, c = r && i >= bpp ? out[o - row + i - bpp] : 0, x = src[s + i];
      let v = x;
      if (t === 1) v = x + a; else if (t === 2) v = x + b; else if (t === 3) v = x + ((a + b) >> 1);
      else if (t === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      out[o + i] = v & 255;
    }
  }
  return out;
}
function ascii85(src) {
  const out = []; let n = 0, acc = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === 126) break;
    if (WS.has(c)) continue;
    if (c === 122 && !n) { out.push(0, 0, 0, 0); continue; }
    acc = acc * 85 + (c - 33);
    if (++n === 5) { out.push((acc >>> 24) & 255, (acc >>> 16) & 255, (acc >>> 8) & 255, acc & 255); n = 0; acc = 0; }
  }
  if (n > 1) { for (let k = n; k < 5; k++) acc = acc * 85 + 84; for (let k = 0; k < n - 1; k++) out.push((acc >>> (24 - 8 * k)) & 255); }
  return Uint8Array.from(out);
}

/* a ToUnicode map: character code → text */
function toUnicode(bytes) {
  const map = new Map(), lx = Lexer(bytes, 0);
  const str = b => { let s = ''; for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode(b[i] * 256 + b[i + 1]); return s; };
  const num = b => b.reduce((v, x) => v * 256 + x, 0);
  let t, mode = '';
  while ((t = lx.next()) !== undefined) {
    if (t instanceof Op) { if (t.s === 'beginbfchar' || t.s === 'beginbfrange') mode = t.s; else if (/^end/.test(t.s)) mode = ''; continue; }
    if (!(t instanceof Uint8Array)) continue;
    if (mode === 'beginbfchar') { const d = lx.next(); if (d instanceof Uint8Array) map.set(num(t), str(d)); }
    else if (mode === 'beginbfrange') {
      const hi = lx.next(), d = lx.object();
      if (!(hi instanceof Uint8Array)) continue;
      const a = num(t), b = num(hi);
      if (Array.isArray(d)) d.forEach((v, i) => { if (v instanceof Uint8Array) map.set(a + i, str(v)); });
      else if (d instanceof Uint8Array) { const base = str(d); for (let c = a; c <= b && c - a < 65536; c++) map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + c - a)); }
    }
  }
  return map;
}

function loadFont(pdf, ref) {
  const { get, data } = pdf, d = get(ref) || {};
  const name = d.BaseFont ? get(d.BaseFont).s : '', sub = d.Subtype ? get(d.Subtype).s : '';
  const font = { name, wide: sub === 'Type0', widths: new Map(), dw: 0, uni: null, enc: null };
  const tu = get(d.ToUnicode);
  if (tu instanceof Stream) { try { font.uni = toUnicode(data(tu)); } catch (e) {} }
  if (font.wide) {
    const cid = get((get(d.DescendantFonts) || [])[0]) || {};
    font.dw = get(cid.DW) === undefined || get(cid.DW) === null ? 1000 : get(cid.DW);
    const w = get(cid.W) || [];
    for (let i = 0; i < w.length;) {
      const a = get(w[i]), b = get(w[i + 1]);
      if (Array.isArray(b)) { b.forEach((v, k) => font.widths.set(a + k, get(v))); i += 2; }
      else { const v = get(w[i + 2]); for (let c = a; c <= b; c++) font.widths.set(c, v); i += 3; }
    }
  } else {
    const first = get(d.FirstChar) || 0, w = get(d.Widths) || [], desc = get(d.FontDescriptor) || {};
    font.dw = get(desc.MissingWidth) || 0;
    w.forEach((v, i) => font.widths.set(first + i, get(v)));
    /* the encoding: a named table, optionally with some codes renamed */
    const e = get(d.Encoding), flags = get(desc.Flags) || 0;
    let base = e instanceof Name ? e.s : e && e.BaseEncoding ? get(e.BaseEncoding).s : '';
    const table = [];
    for (let c = 0; c < 256; c++) table.push(c < 128 ? String.fromCharCode(c) : base === 'WinAnsiEncoding' ? (c < 160 ? WIN[c - 128] : String.fromCharCode(c)) : base === 'MacRomanEncoding' || (flags & 4) ? MAC[c - 128] : String.fromCharCode(c));
    if (e && !(e instanceof Name) && e.Differences) {
      let code = 0;
      get(e.Differences).forEach(v => {
        v = get(v);
        if (typeof v === 'number') { code = v; return; }
        const g = v.s, u = /^uni([0-9A-Fa-f]{4})$/.exec(g) || /^u([0-9A-Fa-f]{4,6})$/.exec(g);
        table[code++] = u ? String.fromCodePoint(parseInt(u[1], 16)) : g.length === 1 ? g : GLYPH[g] !== undefined ? GLYPH[g] : '';
      });
    }
    font.enc = table;
  }
  return font;
}

/* walk a page's drawing instructions; the arithmetic matches the engine's sheetExtract */
function extractPage(pdf, page) {
  const { get, data } = pdf;
  const box = (get(page.CropBox) || get(page.MediaBox) || [0, 0, 612, 792]).map(get);
  const x0 = Math.min(box[0], box[2]), y0 = Math.min(box[1], box[3]), w = Math.abs(box[2] - box[0]), h = Math.abs(box[3] - box[1]);
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const pt = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const out = { glyphs: [], lines: [], shapes: [], texts: [], w, h, images: 0 };
  const fonts = new Map();
  const run = (bytes, resources, base, depth) => {
    const res = get(resources) || {}, fontDict = get(res.Font) || {}, xobj = get(res.XObject) || {};
    let ctm = base, lw = 1, font = null, fs = 1, cs = 0, ws = 0, hs = 1, lead = 0, rise = 0;
    let tm = [1, 0, 0, 1, 0, 0], tlm = tm;
    const stack = [];
    let subs = [], sub = [], curved = false, cur = [0, 0];
    const flush = () => { if (sub.length > 1) subs.push({ p: sub, curved }); sub = []; curved = false; };
    const paint = stroke => {
      flush();
      const sc = Math.sqrt(Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2]));
      for (const s of subs) {
        if (stroke && !s.curved) for (let j = 1; j < s.p.length; j++) out.lines.push({ x1: s.p[j - 1][0], y1: s.p[j - 1][1], x2: s.p[j][0], y2: s.p[j][1], w: lw * sc });
        else out.shapes.push({ p: s.p, curved: s.curved });
      }
      subs = [];
    };
    const show = str => {
      if (!font) return 0;
      const m0 = mul(ctm, tm), size = Math.abs(fs) * Math.hypot(m0[2], m0[3]);
      let x = 0, s = '', sx = null;
      const step = font.wide ? 2 : 1;
      for (let i = 0; i + step <= str.length; i += step) {
        const code = font.wide ? str[i] * 256 + str[i + 1] : str[i];
        const u = font.uni && font.uni.has(code) ? font.uni.get(code) : font.enc ? font.enc[code] || '' : String.fromCharCode(code);
        const gw = font.widths.has(code) ? font.widths.get(code) : font.dw;
        const p = pt(m0, x, rise);
        if (u.trim()) { out.glyphs.push({ f: font.name, c: u, x: p[0], y: p[1], s: size }); if (sx === null) sx = p; }
        s += u;
        x += (gw / 1000 * fs + cs + (!font.wide && code === 32 ? ws : 0)) * hs;
      }
      return { x, s, sx, m0, size };
    };
    const emit = (parts) => {
      /* parts: byte strings and TJ adjustments, as one piece of text */
      let s = '', sx = null, size = 0, m0 = null, total = 0;
      for (const part of parts) {
        if (typeof part === 'number') { const d = part / 1000 * fs * hs; tm = mul(tm, [1, 0, 0, 1, -d, 0]); total -= d; if (part < -200 && s) s += ' '; continue; }
        const r = show(part);
        if (!r) continue;
        if (sx === null && r.sx) sx = r.sx;
        s += r.s; size = r.size; m0 = r.m0;
        tm = mul(tm, [1, 0, 0, 1, r.x, 0]); total += r.x;
      }
      if (s.trim() && sx && font) out.texts.push({ f: font.name, s: s.trim(), x: sx[0], y: sx[1], x2: pt(mul(ctm, tm), 0, rise)[0], size });
    };
    const lx = Lexer(bytes, 0), args = [];
    let t;
    while ((t = lx.next()) !== undefined) {
      if (!(t instanceof Op)) { args.push(t); continue; }
      if (t.s === '[' || t.s === '<<') { args.push(lx.object(t)); continue; }
      const a = args.splice(0), n = k => +a[a.length - k] || 0;
      switch (t.s) {
        case 'q': stack.push([ctm, lw, font, fs, cs, ws, hs, lead, rise]); break;
        case 'Q': { const s = stack.pop(); if (s) [ctm, lw, font, fs, cs, ws, hs, lead, rise] = s; break; }
        case 'cm': ctm = mul(ctm, a.slice(-6).map(Number)); break;
        case 'w': lw = n(1); break;
        case 'm': flush(); cur = [n(2), n(1)]; sub.push(pt(ctm, cur[0], cur[1])); break;
        case 'l': cur = [n(2), n(1)]; sub.push(pt(ctm, cur[0], cur[1])); break;
        case 'c': case 'v': case 'y': curved = true; cur = [n(2), n(1)]; sub.push(pt(ctm, cur[0], cur[1])); break;
        case 'h': if (sub.length) sub.push(sub[0]); break;
        case 're': { flush(); const x = n(4), y = n(3), rw = n(2), rh = n(1); sub.push(pt(ctm, x, y), pt(ctm, x + rw, y), pt(ctm, x + rw, y + rh), pt(ctm, x, y + rh)); sub.push(sub[0]); flush(); break; }
        case 'S': paint(true); break;
        case 's': if (sub.length) sub.push(sub[0]); paint(true); break;
        case 'f': case 'F': case 'f*': case 'B': case 'B*': paint(false); break;
        case 'b': case 'b*': if (sub.length) sub.push(sub[0]); paint(false); break;
        case 'n': flush(); subs = []; break;
        case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = tm; break;
        case 'Tf': {
          const key = a[0] instanceof Name ? a[0].s : '', ref = fontDict[key];
          const id = ref instanceof Ref ? ref.n : key + '@' + depth;
          if (!fonts.has(id)) fonts.set(id, loadFont(pdf, ref));
          font = fonts.get(id); fs = n(1); break;
        }
        case 'Tc': cs = n(1); break;
        case 'Tw': ws = n(1); break;
        case 'Tz': hs = n(1) / 100; break;
        case 'TL': lead = -n(1); break;
        case 'Ts': rise = n(1); break;
        case 'Tm': tm = a.slice(-6).map(Number); tlm = tm; break;
        case 'Td': tlm = mul(tlm, [1, 0, 0, 1, n(2), n(1)]); tm = tlm; break;
        case 'TD': lead = n(1); tlm = mul(tlm, [1, 0, 0, 1, n(2), n(1)]); tm = tlm; break;
        case 'T*': tlm = mul(tlm, [1, 0, 0, 1, 0, lead]); tm = tlm; break;
        case 'Tj': if (a[0] instanceof Uint8Array) emit([a[0]]); break;
        case 'TJ': if (Array.isArray(a[0])) emit(a[0].filter(v => typeof v === 'number' || v instanceof Uint8Array)); break;
        case "'": tlm = mul(tlm, [1, 0, 0, 1, 0, lead]); tm = tlm; if (a[0] instanceof Uint8Array) emit([a[0]]); break;
        case '"': ws = +a[0] || 0; cs = +a[1] || 0; tlm = mul(tlm, [1, 0, 0, 1, 0, lead]); tm = tlm; if (a[2] instanceof Uint8Array) emit([a[2]]); break;
        case 'Do': {
          const x = get(xobj[a[0] instanceof Name ? a[0].s : '']);
          if (!(x instanceof Stream)) break;
          const st = get(x.dict.Subtype);
          if (st && st.s === 'Image') { out.images++; break; }
          if (st && st.s === 'Form' && depth < 8) {
            const mx = (get(x.dict.Matrix) || [1, 0, 0, 1, 0, 0]).map(get);
            try { run(data(x), x.dict.Resources || resources, mul(ctm, mx), depth + 1); } catch (e) {}
          }
          break;
        }
        case 'BI': {                                  /* an inline image: skip its bytes */
          out.images++;
          const e = find(bytes, 'EI', lx.pos); lx.pos = e < 0 ? bytes.length : e + 2; break;
        }
        default: break;
      }
    }
  };
  let body = [];
  const cs = get(page.Contents);
  (Array.isArray(cs) ? cs : [cs]).forEach(c => { const s = get(c); if (s instanceof Stream) { body.push(...data(s), 10); } });
  run(Uint8Array.from(body), page.Resources, [1, 0, 0, 1, -x0, -y0], 0);
  return out;
}

/* every page of a PDF as { glyphs, lines, shapes, texts, w, h, images } */
function readPdf(bytes) {
  const pdf = openPdf(bytes);
  return pdf.pages.map(p => extractPage(pdf, p));
}

module.exports = { readPdf };
