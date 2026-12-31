/* The website's drawings (keyboards, sheet music, the teaching sheet), built as SVG text the same way,
   and shown with react-native-svg. Where the site styles by CSS class, the same looks are written here as attributes.
   Colours are left as {tokens} and filled in when drawn, so one drawing serves light and dark. */
import E from '../engine/engine';
import { F } from './theme';
const { keySig, spell, spellChord, splitDur, fingering, noteName, mod, clamp, uniq } = E;

export const esc = (s: any) => String(s).replace(/[&<>"']/g, c => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]));
export const paint = (xml: string, colors: Record<string, string>) => xml.replace(/\{(\w+)\}/g, (_, k) => colors[k] || '#000');

const font = (fam: string, size: number) => 'font-family="' + fam + '" font-size="' + size + '"';
/* class names as on the website, turned into attributes */
function A(cls: string): string {
  const p = cls.split(' '), has = (x: string) => p.includes(x);
  const c = (p.find(x => x.startsWith('c-')) || 'c-ink').slice(2) || 'ink', k = (p.find(x => x.startsWith('k-')) || '').slice(2);
  switch (p[0]) {
    case 'sl': return 'stroke="{ink}" stroke-width=".7" opacity=".5"';
    case 'bl': return 'stroke="{ink}" stroke-width="1"';
    case 'stem': return 'stroke="{ink}" stroke-width="1.1"';
    case 'ln': return 'fill="none" stroke="{ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
    case 'lg': return 'stroke="{ink}" stroke-width=".9"';
    case 'fi': return 'fill="{ink}"';
    case 'acc': return font(F.serif, 14) + ' fill="{ink}"';
    case 'ts': return font(F.display, 17) + ' fill="{ink}"';
    case 'csym': return font(F.display, has('big') ? 19 : 13) + ' fill="{accent}"';
    case 'hd': return has('open') ? 'fill="{surface}" stroke="{' + c + '}" stroke-width="1.6"' : 'fill="{' + c + '}"';
    case 'kw': return 'fill="{keyWhite}" stroke="{keyLine}" stroke-width=".6"';
    /* a pressed black key gets a dark outline and a deeper shade, so it never merges with a pressed white key beside it */
    case 'kbk': return k ? 'fill="{' + k + (has('plain') ? '' : 'Dark') + '}" stroke="{keyBlack}" stroke-width="1.4"' : 'fill="{keyBlack}"';
    case 'kp': return 'fill="{' + k + '}"';
    case 'clab': return font(F.monoMed, 5.5) + ' fill="{muted}"';
    case 'fn': return font(F.bodyBold, 9.5) + ' fill="{' + c + '}"';
    case 'hn': return font(F.monoMed, 10) + ' fill="{' + c + '}"';
    case 'hl': return font(F.bodyBold, 8) + ' fill="{' + c + '}"';
    case 'tsl': return font(F.monoMed, 8.5) + ' fill="{muted}"';
    case 'tsn': return font(F.monoMed, 7) + ' fill="{muted}"';
  }
  return '';
}
const L = (x1: number, y1: number, x2: number, y2: number, c: string) => '<line ' + A(c) + ' x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
const TX = (x: number, y: number, t: any, c: string, anchor?: string) => '<text ' + A(c) + ' x="' + x + '" y="' + y + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + esc(t) + '</text>';
const P = (d: string, c: string, tr?: string) => '<path ' + A(c) + ' d="' + d + '"' + (tr ? ' transform="' + tr + '"' : '') + '/>';

export const KBH = 62;
const isB = (n: number) => [1, 3, 6, 8, 10].includes(n % 12);
export function kbWidth(lo: number, hi: number) { let w = 0; for (let n = lo; n <= hi; n++) if (!isB(n)) w += 10; return w; }
export type Place = { x: number; y: number; w: number; h: number };
/* a keyboard drawn inside a bigger drawing is moved and scaled into its spot */
const open = (vbW: number, place?: Place) => place ? '<g transform="translate(' + place.x + ',' + place.y + ') scale(' + place.w / vbW + ')">' : '<svg viewBox="0 0 ' + vbW + ' ' + KBH + '">';
const close = (place?: Place) => place ? '</g>' : '</svg>';

/* keyboard diagram; finger numbers sit under white keys and above black keys so neighbours never collide */
export function kbSvg(v: any, lo: number, hi: number, place?: Place) {
  const pos: Record<number, number> = {}, fg = fingering(v);
  let x = 0; for (let n = lo; n <= hi; n++) if (!isB(n)) { pos[n] = x; x += 10; }
  const hand = (n: number) => n === v.T ? 'mel' : v.lh.includes(n) ? 'lh' : v.rh.includes(n) ? 'rh' : '';
  const cls = (n: number) => hand(n) ? ' k-' + hand(n) : '';
  let s = open(x, place);
  for (let n = lo; n <= hi; n++) if (!isB(n)) {
    s += '<rect ' + A('kw') + ' x="' + pos[n] + '" y="10" width="10" height="40"/>';
    /* pressed white keys are inset, so two neighbours keep a strip of bare key between them */
    if (hand(n)) s += '<rect ' + A('kp' + cls(n)) + ' x="' + (pos[n] + 1.1) + '" y="10.8" width="7.8" height="38.2" rx="1.2"/>';
    if (fg[n]) s += TX(pos[n] + 5, 59.5, fg[n], 'fn c-' + hand(n), 'middle');
    else if (n % 12 === 0) s += TX(pos[n] + 1, 58, 'C' + (n / 12 - 1), 'clab');
  }
  for (let n = lo; n <= hi; n++) if (isB(n)) {
    s += '<rect ' + A('kbk' + cls(n)) + ' x="' + (pos[n - 1] + 7) + '" y="10" width="6" height="25" rx="1"/>';
    if (fg[n]) s += TX(pos[n - 1] + 10, 8, fg[n], 'fn c-' + hand(n), 'middle');
  }
  return s + close(place);
}
export function tightRange(vs: any[]): [number, number] {
  let lo = 127, hi = 0;
  vs.forEach(v => v.lh.concat(v.rh).forEach((n: number) => { lo = Math.min(lo, n); hi = Math.max(hi, n); }));
  if (lo > hi) return [48, 83];
  return [Math.floor(lo / 12) * 12, Math.floor(hi / 12) * 12 + 11];
}
export function range(vs: any[]): [number, number] {
  let lo = 48, hi = 83;
  vs.forEach(v => v.lh.concat(v.rh).forEach((n: number) => { lo = Math.min(lo, n); hi = Math.max(hi, n); }));
  return [Math.floor(lo / 12) * 12, Math.floor(hi / 12) * 12 + 11];
}
export function vName(n: number, ch: any, key: any) {
  if (!ch) return noteName(n, key);
  const sp = spellChord(n, ch, key, keySig(key));
  return sp.L + (sp.acc > 0 ? '♯' : sp.acc < 0 ? '♭' : '') + (Math.floor(n / 12) - 1);
}

/* the step's keyboard: every key can be tapped; placements and finger numbers can be hidden.
   The dots for the keys being held are drawn on top by the screen, from kbDots(). */
export function tKbSvg(v: any, lo: number, hi: number, show: boolean, fing: boolean, place?: Place, plain?: boolean) {
  const pos: Record<number, number> = {}, fg = v.fg || (show && fing ? fingering(v) : {});
  let x = 0; for (let n = lo; n <= hi; n++) if (!isB(n)) { pos[n] = x; x += 10; }
  const hand = (n: number) => !show ? '' : n === v.T ? 'mel' : v.lh.includes(n) ? 'lh' : v.rh.includes(n) ? 'rh' : '';
  let s = open(x, place);
  for (let n = lo; n <= hi; n++) if (!isB(n)) {
    s += '<rect ' + A('kw') + ' x="' + pos[n] + '" y="10" width="10" height="40"/>';
    if (hand(n)) s += '<rect ' + A('kp k-' + hand(n)) + ' x="' + (pos[n] + 1.1) + '" y="10.8" width="7.8" height="38.2" rx="1.2"/>';
    if (fg[n]) s += TX(pos[n] + 5, 59.5, fg[n], 'fn c-' + hand(n), 'middle');
    else if (n % 12 === 0) s += TX(pos[n] + 1, 58, 'C' + (n / 12 - 1), 'clab');
  }
  for (let n = lo; n <= hi; n++) if (isB(n)) {
    s += '<rect ' + A('kbk' + (hand(n) ? ' k-' + hand(n) + (plain && hand(n) === 'rh' ? ' plain' : '') : '')) + ' x="' + (pos[n - 1] + 7) + '" y="10" width="6" height="25" rx="1"/>';
    if (fg[n]) s += TX(pos[n - 1] + 10, 8, fg[n], 'fn c-' + hand(n), 'middle');
  }
  return s + close(place);
}
/* where each key's dot goes, and which key is under a point, in the keyboard's own units (10 per white key, KBH tall) */
export function kbDots(lo: number, hi: number) {
  const out: Record<number, { cx: number; cy: number; r: number }> = {}, pos: Record<number, number> = {};
  let x = 0; for (let n = lo; n <= hi; n++) if (!isB(n)) { pos[n] = x; x += 10; out[n] = { cx: pos[n] + 5, cy: 43.5, r: 2.7 }; }
  for (let n = lo; n <= hi; n++) if (isB(n) && pos[n - 1] != null) out[n] = { cx: pos[n - 1] + 10, cy: 29, r: 2.4 };
  return out;
}
export function kbKeyAt(lo: number, hi: number, px: number, py: number): number | null {
  if (py < 10 || py > 50) return null;
  const pos: Record<number, number> = {};
  let x = 0; for (let n = lo; n <= hi; n++) if (!isB(n)) { pos[n] = x; x += 10; }
  if (py <= 35) for (let n = lo; n <= hi; n++) if (isB(n) && pos[n - 1] != null && px >= pos[n - 1] + 7 && px <= pos[n - 1] + 13) return n;
  for (let n = lo; n <= hi; n++) if (!isB(n) && px >= pos[n] && px < pos[n] + 10) return n;
  return null;
}

/* ---------- sheet music ---------- */
function clefSvg(type: string, x: number, top: number) {
  const tr = 'translate(' + x + ',' + top + ')';
  if (type === 'g') return P('M4,42 C4,46 10,47 10.5,42 L8,-5 C7.5,-11 13.5,-13 13.5,-7 C13.5,-1 7,3 4,9 C0,16 1,26 8,29 C14,31 18,26 16.5,21 C15,16 8,15.5 6.5,20.5 C5.5,24 8,26.5 10,26.5', 'ln', tr);
  return P('M4.5,9 C2,2 9,-1.5 13,1 C18,4.5 16,14 11,19 C8,22 5,24 1.5,25.5', 'ln', tr) + '<g transform="' + tr + '" ' + A('fi') + '><circle cx="4.8" cy="9" r="2.3"/><circle cx="20" cy="4" r="1.5"/><circle cx="20" cy="12" r="1.5"/></g>';
}
function restSvg(x: number, top: number, d: number) {
  const dot = (dx: number, dy: number) => '<circle ' + A('fi') + ' cx="' + (x + dx) + '" cy="' + (top + dy) + '" r="1.4"/>';
  if (d >= 16) return '<rect ' + A('fi') + ' x="' + (x - 5) + '" y="' + (top + 8) + '" width="10" height="4"/>';
  if (d >= 8) return '<rect ' + A('fi') + ' x="' + (x - 5) + '" y="' + (top + 12) + '" width="10" height="4"/>' + (d === 12 ? dot(9, 12) : '');
  if (d >= 4) return P('M' + (x - 2.5) + ',' + (top + 5) + ' l5,6.5 q-4,3 -0.5,7 l3,4 q-6.5,-2.5 -4.5,3.5', 'ln') + (d === 6 ? dot(8, 12) : '');
  let s = '<circle ' + A('fi') + ' cx="' + (x - 2) + '" cy="' + (top + 13) + '" r="1.9"/>' + P('M' + (x - 2) + ',' + (top + 14) + ' q4,1 6,-3 l-4.5,14', 'ln');
  if (d === 1) s += '<circle ' + A('fi') + ' cx="' + (x - 3.3) + '" cy="' + (top + 20.5) + '" r="1.9"/>' + P('M' + (x - 3.3) + ',' + (top + 21.5) + ' q4,1 5.2,-3', 'ln');
  return s + (d === 3 ? dot(8, 12) : '');
}

export type Head = { s: number; e: number; cx: number; cy: number; open: boolean };
export type Sys = { xml: string; vbW: number; H: number; heads: Head[]; kbhl: { c: number; x: number; y: number; w: number; h: number }[]; curY: number; curH: number };
export type Lay = { per: number; M: number; head: number; headFirst: number; measW: number; uw: number; horiz: boolean; zoom: number };
/* mode: 'mel' melody staff only, 'full' melody + piano staves, 'lead' melody + chord names + voicing diagrams */
export function scoreHtml(res: any, mode: 'mel' | 'full' | 'lead', width: number, minW: number, o: { layout: string; scoreVoicing: number }): { systems: Sys[]; lay: Lay } {
  const sc = res.score, full = mode === 'full', lead = mode === 'lead';
  const [klo, khi] = (lead || full) ? tightRange(res.segs.map((sg: any) => sg.voicings[o.scoreVoicing])) : [48, 83];
  const key = res.key, ks = keySig(key), M = sc.M, uw = (sc.grid === 1 ? 14 : 11) + 3, measW = M * uw + 20, nAcc = Math.abs(ks.f);
  const head = 40 + nAcc * 7 + 8, headFirst = head + 20;
  /* sideways layout: every bar on one long line that scrolls; rows layout: as many bars as fit, then wrap */
  const horiz = o.layout !== 'rows', zoom = 1.2, per = horiz ? Math.max(1, sc.total / M) : Math.max(1, Math.floor((Math.max(width || 640, minW) - headFirst - 6) / measW));
  const vbW = headFirst + per * measW + 6, kbMax = Math.min(240, M * uw - 6) * KBH / kbWidth(klo, khi), KY = lead ? 108 : 282, H = horiz ? (full ? 272 : lead ? 106 : 112) : full ? Math.ceil(KY + kbMax + 6) : lead ? Math.ceil(KY + kbMax + 34) : 112;
  const staves: any[] = [{ top: 50, bot: 30, clef: 'g', ev: [] }];
  if (full) staves.push({ top: 148, bot: 30, clef: 'g', ev: [] }, { top: 218, bot: 18, clef: 'f', ev: [] });
  const addNotes = (st: any, start: number, dur: number, notes: any[]) => { const ps = splitDur(start, dur, M); ps.forEach((p: any, i: number) => st.ev.push({ start: p.start, dur: p.dur, notes, tp: i > 0, tn: i < ps.length - 1 })); };
  const addRest = (st: any, start: number, dur: number) => { if (dur > 0) splitDur(start, dur, M).forEach((p: any) => st.ev.push({ start: p.start, dur: p.dur, rest: true })); };
  let cur = 0;
  sc.mel.forEach((n: any) => { addRest(staves[0], cur, n.start - cur); addNotes(staves[0], n.start, n.dur, [{ midi: n.midi, c: 'ink' }]); cur = n.start + n.dur; });
  addRest(staves[0], cur, sc.total - cur);
  if (full) sc.chords.forEach((c: any) => {
    const sg = res.segs[c.seg], v = sg.voicings[o.scoreVoicing];
    const all = v.lh.map((m: number) => ({ midi: m, c: 'lh', ch: sg.chord })).concat(v.rh.filter((m: number) => !(m === v.T && !sg.shift && !sg.own)).map((m: number) => ({ midi: m, c: m === v.T ? 'mel' : 'rh', ch: sg.chord })));
    [[staves[1], all.filter((n: any) => n.midi >= 60)], [staves[2], all.filter((n: any) => n.midi < 60)]].forEach(([st, ns]: any) => ns.length ? addNotes(st, c.start, c.dur, ns) : addRest(st, c.start, c.dur));
  });
  const nMeas = sc.total / M, nSys = Math.ceil(nMeas / per);
  const lay = { per, M, head, headFirst, measW, uw, horiz, zoom };
  const systems: Sys[] = [];
  for (let s = 0; s < nSys; s++) {
    const hx = s === 0 ? headFirst : head, m0 = s * per, mc = Math.min(per, nMeas - m0), xEnd = hx + mc * measW;
    const inSys = (t: number) => { const m = Math.floor(t / M); return m >= m0 && m < m0 + mc; };
    const xOf = (t: number) => hx + (Math.floor(t / M) - m0) * measW + 16 + (t % M) * uw;
    let g = ''; const heads: Head[] = [], kbhl: Sys['kbhl'] = [];
    staves.forEach(st => {
      const Y = (step: number) => st.top + 32 - (step - st.bot) * 4;
      for (let l = 0; l < 5; l++) g += L(8, st.top + l * 8, xEnd, st.top + l * 8, 'sl');
      g += clefSvg(st.clef, 13, st.top) + L(8, st.top, 8, st.top + 32, 'bl');
      const order = ks.f > 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31];
      for (let i = 0; i < nAcc; i++) g += TX(40 + i * 7, Y(order[i] - (st.clef === 'f' ? 14 : 0)) + (ks.f > 0 ? 4.5 : 3.5), ks.f > 0 ? '♯' : '♭', 'acc');
      if (s === 0) g += TX(head + 2, st.top + 15, sc.beats, 'ts') + TX(head + 2, st.top + 31, 4, 'ts');
      for (let m = 1; m <= mc; m++) g += L(hx + m * measW, st.top, hx + m * measW, st.top + 32, 'bl');
      if (m0 + mc === nMeas) g += L(xEnd - 3, st.top, xEnd - 3, st.top + 32, 'bl');
      const state: any = {};
      st.ev.forEach((e: any) => {
        if (!inSys(e.start)) return;
        const mIdx = Math.floor(e.start / M), x = xOf(e.start);
        if (e.rest) { g += restSvg(e.dur === M ? hx + (mIdx - m0) * measW + measW / 2 : x + 1, st.top, e.dur === M ? 16 : e.dur); return; }
        const acc = state[mIdx] || (state[mIdx] = {});
        const hs = e.notes.map((n: any) => { const sp = n.ch ? spellChord(n.midi, n.ch, key, ks) : spell(n.midi, ks, key.flats); return { n, sp, y: Y(sp.step), off: 0 }; }).sort((a: any, b: any) => a.sp.step - b.sp.step);
        const up = hs.reduce((a: number, h: any) => a + h.sp.step, 0) / hs.length < st.bot + 4, top = hs[hs.length - 1], low = hs[0];
        if (up) { for (let i = 1; i < hs.length; i++) if (hs[i].sp.step - hs[i - 1].sp.step === 1 && !hs[i - 1].off) hs[i].off = 9.4; }
        else { for (let i = hs.length - 2; i >= 0; i--) if (hs[i + 1].sp.step - hs[i].sp.step === 1 && !hs[i + 1].off) hs[i].off = -9.4; }
        const left = hs.some((h: any) => h.off < 0) ? 9.4 : 0, right = hs.some((h: any) => h.off > 0) ? 9.4 : 0;
        let pStep = 99, pCol = 0; const led: any = {};
        hs.slice().reverse().forEach((h: any) => {
          const was = acc[h.sp.step] !== undefined ? acc[h.sp.step] : ks.acc[h.sp.L];
          if (h.sp.acc !== was && !e.tp) {
            const col = pStep - h.sp.step < 6 ? (pCol + 1) % 3 : 0;
            g += TX(x - left - 9 - col * 7.5, h.y + (h.sp.acc < 0 ? 3.5 : 4.5), h.sp.acc > 0 ? '♯' : h.sp.acc < 0 ? '♭' : '♮', 'acc', 'middle');
            pStep = h.sp.step; pCol = col;
          }
          acc[h.sp.step] = h.sp.acc;
          for (let k = st.bot - 2; k >= h.sp.step; k -= 2) led[k + ':' + h.off] = [Y(k), h.off];
          for (let k = st.bot + 10; k <= h.sp.step; k += 2) led[k + ':' + h.off] = [Y(k), h.off];
        });
        Object.values(led).forEach(([y, of]: any) => { g += L(x + of - 7.5, y, x + of + 7.5, y, 'lg'); });
        if (e.dur < 16) {
          const sx = up ? x + 4.6 : x - 4.6, y1 = up ? low.y : top.y, y2 = up ? top.y - 27 : low.y + 27;
          g += L(sx, y1, sx, y2, 'stem');
          const flags = e.dur === 1 ? 2 : (e.dur === 2 || e.dur === 3) ? 1 : 0;
          for (let k = 0; k < flags; k++) g += P(up ? 'M' + sx + ',' + (y2 + k * 6) + ' c0.5,5 6.5,6 5.5,13' : 'M' + sx + ',' + (y2 - k * 6) + ' c0.5,-5 6.5,-6 5.5,-13', 'ln');
        }
        hs.forEach((h: any) => {
          const cx = x + h.off, opn = e.dur >= 8;
          g += '<ellipse ' + A('hd c-' + h.n.c + (opn ? ' open' : '')) + ' cx="' + cx + '" cy="' + h.y + '" rx="' + (opn ? 4.4 : 5) + '" ry="' + (opn ? 3 : 3.5) + '" transform="rotate(-22 ' + cx + ' ' + h.y + ')"/>';
          heads.push({ s: e.start, e: e.start + e.dur, cx, cy: h.y, open: opn });
          if ([12, 6, 3].includes(e.dur)) g += '<circle ' + A('fi') + ' cx="' + (x + right + 9.5) + '" cy="' + (h.y - (mod(h.sp.step - st.bot, 2) === 0 ? 4 : 0)) + '" r="1.4"/>';
          const dir = up ? 1 : -1, ty = h.y + dir * 6.5;
          if (e.tn) { const t2 = e.start + e.dur, xa = cx + 5, xb = inSys(t2) ? xOf(t2) - 5 : cx + 20; g += P('M' + xa + ',' + ty + ' Q' + (xa + xb) / 2 + ',' + (ty + dir * 6) + ' ' + xb + ',' + ty, 'ln'); }
          if (e.tp && !inSys(e.start - 1)) g += P('M' + (cx - 20) + ',' + ty + ' Q' + (cx - 12) + ',' + (ty + dir * 5) + ' ' + (cx - 5) + ',' + ty, 'ln');
        });
      });
    });
    if (full) {
      g += L(8, staves[0].top, 8, staves[2].top + 32, 'bl') + '<rect ' + A('fi') + ' x="3" y="' + staves[1].top + '" width="2.2" height="' + (staves[2].top + 32 - staves[1].top) + '"/>';
      for (let m = 1; m <= mc; m++) g += L(hx + m * measW, staves[1].top, hx + m * measW, staves[2].top + 32, 'bl');
    }
    if (full || lead) sc.chords.forEach((c: any) => { if (inSys(c.start)) g += TX(xOf(c.start) - 6, lead ? 19 : 16, res.segs[c.seg].symbol, lead ? 'csym big' : 'csym'); });
    if ((lead || full) && !horiz) sc.chords.forEach((c: any) => {
      /* the voicing for each chord as a fingered keyboard, drawn under the beat where it starts */
      if (!inSys(c.start)) return;
      const sg = res.segs[c.seg], v = sg.voicings[o.scoreVoicing], x0 = xOf(c.start) - 8, wpx = Math.min(c.dur * uw - 6, xEnd - x0 - 4);
      const rh = v.rh.filter((m: number) => !(m === v.T && !sg.shift && !sg.own)), nm = (a: number[]) => a.map(n => vName(n, sg.chord, key)).join(' ');
      if (wpx >= 96) {
        const kw = Math.min(wpx, 240), kh = kw * KBH / kbWidth(klo, khi);
        kbhl.push({ c: c.seg, x: x0 - 4, y: KY - 3, w: kw + 8, h: kh + 6 });
        g += kbSvg(v, klo, khi, { x: x0, y: KY, w: kw, h: kh });
        if (lead) {
          g += TX(x0, KY + kh + 13, 'RH', 'hl c-rh') + TX(x0 + 17, KY + kh + 13, rh.length ? nm(rh) : 'melody only', 'hn c-rh');
          g += TX(x0, KY + kh + 26, 'LH', 'hl c-lh') + TX(x0 + 17, KY + kh + 26, v.lh.length ? nm(v.lh) : '–', 'hn c-lh');
        }
      } else if (lead) {
        rh.slice().reverse().map((n: number) => [n, 'rh']).concat(v.lh.slice().reverse().map((n: number) => [n, 'lh'])).forEach(([n, c2]: any, i: number) => { g += TX(x0, 116 + i * 10.5, vName(n, sg.chord, key), 'hn c-' + c2); });
      }
    });
    systems.push({ xml: '<svg viewBox="0 0 ' + vbW + ' ' + H + '">' + g + '</svg>', vbW, H, heads, kbhl, curY: 36, curH: full ? 218 : 50 });
  }
  return { systems, lay };
}

/* ---------- teaching mode drawings ---------- */
/* note heads of one chord or one run of melody notes on a staff, with accidentals and ledger lines */
function tHeads(st: any, items: any[], X: number) {
  const Y = (step: number) => st.top + 32 - (step - st.bot) * 4; let g = '';
  const hs = items.map(it => Object.assign({ y: Y(it.sp.step), off: 0 }, it)).sort((a, b) => a.sp.step - b.sp.step);
  for (let i = 1; i < hs.length; i++) if (hs[i].sp.step - hs[i - 1].sp.step <= 1 && !hs[i - 1].off) hs[i].off = 9.6;
  let pStep = 99, pCol = 0; const led: any = {};
  hs.slice().reverse().forEach(h => {
    if (h.sp.acc) {
      const col = pStep - h.sp.step < 6 ? (pCol + 1) % 3 : 0;
      g += TX(X - 11 - col * 7.5, h.y + (h.sp.acc < 0 ? 3.5 : 4.5), h.sp.acc > 0 ? '♯' : '♭', 'acc', 'middle');
      pStep = h.sp.step; pCol = col;
    }
    for (let k = st.bot - 2; k >= h.sp.step; k -= 2) led[k + ':' + h.off] = [Y(k), h.off];
    for (let k = st.bot + 10; k <= h.sp.step; k += 2) led[k + ':' + h.off] = [Y(k), h.off];
  });
  Object.values(led).forEach(([y, o]: any) => { g += L(X + o - 7.5, y, X + o + 7.5, y, 'lg'); });
  hs.forEach(h => { const cx = X + h.off; g += '<ellipse ' + A('hd c-' + h.c + (h.open ? ' open' : '')) + ' cx="' + cx + '" cy="' + h.y + '" rx="' + (h.open ? 4.8 : 4.4) + '" ry="3.2" transform="rotate(-22 ' + cx + ' ' + h.y + ')"/>'; });
  return g;
}
/* two hands: left on the bass staff, right on the treble, so the hands read apart */
function tChord(v: any, ch: any, key: any, X: number, tTop: number, bTop: number, sp?: any) {
  const ks = keySig(key), two = v.lh.length && v.rh.length, sts: any[] = [{ top: tTop, bot: 30, it: [] }, { top: bTop, bot: 18, it: [] }];
  const all1 = v.lh.concat(v.rh), hi1 = all1.reduce((x: number, n: number) => x + n, 0) / (all1.length || 1) >= 59;   /* one hand: keep the whole shape on one staff */
  uniq(all1).forEach((n: number) => sts[(two ? (v.lh.includes(n) ? n >= 65 : n >= 55) : hi1) ? 0 : 1].it.push({ sp: (sp && sp[n]) || spellChord(n, ch, key, ks), c: n === v.T ? 'mel' : v.lh.includes(n) ? 'lh' : 'rh', open: true }));
  return tHeads(sts[0], sts[0].it, X) + tHeads(sts[1], sts[1].it, X);
}
export function tStaff(v: any, ch: any, key: any, sp?: any) {
  let g = '';
  [38, 108].forEach((top, i) => { for (let l = 0; l < 5; l++) g += L(8, top + l * 8, 140, top + l * 8, 'sl'); g += clefSvg(i ? 'f' : 'g', 13, top); });
  g += tChord(v, ch, key, 92, 38, 108, sp) + L(8, 38, 8, 140, 'bl') + L(140, 38, 140, 140, 'bl');
  return '<svg viewBox="0 0 148 172">' + g + '</svg>';
}
/* the reading drills: notes in a row on one staff, in one bar, after a key signature (the website's readStaff). A sharp, flat or
   natural is written only where the key signature or an earlier note on the same line or space would say otherwise. */
export function readStaff(c: any, compact?: boolean): { xml: string; w: number } {
  const g = c.clef === 'g', bot = g ? 30 : 18, top = 20, Y = (s: number) => top + 32 - (s - bot) * 4, f = c.fifths || 0, n = Math.abs(f), ns = c.notes;
  /* the notes start in the same place whatever the key signature (up to four sharps or flats), so nothing moves between turns */
  const x0 = compact ? Math.max(102, 50 + n * 7 + 24) : Math.max(110, 52 + n * 7 + 30), gap = compact ? 24 : 30, W = Math.max(compact ? 130 : 170, x0 + gap * (ns.length - 1) + (compact ? 30 : 40));
  let s = '';
  for (let l = 0; l < 5; l++) s += L(6, top + l * 8, W - 6, top + l * 8, 'sl');
  s += clefSvg(c.clef, 11, top) + L(6, top, 6, top + 32, 'bl') + L(W - 6, top, W - 6, top + 32, 'bl');
  const order = f > 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31];
  for (let i = 0; i < n; i++) s += TX(40 + i * 7, Y(order[i] - (g ? 0 : 14)) + (f > 0 ? 4.5 : 3.5), f > 0 ? '♯' : '♭', 'acc');
  const now: Record<number, number> = {};
  ns.forEach((nt: any, i: number) => {
    const x = x0 + i * gap, d = nt.d, l = mod(d, 7), letter = 'CDEFGAB'[l];
    const sig = f > 0 && 'FCGDAEB'.slice(0, f).includes(letter) ? 1 : f < 0 && 'BEADGCF'.slice(0, -f).includes(letter) ? -1 : 0;
    const alt = nt.midi - (12 * (Math.floor(d / 7) + 1) + E.SHEET_STEP[l]), was = now[d] != null ? now[d] : sig;
    for (let k = bot - 2; k >= d; k -= 2) s += L(x - 8, Y(k), x + 8, Y(k), 'lg');
    for (let k = bot + 10; k <= d; k += 2) s += L(x - 8, Y(k), x + 8, Y(k), 'lg');
    if (alt !== was) s += TX(x - 11, Y(d) + (alt < 0 ? 3.5 : 4.5), ({ '-2': '𝄫', '-1': '♭', '0': '♮', '1': '♯', '2': '𝄪' } as any)[alt], 'acc', 'middle');
    now[d] = alt;
    s += '<ellipse ' + A('hd c-' + (nt.c || 'ink')) + ' cx="' + x + '" cy="' + Y(d) + '" rx="4.6" ry="3.3" transform="rotate(-22 ' + x + ' ' + Y(d) + ')"/>';
  });
  return { xml: '<svg viewBox="0 0 ' + W + ' 78">' + s + '</svg>', w: W };
}
/* Brush up: one note, or a key signature alone, on a staff of its own (the website's smBStaff) */
export function smBStaff(c: any) {
  const g = c.clef === 'g', bot = g ? 30 : 18, top = 20, Y = (s: number) => top + 32 - (s - bot) * 4, f = c.fifths || 0, n = Math.abs(f);
  let s = '';
  for (let l = 0; l < 5; l++) s += L(6, top + l * 8, 164, top + l * 8, 'sl');
  s += clefSvg(c.clef, 11, top) + L(6, top, 6, top + 32, 'bl') + L(164, top, 164, top + 32, 'bl');
  const order = f > 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31];
  for (let i = 0; i < n; i++) s += TX(40 + i * 7, Y(order[i] - (g ? 0 : 14)) + (f > 0 ? 4.5 : 3.5), f > 0 ? '♯' : '♭', 'acc');
  if (c.type === 'note') {
    const x = Math.max(96, 52 + n * 7 + 30), d = c.d, l = ((d % 7) + 7) % 7, letter = 'CDEFGAB'[l];
    const sig = f > 0 && 'FCGDAEB'.slice(0, f).includes(letter) ? 1 : f < 0 && 'BEADGCF'.slice(0, -f).includes(letter) ? -1 : 0;
    const alt = c.midi - (12 * (Math.floor(d / 7) + 1) + E.SHEET_STEP[l]);
    for (let k = bot - 2; k >= d; k -= 2) s += L(x - 8, Y(k), x + 8, Y(k), 'lg');
    for (let k = bot + 10; k <= d; k += 2) s += L(x - 8, Y(k), x + 8, Y(k), 'lg');
    if (alt !== sig) s += TX(x - 11, Y(d) + (alt < 0 ? 3.5 : 4.5), ({ '-2': '𝄫', '-1': '♭', '0': '♮', '1': '♯', '2': '𝄪' } as any)[alt], 'acc', 'middle');
    s += '<ellipse ' + A('hd c-ink') + ' cx="' + x + '" cy="' + Y(d) + '" rx="4.6" ry="3.3" transform="rotate(-22 ' + x + ' ' + Y(d) + ')"/>';
  }
  return '<svg viewBox="0 0 170 78">' + s + '</svg>';
}
/* the whole exercise as one sheet: a bar per step, the forms of one chord kept on one line where they fit.
   When the exercise follows a song, the melody notes of each bar are written on their own staff above (pitches in order, not their rhythm). */
