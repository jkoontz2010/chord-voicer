/* The app's logic. This follows the website's second <script> function by function, with the same names,
   so the two can be read side by side. Where the website writes into the page (textContent, innerHTML, classList),
   this writes the same facts into the plain object V, and the screens in src/ui draw V. */
import { Dimensions, Platform } from 'react-native';
import { AudioManager, AudioRecorder } from 'react-native-audio-api';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import E from '../engine/engine';
import { localStorage } from './storage';
import { emit, channel } from './store';
import { audio, getAc, tone, toneNow, master, fxNoise, loadBank, click, cfg, SAMPLED, INSTRUMENTS, BANK } from './audio';
import { scoreHtml, tSheet, tStaff, readStaff, tKbSvg, blackKeysSvg, tightRange, range, vName, Lay, Sys } from './svg';
import * as Midi from './midi';
import { SM, smNoteOn, smNoteOff } from './sheet';
import { XP, xNoteOn, xNoteOff, xMidi } from './explore';

const { GENRES, STRATEGIES, HARMONY, analyze, metroTake, cleanMelody, noteName, makeKey, symbol, mod, clamp, pitchOf, decimate, hzToMidi, notesFromFrames,
  parseMidi, rateParts, songInput, partNotes, chordPart, TEACH, LESSONS, LESSON_251, teachSteps, TEACH_IDEAS, TEACH_IDEAS_IV, TEACH_IDEAS_ZAN, FIFTHS_ORDER,
  DRILLS, DRILL_LEARN, DRILL_ORDERS, ROOTLESS, INVERSIONS, ORDINALS, EAR, MAJ_TONIC, pcName, nameOct, keyChord,
  drillQuals, drillTonics, drillKeys, drillItem, drillStart, drillFeed, drillChordFeed, drillSetFeed, drillSeqFeed, drillEarFeed, drillShapeFeed, drillShellFeed, drillTimeFeed, drillPulseFeed, drillReadFeed, readPhrase,
  drillNext, drillPick, drillEase, drillMastery, drillLevel, drillPace, drillLearn, drillProblems, drillWeakest, drillKept, focusStart, focusNext,
  FLASH, KEY_PATHS, KEY_PATH_ORDER, flashDecks, flashKeys, flashCard } = E;

export { GENRES, STRATEGIES, HARMONY, SAMPLED, INSTRUMENTS, makeKey, noteName };
const now = () => performance.now();

/* ---------- app ---------- */
export const S: any = { notes: [], held: new Map(), capture: true, demo: false, mode: 'genre', genre: 'jazz', strategies: ['rootless', 'shell'], harmony: 'sevenths', keySel: 'auto', seg: 't4', pins: {}, monitor: true, base: 60, input: 'free', grid: 2, bpm: '', every: 'bar', scoreVoicing: 0, qscale: 1, inst: 'salamander', meter: 0, layout: 'h', learn: false, song: null, chordSrc: 'song', mbpm: 90 };
export let R: any = null;
let timer: any = null, playing: any = null, stale = false, lastMel: any = null, melTimers: any[] = [];

/* what the screens draw */
export const V: any = {
  view: 'main', top: 0,
  midi: { text: 'MIDI not connected. You can also play the keys below.', state: '', btn: 'Connect MIDI piano' },
  inst: { t: '', warn: false }, voice: { t: 'Sing or hum one syllable per note, like da da da. A new take replaces the melody.', warn: false }, mic: false,
  song: { t: '', warn: false }, saved: [] as string[],
  mel: { playDisabled: true, clean: 'Clean up', cleanDisabled: true, cleanMsg: null, keyOut: 'Key: –', badge: null, count: 'No notes yet. Play something.', playing: false },
  stale: false, playOn: false, legend: [], results: null,
  score: { tempo: 'Tempo: –', empty: true, chips: [], horiz: true, systems: [] as Sys[], now: null, note: '' },
  pv: { title: 'Play view', chips: [], kind: 'empty', horiz: false, systems: [] as Sys[], cards: null, now: null },
  t: {}, d: {}, f: {},
};
export const W: Record<string, number> = { score: 640, pv: 640, tSheet: 640 };
/* fast channels: lit keys, dots, the playback cursor, the card being played, the metronome's dots, things to scroll to */
export const lit = channel<Set<number>>(new Set());
export const tDots = channel<Set<number>>(new Set());
export const dDots = channel<Set<number>>(new Set());
export const cursor = channel<null | { key: string; sys: number; cx: number; on: number[]; chord: number; scroll: boolean }>(null);
export const nowCard = channel<number>(-1);
export const mtDot = channel<number>(-1);
export const followCh = channel<null | { kind: 'sys' | 'card' | 'host'; key: string; index: number; block: string; n: number }>(null);
let followN = 0;

function restore() {
  try { const s = JSON.parse(localStorage.getItem('chordVoicer') || 'null'); if (s) ['mode', 'genre', 'strategies', 'harmony', 'seg', 'monitor', 'input', 'meter', 'grid', 'every', 'qscale', 'inst', 'layout', 'learn', 'chordSrc', 'mbpm'].forEach(k => { if (s[k] != null) S[k] = s[k]; }); } catch (e) {}
  if (!GENRES[S.genre]) S.genre = 'jazz';
  S.strategies = (Array.isArray(S.strategies) ? S.strategies : []).filter((id: string) => STRATEGIES[id]);
  if (!S.strategies.length) S.strategies = ['rootless'];
  if (!HARMONY[S.harmony]) S.harmony = 'sevenths';
  S.mbpm = Math.min(200, Math.max(20, Math.round(+S.mbpm) || 90));
  if (!INSTRUMENTS[S.inst] && !SAMPLED[S.inst]) S.inst = 'salamander';
  cfg.inst = S.inst;
}
function save() { try { localStorage.setItem('chordVoicer', JSON.stringify({ mode: S.mode, genre: S.genre, strategies: S.strategies, harmony: S.harmony, seg: S.seg, monitor: S.monitor, input: S.input, meter: S.meter, grid: S.grid, every: S.every, qscale: S.qscale, inst: S.inst, layout: S.layout, learn: S.learn, chordSrc: S.chordSrc, mbpm: S.mbpm })); } catch (e) {} }

/* sound */
function instStatus(t: string, warn?: boolean) { V.inst = { t: t || '', warn: !!warn }; emit(); }
cfg.onStatus = instStatus;
export function playVoicing(v: any) {
  v.lh.concat(v.rh).sort((a: number, b: number) => a - b).forEach((n: number, i: number) => tone(n, i * .018, 2.4, n === v.T ? .75 : .5));
}
export function setInst(id: string) {
  S.inst = id; cfg.inst = id; save(); stopAll(); instStatus('');
  const demo = () => { if (S.inst === id) [60, 64, 67, 72].forEach((m, i) => tone(m, i * .16, 1.6, .65)); };
  if (SAMPLED[S.inst]) { audio(); const p = loadBank(S.inst); if (p) p.then(demo); else demo(); } else demo();
  emit();
}

/* clean-up keeps the original take so it can be put back, until the melody changes again */
let cleanState: any = null;
function canUndoClean() { return !!cleanState && S.notes === cleanState.ref && S.notes.length === cleanState.len; }
export function cleanUp() {
  stopAll();
  if (canUndoClean()) { S.notes = cleanState.orig; cleanState = null; S.pins = {}; update(); return; }
  const orig = S.notes, r = cleanMelody(S.notes, S.keySel), st = r.st;
  S.notes = r.notes; S.held.clear(); S.pins = {};
  cleanState = { orig, ref: r.notes, len: r.notes.length };
  update();
  const bits = [];
  if (st.before !== st.after) bits.push('merged or dropped ' + (st.before - st.after) + ' stray note' + (st.before - st.after > 1 ? 's' : ''));
  if (st.octave) bits.push('fixed ' + st.octave + ' octave jump' + (st.octave > 1 ? 's' : ''));
  if (st.snapped) bits.push('moved ' + st.snapped + ' off-key note' + (st.snapped > 1 ? 's' : '') + ' into ' + st.key);
  bits.push('evened out the rhythm');
  V.mel.cleanMsg = 'Cleaned up: ' + bits.join(', ') + '. ' + st.before + ' notes before, ' + st.after + ' after. Tap Undo clean-up to get your original take back.';
  emit();
}
/* an example can pin its own key; go back to detecting once the example is gone */
function dropDemo() { S.demo = false; if (S.song) { S.song = null; songUi(); } if (S.demoKey) { S.demoKey = false; S.keySel = 'auto'; } }
/* note capture */
function lightKey(m: number, on: boolean) { const s = new Set(lit.get()); if (on) s.add(m); else s.delete(m); lit.set(s); }
export function noteOn(midi: number, vel?: number, src?: string) {
  if (XP.open) { xNoteOn(midi, vel || .7); return; }   /* explore plays its own sound and never records */
  if (SM.open) { smNoteOn(midi, vel); return; }   /* play along with the sheet; nothing is recorded */
  if (DR.open) { lightKey(midi, true); if (S.monitor) tone(midi, 0, 1.4, vel || .6); drillNote(midi, true); return; }   /* drills listen, they never record */
  if (TM.open && !TM.rec) { lightKey(midi, true); teachKey(midi, true); if (S.monitor) tone(midi, 0, 1.4, vel || .6); return; }   /* teaching mode only records while its Record button is on */
  if (S.demo) { S.notes = []; dropDemo(); S.pins = {}; }
  lightKey(midi, true);
  if (S.monitor) tone(midi, 0, 1.4, vel || .6);
  if (!S.capture) return;
  const n: any = { midi, on: now(), off: null };
  const ac = getAc();
  if (MT.on && ac) { n.mb = mtBeat(ac); n.mq = mtQ(); }
  S.notes.push(n); S.held.set(midi, n);
  if (S.notes.length > 240) S.notes.shift();
  S.pins = {};
  schedule();
}
export function noteOff(midi: number) {
  if (XP.open) { xNoteOff(midi); return; }
  if (SM.open) { smNoteOff(midi); return; }
  if (DR.open) { lightKey(midi, false); drillNote(midi, false); return; }
  if (TM.open && !TM.rec) { lightKey(midi, false); teachKey(midi, false); return; }
  lightKey(midi, false);
  const n = S.held.get(midi);
  if (n) { n.off = now(); S.held.delete(midi); schedule(); }
}
/* ---------- metronome: a click to play the score in against ---------- */
export const MT: any = { on: false, base: 0, a0: 0, next: 0, timer: null, nodes: [], taps: [] };
function mtQ() { return 60000 / S.mbpm; }
export function mtBeats() { return +S.meter || 4; }
function mtLat(a: any) { return a.outputLatency || a.baseLatency || 0; }
/* the beat being heard right now: the click is scheduled on the audio clock and reaches the ear a little later */
function mtBeat(a: any) { return MT.base + (a.currentTime - mtLat(a) - MT.a0) * 1000 / mtQ(); }
function mtClick(a: any, t: number, accent: boolean) { const n = click(a, t, accent); if (n) MT.nodes.push(n); }
function mtFlash(k: number) { if (!MT.on) return; mtDot.set(mod(k, mtBeats() || 1)); }
function mtPump() {
  const a = getAc(); if (!MT.on || !a) return;
  const q = mtQ() / 1000, beats = mtBeats();
  for (;;) {
    const t = MT.a0 + (MT.next - MT.base) * q;
    if (t > a.currentTime + .15) break;
    if (t >= a.currentTime - .02) {
      if (!(scoreBus || songPlay || TM.open)) mtClick(a, t, mod(MT.next, beats) === 0);   /* quiet while something else is playing */
      const k = MT.next; setTimeout(() => mtFlash(k), Math.max(0, (t + mtLat(a) - a.currentTime) * 1000));
    }
    MT.next++;
  }
  MT.nodes = MT.nodes.filter((n: any) => n.t > a.currentTime - .2);
}
function mtCancel(a: any) { MT.nodes.forEach((n: any) => { if (n.t > a.currentTime) { try { n.o.stop(); } catch (e) {} } }); MT.nodes = []; }
function mtUi() { if (!MT.on) mtDot.set(-1); emit(); }
export function mtStart() {
  const a = audio(); if (!a) return;
  /* carry on from the bar after the last note already played to the click, so a restart never lands on top of it */
  const beats = mtBeats(), last = S.notes.reduce((m: number, n: any) => n.mb != null ? Math.max(m, n.mb) : m, -1);
  MT.base = MT.next = last < 0 ? 0 : (Math.floor(last / beats) + 1) * beats;
  MT.a0 = a.currentTime + .12; MT.on = true;
  clearInterval(MT.timer); MT.timer = setInterval(mtPump, 40); mtPump(); mtUi();
}
export function mtStop() {
  MT.on = false; clearInterval(MT.timer); MT.timer = null; const ac = getAc(); if (ac) mtCancel(ac); mtUi();
}
/* a new tempo takes over from the next click, and the beat count carries on */
export function mtSetBpm(v: number) {
  v = Math.min(200, Math.max(20, Math.round(v)));
  const ac = getAc();
  if (MT.on && ac && v !== S.mbpm) {
    const q = mtQ() / 1000, nb = Math.max(MT.base, Math.ceil(MT.base + (ac.currentTime - MT.a0) / q));
    MT.a0 += (nb - MT.base) * q; MT.base = nb;
  }
  S.mbpm = v; save(); mtUi();
}
/* tap tempo: the pace is the average gap between the last few taps (3 s apart at 20 BPM), and the click falls in step with the tap */
export function mtTap() {
  const a = audio(), t = now(), tp = MT.taps;
  if (tp.length && t - tp[tp.length - 1] > 3600) tp.length = 0;
  tp.push(t); if (tp.length > 5) tp.shift();
  if (a && !MT.on) mtClick(a, a.currentTime, false);
  if (tp.length < 2) return;
  const k = MT.on && a ? Math.round(MT.base + (a.currentTime - mtLat(a) - MT.a0) * 1000 / mtQ()) : 0;
  S.mbpm = Math.min(200, Math.max(20, Math.round(60000 * (tp.length - 1) / (t - tp[0])))); save();
  if (MT.on && a) {
    mtCancel(a); mtClick(a, a.currentTime, mod(k, mtBeats()) === 0); mtFlash(k);
    MT.base = k; MT.a0 = a.currentTime - mtLat(a); MT.next = k + 1; mtPump();
  }
  mtUi();
}
function schedule() { clearTimeout(timer); timer = setTimeout(melodyChanged, 120); }

