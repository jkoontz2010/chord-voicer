/* Explore: the website's x* functions, with the same names. Any General MIDI sound, played from a fingerboard,
   keys or a MIDI keyboard. Where the website writes into the page, this writes into XP and xLive (drawn by src/ui/Explore.tsx). */
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { localStorage } from './storage';
import { emit, channel } from './store';
import { audio, master, GLEITZ, hasFile, keep, b64Bytes, trimMono, decodeBytes, filled } from './audio';
import { V, stopAll } from './controller';

const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const mod = (n: number, m: number) => ((n % m) + m) % m;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const xName = (m: number) => SHARP[mod(Math.round(m), 12)] + (Math.floor(Math.round(m) / 12) - 1);

export const GM_NAMES = ['acoustic_grand_piano', 'bright_acoustic_piano', 'electric_grand_piano', 'honkytonk_piano', 'electric_piano_1', 'electric_piano_2', 'harpsichord', 'clavinet', 'celesta', 'glockenspiel', 'music_box', 'vibraphone', 'marimba', 'xylophone', 'tubular_bells', 'dulcimer', 'drawbar_organ', 'percussive_organ', 'rock_organ', 'church_organ', 'reed_organ', 'accordion', 'harmonica', 'tango_accordion', 'acoustic_guitar_nylon', 'acoustic_guitar_steel', 'electric_guitar_jazz', 'electric_guitar_clean', 'electric_guitar_muted', 'overdriven_guitar', 'distortion_guitar', 'guitar_harmonics', 'acoustic_bass', 'electric_bass_finger', 'electric_bass_pick', 'fretless_bass', 'slap_bass_1', 'slap_bass_2', 'synth_bass_1', 'synth_bass_2', 'violin', 'viola', 'cello', 'contrabass', 'tremolo_strings', 'pizzicato_strings', 'orchestral_harp', 'timpani', 'string_ensemble_1', 'string_ensemble_2', 'synth_strings_1', 'synth_strings_2', 'choir_aahs', 'voice_oohs', 'synth_choir', 'orchestra_hit', 'trumpet', 'trombone', 'tuba', 'muted_trumpet', 'french_horn', 'brass_section', 'synth_brass_1', 'synth_brass_2', 'soprano_sax', 'alto_sax', 'tenor_sax', 'baritone_sax', 'oboe', 'english_horn', 'bassoon', 'clarinet', 'piccolo', 'flute', 'recorder', 'pan_flute', 'blown_bottle', 'shakuhachi', 'whistle', 'ocarina', 'lead_1_square', 'lead_2_sawtooth', 'lead_3_calliope', 'lead_4_chiff', 'lead_5_charang', 'lead_6_voice', 'lead_7_fifths', 'lead_8_bass__lead', 'pad_1_new_age', 'pad_2_warm', 'pad_3_polysynth', 'pad_4_choir', 'pad_5_bowed', 'pad_6_metallic', 'pad_7_halo', 'pad_8_sweep', 'fx_1_rain', 'fx_2_soundtrack', 'fx_3_crystal', 'fx_4_atmosphere', 'fx_5_brightness', 'fx_6_goblins', 'fx_7_echoes', 'fx_8_scifi', 'sitar', 'banjo', 'shamisen', 'koto', 'kalimba', 'bagpipe', 'fiddle', 'shanai', 'tinkle_bell', 'agogo', 'steel_drums', 'woodblock', 'taiko_drum', 'melodic_tom', 'synth_drum', 'reverse_cymbal', 'guitar_fret_noise', 'breath_noise', 'seashore', 'bird_tweet', 'telephone_ring', 'helicopter', 'applause', 'gunshot'];
export const GM_FAMILIES = ['Pianos', 'Chromatic percussion', 'Organs', 'Guitars', 'Basses', 'Solo strings', 'Ensembles', 'Brass', 'Reeds', 'Pipes', 'Synth leads', 'Synth pads', 'Synth effects', 'World', 'Percussion', 'Sound effects'];
export const GM_SETS: Record<string, string> = { MusyngKite: 'MusyngKite (best strings)', FluidR3_GM: 'FluidR3', FatBoy: 'FatBoy' };
const GM_HOSTS = [GLEITZ, 'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/'];   /* same files; the second is a mirror if the first is blocked */
export const gmLabel = (n: string) => { const s = n.replace(/__/g, ' ').replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
/* sounds that hold while a key or finger is down: these loop their recording instead of dying away */
const gmHeld = (i: number) => (i >= 16 && i <= 23) || (i >= 40 && i <= 44) || (i >= 48 && i <= 54) || (i >= 56 && i <= 95) || (i >= 109 && i <= 111);
export const gmBowed = (i: number) => (i >= 40 && i <= 44) || i === 48 || i === 49 || i === 110;
/* strings low to high; anything that is not a bowed string borrows the violin's */
const XTUNE: Record<string, number[]> = { violin: [55, 62, 69, 76], fiddle: [55, 62, 69, 76], viola: [48, 55, 62, 69], cello: [36, 43, 50, 57], contrabass: [28, 33, 38, 43] };
const XRANGE: Record<string, number[]> = { violin: [55, 103], fiddle: [55, 100], viola: [48, 93], cello: [36, 81], contrabass: [28, 67] };
export const XREACH = 15;   /* semitones under each string: first to about seventh position */
const KEYS = ['gm', 'set', 'surface', 'snap', 'bowing', 'art', 'legato', 'expr', 'vib', 'vibRate', 'glide', 'room', 'oct', 'kbBase'];
export const XP: any = { gm: 'violin', set: 'MusyngKite', surface: 'board', snap: 'soft', bowing: 'auto', art: 'arco', legato: true, expr: 75, vib: 22, vibRate: 5.6, glide: 70, room: 30, oct: 0, kbBase: 55, open: false, read: false, status: { t: '', warn: false }, drones: [false, false, false, false] };
function xSave() { try { const o: any = {}; KEYS.forEach(k => o[k] = XP[k]); localStorage.setItem('chordVoicer.explore', JSON.stringify(o)); } catch (e) {} }
/* what moves with the fingers: the dot on each string, the pitch readout, the lit keys and the bow meter */
export type Live = { dots: (number | null)[]; read: number | null; keys: Record<number, boolean>; bow: number };
export const xLive = channel<Live>({ dots: [null, null, null, null], read: null, keys: {}, bow: 0 });
const lit: Record<number, boolean> = {};

const XB: Record<string, any> = {};          /* sample banks by set/name */
const XV = new Set<any>();   /* sounding voices */
const XM: any = { bend: 0, mod: 0, sus: false, susHeld: new Set<number>(), keys: new Map<number, any>(), stack: [] as number[], mono: null };
let xfx: any = null;
function xStatus(t: string, warn?: boolean) { XP.status = { t: t || '', warn: !!warn }; emit(); }
/* a loop that does not click: the end of the loop is crossfaded into what comes just before its start */
function xLoopBuf(a: any, ab: any) {
  const sr = ab.sampleRate, n = Math.min(ab.length, Math.floor(sr * 8)), out = a.createBuffer(1, n, sr), d = new Float32Array(n);
  const c0 = ab.getChannelData(0), c1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null;
  for (let i = 0; i < n; i++) d[i] = c1 ? (c0[i] + c1[i]) / 2 : c0[i];
  const dur = n / sr, ls = Math.min(1, dur * .32), le = dur - Math.min(.25, dur * .08), X = Math.floor(Math.min(.3, (le - ls) * .4) * sr);
  const L0 = Math.floor(ls * sr), L1 = Math.floor(le * sr);
  if (L1 - L0 > X * 2 && L0 > X) for (let j = 0; j < X; j++) { const w = j / X, i = L1 - X + j; d[i] = d[i] * Math.sqrt(1 - w) + d[L0 - X + j] * Math.sqrt(w); }
  out.copyToChannel(d, 0);
  return { buf: out, ls: L0 / sr, le: L1 / sr, duration: dur };
}
/* downloaded recordings are kept as files in the app's cache folder, one per note */
const xFile = (set: string, name: string, m: number) => new File(Paths.cache, 'cv-gm-' + set + '-' + name + '-' + m + '.mp3');
async function xLoad(name: string) {
  const set = XP.set, key = set + '/' + name, a = audio();
  if (!a) return null;
  if (XB[key] && XB[key].state !== 'failed') return XB[key].done;
  const idx = GM_NAMES.indexOf(name), held = gmHeld(idx), r = XRANGE[name] || [21, 108], step = XRANGE[name] ? 2 : 3, mid = (r[0] + r[1]) / 2;
  const bank: any = XB[key] = { state: 'loading', buf: {}, keys: [], held, name };
  const want: number[] = []; for (let m = r[0]; m <= r[1]; m += step) want.push(m);
  want.sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid));
  const label = gmLabel(name) + ' (' + set.replace('_GM', '') + ')';
  let got = 0;
  const add = async (m: number, u8: Uint8Array) => {
    const ab = await decodeBytes(a, u8);
    bank.buf[m] = held ? xLoopBuf(a, ab) : { buf: trimMono(a, ab), duration: Math.min(6, ab.duration || 6) };
    bank.keys = Object.keys(bank.buf).map(Number).sort((x, y) => x - y);
    if (++got % 4 === 0 && xCurKey() === key) xStatus('Loading ' + label + '… ' + got + ' of ' + want.length);
  };
  bank.done = (async () => {
    if (xCurKey() === key) xStatus('Loading ' + label + '…');
    /* a sound downloaded before has a marker file beside its notes, and is read from the device */
    let cached: number[] = [], whole: any = null;
    try { whole = new File(Paths.cache, 'cv-gm-' + set + '-' + name + '.done'); if (hasFile(whole)) cached = want.filter(m => hasFile(xFile(set, name, m))); } catch (e) {}
    if (cached.length) {
      for (const m of cached) { try { await add(m, await xFile(set, name, m).bytes()); } catch (e) {} }
    } else {
      let txt: string | null = null;
      for (const h of GM_HOSTS) { try { const res = await fetch(h + set + '/' + name + '-mp3.js'); if (!res.ok) throw new Error('HTTP ' + res.status); txt = await res.text(); break; } catch (e) {} }
      if (txt) {
        const found: Record<string, string> = {}, re = /"([A-G]b?-?\d)":\s*"data:audio\/[a-z0-9]+;base64,([^"]+)"/g, FL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
        let mt; while ((mt = re.exec(txt))) found[mt[1]] = mt[2];
        for (const m of want) {
          const b64 = found[FL[m % 12] + (Math.floor(m / 12) - 1)]; if (!b64) continue;
          try { const u8 = b64Bytes(b64); await add(m, u8); try { keep(xFile(set, name, m), u8); } catch (e) {} } catch (e) {}
        }
        if (bank.keys.length && whole) keep(whole, new Uint8Array([1]));
      }
    }
    bank.state = bank.keys.length ? 'ready' : 'failed';
    if (xCurKey() === key) xStatus(bank.state === 'ready' ? label + ' loaded.'
      : 'Could not download ' + label + '. It needs an internet connection the first time. Playing a built-in violin tone for now.', bank.state !== 'ready');
    return bank;
  })();
  return bank.done;
}
const xCurKey = () => XP.set + '/' + (XP.art === 'pizz' && gmBowed(GM_NAMES.indexOf(XP.gm)) ? 'pizzicato_strings' : XP.gm);
const xCurName = () => xCurKey().split('/')[1];
function xBank() { const b = XB[xCurKey()]; return b && b.keys.length ? b : null; }
/* the explore mix: loudness and bow feed a filter that opens as you play harder, then the room */
function xChain(a: any) {
  if (xfx && xfx.ctx === a) return xfx;
  master(a);
  const inp = a.createGain(), bow = a.createGain(), expr = a.createGain(), lp = a.createBiquadFilter(), wet = a.createGain(), dry = a.createGain();
  lp.type = 'lowpass'; lp.Q.value = .5;
  /* the website ends with a compressor; this audio engine has none, so the mix is turned down a little instead */
  let comp: any;
  if (typeof a.createDynamicsCompressor === 'function') { comp = a.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = .006; comp.release.value = .25; }
  else { comp = a.createGain(); comp.gain.value = .7; }
  inp.connect(bow); bow.connect(expr); expr.connect(lp); lp.connect(dry); dry.connect(comp); comp.connect(a.destination);
  try {
    const conv = a.createConvolver(), n = Math.floor(a.sampleRate * 2.4);   /* a bigger room than the piano's: strings like a hall */
    conv.buffer = filled(a, 2, n, i => (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6));
    lp.connect(conv); conv.connect(wet); wet.connect(comp);
  } catch (e) {}
  xfx = { ctx: a, inp, bow, expr, lp, wet, dry };
  xMix(true);
  return xfx;
}
function xMix(now?: boolean) {
  if (!xfx) return;
  const a = xfx.ctx, t = a.currentTime, e = XP.expr / 100, k = now ? .001 : .04;
  xfx.expr.gain.setTargetAtTime(Math.pow(e, 1.6) * 1.1, t, k);
  xfx.lp.frequency.setTargetAtTime(1200 + e * e * 12000, t, k);
  xfx.wet.gain.setTargetAtTime(XP.room / 100 * .7, t, k);
  xfx.dry.gain.setTargetAtTime(1 - XP.room / 100 * .3, t, k);
  xfx.bow.gain.setTargetAtTime(XP.bowing === 'strip' ? Math.min(1, xBowLevel * 1.3) : 1, t, k);
}
const xGainFor = () => /MusyngKite/.test(XP.set) ? 3.2 : /FatBoy/.test(XP.set) ? 2 : 1.4;
function xNearest(bank: any, p: number) { let k = bank.keys[0]; for (const c of bank.keys) if (Math.abs(c - p) < Math.abs(k - p)) k = c; return k; }
/* one note: a looping recording (or a built-in bowed tone while it downloads) with its own vibrato */
function xStart(pitch: number, vel?: number) {
  const a = audio(); if (!a) return null;
  const fx = xChain(a), t = a.currentTime, bank = xBank(), pizz = XP.art === 'pizz' && gmBowed(GM_NAMES.indexOf(XP.gm));
  if (!bank && !XB[xCurKey()]) xLoad(xCurName());
  const v: any = { base: pitch, pitch: pitch + XM.bend, vel: vel || .7, bank, t0: t, held: bank ? bank.held && !pizz : !pizz };
  v.out = a.createGain(); v.env = a.createGain(); v.env.connect(v.out); v.out.connect(fx.inp);
  /* vibrato fades in after the note speaks, the way a player's does */
  v.lfo = a.createOscillator(); v.lfo.frequency.value = XP.vibRate; v.lfoG = a.createGain(); v.lfoG.gain.setValueAtTime(0, t);
  v.lfoG.gain.setTargetAtTime(xVibCents(), t + .18, .18); v.lfo.connect(v.lfoG); v.lfo.start(t);
  if (XP.art === 'trem' && !pizz) {
    try { const tl = a.createOscillator(), tg = a.createGain(); tl.frequency.value = 11.5; tg.gain.value = .45; tl.connect(tg); tg.connect(v.out.gain); v.out.gain.value = .55; tl.start(t); v.trem = tl; } catch (e) {}
  }
  if (bank) {
    v.gain = xGainFor() * (.35 + .65 * v.vel);
    xSrc(a, v, pitch + XM.bend, 0, t);
  } else {
    v.gain = .22 * (.35 + .65 * v.vel);
    const o = a.createOscillator(), o2 = a.createOscillator(), hp = a.createBiquadFilter(), b1 = a.createBiquadFilter(), b2 = a.createBiquadFilter(), lp = a.createBiquadFilter(), m = a.createGain();
    o.type = o2.type = 'sawtooth'; o2.detune.value = 6; m.gain.value = .5;
    hp.type = 'highpass'; hp.frequency.value = 190;
    b1.type = 'peaking'; b1.frequency.value = 290; b1.Q.value = 1.2; b1.gain.value = 7;   /* the body's air resonance */
    b2.type = 'peaking'; b2.frequency.value = 2900; b2.Q.value = 1.1; b2.gain.value = 6;  /* the bridge hill that makes it sound like a violin */
    lp.type = 'lowpass'; lp.frequency.value = 6500;
    o.connect(m); o2.connect(m); m.connect(hp); hp.connect(b1); b1.connect(b2); b2.connect(lp); lp.connect(v.env);
    const f = 440 * Math.pow(2, (pitch + XM.bend - 69) / 12); o.frequency.value = o2.frequency.value = f;
    try { v.lfoG.connect(o.detune); v.lfoG.connect(o2.detune); } catch (e) {}
    o.start(t); o2.start(t); v.osc = [o, o2];
  }
  const peak = v.gain;
  v.env.gain.setValueAtTime(0, t);
  if (!v.held) { v.env.gain.linearRampToValueAtTime(peak, t + .004); if (!bank) v.env.gain.setTargetAtTime(0, t + .03, .35); }
  else v.env.gain.setTargetAtTime(peak, t, v.vel > .85 ? .012 : .035);   /* harder strokes bite faster */
  v.level = peak;
  XV.add(v);
  if (!v.held) { const life = bank ? Math.min(6, bank.buf[v.k].duration) : 1.5; setTimeout(() => xStop(v), life * 1000); }   /* struck and plucked notes end on their own */
  return v;
}
function xSrc(a: any, v: any, p: number, offset: number, t: number) {
  const bank = v.bank, k = xNearest(bank, p), e = bank.buf[k], s = a.createBufferSource();
  s.buffer = e.buf; if (v.held && e.ls != null) { s.loop = true; s.loopStart = e.ls; s.loopEnd = e.le; }
  s.playbackRate.value = Math.pow(2, (p - k) / 12);
  const g = a.createGain(); g.gain.value = 1; s.connect(g); g.connect(v.env);
  try { v.lfoG.connect(s.detune); } catch (err) {}
  s.start(t, offset || 0);
  v.src = s; v.srcG = g; v.k = k;
}
function xVibCents() { return XP.vib * (1 + XM.mod * 2.2); }
/* move a note to a new pitch, sliding if Glide is up; far moves hand over to a closer recording so it does not chipmunk */
function xTo(v: any, pitch: number, quick?: boolean) {
  const a = xfx && xfx.ctx; if (!a || !v) return;
  v.base = pitch; const p = pitch + XM.bend, t = a.currentTime, tc = quick ? .008 : Math.max(.006, XP.glide / 1000 / 3);
  v.pitch = p;
  if (v.osc) { const f = 440 * Math.pow(2, (p - 69) / 12); v.osc.forEach((o: any) => o.frequency.setTargetAtTime(f, t, tc)); return; }
  if (!v.src) return;
  if (Math.abs(p - v.k) > 2.6 && v.held && xNearest(v.bank, p) !== v.k) {
    const old = v.src, og = v.srcG, e = v.bank.buf[xNearest(v.bank, p)];
    xSrc(a, v, p, e.ls || 0, t);
    v.srcG.gain.setValueAtTime(0, t); v.srcG.gain.linearRampToValueAtTime(1, t + .06);
    og.gain.setValueAtTime(1, t); og.gain.linearRampToValueAtTime(0, t + .06); old.stop(t + .08);
    return;
  }
  v.src.playbackRate.setTargetAtTime(Math.pow(2, (p - v.k) / 12), t, tc);
}
function xStop(v: any, fast?: boolean) {
  if (!v || !XV.has(v)) return; XV.delete(v);
  const a = xfx.ctx, t = a.currentTime, rel = fast ? .02 : v.held ? .09 : .3, end = t + rel * 7;
  try { v.env.gain.cancelScheduledValues(t); } catch (e) {}
  v.env.gain.setTargetAtTime(0, t, rel);
  try { if (v.src) v.src.stop(end); if (v.osc) v.osc.forEach((o: any) => o.stop(end)); v.lfo.stop(end); if (v.trem) v.trem.stop(end); } catch (e) {}
  setTimeout(() => { try { v.out.disconnect(); } catch (e) {} }, (rel * 7 + .2) * 1000);
}
function xStopAll() {
  [...XV].forEach(v => xStop(v, true)); XS.forEach(s => { s.stack = []; s.v = null; s.drone = null; }); XP.drones = [false, false, false, false];
  XM.keys.clear(); XM.stack = []; XM.mono = null; XM.susHeld.clear(); xBowLevel = 0; xTouch.clear(); xBowPtr.clear();
  Object.keys(lit).forEach(k => delete lit[+k]);
  xDraw(true);
}

