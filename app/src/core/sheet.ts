/* Sheet music and its lessons: the website's sm* and smL* functions, with the same names.
   Where the website writes into the page, this writes into SM (drawn by src/ui/Sheet.tsx) and calls emit().
   The website reads the PDF with pdf.js; here pdfread.js does that, and a native module draws the pages. */
import { Dimensions, PixelRatio, Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import E from '../engine/engine';
import { readPdf } from './pdfread';
import { renderPage, canDraw, PageImage } from './pdfpage';
import { localStorage } from './storage';
import { emit, channel } from './store';
import { audio, getAc, tone, toneNow, master, loadBank, click, SAMPLED, BANK } from './audio';
import { S, V, stopAll } from './controller';

const { sheetRead, sheetTimeline, sheetLessonSteps, sheetQuiz, sheetNoteName, sheetJudge } = E;

export type Act = { id: string; label: string; primary?: boolean };
export const SM: any = {
  open: false, score: null, tl: null, name: '', imgs: [] as (PageImage | null)[], src: null, busy: false,
  status: { t: '', warn: false }, bpm: 80, follow: true, mute: {} as Record<number, boolean>,
  playing: false, b0: 0, a0: 0, ni: 0, ck: 0, bus: null, timer: null, own: new Set<number>(), silent: false, click: false, onEnd: null, tried: false,
  /* lesson settings, the lesson itself, and what the lesson panel shows */
  bars: 4, goal: 3, apart: true, L: null,
  lv: { where: '', steps: [] as string[], cur: 0, msg: '', quiz: null as string[] | null, acts: [] as Act[], dots: '', tempoRow: true, bpm: 0, click: true },
  marks: { section: [] as number[], ring: null as any, missed: [] as any[] },
};
/* what moves many times a second: the shaded measure, the cursor, the lit notes and keys */
export type Cur = { m: number; x: number; on: any[]; keys: Record<number, string> };
export const smCur = channel<Cur>({ m: -1, x: 0, on: [], keys: {} });
/* a request to bring a measure into view: page, and how far down it (0 to 1) */
export const smScroll = channel<null | { page: number; y: number; top: boolean; n: number }>(null);
let scrollN = 0, lit = '', markK = -1, row = '';

const mtLat = (a: any) => a.outputLatency || a.baseLatency || 0;
function smStatus(t: string, warn?: boolean) { SM.status = { t: t || '', warn: !!warn }; emit(); }

export async function smPick() {
  let file: any = null;
  try { const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf'], copyToCacheDirectory: true, multiple: false }); file = r.canceled || !r.assets || !r.assets[0] ? null : r.assets[0]; } catch (e) {}
  if (!file) return;
  let u8: Uint8Array | null = null;
  try { u8 = file.file && file.file.arrayBuffer ? new Uint8Array(await file.file.arrayBuffer()) : await new File(file.uri).bytes(); } catch (e) {}
  if (!u8) { smStatus('That file could not be read.', true); return; }
  await smLoad(u8, file.name || 'Sheet music', file.uri, true);
}
export async function smLoad(data: Uint8Array, name: string, uri: string, keep: boolean) {
  smLQuit(); smStop(); SM.score = null; SM.tl = null; SM.imgs = []; SM.busy = true;
  smStatus('Reading ' + name + '…');
  /* let the message show before the reading starts */
  await new Promise(r => setTimeout(r, 30));
  let pages: any[];
  try { pages = readPdf(data); }
  catch (e: any) { SM.busy = false; smStatus(/password/i.test(String(e && e.message)) ? 'This PDF is password protected, so it cannot be read.' : 'That file could not be opened as a PDF.', true); return; }
  const score = sheetRead(pages);
  if (!score.found) {
    const typed = pages.some(p => p.glyphs.length > 40), pictures = pages.reduce((n, p) => n + p.images, 0);
    SM.busy = false;
    smStatus(pictures && !typed ? 'This PDF is a scan or photo of the page, so there is no notation inside it to read. Only PDFs saved from notation software work so far.'
      : 'No notes could be read from this PDF. It may use a music font this reader does not know yet, or it may not be sheet music.', true);
    return;
  }
  /* kept in the app's own folder, so the screen opens where you left it and the pages can be drawn from it */
  if (keep && Platform.OS !== 'web') {
    try { const f = new File(Paths.document, 'cv-last-sheet.pdf'); if (!f.exists) f.create(); await f.write(data); uri = f.uri; localStorage.setItem('chordVoicer.sheet', name); } catch (e) {}
  }
  SM.src = { uri, bytes: data }; SM.score = score; SM.name = score.title || name.replace(/\.pdf$/i, '');
  SM.bpm = score.bpm || 80; SM.mute = {}; SM.b0 = 0;
  SM.tl = sheetTimeline(score, SM.follow);
  SM.imgs = score.pages.map(() => null); SM.busy = false;
  smStatus(SM.name + ': ' + score.measures.length + ' measures, ' + score.found + ' notes.' + (score.odd ? ' ' + score.odd + (score.odd === 1 ? ' measure does' : ' measures do') + ' not add up to the time signature and may play unevenly. ' + (score.odd === 1 ? 'It is' : 'They are') + ' outlined on the page.' : ''), !!score.odd);
  smFrame(true);
  smBuild();
}
/* the pages are drawn exactly as printed; highlights are laid over them in page units */
async function smBuild() {
  const src = SM.src, score = SM.score;
  if (!src || !canDraw()) return;
  const wide = Math.min(980, Dimensions.get('window').width) * Math.min(2, PixelRatio.get());
  for (let i = 0; i < score.pages.length; i++) {
    let img: PageImage | null = null;
    try { img = await renderPage(src, i, wide); } catch (e) {}
    if (SM.src !== src) return;
    SM.imgs[i] = img; SM.imgs = SM.imgs.slice(); emit();
  }
}
export function smBeat() { const ac = getAc(); return SM.playing && ac ? Math.max(SM.b0, SM.b0 + (ac.currentTime - SM.a0) * SM.bpm / 60) : SM.b0; }
function smQuiet() {
  clearInterval(SM.timer); SM.timer = null;
  const ac = getAc();
  if (SM.bus && ac) { const b = SM.bus; try { b.gain.setTargetAtTime(0, ac.currentTime, .015); setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 200); } catch (e) { try { b.gain.value = 0; b.disconnect(); } catch (e2) {} } }
  SM.bus = null;
}
export function smPause() { if (!SM.playing) return; SM.b0 = smBeat(); SM.playing = false; smQuiet(); smFrame(true); emit(); }
export function smStop() {
  const ran = SM.playing; SM.playing = false; smQuiet(); SM.b0 = 0; if (SM.score) smFrame(true);
  emit();
  if (ran && SM.onEnd) { const f = SM.onEnd; SM.onEnd = null; f(); }
}
export function smPlay() {
  if (!SM.tl) return;
  if (SM.playing) { smPause(); return; }
  const a = audio(); if (!a) return;
  stopAll();
  if (SM.b0 >= SM.tl.total - 1e-6) SM.b0 = 0;
  SM.bus = a.createGain(); SM.bus.connect(master(a));
  SM.a0 = a.currentTime + .1; SM.playing = true;
  SM.ni = SM.tl.notes.findIndex((n: any) => n.t >= SM.b0 - 1e-6); if (SM.ni < 0) SM.ni = SM.tl.notes.length;
  SM.ck = Math.ceil(SM.b0 - 1e-6);
  /* one timer both feeds the audio clock and moves the cursor */
  SM.timer = setInterval(() => { smPump(); if (SM.playing) smFrame(false); }, 33); smPump();
  emit();
}
/* notes are handed to the audio clock a little ahead of time, so a busy page never makes the playing stumble */
function smPump() {
  const ac = getAc();
  if (!SM.playing || !ac) return;
  const spb = 60 / SM.bpm, ahead = smBeat() + .35 / spb, N = SM.tl.notes;
  while (SM.ni < N.length && N[SM.ni].t < ahead) {
    const n = N[SM.ni++];
    if (SM.mute[n.staff] || SM.silent) continue;
    const when = SM.a0 + (n.t - SM.b0) * spb - ac.currentTime;
    toneNow(ac, n.midi, Math.max(0, when), Math.max(.14, n.dur * spb * .98), n.staff ? .5 : .62, SM.bus);
  }
  /* a lesson counts the player in and can keep a click going: one per beat, accented on the bar */
  if (SM.L) for (; SM.ck < ahead && SM.ck < SM.tl.total - 1e-6; SM.ck++) {
    if (SM.ck >= 0 && !SM.click) continue;
    const mk = SM.tl.marks.filter((k: any) => k.t <= SM.ck + 1e-6).pop();
    click(ac, Math.max(ac.currentTime, SM.a0 + (SM.ck - SM.b0) * spb), SM.ck < 0 ? SM.ck === Math.ceil(SM.b0 - 1e-6) : !!mk && Math.abs(mk.t - SM.ck) < 1e-6);
  }
  if (smBeat() >= SM.tl.total + (SM.silent ? .6 : .25) / spb) smStop();
}
function smFrame(force: boolean) {
  const tl = SM.tl; if (!tl || !tl.marks.length) return;
  const beat = smBeat(), sc = SM.score;
  let k = tl.marks.length - 1; for (let i = 0; i < tl.marks.length; i++) if (beat < tl.marks[i].t + tl.marks[i].len - 1e-6) { k = i; break; }
  const mk = tl.marks[k], m = sc.measures[mk.m];
  if (force || markK !== k) {
    markK = k;
    const r = m.page + ':' + Math.round(m.y1);
    if (SM.playing && r !== row) smScroll.set({ page: m.page, y: (m.y1 + m.y2) / 2 / sc.pages[m.page].h, top: false, n: ++scrollN });
    row = r;
  }
  /* the cursor slides between the columns of notes */
  const cols = mk.cols; let x = m.x1;
  if (cols.length) {
    let j = 0; while (j + 1 < cols.length && cols[j + 1].t <= beat) j++;
    const c = cols[j], nx = j + 1 < cols.length ? cols[j + 1].x : m.x2, nt = j + 1 < cols.length ? cols[j + 1].t : mk.t + mk.len;
    x = beat < c.t ? c.x : c.x + (nx - c.x) * Math.min(1, (beat - c.t) / Math.max(1e-6, nt - c.t));
  }
  /* while the learner plays, the notes are not lit for them: only the cursor moves */
  const on = SM.playing && !SM.silent ? tl.notes.filter((n: any) => n.t <= beat + 1e-6 && beat < n.t + n.dur - 1e-6 && !SM.mute[n.staff]) : [];
  const key = on.map((n: any) => n.m + '.' + n.midi + '.' + n.t).join(',') + '|' + [...SM.own].join(',');
  const prev = smCur.get();
  if (force || key !== lit) {
    lit = key;
    const keys: Record<number, string> = {};
    on.forEach((n: any) => { keys[n.midi] = 's' + Math.min(2, n.staff); });
    SM.own.forEach((mi: number) => { keys[mi] = 'me'; });
    smCur.set({ m: mk.m, x, on, keys });
  } else if (prev.m !== mk.m || Math.abs(prev.x - x) > .3) smCur.set({ m: mk.m, x, on: prev.on, keys: prev.keys });
}
export function smOwn(midi: number, on: boolean) { if (on) SM.own.add(midi); else SM.own.delete(midi); if (SM.score) smFrame(false); }
/* move the playing position; while playing, the sound restarts from the new spot */
export function smSeek(beat: number) {
  const was = SM.playing;
  if (was) { SM.playing = false; smQuiet(); }
  SM.b0 = Math.max(0, beat);
  if (was) smPlay(); else { smFrame(true); emit(); }
}
/* a tap on the page, in page units */
export function smTap(pi: number, x: number, y: number) {
  if (!SM.tl || SM.L) return;
  const mi = SM.score.measures.findIndex((m: any) => m.page === pi && x >= m.x1 && x < m.x2 && y >= m.y1 - m.sp && y <= m.y2 + m.sp);
  if (mi < 0) return;
  /* a measure can come round more than once: take its next turn after where we are, else its first */
  const now = smBeat(), hits = SM.tl.marks.filter((k: any) => k.m === mi), mk = hits.find((k: any) => k.t >= now - 1e-6) || hits[0];
  if (mk) smSeek(mk.t);
}
export function smTempo(v: number) {
  const ac = getAc(), bpm = Math.round(v);
  if (bpm === SM.bpm) return;
  if (SM.playing && ac) { SM.b0 = smBeat(); SM.a0 = ac.currentTime; }
  SM.bpm = bpm; emit();
}
export function smFollow(on: boolean) {
  smStop(); SM.follow = on;
  if (SM.score) { SM.tl = sheetTimeline(SM.score, SM.follow); smFrame(true); }
  emit();
}
export function smHand(i: number) {
  if (SM.L) return;
  SM.mute[i] = !SM.mute[i];
  /* never leave every staff silent: turning the last one off turns the others back on */
  if (Array.from({ length: SM.score.staves }, (_, k) => k).every(k => SM.mute[k])) SM.mute = { [i]: true };
  emit();
}
async function smRestore() {
  try {
    const name = localStorage.getItem('chordVoicer.sheet'); if (!name || Platform.OS === 'web') return;
    const f = new File(Paths.document, 'cv-last-sheet.pdf'); if (!f.exists) return;
    await smLoad(await f.bytes(), name, f.uri, false);
  } catch (e) {}
}
export function sheetOpen(on: boolean) {
  stopAll();
  if (!on) { if (SM.L && SM.playing) { SM.onEnd = null; smStop(); if (SM.L.phase === 'play') smLShow(); } else smPause(); }
  SM.open = on; SM.own.clear();
  V.view = on ? 'sheet' : 'main'; V.top++;
  if (on) {
    if (SAMPLED[S.inst] && !BANK[S.inst]) { try { audio(); loadBank(S.inst); } catch (e) {} }
    if (!SM.score && !SM.tried) { SM.tried = true; smRestore(); }
  }
  emit();
}
/* a key from the piano while this screen is open: it sounds and lights, and a lesson hears it */
export function smNoteOn(midi: number, vel?: number) { smOwn(midi, true); tone(midi, 0, 1.4, vel || .6); smLNote(midi); }
export function smNoteOff(midi: number) { smOwn(midi, false); }

/* ---------- sheet music lessons ----------
   One short section at a time: hear it, name its notes, then play it on the piano in time with a click.
   The loop follows what practice research keeps finding: work in small chunks, slow down until it is right,
   find the exact notes that went wrong, and only move on once it comes out clean several times running. */
const SML_HAND: Record<string, string> = { right: 'Right hand', left: 'Left hand', both: 'Both hands' };
function smLSave() { try { const L = SM.L; if (L) localStorage.setItem('chordVoicer.sheetLesson', JSON.stringify({ name: SM.name, bars: L.bars, apart: L.apart, si: L.si, bpm: L.bpm })); } catch (e) {} }
export function smLSet(k: 'bars' | 'goal' | 'apart', v: any) { SM[k] = v; emit(); }
export function smLStart() {
  if (!SM.score) return;
  smStop();
  const bars = SM.bars, apart = SM.apart, steps = sheetLessonSteps(SM.score, bars, apart);
  if (!steps.length) return;
  let saved: any = null; try { saved = JSON.parse(localStorage.getItem('chordVoicer.sheetLesson') || 'null'); } catch (e) {}
  const keep = saved && saved.name === SM.name && saved.bars === bars && saved.apart === apart && saved.si < steps.length;
  /* start well under speed: about three fifths of the playing tempo */
  SM.L = { bars, apart, steps, goal: SM.goal, si: keep ? saved.si : 0, target: SM.bpm, bpm: keep ? saved.bpm : Math.max(40, Math.round(SM.bpm * .6 / 5) * 5), phase: 'listen', streak: 0, fails: 0, heard: false, played: [], res: null, quiz: null, qi: 0, note: '', click: true };
  smLSection();
}
export function smLQuit() {
  if (!SM.L) return;
  SM.onEnd = null; smStop();
  SM.bpm = SM.L.target; SM.L = null; SM.silent = false; SM.click = false; SM.mute = {};
  smLMarks();
  if (SM.score) { SM.tl = sheetTimeline(SM.score, SM.follow); smFrame(true); }
  emit();
}
const smLStep = () => SM.L.steps[SM.L.si];
function smLSection() {
  const L = SM.L, st = smLStep();
  SM.onEnd = null; smStop();
  L.phase = 'listen'; L.streak = 0; L.fails = 0; L.heard = false; L.res = null; L.quiz = null; L.note = '';
  SM.mute = st.hand === 'right' ? { 1: true } : st.hand === 'left' ? { 0: true } : {};
  SM.tl = sheetTimeline(SM.score, false, Array.from({ length: st.count }, (_, i) => st.from + i));
  SM.silent = false; SM.bpm = L.bpm;
  smLSave(); smLMarks(); smFrame(true); smLShow();
  const m = SM.score.measures[st.from];
  smScroll.set({ page: m.page, y: m.y1 / SM.score.pages[m.page].h, top: true, n: ++scrollN });
}
const smLNotes = () => SM.tl.notes.filter((n: any) => !SM.mute[n.staff]);
/* the section being learned is tinted; rings mark the note to name, or the notes missed last time */
function smLMarks() {
  const L = SM.L;
  if (!L || !SM.score) { SM.marks = { section: [], ring: null, missed: [] }; return; }
  const st = smLStep();
  SM.marks = {
    section: Array.from({ length: st.count }, (_, i) => st.from + i),
    ring: L.phase === 'read' && L.quiz && L.quiz[L.qi] ? L.quiz[L.qi].note : null,
    missed: L.phase === 'play' && L.res ? L.res.missed : [],
  };
}
const smLReads = () => { const L = SM.L, st = smLStep(); return !(L.apart && st.hand === 'both' && SM.score.staves === 2 && L.steps.some((s: any) => s.from === st.from && s.hand !== 'both')); };
function smLShow() {
  const L = SM.L; if (!L) return;
  const st = smLStep(), sc = SM.score, last = L.si + 1 >= L.steps.length, reads = smLReads();
  const bars = st.count > 1 ? 'Bars ' + (st.from + 1) + ' to ' + (st.from + st.count) : 'Bar ' + (st.from + 1);
  const names = reads ? ['Listen', 'Read', 'Play'] : ['Listen', 'Play'], cur = L.phase === 'listen' ? 0 : L.phase === 'read' ? 1 : names.length - 1;
  const acts: Act[] = []; let msg = '', quiz: string[] | null = null;
  const btn = (id: string, label: string, primary?: boolean) => { acts.push({ id, label, primary }); };
  const slowTip = L.bpm < L.target ? ' This is ' + L.bpm + ' bpm; the piece goes at ' + L.target + '.' : '';
  if (SM.playing && !SM.silent) { msg = 'Listen, and follow the notes with your eyes as the cursor passes them.'; btn('stop', 'Stop'); }
  else if (L.phase === 'listen') {
    if (!L.heard) { msg = 'First hear how it goes.' + slowTip + ' Slow is the quick way to learn it, so there is no hurry.'; btn('hear', 'Play it for me', true); btn('skiphear', reads ? 'Skip to reading' : 'Skip to playing'); }
    else { msg = 'Could you hear the shape of it? Listen again as often as you like.'; btn('next', reads ? 'Next: read the notes' : 'Next: play it', true); btn('hear', 'Hear it again'); }
  } else if (L.phase === 'read') {
    const q = L.quiz[L.qi];
    if (q) {
      msg = (L.note ? L.note + ' ' : '') + 'Which note is ringed? Tap its name, or play it on your piano. (' + (L.qi + 1) + ' of ' + L.quiz.length + ')';
      quiz = q.options; btn('skipread', 'I can read these');
    } else { msg = (L.note ? L.note + ' ' : '') + 'You can read every one of them. Now put them under your fingers.'; btn('toplay', 'Next: play it', true); btn('reread', 'Quiz me again'); }
  } else {
    const r = L.res, n = smLNotes().length;
    if (SM.playing) { msg = smBeat() < 0 ? 'Counting you in…' : 'Keep going to the end, even past a slip.'; btn('stop', 'Stop'); }
    else if (!r) { msg = 'Your turn. You get one bar of clicks, then play' + (sc.staves === 2 ? ' the ' + SML_HAND[st.hand].toLowerCase().replace('both hands', 'two hands together') : '') + ' in time.' + slowTip + ' If it feels rushed, turn the tempo down first.'; btn('go', 'Start', true); btn('hear', 'Hear it again'); }
    else if (r.clean && L.streak >= L.goal) {
      msg = 'That is ' + L.streak + ' clean in a row at ' + L.bpm + ' bpm. It has stuck.' + (L.bpm < L.target ? ' Move on, or see whether it holds a little faster.' : '');
      btn('advance', last ? 'Finish' : 'Move on', true); if (L.bpm < L.target) btn('faster', 'Try it at ' + Math.min(L.target, L.bpm + 10) + ' bpm'); btn('go', 'Play it again');
    } else if (r.clean) {
      msg = 'Clean' + (r.missed.length + r.wrong.length ? ', apart from one small slip' : '') + ': ' + L.streak + ' of ' + L.goal + '. Same tempo again, so it sticks.';
      btn('go', 'Again', true);
    } else {
      const parts: string[] = [];
      if (r.missed.length) parts.push(r.missed.length + ' missed' + (r.missed.length <= 6 ? ' (' + [...new Set(r.missed.map(sheetNoteName))].join(', ') + ')' : ''));
      if (r.wrong.length) parts.push(r.wrong.length + ' extra or mistimed');
      msg = (n ? r.hits + ' of ' + n + ' notes. ' : '') + parts.join(', ') + '.' + (r.missed.length ? ' The missed ones are ringed in red.' : '') +
        (r.hits === 0 && n ? ' Nothing reached me from your piano: check it is connected.' : L.bpm > 40 ? ' Take it slower, so that every note is right, then build back up.' : ' Have another listen, then try again.');
      if (L.bpm > 40 && r.hits) btn('slower', 'Try it at ' + Math.max(40, L.bpm - 10) + ' bpm', true);
      btn('go', 'Try again', !(L.bpm > 40 && r.hits)); btn('hear', 'Hear it again');
    }
    if (!SM.playing && !(r && r.clean && L.streak >= L.goal)) btn('advance', last ? 'Finish anyway' : 'Skip ahead');
  }
  if (L.si > 0 && !SM.playing) btn('back', 'Go back');
  SM.lv = {
    where: bars + (sc.staves === 2 ? ' · ' + SML_HAND[st.hand] : '') + '  (' + (L.si + 1) + ' of ' + L.steps.length + ')',
    steps: names, cur, msg, quiz, acts, bpm: L.bpm, click: L.click !== false, tempoRow: L.phase !== 'read',
    dots: L.phase === 'play' ? '●'.repeat(Math.min(L.streak, L.goal)) + '○'.repeat(Math.max(0, L.goal - L.streak)) : '',
  };
  emit();
}
export function smLAct(a: string) {
  const L = SM.L; if (!L) return;
  const st = smLStep();
  if (a === 'stop') { SM.onEnd = null; smStop(); smLShow(); return; }
  if (a === 'hear') {
    SM.silent = false; SM.click = false; SM.bpm = L.bpm; SM.b0 = 0;
    SM.onEnd = () => { L.heard = true; smLShow(); };
    smPlay(); smLShow(); return;
  }
  if (a === 'skiphear' || a === 'next') {
    if (smLReads()) { L.phase = 'read'; L.quiz = sheetQuiz(smLNotes(), 6, Math.random); L.qi = 0; L.note = ''; }
    else L.phase = 'play';
    smLMarks(); smLShow(); return;
  }
  if (a === 'reread') { L.quiz = sheetQuiz(smLNotes(), 6, Math.random); L.qi = 0; L.note = ''; smLMarks(); smLShow(); return; }
  if (a === 'skipread' || a === 'toplay') { L.phase = 'play'; L.res = null; L.note = ''; smLMarks(); smLShow(); return; }
  if (a === 'slower' || a === 'faster') { smLTempo(a === 'slower' ? -10 : 10); a = 'go'; }
  if (a === 'go') {
    if (!audio()) return;
    const m = SM.score.measures[st.from], lead = Math.max(2, Math.round(m.meter || m.len || 4));
    L.played = []; L.res = null; smLMarks();
    SM.silent = true; SM.click = L.click !== false; SM.bpm = L.bpm; SM.b0 = -lead;
    SM.onEnd = smLJudge;
    smPlay(); smLShow();
    /* swap the count-in message for the playing one when the first bar arrives */
    setTimeout(() => { if (SM.L === L && SM.playing) smLShow(); }, lead * 60000 / L.bpm + 120);
    return;
  }
  if (a === 'advance') {
    if (L.si + 1 >= L.steps.length) { smLQuit(); smStatus('Lesson finished. You have played the whole piece: now try it straight through.'); try { localStorage.removeItem('chordVoicer.sheetLesson'); } catch (e) {} return; }
    L.si++; smLSection(); return;
  }
  if (a === 'back') { L.si--; smLSection(); }
}
export function smLTempo(d: number) {
  const L = SM.L; if (!L || SM.playing) return;
  const v = Math.max(30, Math.min(220, L.bpm + d));
  if (v !== L.bpm) { L.bpm = v; L.streak = 0; SM.bpm = v; smLSave(); }
  smLShow();
}
export function smLClick(on: boolean) { if (SM.L) { SM.L.click = on; smLShow(); } }
function smLJudge() {
  const L = SM.L; if (!L) return;
  const win = Math.min(.45, Math.max(.25, .18 * L.bpm / 60));
  L.res = sheetJudge(smLNotes(), L.played, win);
  if (L.res.clean) { L.streak++; L.fails = 0; } else { L.streak = 0; L.fails++; }
  SM.silent = false;
  smLMarks(); smLShow();
}
/* a key from the piano: an answer while reading, a played note while playing */
function smLNote(midi: number) {
  const L = SM.L, ac = getAc(); if (!L) return;
  if (L.phase === 'read' && L.quiz && L.quiz[L.qi]) {
    const n = L.quiz[L.qi].note;
    smLAnswer(midi === n.midi ? L.quiz[L.qi].answer : midi % 12 === n.midi % 12 ? 'octave' : 'key ' + midi);
  } else if (L.phase === 'play' && SM.playing && SM.silent && ac) {
    L.played.push({ midi, t: SM.b0 + (ac.currentTime - mtLat(ac) - SM.a0) * SM.bpm / 60 });
  }
}
export function smLAnswer(ans: string) {
  const L = SM.L, q = L && L.quiz && L.quiz[L.qi]; if (!q) return;
  if (ans === q.answer) { L.note = 'Yes, ' + q.answer + '.'; L.qi++; }
  else if (ans === 'octave') { L.note = 'Right note name, but a different octave: find the ' + q.answer + ' that sits where the page shows it.'; }
  else {
    /* say why, when the slip is the key signature or an accidental, then bring the note round again */
    const plain = q.answer.length > 1 && ans === q.answer[0];
    L.note = 'That one is ' + q.answer + '.' + (plain ? ' The ' + (q.answer.includes('♭') ? 'flat' : 'sharp') + ' comes from the key signature or from earlier in the bar.' : '');
    L.quiz.push(q); L.qi++;
  }
  smLMarks(); smLShow();
}

/* only in the desktop-browser build used to look at the screens: lets a test play notes as a piano would */
if (Platform.OS === 'web') (globalThis as any).__sheet = { SM, smNoteOn, smNoteOff, smBeat, getAc, smLNotes };