/* voice */
let mic: any = null;
function voiceStatus(t: string, warn?: boolean) { V.voice = { t, warn: !!warn }; emit(); }
function useVoiceNotes(notes: any[]) {
  if (!notes.length) { voiceStatus('No clear notes found. Get close to the mic, keep the room quiet, and sing each note steadily on da or la.', true); return; }
  S.notes = notes; S.held.clear(); dropDemo(); S.pins = {}; stopAll(); update();
  voiceStatus('Found ' + notes.length + ' note' + (notes.length > 1 ? 's' : '') + ' and rebuilt the voicings. Sing again to replace them.');
}
const session = (rec: boolean) => { try { AudioManager.setSystemOptions({ ios: rec ? { category: 'playAndRecord', mode: 'measurement', options: ['defaultToSpeaker', 'allowBluetoothA2DP'] } : { category: 'playback', mode: 'default', options: [] } }); } catch (e) {} };
async function startMic() {
  const a = audio();
  if (!a) { voiceStatus('The microphone cannot be opened here. Record a voice memo or a video, then pick it with Use a recording.', true); return; }
  try {
    const perm = await AudioManager.requestRecordingPermissions();
    if (perm !== 'Granted') throw new Error('denied');
    session(true);
    const rec = new AudioRecorder(), sr = a.sampleRate, k = Math.max(1, Math.round(sr / 22050)), frames: any[] = [];
    /* the last 2048 samples are looked at every 25 ms, as on the website */
    const ring = new Float32Array(2048); let heard = 0, lastUi = 0;
    const m: any = { rec, frames, done: false };
    rec.onAudioReady({ sampleRate: sr, bufferLength: Math.round(sr * .025), channelCount: 1 }, ({ buffer }: any) => {
      if (mic !== m) return;
      const d = buffer.getChannelData(0), n = d.length;
      if (n >= 2048) ring.set(d.subarray(n - 2048)); else { ring.copyWithin(0, n); ring.set(d, 2048 - n); }
      heard += n;
      const f = pitchOf(decimate(ring, k), sr / k), t = heard / sr * 1000;
      frames.push({ t, m: f ? hzToMidi(f) : null });
      if (t - lastUi > 120) { lastUi = t; voiceStatus('Listening… ' + (f ? 'hearing ' + noteName(Math.round(hzToMidi(f)), R && R.key) : 'waiting for a note') + '. Tap Stop when you are done.'); }
      if (t > 60000) stopMic();
    });
    mic = m;
    const res: any = await rec.start();
    if (res && res.status === 'error') throw new Error(res.message);
    V.mic = true; emit();
  } catch (err) {
    mic = null; session(false); V.mic = false;
    voiceStatus('The microphone is blocked here. Allow it in Settings, or record a voice memo or a video of yourself singing, then pick it with Use a recording.', true);
  }
}
function stopMic() {
  if (!mic) return;
  const m = mic; mic = null;
  try { m.rec.clearOnAudioReady(); m.rec.stop().catch(() => {}).then(() => session(false)); } catch (e) { session(false); }
  V.mic = false;
  useVoiceNotes(notesFromFrames(m.frames));
}
export function micToggle() { mic ? stopMic() : startMic(); }
async function pick(types: string[]) {
  const r = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true, multiple: false });
  return r.canceled || !r.assets || !r.assets[0] ? null : r.assets[0];
}
export async function pickRecording() {
  let file: any = null; try { file = await pick(['audio/*', 'video/*']); } catch (e) {}
  const a = audio();
  if (!a || !file) return;
  voiceStatus('Reading ' + file.name + '…');
  try {
    const ab = await a.decodeAudioData(file.uri);
    const ch = ab.getChannelData(0), sr = ab.sampleRate, k = Math.max(1, Math.round(sr / 22050));
    const N = 1024 * k, hop = 512 * k, end = Math.min(ch.length, sr * 90), frames = [];
    for (let i = 0, c = 0; i + N <= end; i += hop, c++) {
      const f = pitchOf(decimate(ch.subarray(i, i + N), k), sr / k);
      frames.push({ t: i / sr * 1000, m: f ? hzToMidi(f) : null });
      if (c % 80 === 79) { voiceStatus('Detecting notes… ' + Math.round(i / end * 100) + '%'); await new Promise(r => setTimeout(r, 0)); }
    }
    useVoiceNotes(notesFromFrames(frames));
  } catch (err) {
    voiceStatus('That file could not be read as audio. Try a voice memo (m4a), mp3 or wav.', true);
  }
}

/* song file */
const SONG_HELP = 'Pick a .mid file of a song. The app finds the melody, writes it out, and voices the chords the song plays so you can play along.';
function songStatus(t: string, warn?: boolean) { V.song = { t, warn: !!warn }; emit(); }
function songUi() { if (!S.song) { songStatus(SONG_HELP); return; } renderParts(); }
function renderParts() { emit(); }
/* song playback: notes are handed to the sound engine a moment before they are due, so parts can be switched while it plays */
export let songPlay: any = null;
const HELD = ['Organ', 'Strings', 'Ensemble', 'Brass', 'Reed', 'Flute', 'Synth lead', 'Synth pad'];
function songVoice(a: any, pt: any, m: number, t: number, dur: number, out: any) {
  if (pt.drum) {
    if (m === 35 || m === 36) {
      const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + .12);
      g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g); g.connect(out); o.start(t); o.stop(t + .22); return;
    }
    const nz = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(), sn = m === 38 || m === 40 || m === 39;
    nz.buffer = fxNoise(); f.type = sn ? 'bandpass' : 'highpass'; f.frequency.value = sn ? 1800 : 7000;
    g.gain.setValueAtTime(sn ? .3 : .1, t); g.gain.exponentialRampToValueAtTime(.001, t + (sn ? .14 : .05));
    nz.connect(f); f.connect(g); g.connect(out); nz.start(t); nz.stop(t + .16); return;
  }
  const o = a.createOscillator(), g = a.createGain(), held = HELD.includes(pt.fam), bass = pt.fam === 'Bass';
  o.type = held && pt.fam !== 'Flute' ? 'sawtooth' : 'triangle'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
  const pk = bass ? .3 : held ? (pt.fam === 'Flute' ? .22 : .07) : .13;
  g.gain.setValueAtTime(.0001, t);
  if (held) { dur = Math.max(.08, dur); g.gain.linearRampToValueAtTime(pk, t + .03); g.gain.setValueAtTime(pk, t + dur); g.gain.linearRampToValueAtTime(.0001, t + dur + .08); }
  else { dur = Math.max(.12, Math.min(dur, 2.5)); g.gain.linearRampToValueAtTime(pk, t + .005); g.gain.exponentialRampToValueAtTime(pk * .2, t + dur); g.gain.linearRampToValueAtTime(.0001, t + dur + .06); }
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .1);
}
export function playSong(solo: number | null) {
  const was = songPlay; stopAll();
  if (was && was.solo == solo) return;
  const a = audio(), sg = S.song; if (!a || !sg) return;
  const d = sg.data, spt = sg.q / 1000 / d.ppq, evs: any[] = [];
  d.parts.forEach((pt: any, i: number) => { if (solo == null || i === solo) pt.notes.forEach((n: any) => evs.push({ i, m: n.midi, t: n.on * spt, d: (n.off - n.on) * spt })); });
  if (!evs.length) return;
  evs.sort((x, y) => x.t - y.t);
  const begin = solo == null ? 0 : Math.max(0, evs[0].t - .25);
  songPlay = { solo, evs, idx: 0, t0: 0, timer: 0, end: d.end * spt, gains: {} };
  const go = () => {
    if (!songPlay || songPlay.evs !== evs) return;
    const bus = a.createGain(), lp = a.createBiquadFilter(); bus.gain.value = .7; lp.type = 'lowpass'; lp.frequency.value = 3200;
    lp.connect(bus); bus.connect(master(a)); scoreBus = bus;
    const sp = songPlay; sp.t0 = a.currentTime + .12 - begin;
    const pump = () => {
      if (songPlay !== sp) return;
      while (sp.idx < evs.length && sp.t0 + evs[sp.idx].t < a.currentTime + .4) {
        const e = evs[sp.idx++], pt = d.parts[e.i];
        const t = sp.t0 + e.t; if (t < a.currentTime - .05) continue;
        /* every part has its own volume, so switching one off or on is heard at once, even for notes already sounding */
        let pg = sp.gains[e.i];
        if (!pg) { pg = sp.gains[e.i] = a.createGain(); pg.gain.value = solo == null && sg.muted[e.i] ? 0 : 1; pg.connect(pt.drum ? bus : lp); }
        songVoice(a, pt, e.m, Math.max(t, a.currentTime), e.d, pg);
      }
      if (sp.idx >= evs.length && a.currentTime > sp.t0 + sp.end + .6) stopAll();
    };
    pump(); sp.timer = setInterval(pump, 90);
    /* the whole song: the score follows along from the bar where the melody starts */
    if (solo == null && S.input === 'score' && R && R.score && R.score.known) {
      const spu = sg.q / 4000; autoScroll = true;
      anim = { t0: sp.t0 + sg.off * spu, spu, total: R.score.total, chords: R.score.chords, sys: -1, chord: -1, now: -1, raf: 0 }; tick();
    }
  };
  if (a.state === 'running') go(); else a.resume().then(go).catch(() => {});
  renderParts();
}
export function mutePart(i: number) {
  if (!S.song) return;
  const off = S.song.muted[i] = !S.song.muted[i], pg = songPlay && songPlay.solo == null && songPlay.gains[i], ac = getAc();
  if (pg && ac) { try { pg.gain.cancelScheduledValues(ac.currentTime); pg.gain.setTargetAtTime(off ? 0 : 1, ac.currentTime, .015); } catch (err) { pg.gain.value = off ? 0 : 1; } }
  renderParts();
}
function setChordPart(i: number) {
  const sg = S.song; sg.chordPart = i;
  sg.played = i >= 0 ? partNotes(sg.data, i) : null; sg.playedName = i >= 0 ? sg.data.parts[i].name : '';
}
export function showChordsOf(i: number) { if (!S.song) return; setChordPart(i); stopAll(); renderParts(); update(); }
export function useSongPart(i: number, first?: boolean) {
  const sg = S.song, r = songInput(sg.data, i);
  Object.assign(sg, { part: i, q: r.q, beats: r.beats, off: r.off, harm: r.harm }); if (first) { sg.guess = i; sg.muted = {}; }
  if (first || sg.chordPart === i) setChordPart(chordPart(sg.data, i));
  S.notes = r.notes; S.held.clear(); S.pins = {}; S.demo = sg.name; cleanState = null;
  if (first) { S.grid = r.grid; S.keySel = r.key.tonic + ':' + r.key.mode; S.demoKey = true; S.input = 'score'; S.scoreVoicing = 0; }
  stopAll(); save(); renderControls(); songUi(); update();
  const pt = sg.data.parts[i];
  songStatus('Loaded ' + sg.name + '. Melody: ' + pt.name + ', ' + r.count + ' notes, ' + Math.round(60000 / r.q) + ' BPM, ' + r.key.label + '. ' +
    (r.alone ? 'This file has a single part, so the top line is the melody and the chords are read from all of its notes.' : 'If that is not the tune, open Song parts below, listen, and choose another.'));
}
/* loaded songs are kept in the app's own storage so they can be picked again; they are never sent anywhere */
const SONGKEY = 'chordVoicer.songs';
export function savedSongs(): Record<string, string> { try { return JSON.parse(localStorage.getItem(SONGKEY) || '{}') || {}; } catch (e) { return {}; } }
function keepSong(name: string, u8: Uint8Array) {
  let t = ''; for (let i = 0; i < u8.length; i += 0x8000) t += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000) as any);
  const all = savedSongs(); all[name] = btoa(t);
  try { localStorage.setItem(SONGKEY, JSON.stringify(all)); return true; } catch (e) { return false; }
}
function savedUi() { V.saved = Object.keys(savedSongs()).sort(); emit(); }
export function openSaved(v: string) {
  if (v === 'forget') { try { localStorage.removeItem(SONGKEY); } catch (e) {} savedUi(); return; }
  const name = v.slice(2), t = savedSongs()[name]; if (!t) return;
  const b = atob(t), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
  loadSong(name, u8, false);
}
export async function pickSong() {
  let file: any = null; try { file = await pick(['audio/midi', 'audio/x-midi', 'audio/mid', '*/*']); } catch (e) {}
  if (!file) return;
  songStatus('Reading ' + file.name + '…');
  let u8: any = null;
  try { u8 = await new File(file.uri).bytes(); } catch (e) {}
  loadSong(file.name.replace(/\.[^.]+$/, '').slice(0, 40), u8, true);
}
export function loadSong(name: string, u8: Uint8Array, keep: boolean) {
  try {
    const data = parseMidi(u8), best = rateParts(data);
    S.song = { name, data };
    useSongPart(best, true);
    if (keep) { const ok = keepSong(name, u8); savedUi(); songStatus(V.song.t + (ok ? ' Saved on this device under Your songs.' : ' There was no room to save it, so pick the file again next time.')); }
  } catch (err: any) {
    const m = err && err.message;
    if (S.song && !S.song.harm) S.song = null;
    songStatus(m === 'empty' ? 'That MIDI file has no notes in it.' : m === 'smpte' ? 'That MIDI file uses a timing format this app cannot read. Export it again with normal (beats) timing.' : 'That file could not be read as MIDI. Pick a .mid file.', true);
  }
}

/* MIDI: the piano arrives through the iPad's own CoreMIDI, by cable or Bluetooth */
function setMidi(text: string, state: string) { V.midi.text = text; V.midi.state = state; emit(); }
function hookInputs(names: string[]) {
  if (names.length) { setMidi('Listening to ' + names.join(', ') + '. Play your melody.', 'live'); V.midi.btn = 'MIDI connected'; }
  else { setMidi('MIDI is on, but no piano was found. Plug it in and it will show up here.', 'warn'); V.midi.btn = 'Connect MIDI piano'; }
  emit();
}
function onMidi(d: number[]) {
  if (!d || d.length < 3) return;
  if (XP.open && xMidi(d)) return;   /* pitch wheel, mod wheel, loudness and pedal for explore */
  const cmd = d[0] & 0xf0;
  if (cmd === 0x90 && d[2] > 0) noteOn(d[1], d[2] / 127, 'midi');
  else if (cmd === 0x80 || (cmd === 0x90 && d[2] === 0)) noteOff(d[1]);
}
export async function connectMidi(quiet?: boolean) {
  if (!quiet) audio();
  if (!Midi.supported()) {
    if (!quiet) setMidi('MIDI is not available in this build of the app. The keys below still work.', 'warn');
    return;
  }
  try {
    const names = await Midi.start(onMidi, hookInputs);
    if (quiet && !names.length) return;      /* at launch, say nothing until a piano is there */
    hookInputs(names);
  } catch (err) {
    if (!quiet) setMidi('MIDI could not be started. The keys below still work.', 'warn');
  }
}
export function bluetoothMidi() { Midi.showBluetooth().then(() => connectMidi()).catch(() => {}); }
export const midiHasBluetooth = () => Midi.hasBluetooth();

/* on-screen keys */
export function octave(d: number) { if (d < 0 ? S.base > 24 : S.base < 84) { S.base += 12 * d; emit(); } }
export function kbDown(m: number) { audio(); noteOn(m, .7, 'screen'); }
export function kbUp(m: number) { noteOff(m); }

