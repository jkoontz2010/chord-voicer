/* The editing screen and the Play view: the website's <main> and #playView. */
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { F } from '../core/theme';
import { useStore } from '../core/store';
import * as C from '../core/controller';
import { sheetOpen } from '../core/sheet';
import { exploreOpen } from '../core/explore';
import { Badge, Btn, Check, Chip, Field, Grid, H1, H2, Opt, Panel, Row, Seg, Select, Slider, Swatches, T, Tag, useC } from './kit';
import { Empty, NowBox, PianoKeys, ScoreView, Voicing } from './music';
import { Screen, place } from './screen';

const { S, V, MT } = C;
export const instOptions = (): Opt[] => [{ group: 'Sampled instruments (download on first use)' }, ...Object.keys(C.SAMPLED).map(k => ({ value: k, label: C.SAMPLED[k].name })),
  { group: 'Built in, no download' }, ...Object.keys(C.INSTRUMENTS).map(k => ({ value: k, label: C.INSTRUMENTS[k] }))];
export const keyOptions = (): Opt[] => [{ value: 'auto', label: 'Detect automatically' }, ...(['major', 'minor'] as const).flatMap(m => [{ group: m === 'major' ? 'Major' : 'Minor' } as Opt, ...Array.from({ length: 12 }, (_, t) => ({ value: t + ':' + m, label: C.makeKey(t, m).label }))])];
const SRC: Opt[] = [{ value: 'song', label: 'From the song' }, { value: 'new', label: 'New, from the melody' }];

export function Status({ children, warn, style }: { children: React.ReactNode; warn?: boolean; style?: any }) {
  const c = useC();
  return <Text style={[{ fontFamily: F.body, fontSize: 14.4, lineHeight: 21.6, color: warn ? c.warn : c.muted }, style]}>{children}</Text>;
}
export function MidiStatus({ drill }: { drill?: boolean }) {
  const c = useC(), m = V.midi;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: m.state === 'live' ? c.rh : c.line, marginRight: 6 }} />
      <Status warn={m.state === 'warn'} style={{ flex: 1 }}>{drill ? m.text.replace(' Play your melody.', '').replace('play the keys below', 'tap the keys below') : m.text}</Status>
    </View>
  );
}
export function MidiButtons({ primary }: { primary?: boolean }) {
  return <>
    <Btn primary={primary} label={V.midi.btn} onPress={() => C.connectMidi()} />
    {C.midiHasBluetooth() ? <Btn label="Bluetooth MIDI" onPress={C.bluetoothMidi} /> : null}
  </>;
}
function MetroDots() {
  const c = useC(), on = C.mtDot.use(), n = C.mtBeats();
  return <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>{Array.from({ length: n }, (_, i) => <View key={i} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: i === on ? (i === 0 ? c.mel : c.accent) : c.line }} />)}</View>;
}

