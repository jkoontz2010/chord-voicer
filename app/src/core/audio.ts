/* Sound. This is the website's Web Audio code, running on react-native-audio-api, which gives the same
   API on top of the iPad's native audio engine. Nothing here touches a browser. */
import { AudioContext, AudioManager } from 'react-native-audio-api';
import { File, Paths } from 'expo-file-system';

export const cfg = { inst: 'salamander', onStatus: (t: string, warn?: boolean) => {} };

let ac: any = null;
export const getAc = () => ac;
export function audio(): any {
  if (!ac) {
    try {
      /* "playback" keeps sound on when the iPad's mute switch is set */
      try { AudioManager.setSystemOptions({ ios: { category: 'playback', mode: 'default', options: [] } }); } catch (e) {}
      ac = new AudioContext();
    } catch (e) { return null; }
  }
  if (ac.state !== 'running') { try { ac.resume().catch(() => {}); } catch (e) {} }
  return ac;
}
export function tone(midi: number, when?: number, dur?: number, vel?: number) {
  const a = audio(); if (!a) return;
  if (a.state !== 'running') { a.resume().then(() => toneNow(a, midi, 0, dur, vel)).catch(() => {}); return; }
  toneNow(a, midi, when, dur, vel);
}

/* ---------- instruments: synthesized on the device, no sample files ---------- */
export const INSTRUMENTS: Record<string, string> = { piano: 'Piano', epiano: 'Electric piano', organ: 'Organ', strings: 'Strings', vibes: 'Vibraphone', pluck: 'Plucked', simple: 'Simple tone' };
/* ---------- sampled pianos: recordings pulled from public hosts on first use, then kept on this device ---------- */
export const GLEITZ = 'https://gleitz.github.io/midi-js-soundfonts/';
export const SAMPLED: Record<string, { name: string; base?: string; url?: string; gain: number }> = {
  salamander: { name: 'Grand piano, Salamander', base: 'https://tonejs.github.io/audio/salamander/', gain: 1.7 },
  fluid: { name: 'Grand piano, FluidR3', url: GLEITZ + 'FluidR3_GM/acoustic_grand_piano-mp3.js', gain: 1.3 },
  musyng: { name: 'Grand piano, MusyngKite', url: GLEITZ + 'MusyngKite/acoustic_grand_piano-mp3.js', gain: 1.3 },
  fatboy: { name: 'Grand piano, FatBoy', url: GLEITZ + 'FatBoy/acoustic_grand_piano-mp3.js', gain: 1.3 },
  bright: { name: 'Bright piano, FluidR3', url: GLEITZ + 'FluidR3_GM/bright_acoustic_piano-mp3.js', gain: 1.3 },
  rhodes: { name: 'Electric piano, FluidR3', url: GLEITZ + 'FluidR3_GM/electric_piano_1-mp3.js', gain: 1.3 },
  dx: { name: 'Electric piano 2, FluidR3', url: GLEITZ + 'FluidR3_GM/electric_piano_2-mp3.js', gain: 1.3 },
  vibes: { name: 'Vibraphone, FluidR3', url: GLEITZ + 'FluidR3_GM/vibraphone-mp3.js', gain: 1.3 },
  nylon: { name: 'Nylon guitar, FluidR3', url: GLEITZ + 'FluidR3_GM/acoustic_guitar_nylon-mp3.js', gain: 1.3 },
  harp: { name: 'Harp, FluidR3', url: GLEITZ + 'FluidR3_GM/orchestral_harp-mp3.js', gain: 1.3 },
  strings: { name: 'Strings, FluidR3', url: GLEITZ + 'FluidR3_GM/string_ensemble_1-mp3.js', gain: 1.2 },
  organ: { name: 'Church organ, FluidR3', url: GLEITZ + 'FluidR3_GM/church_organ-mp3.js', gain: 1.1 },
};
export const BANK: Record<string, any> = {};