/* rendering */
function settings() {
  const g = GENRES[S.genre];
  return S.mode === 'genre' ? { vocab: g.vocab, strategies: g.strategies } : { vocab: HARMONY[S.harmony], strategies: S.strategies };
}
function run() {
  const st = settings();
  const mt = S.input === 'score' && !S.song ? metroTake(S.notes, mtBeats()) : null;
  if (mt) return analyze(mt.notes, { now: mt.notes[mt.notes.length - 1].on + mt.q, keySel: S.keySel, seg: S.seg, vocab: st.vocab, strategies: st.strategies, pins: S.pins,
    score: { beats: mtBeats(), grid: +S.grid, scale: 1, chordEvery: S.every, q: mt.q }, song: null });
  return analyze(S.notes, { now: now(), keySel: S.keySel, seg: S.seg, vocab: st.vocab, strategies: st.strategies, pins: S.pins,
    score: S.input === 'score' ? { beats: +S.meter || (S.song ? S.song.beats : 0), grid: +S.grid, scale: S.song ? 1 : (+S.qscale || 1), chordEvery: S.every, q: S.song ? S.song.q : 0 } : null,
    song: S.song ? { harm: S.song.harm, off: S.song.off, fixed: S.chordSrc === 'song', played: S.song.played || null, playedName: S.song.playedName || '' } : null });
}
function drawMelody(M: any) {
  const key = M.key; lastMel = M; if (TM.open) teachMelStatus();
  const cleaned = canUndoClean();
  V.mel.playDisabled = !M.count;
  V.mel.clean = cleaned ? 'Undo clean-up' : 'Clean up'; V.mel.cleanDisabled = !cleaned && (M.count < 2 || !!S.demo);
  if (!cleaned) V.mel.cleanMsg = null;
  V.mel.keyOut = M.count ? ('Key: ' + key.label + (S.keySel === 'auto' ? ' (detected)' : '')) : 'Key: –';
  V.mel.badge = S.demo ? (S.song ? 'Song: ' : 'Example: ') + (S.demo || '') : null;
  V.mel.count = M.count ? M.count + ' note' + (M.count > 1 ? 's' : '') + '.' : 'No notes yet. Play something.';
}
function setStale(v: boolean) { stale = v; V.stale = v; }
/* new notes update the melody right away; the cards wait for Refresh voicings */
function melodyChanged() { const M = run(); drawMelody(M); renderScore(M, false); stopAll(); setStale(true); emit(); }
export function update() {
  const st = settings();
  R = run();
  if (!anim) nowIdx = 0;
  drawMelody(R); setStale(false); renderScore(R, true); renderPlayView();
  V.legend = st.strategies.map((id: string) => ({ name: STRATEGIES[id].name, desc: STRATEGIES[id].desc }));
  const all: any[] = []; R.segs.forEach((sg: any) => sg.voicings.forEach((v: any) => all.push(v)));
  const [lo, hi] = range(all);
  V.results = { segs: R.segs, key: R.key, lo, hi };
  if (TM.open) teachBuild(true);
  emit();
}
/* ---------- sheet music ---------- */
let lastScore: any = null;
const LAY: Record<string, Lay> = {};
/* learning mode plays at 60% of the tempo the melody was entered at, and never slower than 20 BPM */
const LEARN = 0.6;
function playBpm(sc: any) { const b = 60000 / sc.q; return S.learn ? Math.max(Math.min(20, b), b * LEARN) : b; }
/* sideways layout: one keyboard in a fixed spot shows the chord that is playing or about to play */
let nowIdx = 0;
function nowHtml(res: any, ci: number) {
  const sc = res.score, c = sc.chords[Math.min(ci, sc.chords.length - 1)], sg = res.segs[c.seg], v = sg.voicings[Math.min(S.scoreVoicing, sg.voicings.length - 1)];
  const [lo, hi] = tightRange(res.segs.map((x: any) => x.voicings[Math.min(S.scoreVoicing, x.voicings.length - 1)]));
  return { sym: sg.symbol, rn: 'bar ' + (Math.floor(c.start / sc.M) + 1) + ' · ' + sg.roman, v, key: res.key, lo, hi, ch: sg.chord, seg: c.seg };
}
function setNow(i: number) {
  nowIdx = i;
  if (!R || !R.score || !R.segs.length) return;
  if (V.score.now && S.input === 'score') V.score.now = nowHtml(R, i);
  if (V.pv.now && V.view === 'play') V.pv.now = nowHtml(R, i);
  emit();
}
function renderScore(res: any, full: boolean) {
  lastScore = [res, full];
  if (S.input !== 'score') return;
  const sc = res && res.score, o = V.score;
  o.tempo = sc ? ((S.song ? 'Song tempo ' : sc.known ? 'Metronome ' : 'Played at ') + sc.bpm + ' BPM' + (S.learn ? ', learning at ' + Math.round(playBpm(sc)) : '') + (sc.meterAuto ? ' · ' + sc.beats + '/4 detected' : '')) : 'Tempo: –';
  if (!sc) { o.now = null; o.empty = true; o.systems = []; o.note = ''; o.chips = []; return; }
  const names = full && res.segs.length ? res.segs[0].voicings.map((v: any) => v.name) : [];
  if (S.scoreVoicing >= names.length) S.scoreVoicing = 0;
  o.chips = names.length > 1 ? names : [];
  o.horiz = S.layout !== 'rows'; o.empty = false;
  const r = scoreHtml(res, full ? 'full' : 'mel', W.score, 480, S); LAY.score = r.lay; o.systems = r.systems;
  if (anim) anim.sys = anim.chord = -1;
  const showNow = full && S.layout !== 'rows' && res.segs.length > 0;
  if (showNow) { if (nowIdx >= sc.chords.length) nowIdx = 0; o.now = nowHtml(res, nowIdx); } else o.now = null;
  o.note = (full ? 'Top staff is your melody. The piano staves show the chosen voicing on the beat where each chord starts, and the keyboard ' + (S.layout !== 'rows' ? 'below shows the chord being played, switching half a beat early so you can see it coming' : 'under them shows the same notes') + ', with suggested fingers (1 is the thumb). ' : '') + (sc.oct ? 'Melody written ' + Math.abs(sc.oct) + ' octave' + (Math.abs(sc.oct) > 1 ? 's ' : ' ') + (sc.oct > 0 ? 'up' : 'down') + ' so the chords have room underneath. ' : '') + (sc.known ? (S.song ? 'Bar lines and tempo come from the song file.' : 'Bar lines and tempo come from the metronome.') + (S.song && S.chordSrc === 'song' ? ' Chords are the ones the song plays; switch Chords to New to reharmonize the melody instead.' : '') : 'The first note is treated as beat 1.');
}
function renderPlayView() {
  if (V.view !== 'play') return;
  const o = V.pv;
  if (!R || !R.segs.length) { o.now = null; o.kind = 'empty'; o.chips = []; o.title = 'Play view'; o.systems = []; return; }
  const names = R.segs[0].voicings.map((v: any) => v.name);
  if (S.scoreVoicing >= names.length) S.scoreVoicing = 0;
  o.chips = names;
  o.title = (S.demo ? S.demo + ' · ' : '') + R.key.label + (R.score ? ' · ' + Math.round(playBpm(R.score)) + ' BPM' + (S.learn ? ' (learning)' : '') : '');
  o.horiz = !!R.score && S.layout !== 'rows';
  if (o.horiz) { if (nowIdx >= R.score.chords.length) nowIdx = 0; o.now = nowHtml(R, nowIdx); } else o.now = null;
  if (R.score) { const r = scoreHtml(R, 'lead', W.pv, 300, S); LAY.pv = r.lay; o.systems = r.systems; o.kind = 'score'; if (anim) anim.sys = anim.chord = -1; return; }
  const vs = R.segs.map((sg: any) => sg.voicings[S.scoreVoicing]), [lo, hi] = range(vs);
  o.kind = 'cards'; o.systems = []; o.cards = { segs: R.segs, vs, key: R.key, lo, hi };
}
function renderControls() { if (S.input !== 'score' && MT.on) mtStop(); mtUi(); }
function changed() { S.pins = {}; save(); renderControls(); update(); }
const again = () => { if (lastScore) renderScore(lastScore[0], lastScore[1]); };
/* the screens report how wide the score area is; a new width redraws, as the website does on resize */
let rz: any = null;
export function setWidth(key: string, w: number) {
  w = Math.round(w); if (!w || Math.abs(W[key] - w) < 2) return;
  W[key] = w;
  clearTimeout(rz); rz = setTimeout(() => { if (TM.open) teachRender(); again(); renderPlayView(); emit(); }, 150);
}

/* example melody */
export const DEMOS: any = {
  ode: { name: 'Ode to Joy', q: 460, seq: [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, .5], [62, 2],
    [64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [62, 1.5], [60, .5], [60, 2]] },
  jingle: { name: 'Jingle Bells (chorus)', q: 400, key: '0:major', seq: [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, .5], [64, 4],
    [65, 1], [65, 1], [65, 1.5], [65, .5], [65, 1], [64, 1], [64, 1], [64, .5], [64, .5], [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2],
    [64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, .5], [64, 4],
    [65, 1], [65, 1], [65, 1.5], [65, .5], [65, 1], [64, 1], [64, 1], [64, .5], [64, .5], [67, 1], [67, 1], [65, 1], [62, 1], [60, 4]] },
};
export function loadDemo(id: string) {
  const d = DEMOS[id] || DEMOS.ode; let t = 0; S.notes = []; if (S.song) { S.song = null; songUi(); }
  d.seq.forEach(([m, b]: number[]) => { S.notes.push({ midi: m, on: t, off: t + d.q * b - 30 }); t += d.q * b; });
  S.demo = d.name; S.pins = {}; S.keySel = d.key || 'auto'; S.demoKey = !!d.key; stopAll(); update();
}

/* play all */
let scoreBus: any = null, anim: any = null, autoScroll = false;
const playLabels = (on: boolean) => { V.playOn = on; emit(); };
/* scroll a row or card into view, but only while the listener has not touched the screen since pressing Play */
function follow(kind: 'sys' | 'card' | 'host', key: string, index: number, block?: string) {
  if (!autoScroll) return;
  followCh.set({ kind, key, index, block: block || 'start', n: ++followN });
}
export function userTouched() { if (playing || songPlay) autoScroll = false; }
function clearCursor() { if (cursor.get()) cursor.set(null); }
function tick() {
  const ac = getAc();
  if (!anim || !ac) return;
  const t = (ac.currentTime - anim.t0) / anim.spu;
  if (t >= 0 && t < anim.total) {
    const pv = V.view === 'play', key = pv ? 'pv' : 'score', lay = LAY[key], systems: Sys[] = pv ? V.pv.systems : V.score.systems;
    if (lay && systems.length) {
      const m = Math.floor(t / lay.M), sys = Math.min(systems.length - 1, Math.floor(m / lay.per));
      if (sys !== anim.sys) {
        anim.sys = sys; anim.chord = -1;   /* narrow screens: score at the top so the fixed keyboard below it stays on screen; wider screens: centred */
        follow(lay.horiz ? 'host' : 'sys', key, sys, lay.horiz && !(Dimensions.get('window').width <= 700) ? 'center' : 'start');
      }
      const on: number[] = []; systems[sys].heads.forEach((h, i) => { if (t >= h.s && t < h.e) on.push(i); });
      /* Rows: the line sits exactly on each note. Sideways: the line and the scroll both move at one steady speed
         through the bar lines, so neither hops; the line is at most a few pixels off a note, split evenly either side. */
      const hx0 = sys === 0 ? lay.headFirst : lay.head;
      const cx = lay.horiz ? hx0 + (t / lay.M - sys * lay.per) * lay.measW + 6 : hx0 + (m - sys * lay.per) * lay.measW + 16 + (t % lay.M) * lay.uw;
      let ni = 0; anim.chords.forEach((c: any, i: number) => { if (c.start <= t + 2) ni = i; });   /* 2 sixteenths = half a beat ahead */
      if (ni !== anim.now) { anim.now = ni; setNow(ni); }
      const ci = anim.chords.findIndex((c: any) => t >= c.start && t < c.start + c.dur);
      anim.chord = ci;
      cursor.set({ key, sys, cx, on, chord: ci, scroll: lay.horiz && autoScroll });
    }
  }
  anim.raf = requestAnimationFrame(tick);
}
/* the melody on its own: written rhythm in Score mode, the rhythm you played in Free form */
export function playMelody() {
  if (melTimers.length) { stopAll(); return; }
  stopAll();
  const M = lastMel, a = audio();
  if (!M || !M.count || !a) return;
  const ns = [].concat(...M.segs.map((sg: any) => sg.notes)); let ev: any[], t = 0;
  if (M.score) { const spu = 15 / playBpm(M.score); ev = ns.map((n: any) => ({ midi: n.midi, t: n.start * spu, d: n.dur * spu })); }
  else ev = ns.map((n: any) => { const d = Math.min(n.w, 1500) / 1000, e = { midi: n.midi, t, d }; t += d; return e; });
  const last = ev[ev.length - 1];
  melTimers.push(0); V.mel.playing = true; emit();
  const go = () => {
    if (!melTimers.length) return;
    const bus = a.createGain(); bus.connect(master(a)); scoreBus = bus;
    ev.forEach(e => toneNow(a, e.midi, .06 + e.t, Math.max(.35, e.d * 1.3), .8, bus));
    melTimers.push(setTimeout(stopAll, (last.t + last.d + .7) * 1000));
  };
  if (a.state === 'running') go(); else a.resume().then(go).catch(() => {});
}
export function stopAll() {
  if (songPlay) { clearInterval(songPlay.timer); songPlay = null; if (S.song) renderParts(); }
  melTimers.forEach(clearTimeout); melTimers = []; V.mel.playing = false;
  if (anim) { cancelAnimationFrame(anim.raf); anim = null; }
  clearCursor();
  if (scoreBus) { try { scoreBus.gain.value = 0; scoreBus.disconnect(); } catch (e) {} scoreBus = null; }
  if (playing) { clearTimeout(playing); playing = null; }
  if (nowCard.get() !== -1) nowCard.set(-1);
  playLabels(false);
}
export function playAll() {
  if (playing) { stopAll(); return; }
  stopAll();
  if (!R || !R.segs.length) return;
  const a = audio(); playLabels(true); autoScroll = true;
  if (S.input === 'score' && R.score && a) {
    /* melody in its written rhythm, each chord on the beat where it starts */
    const sc = R.score, spu = 15 / playBpm(sc), res = R;   /* seconds per sixteenth */
    const go = () => {
      const bus = a.createGain(); bus.connect(master(a)); scoreBus = bus;
      sc.mel.forEach((n: any) => toneNow(a, n.midi, .06 + n.start * spu, Math.max(.4, n.dur * spu * 1.4), .8, bus));
      sc.chords.forEach((c: any) => { const sg = res.segs[c.seg], v = sg.voicings[Math.min(S.scoreVoicing, sg.voicings.length - 1)];
        v.lh.concat(v.rh).filter((m: number) => !(m === v.T && !sg.shift && !sg.own)).forEach((m: number) => toneNow(a, m, .06 + c.start * spu, Math.max(.7, c.dur * spu * 1.25), .38, bus)); });
      anim = { t0: a.currentTime + .06, spu, total: sc.total, chords: sc.chords, sys: -1, chord: -1, now: -1, raf: 0 };
      tick();
    };
    if (a.state === 'running') go(); else a.resume().then(go).catch(() => {});
    playing = setTimeout(stopAll, (sc.total * spu + 1.2) * 1000);
    return;
  }
  let i = 0;
  const step = () => {
    if (!R || i >= R.segs.length) { stopAll(); return; }
    nowCard.set(i); follow('card', V.view === 'play' ? 'pv' : 'results', i);
    const v = R.segs[i].voicings[V.view !== 'play' ? 0 : S.scoreVoicing]; if (v) playVoicing(v);
    i++; playing = setTimeout(step, 1250);
  };
  step();
}
/* The website's "Ask Claude" panels only appear when the page is opened inside Claude, never on the published site,
   so they have no counterpart here. */