/* ---------- the fingerboard: four strings, each plays one note at a time like a real one ---------- */
const XS: any[] = [0, 1, 2, 3].map(i => ({ i, stack: [], v: null, drone: null }));
export const xTuning = () => (XTUNE[XP.gm] || XTUNE.violin).map(m => m + 12 * XP.oct);
function xSnapP(raw: number) {
  const n = Math.round(raw);
  return XP.snap === 'notes' ? n : XP.snap === 'soft' ? n + (raw - n) * .45 : raw;
}
/* how far down the string a finger is, 0 at the nut to 1 at the bottom, as a pitch */
const xRaw = (frac: number, open: number) => open + clamp(frac, 0, 1) * (XREACH + 1) - .5;
const xTouch = new Map<any, any>();   /* finger -> {s, raw} */
function xSound(s: any) {   /* what this string should be playing now: the top finger, else its drone */
  const top = s.stack[s.stack.length - 1], o = xTuning()[s.i];
  const p = top ? xSnapP(top.raw) : s.drone ? o : null;
  if (p == null) { if (s.v) { xStop(s.v); s.v = null; } return; }
  if (s.v && XV.has(s.v) && s.v.held) { xTo(s.v, p); return; }
  if (s.v) xStop(s.v);
  s.v = xStart(p, top ? top.vel : .6);
}
/* tap a string's name to let it ring open as a drone */
export function xOpen(i: number) {
  audio();
  const s = XS[i]; s.drone = s.drone ? null : true; XP.drones[i] = !!s.drone; XP.drones = XP.drones.slice();
  if (!s.drone && !s.stack.length && s.v) { xStop(s.v); s.v = null; } else xSound(s);
  xDraw(); emit();
}
export function xBoardDown(id: any, i: number, frac: number) {
  audio();
  const s = XS[i], raw = xRaw(frac, xTuning()[s.i]);
  const f = { id, s, raw, vel: .75 };
  xTouch.set(id, f);
  s.stack.push(f);
  if (!(XP.legato && s.v && XV.has(s.v) && s.v.held) && s.v) { xStop(s.v); s.v = null; }
  xSound(s); xDraw();
}
export function xBoardMove(id: any, frac: number) {
  const f = xTouch.get(id); if (!f) return;
  f.raw = xRaw(frac, xTuning()[f.s.i]);
  if (f.s.stack[f.s.stack.length - 1] === f && f.s.v) xTo(f.s.v, xSnapP(f.raw), XP.snap === 'off');
  xDraw();
}
export function xBoardUp(id: any) {
  const f = xTouch.get(id); if (!f) return;
  xTouch.delete(id);
  const s = f.s, top = s.stack[s.stack.length - 1] === f;
  s.stack = s.stack.filter((x: any) => x !== f);
  if (!top) { xDraw(); return; }
  if (s.v && !s.v.held) s.v = null;   /* a pluck rings on after the finger lifts */
  else if (s.stack.length && XP.legato && s.v && XV.has(s.v)) xTo(s.v, xSnapP(s.stack[s.stack.length - 1].raw));   /* lift a finger and the one behind it sounds, as on a violin */
  else { if (s.v) { xStop(s.v); s.v = null; } xSound(s); }
  xDraw();
}
function xDraw(clear?: boolean) {
  if (!XP.open) return;
  const tun = xTuning(), prev = xLive.get(); let read: number | null = null;
  const dots = XS.map(s => { const top = s.stack[s.stack.length - 1]; if (!top) return null; const p = xSnapP(top.raw); read = p; return p - tun[s.i]; });
  if (read == null && XM.mono) read = XM.mono.pitch;
  if (read == null) { const k = [...XM.keys.values()].pop(); if (k) read = k.pitch; }
  /* the readout keeps the last note, as the website's does */
  xLive.set({ dots, read: read != null ? read : clear ? null : prev.read, keys: { ...lit }, bow: prev.bow });
}