/* downloaded recordings are kept as files in the app's cache folder, one per note */
const sampleFile = (id: string, m: number) => new File(Paths.cache, 'cv-sample-' + id + '-' + m + '.mp3');
export const hasFile = (f: any) => { try { return !!f.exists && (f.size == null || f.size > 0); } catch (e) { return false; } };
export async function fetchBytes(url: string): Promise<Uint8Array> {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return new Uint8Array(await r.arrayBuffer());
}
export async function keep(f: any, u8: Uint8Array) { try { if (!f.exists) f.create(); await f.write(u8); } catch (e) {} }
export function b64Bytes(b64: string): Uint8Array {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
  return u;
}
/* keep memory down: one channel, at most six seconds per note */
export function trimMono(a: any, ab: any) {
  const n = Math.min(ab.length, Math.floor(ab.sampleRate * 6)), out = a.createBuffer(1, n, ab.sampleRate), d = new Float32Array(n);
  const c0 = ab.getChannelData(0), c1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null, fade = Math.min(n, Math.floor(ab.sampleRate * .3)), cut = ab.length > n;
  for (let i = 0; i < n; i++) { let v = c1 ? (c0[i] + c1[i]) / 2 : c0[i]; if (cut && i > n - fade) v *= (n - i) / fade; d[i] = v; }
  out.copyToChannel(d, 0);
  return out;
}
export const decodeBytes = (a: any, u8: Uint8Array) => a.decodeAudioData(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength));
/* every third note is enough; the notes between are the nearest recording played slightly faster or slower */
export function loadBank(id: string): Promise<void> | undefined {
  const a = audio(), def = SAMPLED[id];
  if (!a || !def) return;
  if (BANK[id] && BANK[id].state !== 'failed') return BANK[id].done;
  const bank: any = BANK[id] = { state: 'loading', buf: {}, keys: [] };
  const want: number[] = []; for (let m = 21; m <= 108; m += 3) want.push(m);
  want.sort((x, y) => Math.abs(x - 62) - Math.abs(y - 62));   /* middle of the keyboard first, so it is playable early */
  const add = (m: number, ab: any) => {
    bank.buf[m] = trimMono(a, ab); bank.keys = Object.keys(bank.buf).map(Number).sort((x, y) => x - y);
    if (cfg.inst === id) cfg.onStatus('Loading ' + def.name + '… ' + bank.keys.length + ' of ' + want.length);
  };
  bank.done = (async () => {
    try {
      if (cfg.inst === id) cfg.onStatus('Loading ' + def.name + '…');
      const cached = want.filter(m => hasFile(sampleFile(id, m)));
      const fromFile = async (m: number) => add(m, await decodeBytes(a, await sampleFile(id, m).bytes()));
      if (def.base) {
        const nm = (m: number) => ({ 9: 'A', 0: 'C', 3: 'Ds', 6: 'Fs' } as any)[m % 12] + (Math.floor(m / 12) - 1);
        let i = 0;
        const worker = async () => {
          while (i < want.length) {
            const m = want[i++];
            try {
              if (cached.includes(m)) { await fromFile(m); continue; }
              const u8 = await fetchBytes(def.base + nm(m) + '.mp3');
              add(m, await decodeBytes(a, u8)); keep(sampleFile(id, m), u8);
            } catch (e) {}
          }
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
      } else if (cached.length === want.length) {
        for (const m of want) { try { await fromFile(m); } catch (e) {} }
      } else {
        const r = await fetch(def.url!); if (!r.ok) throw new Error('HTTP ' + r.status);
        const txt = await r.text(), found: Record<string, string> = {}, re = /"([A-G]b?-?\d)":\s*"data:audio\/[a-z0-9]+;base64,([^"]+)"/g;
        let mt; while ((mt = re.exec(txt))) found[mt[1]] = mt[2];
        const FL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
        for (const m of want) {
          const b64 = found[FL[m % 12] + (Math.floor(m / 12) - 1)];
          if (!b64) continue;
          try { const u8 = b64Bytes(b64); add(m, await decodeBytes(a, u8)); keep(sampleFile(id, m), u8); } catch (e) {}
        }
      }
    } catch (e) {}
    bank.state = bank.keys.length ? 'ready' : 'failed';
    if (cfg.inst === id) cfg.onStatus(bank.state === 'ready' ? def.name + ' loaded. Recordings are kept on this device, so next time is instant.'
      : 'Could not download ' + def.name + '. Sampled pianos need an internet connection the first time. Using the built-in piano for now.', bank.state !== 'ready');
  })();
  return bank.done;
}
function playSample(a: any, bank: any, def: any, midi: number, t: number, dur: number, v: number, out: any) {
  let k = bank.keys[0];
  for (const c of bank.keys) if (Math.abs(c - midi) < Math.abs(k - midi)) k = c;
  const src = a.createBufferSource(), g = a.createGain();
  src.buffer = bank.buf[k]; src.playbackRate.value = Math.pow(2, (midi - k) / 12);
  g.gain.setValueAtTime(v * (def.gain || 1), t);
  g.gain.setTargetAtTime(0, t + dur, .16);          /* damper comes down when the note ends */
  src.connect(g); g.connect(out); src.start(t); src.stop(t + dur + 1.3);
}
let fx: any = null;
export const fxNoise = () => fx && fx.noise;
export function filled(a: any, channels: number, n: number, fn: (i: number, c: number) => number) {
  const b = a.createBuffer(channels, n, a.sampleRate);
  for (let c = 0; c < channels; c++) { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = fn(i, c); b.copyToChannel(d, c); }
  return b;
}
export function master(a: any) {
  if (fx && fx.ctx === a) return fx.inp;
  const inp = a.createGain();
  /* the website finishes with a compressor; this audio engine has none yet, so the mix is simply turned down a little to leave headroom */
  let comp: any;
  if (typeof a.createDynamicsCompressor === 'function') {
    comp = a.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
  } else { comp = a.createGain(); comp.gain.value = .8; }
  inp.connect(comp); comp.connect(a.destination);
  try {
    /* small room: a noise burst that dies away, used as the reverb impulse */
    const wet = a.createGain(), conv = a.createConvolver();
    const n = Math.floor(a.sampleRate * 1.7);
    conv.buffer = filled(a, 2, n, i => (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2)); wet.gain.value = .16;
    inp.connect(conv); conv.connect(wet); wet.connect(comp);
  } catch (e) {}
  const nb = filled(a, 1, Math.floor(a.sampleRate * .05), () => Math.random() * 2 - 1);
  const mk = (h: number[]) => { try { return a.createPeriodicWave(new Float32Array(h.length), new Float32Array(h)); } catch (e) { return 'triangle'; } };
  fx = { ctx: a, inp, noise: nb, pianoWave: mk([0, 1, .55, .33, .2, .14, .09, .06, .045, .03, .02, .012]), pluckWave: mk([0, 1, .7, .5, .4, .3, .24, .18, .14, .1, .08, .06, .04, .03]) };
  return inp;
}
export function toneNow(a: any, midi: number, when?: number, dur?: number, vel?: number, dest?: any) {
  const out = dest || master(a); master(a);
  const t = a.currentTime + (when || 0), f = 440 * Math.pow(2, (midi - 69) / 12), v = vel || .6;
  dur = dur || 1.4;
  if (SAMPLED[cfg.inst]) {
    const bank = BANK[cfg.inst];
    if (bank && bank.keys.length) { playSample(a, bank, SAMPLED[cfg.inst], midi, t, dur, v, out); return; }
    if (!bank) loadBank(cfg.inst);                  /* until it arrives, fall through to the built-in piano */
  }
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t);
  let end = t + dur + .1, tail: any = g;
  const pending: any[] = [];
  const osc = (type: any, freq: number, amp: number, cents?: number, to?: any) => {
    const o = a.createOscillator(), og = a.createGain();
    if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
    o.frequency.value = freq; if (cents) o.detune.value = cents; og.gain.value = amp;
    o.connect(og); og.connect(to || g); pending.push(o);
    return { o, og };
  };
  const lowpass = (from: number, to?: number, secs?: number) => {
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .6;
    lp.frequency.setValueAtTime(Math.min(16000, from), t);
    if (to) lp.frequency.exponentialRampToValueAtTime(Math.max(200, Math.min(16000, to)), t + (secs || 0));
    tail.connect(lp); tail = lp;
  };
  const pluckEnv = (peak: number, knee: number, kneeT: number, ring: number) => {   /* struck or plucked: fast attack, quick drop, long ring, damped at note end */
    g.gain.linearRampToValueAtTime(peak, t + .005);
    g.gain.exponentialRampToValueAtTime(peak * knee, t + kneeT);
    g.gain.exponentialRampToValueAtTime(Math.max(.0005, peak * knee * Math.exp(-dur! / ring)), t + Math.max(dur!, kneeT + .02));
    g.gain.setTargetAtTime(0, t + dur!, .09); end = t + dur! + .6;
  };
  const holdEnv = (peak: number, att: number, rel: number) => {            /* blown or bowed: holds level, then lets go */
    const hold = Math.max(att + .05, dur! * .72);
    g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.setValueAtTime(peak, t + hold);
    g.gain.setTargetAtTime(0, t + hold, rel); end = t + hold + rel * 6;
  };
  const inst = INSTRUMENTS[cfg.inst] ? cfg.inst : 'piano';
  if (inst === 'piano') {
    pluckEnv(v * .34, .45, .16, midi < 55 ? 2.6 : midi < 72 ? 1.8 : 1.1);
    const d = midi < 48 ? 1 : 2.2;
    osc(fx.pianoWave, f, .5, -d); osc(fx.pianoWave, f, .5, d); osc('sine', f * 2.004, .05);
    lowpass(f * 14, f * 3.2, .55);
    const nz = a.createBufferSource(), ng = a.createGain(), bp = a.createBiquadFilter();   /* hammer knock */
    nz.buffer = fx.noise; bp.type = 'bandpass'; bp.frequency.value = Math.min(5000, f * 4 + 600); bp.Q.value = .8;
    ng.gain.setValueAtTime(v * .1, t); ng.gain.exponentialRampToValueAtTime(.0005, t + .04);
    nz.connect(bp); bp.connect(ng); ng.connect(out); nz.start(t); nz.stop(t + .05);
  } else if (inst === 'epiano') {
    pluckEnv(v * .36, .6, .2, 2.0);
    const car = osc('sine', f, 1), mod = a.createOscillator(), mg = a.createGain();   /* FM: the tine's bark fades into a pure tone */
    mod.frequency.value = f; mg.gain.setValueAtTime(f * 1.6 * v, t); mg.gain.exponentialRampToValueAtTime(f * .12, t + .5);
    try { mod.connect(mg); mg.connect(car.o.frequency); mod.start(t); mod.stop(t + dur + .7); } catch (e) {}
    const bell = osc('sine', f * 4, .0001); bell.og.gain.setValueAtTime(.16 * v, t); bell.og.gain.exponentialRampToValueAtTime(.0005, t + .12);
    lowpass(6000);
  } else if (inst === 'organ') {
    holdEnv(v * .2, .012, .03);
    [[.5, .55], [1, 1], [1.5, .4], [2, .6], [3, .28], [4, .2], [6, .08]].forEach(([m, amp]) => osc('sine', f * m, amp * .5));
  } else if (inst === 'strings') {
    holdEnv(v * .2, .14, .16);
    osc('sawtooth', f, .4, -7); osc('sawtooth', f, .4, 7); osc('sawtooth', f / 2, .15, 3);
    lowpass(Math.min(5200, f * 5 + 400));
  } else if (inst === 'vibes') {
    pluckEnv(v * .4, .7, .1, 1.6);
    osc('sine', f, 1);
    const h = osc('sine', f * 4, .0001); h.og.gain.setValueAtTime(.3, t); h.og.gain.exponentialRampToValueAtTime(.0005, t + .35);
    const h2 = osc('sine', f * 10, .0001); h2.og.gain.setValueAtTime(.08, t); h2.og.gain.exponentialRampToValueAtTime(.0005, t + .08);
  } else if (inst === 'pluck') {
    pluckEnv(v * .34, .5, .06, .7);
    osc(fx.pluckWave, f, .9);
    lowpass(f * 16, f * 2, .35);
  } else {
    g.gain.linearRampToValueAtTime(v * .2, t + .008);
    g.gain.exponentialRampToValueAtTime(.0006, t + dur);
    osc('triangle', f, 1); osc('sine', f * 2, .35);
    lowpass(Math.min(6000, f * 6));
  }
  /* the envelope decides how long the note rings, so the oscillators are started once that is known */
  pending.forEach(o => { o.start(t); o.stop(end); });
  tail.connect(out);
}

/* the metronome's click; the nodes are returned so clicks that have not sounded yet can be called off */
export function click(a: any, t: number, accent: boolean): any {
  try {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'square'; o.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(accent ? .3 : .2, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .06);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + .08);
    return { o, t };
  } catch (e) { return null; }
}