/* ---------- the main screen's buttons ---------- */
export const act = {
  setInput(m: string) { S.input = m; S.pins = {}; stopAll(); save(); renderControls(); if (m === 'score' && S.demo === DEMOS.ode.name) { loadDemo('jingle'); return; } update(); },
  monitor(v: boolean) { S.monitor = v; save(); emit(); },
  capture() { S.capture = !S.capture; renderControls(); },
  undo() { if (S.demo) return; S.notes.pop(); S.pins = {}; melodyChanged(); },
  clear() { S.notes = []; S.held.clear(); dropDemo(); S.pins = {}; stopAll(); update(); },
  mode(m: string) { S.mode = m; changed(); },
  genre(id: string) { S.genre = id; changed(); },
  scoreGenre(id: string) { S.mode = 'genre'; S.genre = id; S.scoreVoicing = 0; stopAll(); changed(); },
  strat(id: string) {
    const i = S.strategies.indexOf(id);
    if (i >= 0) { if (S.strategies.length > 1) S.strategies.splice(i, 1); } else S.strategies.push(id);
    S.strategies = Object.keys(STRATEGIES).filter(k => S.strategies.includes(k));
    changed();
  },
  harmony(v: string) { S.harmony = v; changed(); },
  seg(v: string) { S.seg = v; changed(); },
  key(v: string) { S.keySel = v; S.demoKey = false; S.pins = {}; update(); },
  chordSrc(v: string) { S.chordSrc = v; S.scoreVoicing = 0; stopAll(); changed(); songUi(); },
  showPV(on: boolean) { V.view = on ? 'play' : 'main'; V.top++; if (on) renderPlayView(); else again(); emit(); },
  pvVoicing(i: number) { S.scoreVoicing = i; stopAll(); renderPlayView(); emit(); },
  playSeg(i: number, j?: number) { if (!R) return; audio(); const v = R.segs[i].voicings[j == null ? S.scoreVoicing : j]; if (v) playVoicing(v); },
  refresh() { stopAll(); update(); },
  meter(v: number) { S.meter = v; changed(); mtUi(); },
  metro() { MT.on ? mtStop() : mtStart(); },
  grid(v: number) { S.grid = v; changed(); },
  every(v: string) { S.every = v; changed(); },
  learn() { S.learn = !S.learn; stopAll(); save(); renderControls(); again(); renderPlayView(); emit(); },
  qscale(v: number) { S.qscale = v; changed(); },
  layout(v: string) { S.layout = v; stopAll(); save(); again(); renderPlayView(); emit(); },
  scoreVoicing(i: number) { S.scoreVoicing = i; stopAll(); again(); emit(); },
  pin(i: number, id: string) { S.pins[i] = id; update(); },
  unpin(i: number) { delete S.pins[i]; update(); },
};

/* ---------- teaching mode: pick what to practise, step through it, hide what you want to memorise ---------- */
const TKEY = 'chordVoicer.teach';
export const TM: any = { lkey: 0, speed: 1, view: 'sheet', rec: false, open: false, topic: 'inv', drill: 'each', src: 'song', size: '3', hand: 'rh', order: 'seq', hide: {}, got: {}, i: 0, steps: [], peek: false, run: null, plan: null, lo: 48, hi: 71 };
function teachRestore() {
  try { const s = JSON.parse(localStorage.getItem(TKEY) || 'null'); if (s) ['topic', 'drill', 'src', 'size', 'hand', 'order', 'hide', 'got', 'view', 'speed', 'lkey'].forEach(k => { if (s[k] != null) TM[k] = s[k]; }); } catch (e) {}
  if (!TEACH[TM.topic]) TM.topic = 'inv';
  if (!TEACH[TM.topic].drills[TM.drill]) TM.drill = Object.keys(TEACH[TM.topic].drills)[0];
  if (!['song', 'maj12', 'min12', 'dom12'].includes(TM.src)) TM.src = 'song';
  if (typeof TM.hide !== 'object' || !TM.hide) TM.hide = {};
  if (typeof TM.got !== 'object' || !TM.got) TM.got = {};
}
function teachSave() { try { localStorage.setItem(TKEY, JSON.stringify({ lkey: TM.lkey, speed: TM.speed, view: TM.view, topic: TM.topic, drill: TM.drill, src: TM.src, size: TM.size, hand: TM.hand, order: TM.order, hide: TM.hide, got: TM.got })); } catch (e) {} }
const TSHOW: Record<string, string> = { name: 'Chord name', kb: 'Key placements', fing: 'Finger numbers', staff: 'Sheet music', notes: 'Note names' };
const TPRESET: Record<string, [string, string[]]> = { learn: ['Learn: show everything', []], recall: ['Recall: name only', ['kb', 'fing', 'staff', 'notes']], read: ['Read: sheet music only', ['name', 'kb', 'fing', 'notes']], ear: ['By ear: hide it all', ['name', 'kb', 'fing', 'staff', 'notes']] };
const tCur = () => TM.steps[TM.i] || null;
const tHid = (k: string) => !!TM.hide[k] && !TM.peek;
function teachStop() { if (TM.run) { clearTimeout(TM.run); TM.run = null; } }
/* the tempo slider is relative, never a BPM number: 1 is the normal pace, 2 is twice as fast */
export const tSpeed = () => clamp(+TM.speed || 1, .5, 2.5);
function teachBuild(keep: boolean) {
  teachStop();
  if (!TEACH[TM.topic].drills[TM.drill]) TM.drill = Object.keys(TEACH[TM.topic].drills)[0];
  if (TM.drill === 'top' && TM.src !== 'song') TM.drill = 'each';
  let steps = teachSteps({ topic: TM.topic, drill: TM.drill, src: TM.src, sev: TM.size === '7', hand: TM.hand, res: R, tag: S.demo || '', keyRoot: TM.lkey });
  if (TM.order === 'shuf' && TM.drill !== 'lead' && !LESSONS[TM.topic]) {
    steps = steps.slice();
    for (let i = steps.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = steps[i]; steps[i] = steps[j]; steps[j] = t; }
  }
  TM.steps = steps; TM.i = keep ? clamp(TM.i, 0, Math.max(0, steps.length - 1)) : 0; TM.peek = false;
  const r = tightRange(steps.map((s: any) => s.v));
  if (r[1] - r[0] < 23) r[1] = r[0] + 23;
  TM.lo = r[0]; TM.hi = r[1];
  teachControls(); teachRender();
}
function teachControls() {
  const tp = TEACH[TM.topic], song = TM.src === 'song', has = !!(R && R.segs.length), t = V.t;
  t.topics = Object.keys(TEACH).map(k => ({ value: k, label: TEACH[k].name }));
  t.drills = Object.keys(tp.drills).map(k => ({ value: k, label: tp.drills[k].name + (k === 'top' && !song ? ' (needs a song)' : ''), disabled: k === 'top' && !song }));
  const cur = S.demo ? String(S.demo) : (has ? 'The melody you played' : 'No melody yet'), saved = Object.keys(savedSongs()).sort().filter(n => n !== S.demo);
  t.srcs = [{ group: 'A song or melody' }, { value: 'song', label: cur },
    ...Object.keys(DEMOS).filter(id => DEMOS[id].name !== S.demo).map(id => ({ value: 'demo:' + id, label: 'Example: ' + DEMOS[id].name })),
    ...saved.map(n => ({ value: 'saved:' + n, label: 'Your song: ' + n })),
    { group: 'All twelve keys' }, { value: 'maj12', label: 'Major chords' }, { value: 'min12', label: 'Minor chords' }, { value: 'dom12', label: 'Dominant 7ths' }];
  const les = !!LESSONS[TM.topic];
  t.srcHidden = les; t.lkeyHidden = !les || TM.topic === 'zan';
  t.sizeHidden = les || TM.topic === 'shell' || TM.src === 'dom12';
  t.handHidden = !(TM.topic === 'inv' && TM.drill === 'each');
  t.orderHidden = les || TM.drill === 'lead';
  t.about = tp.drills[TM.drill].about + (TM.topic === 'shell' && song ? ' Chords the song plays as plain triads are given the 7th that belongs to the key.' : '');
  const n = song && has ? new Set(R.segs.map((s: any) => s.chord.id)).size : 0;
  if (les) { const k = makeKey(mod(TM.lkey | 0, 12), 'major'), c = (o: number, f: string) => symbol({ root: mod(k.tonic + o, 12), fam: f, kind: 'd' }, k, false); t.srcLine = TM.topic === 'zan' ? 'A lesson on To Zanarkand in E minor: how it is built, how to play it, and how to write against its melody.' : TM.topic === 'intv' ? 'A lesson on the twelve intervals, measured from the keynote of ' + k.label + '.' : 'A lesson on one 2-5-1 in ' + k.label + ': ' + c(2, 'min') + ', ' + c(7, 'dom') + ', ' + c(0, 'maj') + '.'; }
  else t.srcLine = song ? (has ? 'Built from ' + cur + ' · ' + R.key.label + ' · ' + n + ' different chord' + (n === 1 ? '' : 's') : 'No melody loaded yet.') : 'Built from all twelve keys, going round the circle of fifths.';
}
function teachMelStatus() {
  const M = lastMel, n = M ? M.count : 0, key = M && M.key, t = V.t;
  const names = n ? [].concat(...M.segs.map((sg: any) => sg.notes.map((m: any) => noteName(m.midi, key)))) : [];
  t.rec = TM.rec ? 'Done: build the chords' : 'Record a new melody'; t.recOn = !!TM.rec;
  t.undoHidden = !TM.rec; t.melPlayDisabled = !n || !!TM.rec;
  t.melStatus = TM.rec ? (n ? n + ' note' + (n > 1 ? 's' : '') + ' so far: ' + (names.length > 14 ? '… ' : '') + names.slice(-14).join(' ') + '. Tap Done when you have the tune in.' : 'Recording. Play your melody on these keys or your MIDI piano.')
    : n ? (S.demo ? S.demo + ': ' : 'Your melody: ') + n + ' notes in ' + key.label + (S.keySel === 'auto' ? ' (detected; change it with Key if that is wrong)' : '') + '. The exercises below are built on its chords. Record a new one any time, or play these keys just to try things out.'
    : 'No melody yet. Tap Record a new melody and play one in; the app works out a chord progression for it.';
}
/* record a melody without leaving teaching mode; when it is done the app harmonises it and the exercise follows its chords */
function teachRec() {
  stopAll(); teachStop();
  if (!TM.rec) {
    TM.rec = true; S.notes = []; S.held.clear(); dropDemo(); S.pins = {}; S.capture = true; cleanState = null;
    melodyChanged(); teachMelStatus(); emit(); return;
  }
  TM.rec = false;
  if (S.notes.length) { TM.src = 'song'; TM.topic = 'inv'; if (TM.drill === 'each') TM.drill = 'lead'; TM.i = 0; TM.plan = null; teachSave(); }
  update(); teachMelStatus(); emit();
}
function teachRender() {
  const st = tCur(), n = TM.steps.length, t = V.t;
  t.n = n; teachMelStatus();
  if (!n) { t.empty = 'There is no melody to build exercises from yet. Record one above, pick an example or one of the twelve-key sets under Chords from, or load a MIDI file.'; emit(); return; }
  const done_ = TM.steps.filter((s: any) => TM.got[s.id]).length;
  t.jump = TM.steps.map((s: any, i: number) => ({ value: i, label: (i + 1) + ' · ' + s.sym + ' · ' + s.label + (TM.got[s.id] ? ' ✓' : '') }));
  t.prevDisabled = TM.i <= 0; t.nextDisabled = TM.i >= n - 1;
  t.prog = 'Step ' + (TM.i + 1) + ' of ' + n + ' · ' + done_ + ' got';
  t.bar = n ? done_ / n : 0;
  t.gotOn = !!TM.got[st.id]; t.got = TM.got[st.id] ? 'Got it ✓' : 'Got it';
  const hidden = Object.keys(TSHOW).filter(k => TM.hide[k]), same = (a: string[]) => a.length === hidden.length && a.every(k => TM.hide[k]);
  t.presets = Object.keys(TPRESET).map(k => ({ k, label: TPRESET[k][0], on: same(TPRESET[k][1]) }));
  t.shows = Object.keys(TSHOW).map(k => ({ k, label: TSHOW[k], on: !TM.hide[k] }));
  const sg = st.seg != null && R ? R.segs[st.seg] : null, v = st.v, rh = v.rh.filter((m: number) => m !== v.T), spn = (m: number) => { const q = st.sp && st.sp[m]; return q ? q.L + (q.acc > 0 ? '♯' : q.acc < 0 ? '♭' : '') + (Math.floor(m / 12) - 1) : vName(m, st.ch, st.key); }, names = (a: number[]) => a.map(spn).join(' ');
  const ctx = [st.bar ? (TM.drill === 'each' ? 'First in bar ' : 'Bar ') + st.bar : '', st.rn].filter(Boolean).join(' · ');
  const allHid = Object.keys(TSHOW).every(k => tHid(k));
  const sheet = TM.view !== 'step';
  t.card = {
    nameHidden: tHid('name'), sym: st.sym, label: st.label, ctx,
    melline: sg && TM.drill !== 'each' ? 'Melody here: ' + sg.notes.map((m: any) => noteName(m.midi, R.key)).join(' ') : null,
    how: allHid ? (TM.topic === 'intv' ? 'Everything is hidden. Tap Hear it broken, sing the two notes back, name the distance, then Peek to check.' : 'Everything is hidden. Tap Hear it, find the chord on the keys by ear, then Peek to check.') : !tHid('notes') ? st.how : null,
    kb: { xml: tKbSvg(v, TM.lo, TM.hi, !tHid('kb'), !tHid('fing')), lo: TM.lo, hi: TM.hi, mid: v.lh.concat(v.rh).length ? (Math.min(...v.lh.concat(v.rh)) + Math.max(...v.lh.concat(v.rh))) / 2 : null },
    kbNote: tHid('kb') && !allHid ? 'Key placements are hidden. Find the chord yourself, then tap Peek to check.' : null,
    foot: (!sheet && !tHid('staff')) || !tHid('notes') ? {
      staff: sheet || tHid('staff') ? null : tStaff(v, st.ch, st.key, st.sp),
      notes: tHid('notes') ? null : { lh: v.lh.length ? names(v.lh) : null, rh: rh.length ? names(rh) : null, top: v.T >= 0 ? vName(v.T, st.ch, st.key) : null },
    } : null,
  };
  t.sheetOn = sheet;
  t.sheet = sheet ? tSheet(W.tSheet - 22, TM, R, tHid) : null;
  tDots.set(new Set(tHeld));
  t.melHidden = !sg;
  t.run = TM.run ? 'Stop' : 'Play through'; t.running = !!TM.run;
  t.peekHidden = !hidden.length; t.peek = TM.peek ? 'Hide again' : 'Peek'; t.peekOn = !!TM.peek;
  const LS = LESSONS[TM.topic] || LESSON_251, idea = st.idea != null ? LS[st.idea] : null, d = idea || TEACH[TM.topic].drills[TM.drill];
  t.coach = {
    h: idea ? 'Idea ' + (st.idea + 1) + ' of ' + LS.length + ': ' + idea.title : 'How to practise this step', think: idea ? idea.think : null, tryThis: !!idea, how: d.how,
    yours: (TM.topic === 'intv' ? TEACH_IDEAS_IV : TM.topic === 'zan' ? TEACH_IDEAS_ZAN : TEACH_IDEAS)[TM.i % TEACH_IDEAS.length],
  };
  emit();
}
const tHeld = new Set<number>();
function teachKey(m: number, on: boolean) {
  if (on) tHeld.add(m); else tHeld.delete(m);
  tDots.set(new Set(tHeld));
}
function teachGo(i: number) { teachStop(); TM.i = clamp(i, 0, TM.steps.length - 1); TM.peek = false; teachRender(); }
function teachHear(broken: boolean) {
  const st = tCur(); if (!st) return; audio();
  if (!broken) { playVoicing(st.v); return; }
  const ns = st.v.lh.concat(st.v.rh).sort((a: number, b: number) => a - b);
  const gap = .26 / tSpeed();
  ns.forEach((m: number, i: number) => tone(m, i * gap, 1.5, .62));
  ns.forEach((m: number) => tone(m, ns.length * gap + .2, 2.4, .45));
}
/* the chord with the melody notes it sits under, in their written rhythm when there is one */
function teachMel() {
  const st = tCur(), sg = st && st.seg != null && R ? R.segs[st.seg] : null; if (!sg) return;
  audio();
  let ev: any[], t = 0;
  if (R.score && R.score.chords[st.seg]) { const spu = 15 / playBpm(R.score) / tSpeed(), c0 = R.score.chords[st.seg].start; ev = sg.notes.map((m: any) => ({ m: m.midi, t: Math.max(0, m.start - c0) * spu, d: m.dur * spu })); }
  else ev = sg.notes.map((m: any) => { const d = Math.min(m.w || 500, 1500) / 1000 / tSpeed(), e = { m: m.midi, t, d }; t += d; return e; });
  const end = ev.length ? ev[ev.length - 1].t + ev[ev.length - 1].d : 2, up = TM.drill === 'top' ? (sg.shift || 0) : 0;
  st.v.lh.concat(st.v.rh).filter((m: number) => m !== st.v.T).forEach((m: number) => tone(m, 0, Math.max(1.6, end * 1.1), .4));
  ev.forEach(e => tone(e.m + up, e.t, Math.max(.35, e.d * 1.3), .8));
}
function teachRun() {
  if (TM.run) { teachStop(); teachRender(); return; }
  if (!tCur()) return;
  audio(); playVoicing(tCur().v);
  /* each wait reads the slider afresh, so moving it changes the pace while this is playing */
  const next = () => {
    if (TM.i >= TM.steps.length - 1) { teachStop(); teachRender(); return; }
    TM.i++; TM.peek = false; TM.run = setTimeout(next, 2000 / tSpeed()); teachRender(); playVoicing(tCur().v);
  };
  TM.run = setTimeout(next, 2000 / tSpeed());
  teachRender();
}
export function teachOpen(on: boolean) {
  stopAll(); teachStop();
  if (TM.rec) { TM.rec = false; update(); }
  if (on && stale) update();
  TM.open = on; tHeld.clear();
  if (on && DR.open) { DR.open = false; drillQuiet(); }
  if (on && FL.open) { FL.open = false; flashQuiet(); }
  V.view = on ? 'teach' : 'main'; V.top++;
  if (on) teachBuild(false); else again();
  emit();
}
export const teach = {
  set(k: string, v: any) { TM[k] = v; TM.plan = null; teachSave(); teachBuild(false); },
  src(v: string) {
    TM.plan = null;
    if (v.startsWith('demo:')) { TM.src = 'song'; TM.i = 0; teachSave(); loadDemo(v.slice(5)); }
    else if (v.startsWith('saved:')) { TM.src = 'song'; TM.i = 0; teachSave(); openSaved('s:' + v.slice(6)); }
    else teach.set('src', v);
  },
  key(v: string) { S.keySel = v; S.demoKey = false; S.pins = {}; stopAll(); update(); },
  tempo(v: number) { TM.speed = v; teachSave(); },
  rec: teachRec,
  undo() { if (TM.rec) { S.notes.pop(); melodyChanged(); } },
  view(v: string) { TM.view = v; teachSave(); teachRender(); },
  tapBar(i: number) { teachGo(i); teachHear(false); },
  go: (d: number) => teachGo(TM.i + d),
  jump: (i: number) => teachGo(i),
  got() { const st = tCur(); if (!st) return; if (TM.got[st.id]) delete TM.got[st.id]; else TM.got[st.id] = 1; teachSave(); teachRender(); },
  preset(k: string) { TM.hide = {}; TPRESET[k][1].forEach(x => { TM.hide[x] = 1; }); TM.peek = false; teachSave(); teachRender(); },
  show(k: string) { if (TM.hide[k]) delete TM.hide[k]; else TM.hide[k] = 1; TM.peek = false; teachSave(); teachRender(); },
  hear: () => teachHear(false), broken: () => teachHear(true), mel: teachMel, run: teachRun,
  peek() { TM.peek = !TM.peek; teachRender(); },
  /* the picture of the keys: a touch sounds the note and shows its dot while it is held */
  keyDown(m: number) { audio(); teachKey(m, true); tone(m, 0, 1.4, .7); },
  keyUp(m: number) { teachKey(m, false); },
};