const KS0 = { f: 0, acc: { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 } };
export type SheetRow = { hd: null | { title: string; think: string }; xml: string; VW: number; H: number; bars: { i: number; x: number; w: number }[] };
export function tSheet(width: number, TM: any, R: any, tHid: (k: string) => boolean): SheetRow[] {
  const { LESSONS, LESSON_251 } = E;
  const steps = TM.steps, walk = !LESSONS[TM.topic] && TM.src === 'song' && TM.drill !== 'each' && R && R.segs.length, VW = Math.max(300, width) / 1.3, head = 38;
  /* like the Score: each bar's chord on a small fingered keyboard right under it */
  const showK = !tHid('kb'), kbw = kbWidth(TM.lo, TM.hi), kw0 = clamp(kbw * .62, Math.min(112, (VW - head - 8) / 2 - 12), Math.min(190, VW - head - 18)),
    kw = TM.topic === 'intv' ? Math.min(kw0, Math.max(70, (VW - head - 8) / 2 - 12)) : kw0;   /* intervals come in pairs: keep two bars to a line on a phone */
  const bars: any[] = steps.map((s: any, i: number) => {
    let mel: number[] = [];
    if (walk && s.seg != null) {
      const end = TM.drill === 'lead' && steps[i + 1] && steps[i + 1].seg > s.seg ? steps[i + 1].seg : TM.drill === 'lead' ? R.segs.length : s.seg + 1;
      for (let k = s.seg; k < end && mel.length <= 16; k++) R.segs[k].notes.forEach((n: any) => { if (mel.length <= 16) mel.push(n.midi + (TM.drill === 'top' ? (R.segs[k].shift || 0) : 0)); });
    }
    return { s, i, mel, w: Math.max(showK ? kw + 12 : 64, !tHid('name') && s.minw || 0, walk ? 26 + Math.min(mel.length, 16) * 13 : 0) };
  });
  const rows: any[][] = []; let row: any[] = [], x = head;
  bars.forEach((b, i) => {
    let need = b.w;
    if (b.s.first && !walk) {
      let n = 0; need = 0; for (let k = i; k < bars.length && (k === i || !bars[k].s.first); k++) { need += bars[k].w; n++; }
      /* a group too long for one line: split it into two even lines rather than leave one bar dangling */
      if (need > VW - head - 4) { need = b.w; if (n > 2 && bars[i + Math.ceil(n / 2)]) bars[i + Math.ceil(n / 2)].brk = true; }
    }
    /* a lesson starts each idea, and each group within it, on a fresh line */
    if (row.length && (x + need > VW - 4 || b.brk || b.s.sec || (b.s.idea != null && b.s.first))) { rows.push(row); row = []; x = head; }
    row.push(b); x += b.w;
  });
  if (row.length) rows.push(row);
  let kwMax = kw;
  rows.forEach(r => { const sum = r.reduce((a, b) => a + b.w, 0), f = clamp((VW - head - 4) / sum, 1, 1.6); r.forEach(b => { b.w *= f; b.kw = Math.min(b.w - 12, 210); kwMax = Math.max(kwMax, b.kw); }); });
  const khMax = kwMax * KBH / kbw;
  const mTop = 30, tTop = walk ? 112 : 52, bTop = tTop + 68, KY = bTop + 32 + 34, H = showK ? Math.ceil(KY + khMax + 6) : bTop + 32 + 36, showN = !tHid('name'), showS = !tHid('staff');
  return rows.map(r => {
    const xEnd = head + r.reduce((a, b) => a + b.w, 0); let g = '', sel = '', x2 = head; const out: SheetRow['bars'] = [];
    ((walk ? [[mTop, 'g'], [tTop, 'g'], [bTop, 'f']] : [[tTop, 'g'], [bTop, 'f']]) as [number, string][]).forEach(([top, cl]) => { for (let l = 0; l < 5; l++) g += L(6, top + l * 8, xEnd, top + l * 8, 'sl'); g += clefSvg(cl, 10, top); });
    g += L(6, walk ? mTop : tTop, 6, bTop + 32, 'bl');
    r.forEach(b => {
      const s = b.s, cx = x2 + (walk ? b.w / 2 : b.w / 2 + 4);
      out.push({ i: b.i, x: x2, w: b.w });
      if (b.i === TM.i) sel += '<rect fill="{accent}" fill-opacity=".12" x="' + x2 + '" y="2" width="' + b.w + '" height="' + (H - 4) + '" rx="4"/>';
      if (showN) {
        if (s.first || s.nm || (s.idea > 2 && s.idea !== 7) || b === r[0]) g += TX(x2 + 5, 12, s.sym, 'csym');
        g += TX(x2 + 5, walk ? 23 : 25, (s.short || '') + (TM.got[s.id] ? ' ✓' : ''), 'tsl');
      }
      if (walk && s.bar && b.mel.length) g += TX(x2 + b.w - 4, 12, 'bar ' + s.bar, 'tsn', 'end');
      if (showS) {
        if (walk) b.mel.slice(0, 16).forEach((m: number, k: number) => { g += tHeads({ top: mTop, bot: 30 }, [{ sp: spell(m, KS0, s.key.flats), c: 'mel', open: false }], x2 + 18 + k * 13); });
        g += tChord(s.v, s.ch, s.key, cx, tTop, bTop, s.sp);
      }
      if (showK) g += tKbSvg(s.v, TM.lo, TM.hi, true, !tHid('fing'), { x: x2 + (b.w - b.kw) / 2, y: KY, w: b.kw, h: b.kw * KBH / kbw });
      x2 += b.w;
      g += L(x2, walk ? mTop : tTop, x2, bTop + 32, 'bl');
    });
    const LS = LESSONS[TM.topic] || LESSON_251, hd = r[0].s.sec && r[0].s.idea != null ? { title: (r[0].s.idea + 1) + '. ' + LS[r[0].s.idea].title, think: LS[r[0].s.idea].think } : null;
    return { hd, xml: '<svg viewBox="0 0 ' + VW + ' ' + H + '">' + g + sel + '</svg>', VW, H, bars: out };
  });
}
/* the answer sheet for the black key drill: one octave with the scale's black keys coloured */
export function blackKeysSvg(pcs: number[]) {
  let g = '<svg viewBox="0 0 70 41">';
  for (let i = 0; i < 7; i++) g += '<rect ' + A('kw') + ' x="' + i * 10 + '" y=".5" width="10" height="40"/>';
  [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5]].forEach(b => { g += '<rect ' + A('kbk' + (pcs.includes(b[0]) ? ' k-rh plain' : '')) + ' x="' + (b[1] * 10 + 7) + '" y=".5" width="6" height="25" rx="1"/>'; });
  return g + '</svg>';
}