/* ---------- keys and MIDI: polyphonic, or one line that slides when Legato is on ---------- */
export function xNoteOn(m: number, vel?: number) {
  if (XP.legato && gmHeld(GM_NAMES.indexOf(XP.gm)) && XP.art !== 'pizz') {
    XM.stack = XM.stack.filter((x: number) => x !== m); XM.stack.push(m);
    if (XM.mono && XV.has(XM.mono)) { xTo(XM.mono, m); } else XM.mono = xStart(m, vel);
  } else {
    const old = XM.keys.get(m); if (old) xStop(old, true);
    const v = xStart(m, vel); if (v) XM.keys.set(m, v);
  }
  lit[m] = true; xDraw();
}
export function xNoteOff(m: number) {
  delete lit[m];
  if (XM.sus) { XM.susHeld.add(m); xDraw(); return; }
  xRelease(m); xDraw();
}
function xRelease(m: number) {
  if (XM.mono && XM.stack.includes(m)) {
    const top = XM.stack[XM.stack.length - 1] === m; XM.stack = XM.stack.filter((x: number) => x !== m);
    if (!XM.stack.length) { xStop(XM.mono); XM.mono = null; }
    else if (top) xTo(XM.mono, XM.stack[XM.stack.length - 1]);
    return;
  }
  const v = XM.keys.get(m); if (v) { xStop(v); XM.keys.delete(m); }
}
function xBendAll() { XV.forEach(v => xTo(v, v.base, true)); }
/* pitch wheel, mod wheel, loudness and pedal from a MIDI keyboard */
export function xMidi(d: number[]) {
  const cmd = d[0] & 0xf0;
  if (cmd === 0xe0) { XM.bend = ((d[2] << 7 | d[1]) - 8192) / 8192 * 2; xBendAll(); return true; }
  if (cmd !== 0xb0) return false;
  if (d[1] === 1) { XM.mod = d[2] / 127; if (xfx) XV.forEach(v => v.lfoG.gain.setTargetAtTime(xVibCents(), xfx.ctx.currentTime, .05)); }
  else if (d[1] === 11 || d[1] === 7) { XP.expr = Math.max(5, Math.round(d[2] / 127 * 100)); xMix(); emit(); }
  else if (d[1] === 64) { XM.sus = d[2] >= 64; if (!XM.sus) { XM.susHeld.forEach(xRelease); XM.susHeld.clear(); xDraw(); } }
  return true;
}
export const xKbRange = () => [XP.kbBase + 12 * XP.oct, XP.kbBase + 12 * XP.oct + 24];