/* one row per instrument in the song: a picture of its notes, a solo button, a mix switch, and the melody choice */
function Roll({ pt, end, mel }: { pt: any; end: number; mel: boolean }) {
  const c = useC();
  const d = useMemo(() => {
    let lo = 127, hi = 0; pt.notes.forEach((n: any) => { if (n.midi < lo) lo = n.midi; if (n.midi > hi) hi = n.midi; });
    const span = Math.max(6, hi - lo), e = end || 1, w = 1000, h = 32; let s = '';
    pt.notes.forEach((n: any) => { const x = n.on / e * w, y = (h - 3) * (1 - (n.midi - lo) / span), nw = Math.max(1, (n.off - n.on) / e * w); s += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h' + nw.toFixed(1) + 'v2h-' + nw.toFixed(1) + 'z'; });
    return s;
  }, [pt, end]);
  return <View style={{ height: 32, backgroundColor: c.bg, borderRadius: 6, overflow: 'hidden' }}><Svg width="100%" height={32} viewBox="0 0 1000 32" preserveAspectRatio="none"><Path d={d} fill={mel ? c.mel : c.ink} /></Svg></View>;
}
function Parts() {
  const c = useC(), sg = S.song, sp = C.songPlay; if (!sg) return null;
  const d = sg.data, order = d.parts.map((_: any, i: number) => i).filter((i: number) => d.parts[i].notes.length).sort((a: number, b: number) => d.parts[b].score - d.parts[a].score);
  return (
    <Panel>
      <Row spread><H2>Song parts</H2><Btn primary label={sp && sp.solo == null ? 'Stop song' : 'Play song'} onPress={() => C.playSong(null)} /></Row>
      <T small>Tap Listen to hear one part on its own, from where it comes in. The part that carries the tune is the one to use as the melody. The part tagged Chords is the one shown when you pick the As played voicing. Parts switched off are left out of Play song; the chords are still read from every part.</T>
      <View style={{ gap: 10 }}>
        {order.map((i: number) => {
          const pt = d.parts[i], mel = i === sg.part, off = !!sg.muted[i], solo = sp && sp.solo === i;
          return (
            <View key={i} style={{ borderWidth: mel ? 2 : 1, borderColor: mel ? c.mel : c.line, borderRadius: 12, padding: 10, gap: 8 }}>
              <Row spread>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 16, color: c.ink, opacity: off ? .4 : 1 }}>{pt.drum && !/drum|kit|perc/i.test(pt.name) ? 'Drums (' + pt.name + ')' : pt.name}</Text>
                {mel ? <Tag kind="mel">Melody</Tag> : i === sg.chordPart ? <Tag kind="rh">Chords</Tag> : i === sg.guess ? <T small>likely melody</T> : null}
                <T small>{pt.notes.length + ' notes · ' + (pt.drum ? 'drums' : pt.mono > .85 ? 'one note at a time' : 'chords')}</T>
              </Row>
              <View style={{ opacity: off ? .4 : 1 }}><Roll pt={pt} end={d.end} mel={mel} /></View>
              <Row>
                <Btn label={solo ? 'Stop' : 'Listen'} pressed={!!solo} onPress={() => C.playSong(i)} />
                <Btn label={off ? 'Off' : 'On'} pressed={!off} onPress={() => C.mutePart(i)} />
                {pt.drum || mel ? null : <Btn label="Use as melody" onPress={() => C.useSongPart(i, false)} />}
                {pt.drum || mel || i === sg.chordPart || pt.mono > .85 ? null : <Btn label="Show its chords" onPress={() => C.showChordsOf(i)} />}
              </Row>
            </View>
          );
        })}
      </View>
    </Panel>
  );
}