/* ---------- drills: name it, listen, confirm ---------- */
const DKEY = 'chordVoicer.drill', DLO = 53, DHI = 77;
export const DR: any = { open: false, go: null, bpm: 80, pulse: 4, clicks: [], focus: null, cool: 0, fnote: '', kind: 'major', order: 'smart', stats: {}, recent: [], t0: 0, pslips: 0, scored: false, dir: 'up', show: false, done: {}, cur: '0', plen: 1, phr: null, keep: false, quals: null, tonics: null, rearm: false, settle: null, item: null, st: null, wait: null, hear: [], held: new Set(), latch: new Set() };
function drillRestore() {
  try { const s = JSON.parse(localStorage.getItem(DKEY) || 'null'); if (s) { ['kind', 'order', 'dir', 'show', 'done', 'cur', 'quals', 'tonics', 'stats', 'bpm', 'plen', 'pulse'].forEach(k => { if (s[k] != null) DR[k] = s[k]; }); if (s.stats == null) DR.order = 'smart'; if (s.cur == null && s.tonic != null) DR.cur = String(s.tonic); } } catch (e) {}
  if (!DRILLS[DR.kind]) DR.kind = 'major';
  if (!['smart', 'fifths', 'chrom', 'shuf'].includes(DR.order)) DR.order = 'smart';
  if (typeof DR.stats !== 'object' || !DR.stats) DR.stats = {};
  if (DR.dir !== 'updown') DR.dir = 'up';
  if (![1, 4, 8].includes(+DR.plen)) DR.plen = 1;
  if (![20, 30, 40, 50, 60, 72, 80, 90, 100, 120].includes(+DR.bpm)) DR.bpm = 80;
  if (![0, 1, 2, 4].includes(DR.pulse)) DR.pulse = 4;
  if (typeof DR.done !== 'object' || !DR.done) DR.done = {};
  if (typeof DR.quals !== 'object' || !DR.quals) DR.quals = {};
  if (typeof DR.tonics !== 'object' || !DR.tonics) DR.tonics = {};
}
function drillSave() { try { localStorage.setItem(DKEY, JSON.stringify({ kind: DR.kind, order: DR.order, dir: DR.dir, show: DR.show, done: DR.done, cur: DR.cur, quals: DR.quals, tonics: DR.tonics, stats: DR.stats, bpm: DR.bpm, plen: DR.plen, pulse: DR.pulse })); } catch (e) {} }
const dChord = () => !!DRILLS[DR.kind].chord;
const dQuals = () => drillQuals(DR.kind, DR.quals[DR.kind]);
const dTonics = (): number[] | null => drillTonics(DR.kind, DR.tonics[DR.kind]);
const dList = (): string[] => drillKeys(DR.kind, DR.order, dQuals(), DR.tonics[DR.kind]);
const dId = (k: string) => drillItem(DR.kind, k, DR.dir).id;
const dDone = (k: string) => !!DR.done[dId(k)];
const dNum = (it: any) => ['', 'one', 'two', 'three', 'four', 'five'][it.offs.length] || it.offs.length;
const dSmart = () => DR.order === 'smart';
const dRec = (k: string) => DR.stats[dId(k)];
const dPct = (k: string) => Math.round(100 * drillMastery(dRec(k), Date.now()));
const dSig = () => DR.kind + '|' + DR.dir + '|' + dQuals().join(',') + '|' + (dTonics() || []).join(',');
function focusBegin(keys: string[], note: string) {
  DR.focus = focusStart(keys, 4, 8); DR.focus.sig = dSig(); DR.focus.from = {};
  keys.forEach(k => { DR.focus.from[k] = dPct(k); });
  DR.fnote = note;
}
function focusEnd(done: boolean) {
  const f = DR.focus; DR.focus = null; DR.cool = 8;
  DR.fnote = done && f ? 'Focus session done: ' + f.keys.map((k: string) => drillItem(DR.kind, k, DR.dir).short + ' ' + f.from[k] + '% → ' + dPct(k) + '%').join(', ') + '.' : '';
}
function dPickNext() {
  const list = dList();
  if (DR.focus && DR.focus.sig !== dSig()) DR.focus = null;
  if (!DR.focus && dSmart() && DR.cool <= 0) {
    const p = drillProblems(list, dRec, Date.now());
    if (p.length >= 3) focusBegin(p.slice(0, 3), 'Problem spots found: focus session started.');
  }
  if (DR.focus) { const k = focusNext(DR.focus, DR.cur); if (k != null) return k; focusEnd(true); }
  return dSmart() ? drillPick(list, DR.cur, dRec, Date.now(), DR.recent, null, (k: string) => drillEase(drillItem(DR.kind, k, DR.dir))) : drillNext(list, DR.cur, dDone, DR.order === 'shuf');
}
const dBase = (t: number) => t <= 5 ? 60 + t : 48 + t;            /* where the picture shows it; you can play it anywhere */
const dRange = () => DRILLS[DR.kind].range || [DLO, DHI];
function dFold(m: number) { const lo = dRange()[0], hi = dRange()[1]; if ((m >= lo && m <= hi) || DRILLS[DR.kind].exact) return m; let x = m; while (x < lo) x += 12; while (x > hi) x -= 12; return x; }   /* a shell is asked for at exact keys, so nothing is folded */
const dNotes = (it: any) => it.notes || it.notes0 || it.offs.map((o: number) => dBase(it.tonic) + o);
/* the part being asked for right now: the current chord of a progression, the current bar of a pattern, otherwise the whole item */
function dCur() {
  const it = DR.item, st = DR.st || {};
  if (it.seq) return it.seq[Math.min(st.j || 0, it.seq.length - 1)];
  if (it.phrase) { const i = Math.min(st.i || 0, it.notes.length - 1); return { notes: [it.notes[i]], hands: [it.hands[i]] }; }
  if (it.time) { const b = Math.floor(it.beats[Math.min(st.i || 0, it.offs.length - 1)] / 4), ln = it.lhNotes.slice(b * it.per, (b + 1) * it.per), cp = it.comp ? it.comp[b] : [], h = it.hand || 'lh'; return { notes: ln.concat(cp), hands: ln.map(() => h).concat(cp.map(() => h === 'lh' ? 'rh' : 'lh')), bar: b }; }
  return it;
}
const dBeatMs = () => 60000 / DR.bpm;
/* the click for a pattern in time: from the first note, through to the end of the last bar */
function drillClicks(t0: number) {
  const a = audio(); if (!a || !DR.item || !(DR.item.time || DR.item.pulse && DR.pulse)) return;
  drillClicksStop();
  const q = dBeatMs() / 1000, at = a.currentTime + (t0 - now()) / 1000, n = DR.item.time ? Math.ceil(DR.item.beats[DR.item.beats.length - 1]) + 1 : (DR.item.seq.length - 1) * DR.pulse + 1;
  for (let k = 1; k < n; k++) { const t = at + k * q; if (t > a.currentTime) mtClick(a, t, k % 4 === 0); }
}
function drillClicksStop() { const ac = getAc(); if (ac) mtCancel(ac); }
function drillQuiet() { drillClicksStop(); clearTimeout(DR.earT); DR.go = null; clearTimeout(DR.wait); DR.wait = null; clearTimeout(DR.settle); DR.settle = null; V.d.count = null; DR.hear.forEach(clearTimeout); DR.hear = []; }
function drillMsg(t: string, cls?: string) { V.d.msg = { t, cls: cls || '' }; emit(); }
function drillSet(k: any, last?: string) {
  drillQuiet();
  if (last) V.d.count = last;   /* what just happened stays on show while the next item listens */
  const list = dList();
  const was = DR.cur;
  DR.cur = list.includes(String(k)) ? String(k) : list[0];
  if (DR.focus && (DR.focus.sig !== dSig() || !DR.focus.keys.every((x: string) => list.includes(x)))) DR.focus = null;
  if (was !== DR.cur && !DR.focus && DR.cool > 0) DR.cool--;
  if (was !== DR.cur) { DR.recent = DR.recent.filter((x: string) => x !== was).concat(was).slice(-2); }
  DR.t0 = now(); DR.pslips = 0; DR.scored = false;
  DR.item = drillItem(DR.kind, DR.cur, DR.dir); DR.st = drillStart(); DR.rearm = false;
  if (DR.item.read && DR.plen > 1) {   /* a phrase starting on the picked note; Start over keeps the same one */
    const p = DR.phr, keep = DR.keep && p && p.kind === DR.kind && p.key === DR.cur && p.notes.length === DR.plen && p.sig === dSig();
    DR.item = keep ? p : Object.assign(readPhrase(DR.kind, list, DR.cur, DR.plen, dRec, Date.now()), { sig: dSig() }); DR.phr = DR.item;
  }
  DR.keep = false;
  DR.latch.forEach((m: number) => DR.held.delete(m)); DR.latch.clear();
  drillSave(); drillRender();
  const it = DR.item, d = DRILLS[DR.kind];
  drillMsg(it.set ? 'Listening. Press every black key that belongs to ' + it.label + ', in any order or all at once.'
    : it.listen ? it.listen + (DR.pulse ? ' It starts the click at ' + DR.bpm + ' BPM, ' + DR.pulse + ' beat' + (DR.pulse > 1 ? 's' : '') + ' a chord.' : '')
    : it.seq && it.exact ? 'Listening. Play the three shells in turn, each at its own keys. Start with ' + it.seq[0].short + ': ' + it.seq[0].lay + '.'
    : it.seq ? 'Listening. Play the chords one after another, ' + it.seq.map((x: any) => x.rn).join(', ') + '. Each counts once all its notes are down; hold the notes two chords share.'
    : it.ear ? 'Listening. Play back a chord of the same kind, on any root.'
    : it.time ? 'Listening. Your first note, ' + it.names[0] + ', starts the click at ' + DR.bpm + ' BPM. Keep going one note a beat' + (it.per < 4 ? ' (this one is syncopated)' : '') + '.'
    : it.shape ? 'Listening. Play ' + it.label + ', close together, with ' + it.names[0] + ' at the bottom.'
    : d.variants === ROOTLESS ? 'Listening. Hold the four notes in the left hand, ' + nameOct(it.names[0], it.notes[0]) + ' at the bottom.'
    : it.shell ? 'Listening. Hold the three notes of the ' + it.label + ' shell together, each in its own place. The root goes in the left hand, ' + nameOct(it.names[0], it.notes[0]) + '.'
    : it.hide ? 'Listening. Play the ' + it.label.replace(' in ', ' chord in ') + '. Any octave, any inversion.'
    : it.chord ? 'Listening. Hold all ' + dNum(it) + ' notes of ' + it.label + ' together. Any octave, any inversion.'
    : it.phrase ? 'Listening. Play the notes left to right, each at its own key, without stopping to look down.'
    : it.read ? 'Listening. Play the note on the staff at its own key: the octave counts.' : 'Listening. Start on ' + it.names[0] + ', any octave.');
  if (it.ear) DR.earT = setTimeout(drillHear, 350);
}
/* the reading drills' staff: one note, or a phrase with the notes played so far in colour and the one being read marked */
function drillStaff() {
  const it = DR.item;
  if (!it || !it.read) { V.d.staff = null; return; }
  const st = DR.st || {}, i = st.done ? it.notes.length : st.i || 0, ps = it.parts || [it];
  V.d.staff = readStaff({ clef: it.clef, fifths: it.fifths, notes: ps.map((x: any, j: number) => ({ d: x.d, midi: x.midi, c: j < i ? 'rh' : j === i && it.phrase ? 'mel' : 'ink' })) }, Dimensions.get('window').width < 560);
}
function drillSlots() {
  const it = DR.item, st = DR.st; let out: any[];
  if (it.read) out = [];   /* the staff is the question; a box with the name would give it away */
  else if (it.set) {   /* no empty boxes here: how many there are is part of what is being remembered */
    out = it.names.map((nm: string, i: number) => st.have[i] || st.done || DR.show ? { t: nm, ok: !!(st.have[i] || st.done) } : null).filter(Boolean);
  } else if (it.seq) {
    const j = st.j || 0;
    out = it.seq.map((x: any, i: number) => { const ok = st.done || i < j, cur = !st.done && i === j;
      return { t: x.rn, small: (ok || DR.show) && x.short !== x.rn ? x.short : null, ok, cur }; });
  } else if (it.ear) {
    out = it.names.map((nm: string) => ({ t: st.done || DR.show ? nm : '?', ok: !!st.done }));
  } else {
    out = [];
    const page = it.comp ? Math.floor(Math.min(st.i, it.names.length - 1) / (it.per * 4)) : 0;   /* a line over the circle is long: four bars at a time, so the keys stay in view */
    it.names.forEach((nm: string, i: number) => {
      if (it.comp && Math.floor(i / (it.per * 4)) !== page) return;
      const ok = it.chord ? !!st.have[i] || st.done : i < st.i, cur = !it.chord && i === st.i && !st.done, miss = st.miss[i];
      const brk = it.turn && i === it.turn || it.time && !it.comp && i && i % it.per === 0;
      if (brk) out.push({ turn: true });
      if (it.time && i % it.per === 0) out.push({ bar: it.bars[i / it.per] });
      out.push({ t: ok || DR.show ? nm : i === 0 && !it.hide ? nm : '·', ok: !!ok, cur, miss: !!miss });
    });
  }
  V.d.slots = out; emit();
}
function drillRender() {
  const it = DR.item, d = DRILLS[DR.kind], list = dList(), n = list.filter(dDone).length, q = dQuals(), o = V.d;
  o.ask = it.ask ? it.ask : it.phrase ? 'Play these notes in order, each at its own key' : it.read ? 'Play this note at its own key' : it.set ? 'Press the black keys in this scale, in any order' : it.seq && it.exact ? 'Play these three shells in a row, each at its own keys' : it.seq ? 'Play these chords in order, any octave and any inversion' : it.ear ? 'Listen, then play a chord of the same kind' : it.time ? 'Play this left-hand pattern over I–V–vi–IV, in time' : it.shape ? 'Play this inversion, notes close together' : d.variants === ROOTLESS ? 'Play this rootless voicing in the left hand' : it.hide ? 'Play this chord of the key' : it.shell ? 'Play the shell of this chord: root and one note in the left hand, one note in the right' : it.chord ? 'Play this chord, all ' + dNum(it) + ' notes together' : 'Play this ' + it.noun + (DR.dir === 'updown' ? ', up and back down' : ', going up');
  o.name = it.ear && !(DR.st && DR.st.done) && !DR.show ? 'Which chord is this?' : it.read && !(DR.st && DR.st.done) && !DR.show ? '' : it.label;
  drillStaff();
  const t = Date.now(), lv = (k: string) => drillLevel(dRec(k), t);
  o.prog = dSmart() ? list.filter(k => lv(k) === 'master').length + ' of ' + list.length + ' mastered' : n + ' of ' + list.length + ' clean';
  o.resetHidden = dSmart();
  o.dirHidden = !!(d.variants || d.set); o.plenHidden = !d.read; o.qualHidden = !d.variants; o.tempoHidden = !(d.time || d.pulse && DR.pulse); o.pulseHidden = !d.pulse;
  o.qualText = d.read ? 'Notes to drill' : d.seq && !d.exact ? 'Progressions to drill' : d.time ? 'Patterns to drill' : d.degree ? 'Chords to drill' : d.exact && d.seq ? 'Hand positions' : 'Chords to drill';
  const tk = dTonics();
  o.tonicsHidden = !d.pickKeys; o.tonicsText = tk ? tk.map((t: number) => MAJ_TONIC[t]).join(', ') : 'All keys';
  o.tonics = d.pickKeys ? [{ k: 'all', label: 'All keys', on: !tk }].concat(DRILL_ORDERS.fifths.map((t: number) => ({ k: String(t), label: MAJ_TONIC[t], on: !!(tk && tk.includes(t)) }))) : [];
  o.quals = d.variants ? Object.keys(d.variants).map(k => ({ k, label: d.variants[k].name, on: q.includes(k) })) : [];
  o.show = DR.show ? 'Hide the notes' : 'Show the notes'; o.showOn = !!DR.show;
  const c = dCur(), ns = dNotes(c), hs = c.hands, v = { T: null, lh: DR.show && (hs || it.time) ? ns.filter((_: any, i: number) => !hs || hs[i] === 'lh') : [], rh: DR.show && (hs || !it.time) ? ns.filter((_: any, i: number) => !hs || hs[i] === 'rh') : [] };
  o.kb = { xml: tKbSvg(v, dRange()[0], dRange()[1], true, false), lo: dRange()[0], hi: dRange()[1] };
  const dots = new Set<number>(); DR.held.forEach((m: number) => dots.add(dFold(m))); dDots.set(dots);
  o.fing = null;
  if (DR.show && (it.fing || it.tip)) {
    if (it.tip) o.fing = [{ t: it.tip }];
    else o.fing = it.chord ? [{ t: 'Fingers in root position, 1 is the thumb. Right hand ' }, { m: it.fing[0].split('').join(' ') }, { t: ' · left hand ' }, { m: it.fing[1].split('').join(' ') }, { t: '.' }]
      : [{ t: 'Fingers going up, 1 is the thumb. Right hand ' }, { m: it.fing[0].split('').join(' ') }, { t: ' · left hand ' }, { m: it.fing[1].split('').join(' ') }, { t: '. Coming down is the same in reverse.' }];
  }
  o.keys = list.map(k => { const x = drillItem(DR.kind, k, DR.dir), dn = !dSmart() && dDone(k), pc = dPct(k); return { k, lv: lv(k), done: dn, cur: k === DR.cur && !d.read, short: x.short + (dn ? ' ✓' : ''), pc, label: x.label + ', mastery ' + pc + '%' + (dn ? ', done' : '') }; });
  drillBoard();
  drillRef(!!(it.set || it.shell || it.hide));
  o.help = d.help ? d.help : it.set ? 'Press each black key that belongs to the scale, in any octave. Order does not matter, and pressing them all at once works too. A black key that is not in the scale is a slip; white keys are ignored. Find them all with no slips and the next scale comes up as soon as you let go. With slips you stay on it and go again. C major is left out because it has none. The answers for every scale are further down the page.' : it.shell ? 'A shell keeps only the notes that define the chord: the root, the 3rd and the 7th (or the 6th). Where they go depends on the root. Roots G up to C sit low, from the G an octave and a half below middle C up to the C below middle C: left hand little finger on the root and thumb on the 7th, right hand thumb on the 3rd. Roots C sharp up to F sharp sit just above that: left hand index finger on the root and thumb on the 3rd, right hand thumb on the 7th. Either way the right thumb lands between the B flat below middle C and the E above it, where it sounds clearest. Here each note has one right key, so the right note in the wrong octave is a slip. Hold all three together; a clean pass moves to the next chord as soon as you let go. With slips you stay on it and play it again until it is clean. Show the notes puts the left hand and right hand on the picture. Every shell is drawn out further down the page.' : it.chord ? 'Hold the ' + dNum(it) + ' notes down together, in any octave and any inversion, with one hand or two. A note that does not belong is counted as a slip; lift it and the chord still completes. On the picture, tapped keys stay down until you tap them again, so one finger is enough. A clean pass moves straight to the next chord as soon as you let go of the keys. If you finish with slips you stay on it and play it again until it is clean. Next skips ahead.'
    : 'Start on the first note in any octave. One hand or both hands in octaves is fine. A wrong note is counted and the drill waits for the right one; going back to the first note starts the attempt again. A clean pass moves straight to the next one as soon as you let go of the keys, so your hands can stay on the piano. If you finish with slips you stay on it and play it again until it is clean. Next skips ahead.';
  drillSlots();
}
function drillDone(r: any) {
  const it = DR.item, slipsText = (n: number) => n + ' slip' + (n > 1 ? 's' : '');
  let how = it.set || it.shape || it.read ? '' : it.seq ? '' : it.ear ? '. You played it on ' + (r.root != null ? pcName(r.root, { flats: it.names.some((x: string) => x.includes('♭')) }) : 'another root') : it.time ? ', in time' : it.exact ? ', ' + it.lay : it.chord ? ', ' + INVERSIONS[r.inv] : ', every note in order';
  if (it.kind === 'progs' && DR.st.played) { const k = drillKept(it, DR.st.played); if (k.could) how += '. You kept ' + k.kept + ' of ' + k.could + ' shared notes on the same key'; }
  if (DRILLS[it.kind].timed) how += ' in ' + ((now() - DR.t0) / 1000).toFixed(1) + ' s';
  let note = '';
  if (!DR.scored) {     /* the first go since it came up is the one that counts towards mastery */
    DR.scored = true;
    const t = Date.now(), before = dPct(DR.cur), secs = (now() - DR.t0) / 1000;
    const pace = drillPace(dList().filter(k => k !== DR.cur).map(dRec));
    if (it.phrase) {   /* each note is scored by itself, with its own slips and an even share of the time */
      const ks: string[] = [...new Set<string>(it.keys)], avg = () => Math.round(ks.reduce((a, k) => a + dPct(k), 0) / ks.length), was = avg(), miss = DR.st.miss || {};
      it.keys.forEach((k: string, j: number) => { const id = dId(k); DR.stats[id] = drillLearn(DR.stats[id], miss[j] || 0, secs / it.keys.length, pace, t); });
      const slipped = it.names.filter((_: any, j: number) => miss[j]);
      note = (slipped.length ? ' Slips on ' + [...new Set(slipped)].join(', ') + '.' : '') + ' Mastery ' + was + '% → ' + avg() + '%.';
    } else {
      DR.stats[it.id] = drillLearn(DR.stats[it.id], Math.max(DR.pslips, r.slips || 0), secs, it.time || it.pulse && DR.pulse ? 0 : pace, t);   /* with a click the tempo is picked, so a slow one costs nothing */
      note = ' Mastery ' + before + '% → ' + dPct(DR.cur) + '%.';
    }
    if (DR.focus && DR.focus.keys.includes(DR.cur)) DR.focus.fail[DR.cur] = Math.max(DR.pslips, r.slips || 0) > 0;
    drillSave();
  }
  if (r.clean) {
    DR.done[it.id] = 1; drillSave();
    const list = dList(), all = !dSmart() && list.every(dDone);
    drillRender();
    drillCount((it.set ? 'Correct. ' + it.label + ' has ' + it.names.join(', ') + '.' : 'Correct. That was ' + (it.said || it.label) + how + '.') + note + (all ? ' That is all ' + list.length + '.' : ''), 'good');
    return;
  }
  drillBoard();
  /* finished, but not clean: stay here until it is. The next attempt starts from nothing. */
  drillSlots(); DR.rearm = true;
  DR.latch.forEach((m: number) => { DR.held.delete(m); drillDot(m, false); }); DR.latch.clear();
  if (it.read) { drillMsg('After ' + slipsText(r.slips) + '. Play ' + (it.phrase ? 'them' : 'it') + ' again clean.' + note, 'bad'); return; }
  drillMsg((it.set ? 'You found them all, with ' : it.seq || it.ear || it.shape || it.read ? 'That is ' + (it.said || it.label) + how + ', after ' : it.chord ? 'That is ' + (it.said || it.label) + how + ', after ' : 'You got through ' + it.label + ' with ') + slipsText(r.slips) + '. ' + (it.set ? 'Press them again with no wrong keys to move on.' : it.time ? 'Let go, and play it again from the first note, clean and in time, to move on.' : it.chord ? 'Let go and play it again clean to move on.' : 'Play it again clean to move on.') + note, 'bad');
}
/* chords by number: a row per key round the circle, a column per chosen numeral. cur: the key to mark */
function numTable(q: string[], cur: number | null) {
  const v = DRILLS.numbers.variants;
  return { heads: q.map(k => v[k].name), rows: DRILL_ORDERS.fifths.map((t: number) => ({ key: MAJ_TONIC[t], on: t === cur, cells: q.map(k => keyChord(t, v[k].d, 3).short) })) };
}
/* the answer sheet: it is pushed below the first screenful so it cannot be read while being tested */
function drillRef(on: boolean) {
  if (!on) { V.d.ref = null; return; }
  const d = DRILLS[DR.kind], shell = !!d.shell;
  if (d.degree) {   /* chords by number: each chosen numeral with its chord, in every key round the circle */
    V.d.ref = { kind: 'num', title: 'The chosen numbers in every key', text: 'Each number you picked and the chord it is, round the circle of fifths. The key you are on is marked. Scroll back up to be tested on them.', table: numTable(dQuals(), DR.item ? DR.item.tonic : null) };
    return;
  }
  const title = shell ? 'Every shell voicing' : 'Black keys in every major scale';
  const text = shell ? 'The answers, in the two hand shapes. Left hand notes are in one colour, the right hand note in the other. Scroll back up to be tested on them.' : 'The answers, round the circle of fifths. Scroll back up to be tested on them.';
  if (shell) {
    const q = dQuals(), fig = (t: number) => q.map((k: string) => {
      const x = drillItem(DR.kind, t + ':' + k, DR.dir), lh = x.notes.filter((_: any, i: number) => x.hands[i] === 'lh'), rh = x.notes.filter((_: any, i: number) => x.hands[i] === 'rh'), nm = (h: string) => x.names.filter((_: any, i: number) => x.hands[i] === h).join(' ');
      return { xml: tKbSvg({ T: null, lh, rh }, 41, 65, true, false, undefined, true), ratio: 150 / 62, b: x.short, cap: 'LH ' + nm('lh') + ' · RH ' + nm('rh') };
    });
    V.d.ref = { kind: 'figs', wide: true, title, text, groups: [
      { b: 'Roots G to C', small: 'Left hand little finger on the root, thumb on the 7th or 6th. Right hand thumb on the 3rd.', figs: [].concat(...[7, 8, 9, 10, 11, 0].map(fig) as any) },
      { b: 'Roots C♯ to F♯', small: 'Left hand index finger on the root, thumb on the 3rd. Right hand thumb on the 7th or 6th.', figs: [].concat(...[1, 2, 3, 4, 5, 6].map(fig) as any) }] };
  } else {
    V.d.ref = { kind: 'figs', wide: false, title, text, groups: [{ figs: DRILL_ORDERS.fifths.map((t: number) => {
      const x = drillItem(DR.kind, String(t), DR.dir), pcs = x.offs.map((o: number) => mod(t + o, 12));
      return { xml: blackKeysSvg(pcs), ratio: 70 / 41, b: x.label, cap: x.names.length ? x.names.join(' ') : 'none' };
    }) }] };
  }
}
/* the scoreboard: weakest first, so the top of the list is what to work on */
function drillBoard() {
  const list = dList(), t = Date.now(), rows = list.map(k => ({ k, r: dRec(k), e: drillMastery(dRec(k), t), lv: drillLevel(dRec(k), t), x: drillItem(DR.kind, k, DR.dir) }));
  const by = (l: string) => rows.filter(o => o.lv === l).sort((a, b) => a.e - b.e), cnt = (l: string) => rows.filter(o => o.lv === l).length;
  const row = (o: any) => ({ k: o.k, lv: o.lv, label: o.x.label, pct: Math.round(o.e * 100), small: o.r.n + ' ' + (o.r.n === 1 ? 'go' : 'goes') + ' · ' + Math.round(100 * o.r.c / o.r.n) + '% clean first time' + (o.r.t ? ' · usually ' + o.r.t.toFixed(1) + ' s' : '') });
  const sec = (l: string, title: string) => { const a = by(l); return a.length ? [{ title, rows: a.map(row) }] : []; };
  const f = DR.focus;
  V.d.board = {
    sum: cnt('master') + ' mastered · ' + cnt('learn') + ' learning · ' + cnt('work') + ' need work · ' + cnt('new') + ' not tried yet',
    secs: [...sec('work', 'Needs work'), ...sec('learn', 'Learning'), ...sec('master', 'Mastered')],
    focus: f ? 'Focus session · round ' + Math.max(1, f.round) + ' of ' + Math.max(f.rounds, f.round) + ' · ' + f.keys.map((k: string) => drillItem(DR.kind, k, DR.dir).short).join(', ') : null,
    focusDisabled: !!f || drillWeakest(dList(), dRec, Date.now()).length < 2,
  };
  emit();
}
function drillDot(m: number, on: boolean) { const s = new Set(dDots.get()), k = dFold(m); if (on) s.add(k); else s.delete(k); dDots.set(s); }
function drillNote(midi: number, on: boolean) {
  if (on) DR.held.add(midi); else DR.held.delete(midi);
  drillDot(midi, on);
  if (!DR.item) return;
  if (DR.go) { if (!on) drillAdvance(); return; }
  const it = DR.item, flat = { flats: it.names.some((x: string) => x.includes('♭')) };
  const slipsText = (n: number) => n + ' slip' + (n > 1 ? 's' : '');
  let r: any;
  if (DR.rearm) {
    if (!on || (it.chord && DR.held.size > 1)) return;   /* a chord retry starts once every key has come up */
    DR.rearm = false; DR.st = drillStart();
  }
  if (it.set) {
    if (!on) return;
    r = drillSetFeed(it, DR.st, midi); if (r.type === 'slip') DR.pslips++;
    if (r.type === 'ignore') return;
    if (r.type === 'slip') drillMsg(pcName(r.pc, makeKey(it.tonic, 'major')) + ' is not in ' + it.label + '.', 'bad');
    else drillMsg('Yes, ' + it.names[r.i] + '.' + (DR.st.slips ? ' ' + slipsText(DR.st.slips) + ' so far.' : ''));
    if (r.type === 'full' && !DR.settle) DR.settle = setTimeout(() => {
      DR.settle = null; DR.st.done = true;
      drillDone({ type: 'done', clean: !DR.st.slips, slips: DR.st.slips });
    }, 250);
    drillSlots(); return;
  }
  if (it.chord) {
    const feed = it.pulse ? (a: any, b: any, c: any, m: any) => drillPulseFeed(a, b, c, m, now(), dBeatMs(), DR.pulse) : it.seq ? drillSeqFeed : it.ear ? drillEarFeed : it.shape ? drillShapeFeed : it.exact ? drillShellFeed : drillChordFeed;
    r = feed(it, DR.st, Array.from(DR.held), on ? midi : null); if (r.type === 'slip' || r.type === 'wrong' || r.timing) DR.pslips++;
    if (r.start || r.lost) drillClicks(DR.st.t0);
    if (r.type === 'done' && it.pulse) drillClicksStop();
    const c = it.seq ? it.seq[r.type === 'step' ? r.j - 1 : Math.min(DR.st.j || 0, it.seq.length - 1)] : it, cf = { flats: c.names.some((x: string) => x.includes('♭')) }, n = (c.notes || c.offs).length;
    if (r.type === 'ignore') { if (!DR.st.done) drillSlots(); return; }
    if (r.type === 'step') { const nx = it.seq[r.j]; drillRender(); drillMsg((r.lost ? 'Lost the beat; the click has started again from ' + c.short + '.' : r.timing ? c.short + ' was a little ' + r.timing + '.' : 'Yes, ' + c.short + '.') + ' Now ' + nx.rn + ((DR.show || it.exact) && nx.short !== nx.rn ? ', ' + nx.short : '') + '.', r.timing ? 'bad' : ''); return; }
    if (r.type === 'ok') drillMsg(it.ear ? r.n + ' note' + (r.n > 1 ? 's' : '') + ' down.' : r.n + ' of ' + n + ' down' + (it.seq ? ' for ' + c.rn : '') + '. Keep holding.');
    else if (r.type === 'slip' && r.octave) drillMsg('Right note, wrong octave. The ' + c.roles[r.i] + ' goes ' + (r.up ? 'higher' : 'lower') + ', on ' + nameOct(c.names[r.i], c.notes[r.i]) + ' in the ' + (c.hands[r.i] === 'lh' ? 'left' : 'right') + ' hand. Lift it.', 'bad');
    else if (r.type === 'slip') drillMsg(pcName(r.pc, cf) + ' is not in ' + (it.seq ? c.rn + ((DR.show || it.exact) && c.short !== c.rn ? ', ' + c.short : '') : it.shell ? 'the ' + it.label + ' shell' : it.inWhat || it.label) + '. Lift it.', 'bad');
    else if (r.type === 'hold') drillMsg(it.seq ? 'Now let go of what is not in ' + c.rn + '.' : 'Lift the note that does not belong.', it.seq ? '' : 'bad');
    else if (r.type === 'wrong' && it.ear) drillMsg((r.too ? 'Too many notes for this one.' : r.is ? 'That is a ' + EAR[r.is.q].word + ' chord.' : 'That is not one of the chords in this drill.') + ' Hear it again and try once more.', 'bad');
    else if (r.type === 'wrong') drillMsg(r.spread ? 'Right bottom note, but keep the three notes close together, inside an octave.' : 'That is the ' + (INVERSIONS[r.inv] || 'wrong shape') + '. This asks for ' + INVERSIONS[it.inv] + ', with ' + it.names[0] + ' at the bottom.', 'bad');
  } else if (it.read) {
    if (!on) return;
    r = drillReadFeed(it, DR.st, midi); if (r.type === 'slip') DR.pslips++;
    if (r.type === 'ignore') return;
    const was = r.type === 'slip' ? nameOct(pcName(r.midi, { flats: it.acc < 0 || it.fifths < 0 }), r.midi) : '', which = it.phrase ? 'note ' + (r.i + 1) + ' of ' + it.notes.length : 'this one';
    drillStaff();
    if (r.type === 'slip') drillMsg(r.octave ? 'Right note, wrong octave: that was ' + was + '. ' + (it.phrase ? 'Note ' + (r.i + 1) + ' is ' : 'This one is ') + (r.up ? 'higher' : 'lower') + '.' : 'That was ' + was + '. Read ' + which + ' again.', 'bad');
    else if (r.type === 'ok') drillMsg(DR.st.slips ? 'Keep going. ' + slipsText(DR.st.slips) + ' so far.' : 'Good. Keep going.');
  } else if (it.time) {
    if (!on) return;
    r = drillTimeFeed(it, DR.st, midi, now(), dBeatMs()); if (r.type === 'slip') DR.pslips++;
    if (r.type === 'ignore') return;
    if (r.type === 'start' || r.lost) drillClicks(DR.st.t0);
    if (r.timing && r.type !== 'done') DR.pslips++;
    const bar = (k: number) => it.bars[Math.floor(it.beats[k] / 4)];
    if (r.type === 'slip') drillMsg('That was ' + pcName(r.pc, { flats: it.names.some((x: string) => x.includes('♭')) }) + '. Next is ' + it.names[r.i] + ', on ' + bar(r.i) + '.', 'bad');
    else if (r.lost) drillMsg('Lost the beat. The click has started again from that note.', 'bad');
    else if (r.timing) drillMsg('A little ' + r.timing + '. Keep going.', 'bad');
    else if (r.type !== 'done') drillMsg(DR.st.slips ? 'Keep going. ' + slipsText(DR.st.slips) + ' so far.' : 'Good. Keep going.');
    if (r.type === 'done') { drillClicksStop(); if (r.timing) DR.pslips++; }
  } else {
    if (!on) return;
    r = drillFeed(it, DR.st, midi); if (r.type === 'slip') DR.pslips++;
    if (r.type === 'ignore') return;
    if (r.type === 'ok') drillMsg(DR.st.slips ? 'Keep going. ' + slipsText(DR.st.slips) + ' so far.' : 'Good. Keep going.');
    else if (r.type === 'restart') drillMsg('Back on ' + it.names[0] + '. Fresh attempt.');
    else if (r.type === 'slip') drillMsg('That was ' + pcName(r.pc, flat) + '. The ' + ORDINALS[it.deg[r.i]] + ' note' + (it.turn && r.i >= it.turn ? ' on the way down' : '') + ' is ' + it.names[r.i] + '.', 'bad');
  }
  if (r.type === 'done') { drillDone(r); return; }
  drillSlots();
}
function drillCount(text: string, cls: string) {
  DR.latch.forEach((m: number) => { DR.held.delete(m); drillDot(m, false); }); DR.latch.clear();
  DR.go = { text };
  drillMsg(text + (DR.held.size ? ' Let go of the keys to move on.' : ''), cls);
  drillAdvance();
}
/* no waiting between items: the next one is up the moment every key has come back up, so nothing still held can count towards it */
function drillAdvance() {
  if (!DR.go || DR.held.size) return;
  const g = DR.go; DR.go = null; DR.fnote = '';
  const next = dPickNext(), note = DR.fnote;
  drillSet(next, '✓ ' + g.text + (note ? ' ' + note : ''));
}
function drillHear() {
  audio(); DR.hear.forEach(clearTimeout); DR.hear = [];
  const it = DR.item;
  if (it.seq || it.time) {   /* a progression a chord at a time, a pattern at the drill's tempo */
    const q = it.time ? dBeatMs() : 1100, ev = it.time ? it.lhNotes.map((m: number, i: number) => [[m], it.beats[i] * q]).concat((it.comp || []).map((ms: number[], b: number) => [ms, b * 4 * q, 3.6])) : it.seq.map((x: any, j: number) => [dNotes(x), j * q]);
    ev.forEach(([ms, at, len]: any) => ms.forEach((m: number, i: number) => {
      tone(m, (at + i * 18) / 1000, it.time ? q / 1000 * (len || .9) : 1, len ? .4 : .6);
      DR.hear.push(setTimeout(() => drillDot(m, true), at), setTimeout(() => drillDot(m, DR.held.has(m)), at + (it.time ? q * (len || .8) : q * .9)));
    }));
    return;
  }
  const ns = it.ear ? it.offs.map((o: number) => dBase(it.tonic) + o) : dNotes(it);
  ns.forEach((m: number, i: number) => {
    const at = it.chord ? i * 18 : i * 300, len = it.chord ? 1200 : 260;
    tone(m, at / 1000, it.chord ? 1.8 : .55, .6);
    if (!it.ear || DR.show || DR.st.done) DR.hear.push(setTimeout(() => drillDot(m, true), at), setTimeout(() => drillDot(m, DR.held.has(m)), at + len));
  });
}
export function drillOpen(on: boolean) {
  stopAll(); teachStop(); drillQuiet();
  if (on && TM.open) teachOpen(false);
  if (on && FL.open) { FL.open = false; flashQuiet(); }
  DR.open = on; DR.held.clear(); DR.latch.clear();
  V.view = on ? 'drill' : 'main'; V.top++;
  if (on) drillSet(DR.cur); else again();
  emit();
}
let dArmed: any = null;
export const drill = {
  kinds: () => { const order = DRILL_LEARN.filter((k: string) => DRILLS[k]).concat(Object.keys(DRILLS).filter(k => !DRILL_LEARN.includes(k))); return order.map((k: string, i: number) => ({ value: k, label: (i + 1) + '. ' + DRILLS[k].name })); },
  kind(v: string) { const t = String(DR.item ? DR.item.tonic : 0); DR.kind = v; drillSet(dList().find(x => x.split(':')[0] === t)); },
  order(v: string) { DR.order = v; drillSave(); drillRender(); },
  dir(v: string) { DR.dir = v; drillSet(DR.cur); },
  pulse(v: number) { DR.pulse = v; drillSave(); drillSet(DR.cur); },
  tempo(v: number) { DR.bpm = v; drillSave(); drillSet(DR.cur); },
  qual(k: string) {
    const q = dQuals(), next = q.includes(k) ? q.filter((x: string) => x !== k) : q.concat(k);
    if (!next.length) return;                 /* always at least one kind of chord */
    DR.quals[DR.kind] = next; const l = dList(); drillSet(l.includes(DR.cur) ? DR.cur : l.find(x => x.split(':')[0] === String(DR.item.tonic)));
  },
  tonic(k: string) {   /* all keys, or the ones picked: the first tap picks one key, later taps add or remove */
    const tk = dTonics() || [], t = +k;
    DR.tonics[DR.kind] = k === 'all' ? null : tk.includes(t) ? tk.filter(x => x !== t) : tk.concat(t);
    const l = dList(); drillSet(l.includes(DR.cur) ? DR.cur : l.find(x => x.split(':')[0] === String(DR.item.tonic)));
  },
  show() { DR.show = !DR.show; drillSave(); drillRender(); },
  hear: drillHear,
  again: () => { DR.keep = true; drillSet(DR.cur); },
  plen(v: number) { DR.plen = v; drillSave(); drillSet(DR.cur); },
  next: () => drillSet(dPickNext()),
  pick: (k: string) => drillSet(k),
  boardPick(k: string) { drillSet(k); V.top++; emit(); },
  focus() {
    const w = drillWeakest(dList(), dRec, Date.now()).slice(0, 3); if (w.length < 2) return;
    focusBegin(w, ''); drillSet(focusNext(DR.focus, null)); V.top++; emit();
  },
  focusEnd() { focusEnd(false); drillRender(); },
  forget() {   /* two taps, so a stray one cannot wipe the record */
    if (!dArmed) { V.d.forgetArmed = true; dArmed = setTimeout(() => { dArmed = null; V.d.forgetArmed = false; emit(); }, 3000); emit(); return; }
    clearTimeout(dArmed); dArmed = null; V.d.forgetArmed = false;
    dList().forEach(k => { delete DR.stats[dId(k)]; }); drillSave(); drillRender();
  },
  reset() { dList().forEach(k => { delete DR.done[dId(k)]; }); drillSave(); drillRender(); },
  /* the picture of the keys. Chords: a tapped key stays down until it is tapped again */
  keyDown(m: number): boolean {
    audio();
    if (dChord()) {
      if (DR.latch.has(m)) { DR.latch.delete(m); drillNote(m, false); }
      else { DR.latch.add(m); tone(m, 0, 1.4, .7); drillNote(m, true); }
      return false;
    }
    tone(m, 0, 1.4, .7); drillNote(m, true); return true;
  },
  keyUp(m: number) { drillNote(m, false); },
};