/* ---------- bow strip: sound only while bowing, louder the faster the bow moves ---------- */
let xBowLevel = 0, xBowRaf: any = null; const xBowPtr = new Map<any, { x: number; t: number }>();
export function xBowDown(id: any, x: number) { const a = audio(); if (a) xChain(a); xBowPtr.set(id, { x, t: Date.now() }); if (!xBowRaf) xBowRaf = requestAnimationFrame(xBowTick); }
export function xBowMove(id: any, x: number) {
  const p = xBowPtr.get(id); if (!p) return;
  const now = Date.now(), dt = Math.max(1, now - p.t), sp = Math.abs(x - p.x) / dt;   /* points per ms */
  p.x = x; p.t = now;
  xBowLevel = Math.max(xBowLevel * .6, clamp(sp / 1.1, 0, 1));
  if (!xBowRaf) xBowRaf = requestAnimationFrame(xBowTick);
}
export function xBowUp(id: any) { xBowPtr.delete(id); }
function xBowTick() {
  xBowRaf = null;
  if (XP.bowing !== 'strip' || !XP.open) return;
  const moving = xBowPtr.size > 0;
  xBowLevel *= moving ? .93 : .8;
  const lv = Math.min(1, xBowLevel * 1.3);
  if (xfx) xfx.bow.gain.setTargetAtTime(lv, xfx.ctx.currentTime, .03);
  const prev = xLive.get(); if (Math.abs(prev.bow - lv) > .01 || (!lv && prev.bow)) xLive.set({ ...prev, bow: lv });
  if (xBowLevel > .002 || moving) xBowRaf = requestAnimationFrame(xBowTick);
  else if (prev.bow) xLive.set({ ...xLive.get(), bow: 0 });
}

