/* Explore: the website's #exploreView. Any General MIDI sound; strings get a fingerboard to slide and rock a finger on. */
import React, { useMemo, useRef } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { F } from '../core/theme';
import { useStore } from '../core/store';
import * as X from '../core/explore';
import { Badge, Btn, Chip, Field, H2, Opt, Panel, Row, Seg, Select, Slider, T, useC } from './kit';
import { Screen, useScreen } from './screen';
import { MidiButtons, Status } from './Main';
import { pts } from './music';

const { XP, XREACH } = X;
const isB = (n: number) => [1, 3, 6, 8, 10].includes(mod12(n));
const mod12 = (n: number) => ((n % 12) + 12) % 12;
const OPEN_H = 40, GAP = 6;

/* four strings side by side, low on the left, the nut at the top */
function Board() {
  const c = useC(), live = X.xLive.use(), { lock } = useScreen(), { height } = useWindowDimensions();
  const size = useRef({ w: 1, h: 1 }), fingers = useRef(new Set<any>()), tun = X.xTuning(), h = Math.max(320, Math.min(height * .62, 560));
  const col = (x: number) => { const cw = (size.current.w - 3 * GAP) / 4; return Math.max(0, Math.min(3, Math.floor(x / (cw + GAP)))); };
  const frac = (y: number) => (y - OPEN_H) / Math.max(1, size.current.h - OPEN_H);
  const down = (e: any) => {
    pts(e).forEach((t: any) => {
      const i = col(t.locationX);
      if (t.locationY < OPEN_H) { X.xOpen(i); return; }
      fingers.current.add(t.identifier); X.xBoardDown(t.identifier, i, frac(t.locationY));
    });
    if (fingers.current.size) lock(true);
  };
  const move = (e: any) => pts(e).forEach((t: any) => { if (fingers.current.has(t.identifier)) X.xBoardMove(t.identifier, frac(t.locationY)); });
  const up = (e: any) => { pts(e).forEach((t: any) => { if (fingers.current.delete(t.identifier)) X.xBoardUp(t.identifier); }); if (!fingers.current.size) lock(false); };
  return (
    <View accessibilityLabel="Fingerboard: touch a string, slide to change pitch" onLayout={e => { size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
      onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up} onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      style={{ height: h, flexDirection: 'row', gap: GAP }}>
      {tun.map((o, i) => {
        const dot = live.dots[i], onCell = dot == null ? -1 : Math.max(0, Math.min(XREACH, Math.round(dot)));
        return (
          <View key={i} pointerEvents="none" style={{ flex: 1, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: c.keyLine, backgroundColor: c.keyWhite }}>
            <View style={{ height: OPEN_H, alignItems: 'center', justifyContent: 'center', backgroundColor: XP.drones[i] ? c.accent : c.ink }}>
              <Text style={{ fontFamily: F.monoMed, fontSize: 15.2, color: XP.drones[i] ? c.accentInk : c.bg }}>{X.xName(o)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              {Array.from({ length: XREACH + 1 }, (_, s) => (
                <View key={s} style={{ position: 'absolute', left: 0, right: 0, top: (s / (XREACH + 1) * 100 + '%') as any, height: (100 / (XREACH + 1) + '%') as any, borderTopWidth: 1, borderTopColor: c.keyLine + '99', justifyContent: 'center', paddingLeft: 6, backgroundColor: s === onCell ? c.mel + '4d' : isB(o + s) ? c.keyBlack + '1f' : 'transparent' }}>
                  {s ? <Text style={{ fontFamily: F.monoMed, fontSize: 10.6, color: '#5d6a67' }}>{X.xName(o + s)}</Text> : null}
                </View>
              ))}
              <View style={{ position: 'absolute', left: '50%', marginLeft: -1, top: 0, bottom: 0, width: 2, backgroundColor: c.keyLine }} />
              {dot != null ? <View style={{ position: 'absolute', left: '50%', top: (Math.max(0, Math.min(100, (dot + .5) / (XREACH + 1) * 100)) + '%') as any, width: 34, height: 34, marginLeft: -17, marginTop: -17, borderRadius: 17, backgroundColor: c.mel, opacity: .85 }} /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
/* two octaves of keys: touch nearer the bottom of a key to play louder */
function Keys() {
  const c = useC(), live = X.xLive.use(), { lock } = useScreen(), size = useRef({ w: 1, h: 170 }), fingers = useRef(new Map<any, number>());
  const [lo, hi] = X.xKbRange();
  const whites = useMemo(() => { const w: number[] = []; for (let n = lo; n <= hi; n++) if (!isB(n)) w.push(n); return w; }, [lo]);
  const ww = 100 / whites.length;
  const blackLeft = (n: number) => (whites.indexOf(n - 1) + 1) * ww - ww * .31;
  const keyAt = (x: number, y: number): [number, number] => {
    const { w, h } = size.current, px = x / w * 100;
    if (y <= h * .6) for (let n = lo; n <= hi; n++) if (isB(n) && whites.includes(n - 1)) { const left = blackLeft(n); if (px >= left && px <= left + ww * .62) return [n, y / (h * .6)]; }
    return [whites[Math.max(0, Math.min(whites.length - 1, Math.floor(px / ww)))], y / h];
  };
  const down = (e: any) => { pts(e).forEach((t: any) => { const [m, f] = keyAt(t.locationX, t.locationY); fingers.current.set(t.identifier, m); X.xNoteOn(m, Math.max(.2, Math.min(1, .3 + .7 * f))); }); lock(true); };
  const up = (e: any) => { pts(e).forEach((t: any) => { const m = fingers.current.get(t.identifier); if (m != null) { fingers.current.delete(t.identifier); X.xNoteOff(m); } }); if (!fingers.current.size) lock(false); };
  return (
    <View accessibilityLabel="Keys: touch near the bottom of a key to play louder" onLayout={e => { size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
      onTouchStart={down} onTouchEnd={up} onTouchCancel={up} onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      style={{ height: 170, flexDirection: 'row', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: c.keyLine }}>
      {whites.map((n, i) => (
        <View key={n} pointerEvents="none" style={{ flex: 1, backgroundColor: live.keys[n] ? c.mel : c.keyWhite, borderRightWidth: i === whites.length - 1 ? 0 : 1, borderRightColor: c.keyLine, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 }}>
          {mod12(n) === 0 ? <Text style={{ fontFamily: F.monoMed, fontSize: 10.9, color: '#5d6a67' }}>{'C' + (n / 12 - 1)}</Text> : null}
        </View>
      ))}
      {Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).filter(n => isB(n) && whites.includes(n - 1)).map(n => (
        <View key={n} pointerEvents="none" style={{ position: 'absolute', top: 0, height: '60%', width: (ww * .62 + '%') as any, left: (blackLeft(n) + '%') as any, backgroundColor: live.keys[n] ? c.mel : c.keyBlack, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 }} />
      ))}
    </View>
  );
}
/* a note only sounds while a finger moves back and forth here; faster is louder */
function Bow() {
  const c = useC(), live = X.xLive.use(), { lock } = useScreen(), n = useRef(0);
  const down = (e: any) => { pts(e).forEach((t: any) => { n.current++; X.xBowDown(t.identifier, t.locationX); }); lock(true); };
  const move = (e: any) => pts(e).forEach((t: any) => X.xBowMove(t.identifier, t.locationX));
  const up = (e: any) => { pts(e).forEach((t: any) => { n.current = Math.max(0, n.current - 1); X.xBowUp(t.identifier); }); if (!n.current) lock(false); };
  return (
    <View accessibilityLabel="Bow strip: move a finger back and forth to bow" onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up} onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      style={{ height: 72, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingHorizontal: 12 }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: (Math.round(live.bow * 100) + '%') as any, backgroundColor: c.accent + '47' }} />
      <Text pointerEvents="none" style={{ fontFamily: F.body, fontSize: 13.6, color: c.muted, textAlign: 'center' }}>Bow here: move back and forth. Faster is louder.</Text>
    </View>
  );
}
function Readout() {
  const c = useC(), live = X.xLive.use(), r = live.read;
  if (r == null) return <View style={{ minHeight: 26 }} />;
  const n = Math.round(r), cents = Math.round((r - n) * 100);
  return (
    <Row style={{ justifyContent: 'center', alignItems: 'baseline', minHeight: 26 }}>
      <Text style={{ fontFamily: F.monoMed, fontSize: 24, color: c.ink }}>{X.xName(n)}</Text>
      <Text style={{ fontFamily: F.mono, fontSize: 12.8, color: c.muted }}>{(cents > 0 ? '+' : cents < 0 ? '−' : '±') + Math.abs(cents) + '¢'}</Text>
    </Row>
  );
}
function Slide({ label, k, min, max, step, out }: { label: string; k: string; min: number; max: number; step: number; out?: string }) {
  return (
    <Row>
      <T small style={{ minWidth: 96 }}>{label}</T>
      <Slider a11y={label} value={XP[k]} min={min} max={max} step={step} onChange={v => X.xSet(k, v)} width={220} />
      {out != null ? <T small mono>{out}</T> : null}
    </Row>
  );
}
function Ctl({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={{ gap: 6, alignItems: 'flex-start' }}><T small>{label}</T>{children}</View>;
}
const SOUNDS: Opt[] = X.GM_FAMILIES.flatMap((f, fi) => [{ group: f } as Opt, ...X.GM_NAMES.slice(fi * 8, fi * 8 + 8).map(n => ({ value: n, label: X.gmLabel(n) }))]);
const SETS = Object.keys(X.GM_SETS).map(k => ({ value: k, label: X.GM_SETS[k] }));

export function Explore() {
  useStore();
  const board = XP.surface === 'board', bowed = X.gmBowed(X.GM_NAMES.indexOf(XP.gm));
  return (
    <Screen maxWidth={760} pad={[14, 16, 48]}>
      <View style={{ gap: 14 }}>
        <Row spread>
          <View style={{ flexShrink: 1 }}>
            <H2 big>Explore</H2>
            <T small>Try any General MIDI sound. Strings get a fingerboard: put a finger on a string, slide it to change pitch, rock it for vibrato.</T>
          </View>
          <Row>
            <MidiButtons />
            <Btn primary label="Back to editing" onPress={() => X.exploreOpen(false)} />
          </Row>
        </Row>
        <Panel>
          <Row>
            <Field label="Sound"><Select a11y="Sound" value={XP.gm} onChange={v => X.xSet('gm', v)} options={SOUNDS} /></Field>
            <Field label="Sound set"><Select a11y="Sound set" value={XP.set} onChange={v => X.xSet('set', v)} options={SETS} /></Field>
          </Row>
          {XP.status.t ? <Status warn={XP.status.warn}>{XP.status.t}</Status> : null}
        </Panel>
        <Panel style={{ gap: 10 }}>
          <Row spread>
            <Seg items={[{ value: 'board', label: 'Fingerboard' }, { value: 'keys', label: 'Keys' }]} value={XP.surface} onChange={v => X.xSet('surface', v)} />
            <Row>
              <Chip label="−8va" a11y="Octave down" onPress={() => X.xSet('oct', -1)} />
              <Badge>{(XP.oct > 0 ? '+' : '') + XP.oct}</Badge>
              <Chip label="+8va" a11y="Octave up" onPress={() => X.xSet('oct', 1)} />
            </Row>
          </Row>
          <Readout />
          {board ? <Board /> : <Keys />}
          {XP.bowing === 'strip' ? <Bow /> : null}
          <Slide label="Loudness" k="expr" min={5} max={100} step={1} />
        </Panel>
        <Panel>
          <H2>Controls</H2>
          <Ctl label="Pitch"><Seg items={[{ value: 'off', label: 'Free' }, { value: 'soft', label: 'Guided' }, { value: 'notes', label: 'Exact notes' }]} value={XP.snap} onChange={v => X.xSet('snap', v)} /></Ctl>
          <Ctl label="Bowing"><Seg items={[{ value: 'auto', label: 'Automatic' }, { value: 'strip', label: 'Bow strip' }]} value={XP.bowing} onChange={v => X.xSet('bowing', v)} /></Ctl>
          {bowed ? <Ctl label="Articulation"><Seg items={[{ value: 'arco', label: 'Bowed' }, { value: 'pizz', label: 'Pizzicato' }, { value: 'trem', label: 'Tremolo' }]} value={XP.art} onChange={v => X.xSet('art', v)} /></Ctl> : null}
          <Ctl label="Lines"><Btn label="Legato: slide between notes" pressed={XP.legato} onPress={() => X.xSet('legato')} /></Ctl>
          <Slide label="Vibrato" k="vib" min={0} max={60} step={1} out={XP.vib ? '±' + XP.vib + '¢' : 'off'} />
          <Slide label="Vibrato speed" k="vibRate" min={3} max={8} step={.1} out={(+XP.vibRate).toFixed(1) + ' Hz'} />
          <Slide label="Glide" k="glide" min={0} max={400} step={5} out={XP.glide + ' ms'} />
          <Slide label="Room" k="room" min={0} max={100} step={1} out={XP.room + '%'} />
          <T small>{X.xHelp()}</T>
        </Panel>
        <Panel>
          <T small>Sounds are the General MIDI sets from the midi-js-soundfonts project (MusyngKite, FluidR3 and FatBoy), downloaded the first time you pick one and kept on this device. MusyngKite has the best solo violin of the three. With a MIDI keyboard: the pitch wheel bends ±2 semitones, the mod wheel adds vibrato, CC 11 or CC 7 sets loudness, and the sustain pedal holds notes.</T>
        </Panel>
      </View>
    </Screen>
  );
}