/* ---------- flash cards: the drills with no piano. Tap an answer; weak cards come round more often. ---------- */
const FKEY = 'chordVoicer.flash';
export const FL: any = { open: false, deck: 'major', quals: {}, stats: {}, cur: null, card: null, picked: null, sel: new Set(), t0: 0, recent: [], auto: null, hear: [], right: 0, tries: 0 };
function flashRestore() {
  try { const s = JSON.parse(localStorage.getItem(FKEY) || 'null'); if (s) ['deck', 'quals', 'stats'].forEach(k => { if (s[k] != null && typeof s[k] === typeof FL[k]) FL[k] = s[k]; }); } catch (e) {}
  if (!FLASH[FL.deck] && !(String(FL.deck).startsWith('path:') && KEY_PATHS[FL.deck.slice(5)])) FL.deck = 'major';
}
const fPathId = () => FL.deck.startsWith('path:') ? FL.deck.slice(5) : null;
function flashSave() { try { localStorage.setItem(FKEY, JSON.stringify({ deck: FL.deck, quals: FL.quals, stats: FL.stats })); } catch (e) {} }
const fQuals = () => fPathId() ? [] : drillQuals(FL.deck, FL.quals[FL.deck]);
const fList = (): string[] => fPathId() ? [] : flashKeys(FL.deck, fQuals());
const fRec = (k: string) => FL.stats[FL.deck + ':' + k];
function flashQuiet() { clearTimeout(FL.auto); FL.auto = null; FL.hear.forEach(clearTimeout); FL.hear = []; }
/* a key path runs its cards in order, then shows the pattern they add up to */
function flashPathStep() {
  flashQuiet();
  const id = fPathId();
  if (!FL.path || FL.path.deck !== FL.deck || FL.path.end) { const b = KEY_PATHS[id].build(Math.random); FL.path = { deck: FL.deck, cards: b.cards, summary: b.summary, i: 0, right: 0, end: false }; }
  else if (++FL.path.i >= FL.path.cards.length) { FL.path.end = true; FL.card = null; flashSave(); flashRender(); return; }
  FL.card = Object.assign({ id: FL.deck }, FL.path.cards[FL.path.i]); FL.picked = null; FL.sel.clear(); FL.t0 = now();
  flashSave(); flashRender();
}
function flashNext(): void {
  if (fPathId()) return flashPathStep();
  const list = fList(), cur = list.includes(FL.cur) ? FL.cur : null;
  flashShow(drillPick(list, cur, fRec, Date.now(), FL.recent));
}
function flashShow(k: string) {
  flashQuiet();
  if (FL.cur && FL.cur !== k) FL.recent = FL.recent.filter((x: string) => x !== FL.cur).concat(FL.cur).slice(-3);
  FL.cur = k; FL.card = flashCard(FL.deck, k, Math.random, fQuals()); FL.picked = null; FL.sel.clear(); FL.t0 = now();
  flashSave(); flashRender();
  if (FL.card.ear) FL.auto = setTimeout(flashHear, 300);
}
function flashHear() {
  const c = FL.card; if (!c) return;
  audio(); FL.hear.forEach(clearTimeout); FL.hear = [];
  if (c.seq) c.seq.forEach((ch: number[], j: number) => ch.forEach((m, i) => tone(m, j * 1.1 + i * .018, 1, .6)));
  else if (c.arp) c.midi.forEach((m: number, i: number) => tone(m, i * .28, .5, .6));
  else if (c.midi) c.midi.forEach((m: number, i: number) => tone(m, i * .018, 1.8, .6));
}
/* the first answer to a card is the one that counts */
function flashAnswer(i?: number) {
  const c = FL.card; if (!c || FL.picked != null) return;
  let ok;
  if (c.set) { const w = c.set.want; ok = w.length === FL.sel.size && w.every((p: number) => FL.sel.has(p)); FL.picked = -1; }
  else { FL.picked = i; ok = !!c.options[i!].ok; }
  if (fPathId()) {   /* in a path every card waits for Next, so its explanation can be read */
    if (ok) FL.path.right++; FL.ok = ok; flashRender(); return;
  }
  const list = fList(), time = (now() - FL.t0) / 1000;
  FL.stats[FL.deck + ':' + c.key] = drillLearn(fRec(c.key), ok ? 0 : 1, time, drillPace(list.map(fRec)), Date.now());
  FL.tries++; if (ok) FL.right++;
  FL.ok = ok; flashSave(); flashRender();
  if (ok) FL.auto = setTimeout(flashNext, c.ear ? 900 : 1300);   /* right: on to the next one; wrong: stay until Next, so the answer can sink in */
}
function flashPathRender() {
  const P = FL.path, pid = fPathId(), kp = KEY_PATHS[pid], c = FL.card, done = FL.picked != null, n = P.cards.length, o = V.f;
  o.about = kp.about; o.ref = null; o.forgetHidden = true; o.quals = null; o.playHidden = true; o.check = false; o.fset = false;
  o.sum = 'Key paths run in a set order, so each card builds on the one before. Read the explanation after each answer; the pattern is spelled out at the end. They are not scored for mastery.';
  o.tally = FL.tries ? o.tally : '';
  if (P.end) {
    o.prog = n + ' of ' + n; o.ask = 'The pattern'; o.q = kp.name;
    o.opts = [];
    o.msg = { t: P.right + ' of ' + n + ' right first time.', cls: P.right === n ? 'good' : '' };
    o.why = P.summary; o.hearHidden = true; o.next = 'Go again →';
    emit(); return;
  }
  o.prog = 'Card ' + (P.i + 1) + ' of ' + n;
  o.ask = c.ask; o.q = c.q || null;
  o.opts = c.options.map((x: any, i: number) => ({ i, n: i + 1, t: x.t, cls: done ? (x.ok ? 'ok' : i === FL.picked ? 'bad' : 'dim') : '', disabled: done }));
  o.msg = { t: !done ? '' : FL.ok ? '✓ Right' : '✗ Not quite. The answer is marked.', cls: !done ? '' : FL.ok ? 'good' : 'bad' };
  o.why = done ? c.why : null;
  o.hearHidden = !c.midi;
  o.next = done ? (P.i + 1 < n ? 'Next →' : 'See the pattern →') : 'Skip →';
  emit();
}
function flashRender() {
  if (fPathId()) return flashPathRender();
  const ok = FL.ok, c = FL.card, f = FLASH[FL.deck], d = DRILLS[FL.deck], done = FL.picked != null, t = Date.now(), list = fList(), o = V.f;
  o.about = f.about; o.forgetHidden = false;
  o.quals = f.vars ? { text: 'Include', items: Object.keys(d.variants).map(k => ({ k, label: d.variants[k].name, on: fQuals().includes(k) })) } : null;
  const lv = list.map(k => drillLevel(fRec(k), t)), m = lv.filter(x => x === 'master').length;
  o.prog = m + ' of ' + list.length + ' mastered';
  o.sum = list.length + ' cards in this deck: ' + m + ' mastered, ' + lv.filter(x => x === 'learn').length + ' learning, ' + lv.filter(x => x === 'work').length + ' need work, ' + lv.filter(x => x === 'new').length + ' not seen yet.';
  o.ask = c.ask; o.q = c.q || null;
  o.playHidden = !c.ear;
  o.fset = !!c.set; o.check = !!c.set && !done;
  if (c.set) {
    o.opts = c.set.choices.map((b: any, i: number) => {
      const on = FL.sel.has(b.pc), want = c.set.want.includes(b.pc), cls = done ? (want && on ? 'ok' : on ? 'bad' : want ? 'missed' : 'dim') : '';
      return { pc: b.pc, n: i + 1, t: b.t, cls, pressed: !done && on, disabled: done };
    });
  } else {
    o.opts = c.options.map((x: any, i: number) => ({ i, n: i + 1, t: x.t, cls: done ? (x.ok ? 'ok' : i === FL.picked ? 'bad' : 'dim') : '', disabled: done }));
  }
  o.msg = { t: !done ? '' : ok ? '✓ Right' : '✗ Not quite. The answer is marked.', cls: !done ? '' : ok ? 'good' : 'bad' };
  o.why = done ? c.why : null;
  o.hearHidden = !c.midi && !c.seq || (c.ear && !done);
  o.next = done ? 'Next →' : 'Skip →';
  /* below the fold, so it does not give the card away at a glance */
  o.ref = FL.deck === 'numbers' ? numTable(fQuals(), done ? c.key.split(':').map(Number)[0] : null) : null;
  o.tally = FL.tries ? 'This sitting: ' + FL.right + ' of ' + FL.tries + ' right first time.' : '';
  emit();
}
export function flashOpen(on: boolean) {
  stopAll(); teachStop(); drillQuiet(); flashQuiet();
  if (on && TM.open) teachOpen(false);
  if (on && DR.open) { DR.open = false; DR.held.clear(); DR.latch.clear(); }
  FL.open = on;
  V.view = on ? 'flash' : 'main'; V.top++;
  if (on) { if (FL.card && FL.card.id === FL.deck && FL.picked == null || fPathId() && FL.path && FL.path.deck === FL.deck) flashRender(); else flashNext(); }
  else again();
  emit();
}
let fArmed: any = null;
export const flash = {
  decks: () => [{ group: 'Drills' }, ...flashDecks().map((x: any) => ({ value: x.id, label: x.num + '. ' + x.name })),
    { group: 'Key paths, cards in order' }, ...KEY_PATH_ORDER.map((id: string, i: number) => ({ value: 'path:' + id, label: 'ABCDEFGH'[i] + '. ' + KEY_PATHS[id].name }))],
  toDrills() { flashQuiet(); FL.open = false; drillOpen(true); },
  deck(v: string) { FL.deck = v; FL.cur = null; FL.recent = []; FL.path = null; flashNext(); },
  qual(k: string) {
    const q = fQuals(), next = q.includes(k) ? q.filter((x: string) => x !== k) : q.concat(k);
    if (!next.length) return;
    FL.quals[FL.deck] = next; flashNext();
  },
  toggle(pc: number) { FL.sel.has(pc) ? FL.sel.delete(pc) : FL.sel.add(pc); flashRender(); },
  answer: flashAnswer, hear: flashHear, next: flashNext,
  forget() {   /* two taps, so a stray one cannot wipe the record */
    if (!fArmed) { V.f.forgetArmed = true; fArmed = setTimeout(() => { fArmed = null; V.f.forgetArmed = false; emit(); }, 3000); emit(); return; }
    clearTimeout(fArmed); fArmed = null; V.f.forgetArmed = false;
    Object.keys(FL.stats).forEach(k => { if (k.startsWith(FL.deck + ':')) delete FL.stats[k]; }); flashSave(); flashRender();
  },
};

/* wiring: called once, after saved settings have been read from the device */
let booted = false;
export function boot() {
  if (booted) return; booted = true;
  restore(); teachRestore(); drillRestore(); flashRestore();
  V.song = { t: SONG_HELP, warn: false };
  savedUi(); renderControls();
  loadDemo(S.input === 'score' ? 'jingle' : 'ode');
  connectMidi(true);
  if (Platform.OS !== 'web' && SAMPLED[S.inst]) { try { audio(); loadBank(S.inst); } catch (e) {} }
}
export const lessonKeys = () => FIFTHS_ORDER.map((r: number) => ({ value: r, label: makeKey(r, 'major').label }));