const Card = React.memo(function Card({ sg, i, vkey, lo, hi, vs, big }: { sg: any; i: number; vkey: any; lo: number; hi: number; vs?: any; big?: boolean }) {
  const c = useC(), now = C.nowCard.use() === i;
  return (
    <View ref={place('card:' + (big ? 'pv' : 'results') + ':' + i)} collapsable={false}
      style={[{ backgroundColor: c.surface, padding: 14, gap: 10 }, big ? { borderBottomWidth: 1, borderColor: c.line } : { borderWidth: 1, borderColor: c.line, borderRadius: 14 }, now && { borderColor: c.accent, borderWidth: 2, borderBottomWidth: 2, padding: big ? 14 : 13 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
        <Text style={{ fontFamily: F.display, fontSize: big ? 36.8 : 27.2, lineHeight: big ? 38 : 29, letterSpacing: -.27, color: c.ink, flexShrink: 1 }}>{sg.symbol}</Text>
        <Text style={{ fontFamily: F.monoMed, fontSize: 14.4, color: c.muted }}>{(i + 1) + ' · ' + sg.roman}</Text>
      </View>
      <Text style={{ fontFamily: F.mono, fontSize: 12.8, color: c.muted }}>{'Melody: ' + sg.notes.map((n: any) => C.noteName(n.midi, vkey)).join(' ') + (!big && sg.shift ? ' (shown ' + (sg.shift > 0 ? 'up' : 'down') + ' ' + Math.abs(sg.shift / 12) + ' octave' + (Math.abs(sg.shift) > 12 ? 's' : '') + ')' : '')}</Text>
      {big ? <Voicing big v={vs} vkey={vkey} lo={lo} hi={hi} ch={sg.chord} onPlay={() => C.act.playSeg(i)} /> : <>
        {sg.pinned || sg.alts.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {sg.pinned ? <Chip pinned label={sg.symbol + ' ×'} onPress={() => C.act.unpin(i)} /> : null}
            {sg.alts.length ? <Text style={{ fontFamily: F.body, fontSize: 12.8, color: c.muted }}>Or try</Text> : null}
            {sg.alts.map((a: any) => <Chip key={a.id} label={a.symbol} onPress={() => C.act.pin(i, a.id)} />)}
          </View>
        ) : null}
        {sg.voicings.map((v: any, j: number) => <Voicing key={j} v={v} vkey={vkey} lo={lo} hi={hi} ch={sg.chord} onPlay={() => C.act.playSeg(i, j)} />)}
      </>}
    </View>
  );
});

function ScorePanel() {
  const o = V.score, genre = (id: string) => S.mode === 'genre' && S.genre === id;
  return (
    <Panel>
      <Row spread>
        <H2>Score</H2>
        <Row><Badge>{o.tempo}</Badge><Btn label={S.learn ? 'Learning mode: on' : 'Learning mode'} pressed={!!S.learn} onPress={C.act.learn} /><Btn primary label={V.playOn ? 'Stop' : 'Play all'} onPress={C.playAll} /></Row>
      </Row>
      <Row>
        <Field label="Time"><Select value={S.meter} onChange={v => C.act.meter(+v)} options={[{ value: 0, label: 'Detect' }, { value: 4, label: '4/4' }, { value: 3, label: '3/4' }, { value: 2, label: '2/4' }]} /></Field>
        <Field label="Shortest note"><Select value={S.grid} onChange={v => C.act.grid(+v)} options={[{ value: 2, label: 'Eighth' }, { value: 1, label: 'Sixteenth' }]} /></Field>
        <Field label="Note lengths" style={S.song ? { opacity: .5 } : null}><Select value={S.qscale} onChange={v => { if (!S.song) C.act.qscale(+v); }} options={[{ value: 1, label: 'As detected' }, { value: .5, label: 'Twice as long' }, { value: 2, label: 'Half as long' }]} /></Field>
        <Field label="Layout"><Select value={S.layout === 'rows' ? 'rows' : 'h'} onChange={C.act.layout} options={[{ value: 'h', label: 'One line, scrolls sideways' }, { value: 'rows', label: 'Rows' }]} /></Field>
        {S.song ? <Field label="Chords"><Select value={S.chordSrc === 'new' ? 'new' : 'song'} onChange={C.act.chordSrc} options={SRC} /></Field> : null}
        <Field label="New chord"><Select value={S.every} onChange={C.act.every} options={[{ value: 'bar', label: 'Every bar' }, { value: 'half', label: 'Twice a bar' }, { value: 'beat', label: 'Every beat' }]} /></Field>
      </Row>
      <Row>
        <T small>Genre</T>
        {Object.keys(C.GENRES).map(id => <Chip key={id} label={C.GENRES[id].name} pinned={genre(id)} onPress={() => C.act.scoreGenre(id)} />)}
        {S.mode === 'strategy' ? <T small>Using your own voicing strategies. Pick a genre to switch back.</T> : null}
      </Row>
      {o.chips.length ? <Row><T small>Voicing in the score</T>{o.chips.map((n: string, i: number) => <Chip key={i} label={n} pinned={i === S.scoreVoicing} onPress={() => C.act.scoreVoicing(i)} />)}</Row> : null}
      {o.empty ? <Empty>Play, sing or load a melody to see it written out.</Empty> : <ScoreView id="score" systems={o.systems} horiz={o.horiz} gap={22} />}
      {o.now && !o.empty ? <NowBox now={o.now} onPlay={C.act.playSeg} /> : null}
      {o.note ? <T small>{o.note}</T> : null}
    </Panel>
  );
}

export function Main() {
  useStore();
  const c = useC(), score = S.input === 'score', res = V.results, saved: string[] = V.saved;
  return (
    <Screen maxWidth={1080} pad={[20, 16, 56]}>
      <View style={{ gap: 20 }}>
        <Row spread>
          <View style={{ flexShrink: 1 }}>
            <H1>Chord Voicer</H1>
            <T muted style={{ maxWidth: 560 }}>Play a melody or load a song. Get chords for it, voiced with the melody note on top.</T>
          </View>
          <Row>
            <Seg value={S.input} onChange={C.act.setInput} items={[{ value: 'free', label: 'Free form' }, { value: 'score', label: 'Score' }]} />
            <Btn label="Teaching mode" onPress={() => C.teachOpen(true)} />
            <Btn label="Drills" onPress={() => C.drillOpen(true)} />
            <Btn label="Flash cards" onPress={() => C.flashOpen(true)} />
            <Btn label="Explore" onPress={() => exploreOpen(true)} />
            <Btn label="Sheet music" onPress={() => sheetOpen(true)} />
            <MidiButtons primary />
          </Row>
        </Row>
        <T small>{score ? 'Score mode reads how long you hold each note, writes the melody as sheet music, and lines the voicings up under it.' : 'Free form ignores note lengths. Play the notes in any rhythm and get chord cards.'}</T>

        <Panel>
          <MidiStatus />
          <PianoKeys a11y="On-screen piano" onDown={C.kbDown} onUp={C.kbUp} />
          {score ? (
            <Row>
              <Btn label={MT.on ? 'Metronome: on' : 'Metronome'} pressed={MT.on} onPress={C.act.metro} />
              <Btn label="Tap tempo" onPressIn={C.mtTap} />
              <Row><T small>Tempo</T><Slider a11y="Metronome tempo in beats per minute" min={40} max={200} step={1} value={S.mbpm} onChange={C.mtSetBpm} /></Row>
              <Badge>{S.mbpm + ' BPM'}</Badge>
              <MetroDots />
              <Status style={{ flex: 1, minWidth: 220 }}>Turn it on and play to the click. Notes are written on its beat, and the higher click is beat 1. Tap the tempo you want, or drag the slider.</Status>
            </Row>
          ) : null}
          <Row spread>
            <Row>
              <Btn label="Octave −" a11y="Shift keys down an octave" onPress={() => C.octave(-1)} />
              <Btn label="Octave +" a11y="Shift keys up an octave" onPress={() => C.octave(1)} />
              <Check label="Play sound for keys" value={S.monitor} onChange={C.act.monitor} />
              <Row><T small>Sound</T><Select value={S.inst} onChange={C.setInst} options={instOptions()} /></Row>
              {V.inst.t ? <T small warn={V.inst.warn}>{V.inst.t}</T> : null}
            </Row>
            <Row>
              <Btn label={S.capture ? 'Capturing' : 'Paused'} pressed={S.capture} onPress={C.act.capture} />
              <Btn label="Undo note" onPress={C.act.undo} />
              <Btn label="Clear" onPress={C.act.clear} />
              <Select a11y="Load an example melody" placeholder="Load example…" onChange={C.loadDemo} options={[{ value: 'jingle', label: 'Jingle Bells (chorus)' }, { value: 'ode', label: 'Ode to Joy' }]} />
            </Row>
          </Row>
          <Row style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 14 }}>
            <Btn label={V.mic ? 'Stop and detect notes' : 'Sing a melody'} rec={V.mic} onPress={C.micToggle} />
            <Btn label="Use a recording" onPress={C.pickRecording} />
            <Status warn={V.voice.warn} style={{ flex: 1, minWidth: 220 }}>{V.voice.t}</Status>
          </Row>
          <Row style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 14 }}>
            <Btn label="Load a song (MIDI file)" onPress={C.pickSong} />
            {saved.length ? <Field label="Your songs"><Select placeholder="Choose…" onChange={C.openSaved} options={[...saved.map(n => ({ value: 's:' + n, label: n })), { value: 'forget', label: 'Forget saved songs' }]} /></Field> : null}
            {S.song ? <Field label="Chords"><Select value={S.chordSrc === 'new' ? 'new' : 'song'} onChange={C.act.chordSrc} options={SRC} /></Field> : null}
            <Status warn={V.song.warn} style={{ flex: 1, minWidth: 220 }}>{V.song.t}</Status>
          </Row>
        </Panel>

        {S.song ? <Parts /> : null}

        <Panel>
          <Row spread>
            <H2>Melody</H2>
            <Row>
              {V.mel.badge ? <Badge>{V.mel.badge}</Badge> : null}
              <Badge>{V.mel.keyOut}</Badge>
              <Btn label={V.mel.clean} disabled={V.mel.cleanDisabled} onPress={C.cleanUp} />
              <Btn label={V.mel.playing ? 'Stop' : 'Play melody'} disabled={V.mel.playDisabled} onPress={C.playMelody} />
            </Row>
          </Row>
          {V.mel.cleanMsg ? <T small>{V.mel.cleanMsg}</T> : null}
          <T small>{V.mel.count + ' If you play several notes at once, the top one counts as melody.'}</T>
        </Panel>

        {score ? <ScorePanel /> : null}

        <Panel>
          <Row spread>
            <H2>Voice it by</H2>
            <Seg value={S.mode} onChange={C.act.mode} items={[{ value: 'genre', label: 'Genre' }, { value: 'strategy', label: 'Voicing strategy' }]} />
          </Row>
          {S.mode === 'genre'
            ? <Row>{Object.keys(C.GENRES).map(id => <Btn key={id} label={C.GENRES[id].name} pressed={S.genre === id} onPress={() => C.act.genre(id)} />)}</Row>
            : <Row>{Object.keys(C.STRATEGIES).map(id => <Btn key={id} label={C.STRATEGIES[id].name} pressed={S.strategies.includes(id)} onPress={() => C.act.strat(id)} />)}</Row>}
          <Row>
            {S.mode === 'strategy' ? <Field label="Harmony"><Select value={S.harmony} onChange={C.act.harmony} options={[{ value: 'triads', label: 'Triads, in key' }, { value: 'sevenths', label: 'Seventh chords, in key' }, { value: 'chromatic', label: 'Sevenths + substitutions' }]} /></Field> : null}
            <Field label="Key"><Select value={S.keySel} onChange={C.act.key} options={keyOptions()} /></Field>
            {!score ? <Field label="Chord changes"><Select value={S.seg} onChange={C.act.seg} options={[{ value: 't2', label: 'By timing, often' }, { value: 't4', label: 'By timing, moderate' }, { value: 't8', label: 'By timing, sparse' }, { value: 'n1', label: 'Every note' }, { value: 'n2', label: 'Every 2 notes' }, { value: 'n4', label: 'Every 4 notes' }]} /></Field> : null}
          </Row>
          <Grid min={240} gap={18} rowGap={10}>
            {V.legend.map((l: any) => <Text key={l.name} style={{ fontFamily: F.body, fontSize: 13.76, lineHeight: 20.6, color: c.muted }}><Text style={{ fontFamily: F.bodySemi }}>{l.name + '.'}</Text>{' ' + l.desc}</Text>)}
          </Grid>
        </Panel>

        <View style={{ gap: 12 }}>
          <Row spread>
            <H2>Voicings</H2>
            <Row>
              <Swatches />
              <Btn label="Play view" onPress={() => C.act.showPV(true)} />
              <Btn label="Refresh voicings" primary={V.stale} onPress={C.act.refresh} />
              <Btn label={V.playOn ? 'Stop' : 'Play all'} disabled={!res || !res.segs.length} onPress={C.playAll} />
            </Row>
          </Row>
          {V.stale ? <Status warn>The melody changed. Tap Refresh voicings to update the cards.</Status> : null}
          <T small>Tap a keyboard to hear it. Tap another chord name to swap the harmony for that spot.</T>
          {res && res.segs.length
            ? <Grid min={300}>{res.segs.map((sg: any, i: number) => <Card key={i} sg={sg} i={i} vkey={res.key} lo={res.lo} hi={res.hi} />)}</Grid>
            : <Empty>Play a melody, then tap Refresh voicings.</Empty>}
        </View>

        <T small>Sampled pianos are recordings of real instruments: the Salamander Grand Piano by Alexander Holm, hosted by Tone.js, and the FluidR3, MusyngKite and FatBoy soundfonts, hosted by the midi-js-soundfonts project. The app downloads them straight from those hosts the first time you pick one.</T>
      </View>
    </Screen>
  );
}