/* ---------- open, close, controls ---------- */
export function xHelp() {
  const board = XP.surface === 'board';
  return (board ? 'Fingerboard: each column is a string, low on the left, with the nut at the top. Higher up the column is lower in pitch, just as on a violin held in front of you. Tap a string\'s name to let it ring open as a drone. '
    : 'Keys: touch nearer the bottom of a key to play louder. ') +
    (XP.snap === 'off' ? 'Free pitch: you set the tuning, so slide and rock for vibrato. ' : XP.snap === 'soft' ? 'Guided pitch pulls toward the nearest note but still follows your finger, so rocking still gives vibrato. ' : 'Exact notes always lands in tune. ') +
    (XP.bowing === 'strip' ? 'Bow strip: a note only sounds while a thumb moves on the strip. ' : '') +
    (XP.legato ? 'Legato: a second finger on the same string slides to its note instead of starting a new one.' : '');
}
function xPick() {
  xStopAll(); xSave();
  const name = xCurName(), b = XB[xCurKey()];
  if (!b || b.state === 'failed') xLoad(name);
  else if (b.state === 'ready') xStatus(gmLabel(name) + ' (' + XP.set.replace('_GM', '') + ') loaded.');
  else xStatus('Loading ' + gmLabel(name) + ' (' + XP.set.replace('_GM', '') + ')…');
  emit();
}
/* every control on the screen comes through here */
export function xSet(k: string, v?: any) {
  if (k === 'gm') { XP.gm = v; if (XTUNE[XP.gm]) XP.oct = 0; xPick(); return; }
  if (k === 'set') { XP.set = v; xPick(); return; }
  if (k === 'surface') { xStopAll(); XP.surface = v; }
  else if (k === 'oct') { const n = XP.oct + v; if (n < -3 || n > 3) return; xStopAll(); XP.oct = n; }
  else if (k === 'art') { XP.art = v; xPick(); return; }
  else if (k === 'snap') XP.snap = v;
  else if (k === 'bowing') { XP.bowing = v; xBowLevel = 0; xMix(true); if (XP.bowing === 'strip' && xfx) xfx.bow.gain.setTargetAtTime(0, xfx.ctx.currentTime, .02); }
  else if (k === 'legato') XP.legato = !XP.legato;
  else if (k === 'expr' || k === 'room') { XP[k] = +v; xMix(); }
  else if (k === 'vib') { XP.vib = +v; if (xfx) XV.forEach(q => q.lfoG.gain.setTargetAtTime(xVibCents(), xfx.ctx.currentTime, .05)); }
  else if (k === 'vibRate') { XP.vibRate = Math.round(+v * 10) / 10; if (xfx) XV.forEach(q => q.lfo.frequency.setTargetAtTime(XP.vibRate, xfx.ctx.currentTime, .05)); }
  else if (k === 'glide') XP.glide = +v;
  xSave(); emit();
}
export function exploreOpen(on: boolean) {
  stopAll();
  if (on && !XP.read) {
    /* saved settings are only in memory once the app has started, so they are read on the first visit */
    XP.read = true;
    try { const o = JSON.parse(localStorage.getItem('chordVoicer.explore') || '{}') || {}; KEYS.forEach(k => { if (k in o) XP[k] = o[k]; }); } catch (e) {}
    if (!GM_NAMES.includes(XP.gm)) XP.gm = 'violin';
    if (!GM_SETS[XP.set]) XP.set = 'MusyngKite';
  }
  if (!on) { XP.open = true; xStopAll(); }
  XP.open = on;
  V.view = on ? 'explore' : 'main'; V.top++;
  if (on) { audio(); xPick(); }
  emit();
}

/* only in the desktop-browser build used to look at the screens */
if (Platform.OS === 'web') (globalThis as any).__explore = { XP, XV, XM, XB, XS, xLive, xSet, xNoteOn, xNoteOff, xMidi };