export function PlayView() {
  useStore();
  const c = useC(), o = V.pv;
  return (
    <Screen maxWidth={1280} pad={[14, 16, 40]}>
      <View style={{ gap: 12 }}>
        <Row spread>
          <H2>{o.title}</H2>
          <Row>
            <Btn label={S.learn ? 'Learning mode: on' : 'Learning mode'} pressed={!!S.learn} onPress={C.act.learn} />
            <Btn label={V.playOn ? 'Stop' : 'Play'} onPress={C.playAll} />
            <Btn primary label="Back to editing" onPress={() => C.act.showPV(false)} />
          </Row>
        </Row>
        {o.chips.length ? <Row>{o.chips.map((n: string, i: number) => <Chip key={i} label={n} pinned={i === S.scoreVoicing} onPress={() => C.act.pvVoicing(i)} />)}</Row> : null}
        {V.stale ? <Row><Status warn>The melody changed since these voicings were made.</Status><Chip label="Refresh" onPress={C.act.refresh} /></Row> : null}
        <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 10, gap: 10 }}>
          {o.kind === 'empty' ? <Empty>No melody yet. Go back and play, sing or load one.</Empty>
            : o.kind === 'score' ? <ScoreView id="pv" systems={o.systems} horiz={o.horiz} gap={10} />
            : <Grid min={270}>{o.cards.segs.map((sg: any, i: number) => <Card big key={i} sg={sg} i={i} vkey={o.cards.key} lo={o.cards.lo} hi={o.cards.hi} vs={o.cards.vs[i]} />)}</Grid>}
        </View>
        {o.now && o.kind === 'score' ? <NowBox now={o.now} onPlay={C.act.playSeg} /> : null}
        <Swatches />
        <T small>Numbers are suggested fingers: 1 is the thumb, 5 the little finger. They sit under white keys and above black keys. A hand that plays a single note gets no number.</T>
      </View>
    </Screen>
  );
}
