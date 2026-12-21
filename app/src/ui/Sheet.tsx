/* Sheet music: the website's #sheetView. A PDF's own pages, with the playing measure, notes and keys lit, and lessons. */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { F } from '../core/theme';
import { useStore } from '../core/store';
import * as C from '../core/controller';
import * as M from '../core/sheet';
import { Btn, Check, Chip, Grid, H2, Panel, Row, Seg, Select, Slider, T, Xml, useC } from './kit';
import { useSafeAreaInsets } from './safe';
import { MidiButtons, MidiStatus, Status, instOptions } from './Main';

const { S, V } = C, { SM } = M;
const PAPER = { shade: 'rgba(15,107,92,.13)', section: 'rgba(53,88,214,.09)', cursor: '#dd4f1c', odd: '#a15c00', missed: '#c8102e', chord: '#8a3300', staff: ['#0c8f7a', '#3558d6', '#dd4f1c'] };

/* what changes many times a second on one page: the shaded measure, the cursor and the sounding notes */
function PageLive({ i, k }: { i: number; k: number }) {
  const cur = M.smCur.use(), sc = SM.score, m = cur.m >= 0 ? sc.measures[cur.m] : null;
  return (
    <>
      {m && m.page === i ? <View pointerEvents="none" style={{ position: 'absolute', left: m.x1 * k, top: m.y1 * k, width: (m.x2 - m.x1) * k, height: (m.y2 - m.y1) * k, backgroundColor: PAPER.shade, borderRadius: 4 }} /> : null}
      {m && m.page === i ? <View pointerEvents="none" style={{ position: 'absolute', left: cur.x * k - 1, top: m.y1 * k, width: 2, height: (m.y2 - m.y1) * k, backgroundColor: PAPER.cursor }} /> : null}
      {cur.on.filter((n: any) => n.page === i).map((n: any, j: number) => {
        const d = 1.5 * sc.measures[n.m].sp * k;
        return <View key={j} pointerEvents="none" style={{ position: 'absolute', left: n.x * k - d / 2, top: n.y * k - d / 2, width: d, height: d, borderRadius: d / 2, opacity: .8, backgroundColor: PAPER.staff[Math.min(2, n.staff)] }} />;
      })}
      {/* Read ahead: the bar being played is covered */}
      {cur.hide.map((j: number) => { const h = sc.measures[j]; return h.page === i ? <View key={'h' + j} pointerEvents="none" style={{ position: 'absolute', left: h.x1 * k, top: h.y1 * k, width: (h.x2 - h.x1) * k, height: (h.y2 - h.y1) * k, backgroundColor: '#fff', borderRadius: 4 }} /> : null; })}
    </>
  );
}
function Page({ i, onY }: { i: number; onY: (i: number, y: number, h: number) => void }) {
  const c = useC(), [w, setW] = useState(0), sc = SM.score, pg = sc.pages[i], img = SM.imgs[i], k = w / pg.w, marks = SM.marks;
  const ring = (n: any, key: string, size: number, color: string, width: number) => {
    const d = size * sc.measures[n.m].sp * k;
    return <View key={key} pointerEvents="none" style={{ position: 'absolute', left: n.x * k - d / 2, top: n.y * k - d / 2, width: d, height: d, borderRadius: d / 2, borderWidth: width, borderColor: color }} />;
  };
  return (
    <Pressable accessibilityLabel={'Page ' + (i + 1)} onLayout={e => { const l = e.nativeEvent.layout; if (Math.abs(l.width - w) > .5) setW(l.width); onY(i, l.y, l.height); }}
      onPress={e => { if (w) M.smTap(i, e.nativeEvent.locationX / k, e.nativeEvent.locationY / k); }}
      style={{ width: '100%', aspectRatio: pg.w / pg.h, backgroundColor: '#fff', borderWidth: 1, borderColor: c.line, borderRadius: 8, overflow: 'hidden', marginBottom: 14 }}>
      {img ? <Image pointerEvents="none" source={{ uri: img.uri }} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} />
        : <Text pointerEvents="none" style={{ fontFamily: F.body, fontSize: 14, color: '#586966', padding: 16 }}>Drawing page {i + 1}…</Text>}
      {w ? <>
        {sc.measures.map((m: any, j: number) => m.page === i && marks.section.includes(j) ? <View key={'s' + j} pointerEvents="none" style={{ position: 'absolute', left: m.x1 * k, top: m.y1 * k, width: (m.x2 - m.x1) * k, height: (m.y2 - m.y1) * k, backgroundColor: PAPER.section, borderRadius: 4 }} /> : null)}
        {sc.measures.map((m: any, j: number) => m.page === i && m.odd ? <View key={'o' + j} pointerEvents="none" style={{ position: 'absolute', left: m.x1 * k, top: m.y1 * k, width: (m.x2 - m.x1) * k, height: (m.y2 - m.y1) * k, borderWidth: 1.5, borderStyle: 'dashed', borderColor: PAPER.odd, borderRadius: 4 }} /> : null)}
        {SM.chords.map((q: any, j: number) => q.page === i ? (
          <View key={'c' + j} pointerEvents="none" style={{ position: 'absolute', left: q.x * k - 2, bottom: (pg.h - q.y) * k, backgroundColor: q.key ? PAPER.chord : 'rgba(255,255,255,.7)', paddingHorizontal: q.size * k * .25, borderRadius: 3 }}>
            <Text style={{ fontFamily: F.monoMed, fontWeight: '700', fontSize: q.size * k, lineHeight: q.size * k * 1.1, color: q.key ? '#fff' : PAPER.chord }}>{q.sym}</Text>
            {q.rn ? <Text style={{ fontFamily: F.monoMed, fontSize: q.size * k * .82, lineHeight: q.size * k * .9, color: PAPER.staff[1] }}>{q.rn}</Text> : null}
          </View>
        ) : null)}
        <PageLive i={i} k={k} />
        {marks.ring && marks.ring.page === i ? ring(marks.ring, 'q', 2.6, PAPER.cursor, 3) : null}
        {marks.missed.filter((n: any) => n.page === i).map((n: any, j: number) => ring(n, 'x' + j, 2.2, PAPER.missed, 2.5))}
      </> : null}
    </Pressable>
  );
}
/* the keyboard along the bottom: keys light as the page plays them, and as you play */
function Keys() {
  const c = useC(), cur = M.smCur.use();
  const isB = (n: number) => [1, 3, 6, 8, 10].includes(n % 12);
  const range = React.useMemo(() => {
    const ms: number[] = SM.tl.notes.map((n: any) => n.midi);
    let lo = Math.min(48, ...ms), hi = Math.max(72, ...ms); lo -= lo % 12; hi += 11 - hi % 12; hi = Math.min(hi + 1, 108); lo = Math.max(lo, 21);
    const white: number[] = [], black: { m: number; at: number }[] = [];
    for (let n = lo; n <= hi; n++) { if (isB(n)) black.push({ m: n, at: white.length }); else white.push(n); }
    return { white, black };
  }, [SM.tl]);
  const col = (m: number, base: string) => { const k = cur.keys[m]; return k === 's0' ? c.rh : k === 's1' ? c.lh : k ? c.mel : base; };
  return (
    <View accessibilityLabel="Keyboard showing the notes being played" style={{ height: 62, flexDirection: 'row' }}>
      {range.white.map(m => <View key={m} style={{ flex: 1, backgroundColor: col(m, c.keyWhite), borderWidth: .5, borderColor: c.keyLine, borderRadius: 2 }} />)}
      {range.black.map(b => <View key={b.m} style={{ position: 'absolute', top: 0, height: '62%', width: (60 / range.white.length) + '%' as any, left: ((b.at - .3) * 100 / range.white.length) + '%' as any, backgroundColor: col(b.m, c.keyBlack), borderRadius: 2 }} />)}
    </View>
  );
}
function Transport() {
  const c = useC();
  return (
    <Panel style={{ paddingVertical: 10, paddingHorizontal: 14, gap: 8 }}>
      <Row>
        <Btn primary label={SM.playing ? 'Pause' : 'Play'} onPress={M.smPlay} style={{ minWidth: 92 }} />
        <Btn label="From the start" onPress={() => M.smSeek(0)} />
        <T small>Tempo</T>
        <Slider a11y="Tempo" value={SM.bpm} min={30} max={220} step={1} onChange={M.smTempo} width={200} />
        <T small mono>{SM.bpm} bpm</T>
      </Row>
      {SM.wait ? <T small b color={c.accent}>{SM.wait}</T> : null}
    </Panel>
  );
}
function Lesson() {
  const c = useC(), lv = SM.lv;
  return (
    <Panel style={{ paddingVertical: 12, paddingHorizontal: 14, gap: 10 }}>
      <Row spread>
        <Text style={{ fontFamily: F.display, fontSize: 16.8, color: c.ink, flexShrink: 1 }}>{lv.where}</Text>
        <Btn label="End lesson" onPress={M.smLQuit} />
      </Row>
      <Row>
        {lv.steps.map((n: string, i: number) => <Chip key={n} label={(i + 1) + '. ' + n} fill={i === lv.cur ? c.accent : undefined} style={i < lv.cur ? { borderColor: c.rh } : undefined} />)}
      </Row>
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.body, fontSize: 15.7, lineHeight: 23, color: c.ink }}>{lv.msg}</Text>
      {lv.quiz ? <Row>{lv.quiz.map((o: string) => <Btn key={o} label={o} onPress={() => M.smLAnswer(o)} style={{ minWidth: 64, minHeight: 46 }} textStyle={{ fontFamily: F.monoMed, fontSize: 17.6 }} />)}</Row> : null}
      <Row>{lv.acts.map((a: M.Act) => <Btn key={a.id} label={a.label} primary={a.primary} onPress={() => M.smLAct(a.id)} />)}</Row>
      {SM.lbrush.length ? (
        <Row>
          <T small>Rusty? Brush up on</T>
          {SM.lbrush.map((b: any) => <Chip key={b.id} label={b.label} onPress={() => M.smBStart(b.id)} />)}
        </Row>
      ) : null}
      {lv.tempoRow ? (
        <Row>
          <T small>Tempo</T>
          <Btn label="−" a11y="Slower" onPress={() => M.smLTempo(-5)} />
          <Text style={{ fontFamily: F.monoMed, fontSize: 15.2, color: c.ink, minWidth: 76, textAlign: 'center' }}>{lv.bpm} bpm</Text>
          <Btn label="+" a11y="Faster" onPress={() => M.smLTempo(5)} />
          <Check label="Metronome" value={lv.click} onChange={M.smLClick} />
          {lv.dots ? <Text style={{ fontSize: 17.6, letterSpacing: 3, color: c.rh }}>{lv.dots}</Text> : null}
        </Row>
      ) : null}
    </Panel>
  );
}
/* a short refresher on one topic: the website's #smBrush */
function Brush() {
  const c = useC(), bv = SM.bv;
  return (
    <Panel style={{ paddingVertical: 12, paddingHorizontal: 14, gap: 10 }}>
      <Row spread>
        <Text style={{ fontFamily: F.display, fontSize: 16.8, color: c.ink, flexShrink: 1 }}>{bv.where}</Text>
        <Btn label={bv.quit} onPress={M.smBQuit} />
      </Row>
      {bv.art ? <Xml xml={bv.art} width={240} ratio={170 / 78} /> : null}
      {bv.sym ? (
        <View>
          <Text style={{ fontFamily: F.display, fontSize: 32, color: c.accent }}>{bv.sym}</Text>
          {bv.rn ? <Text style={{ fontFamily: F.monoMed, fontSize: 13.6, color: c.muted }}>{bv.rn}</Text> : null}
        </View>
      ) : null}
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.body, fontSize: 15.7, lineHeight: 23, color: c.ink }}>{bv.msg}</Text>
      {bv.quiz ? <Row>{bv.quiz.map((o: string) => <Btn key={o} label={o} onPress={() => M.smBAnswer(o)} style={{ minWidth: 64, minHeight: 46 }} textStyle={{ fontFamily: F.monoMed, fontSize: 17.6 }} />)}</Row> : null}
      <Row>{bv.acts.map((a: M.Act) => <Btn key={a.id} label={a.label} primary={a.primary} onPress={() => M.smBAct(a.id)} />)}</Row>
    </Panel>
  );
}

function Tool({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={{ gap: 6, alignItems: 'flex-start' }}><T b>{title}</T>{children}</View>;
}
/* the website's Practice tools panel: folded away until asked for */
function Tools({ hands }: { hands: string[] }) {
  const c = useC(), o = SM.opt, sc = SM.score, v = M.smToolsView();
  return (
    <Panel>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: SM.toolsOpen }} onPress={() => M.smTool('open', !SM.toolsOpen)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 6 }}>
        <Text style={{ fontFamily: F.display, fontSize: 16.8, color: c.ink }}>{SM.toolsOpen ? '▾' : '▸'} Practice tools</Text>
        <T small>simplify · play one hand · other keys · chords · read ahead · tricky bars · brush up</T>
      </Pressable>
      {SM.toolsOpen ? (
        <Grid min={260} gap={18} rowGap={14}>
          <Tool title="Simplify">
            <Seg items={[{ value: 'all', label: 'Full' }, { value: 'outer', label: 'Outline' }, { value: 'skel', label: 'Skeleton' }]} value={o.x} onChange={x => M.smTool('x', x)} />
            {sc.staves > 1 ? <Row><T small>Left hand</T><Select value={o.lh} onChange={x => M.smTool('lh', x)} options={[{ value: 'all', label: 'As written' }, { value: 'low', label: 'Lowest notes only' }, { value: 'root', label: 'Chord roots' }, { value: 'shell', label: 'Shell voicings' }, { value: 'rootless', label: 'Rootless voicings' }]} /></Row> : null}
            <T small>Skeleton is the tune over the bass line; Outline adds the outer notes of each hand. Shell and rootless swap the written left hand for jazz voicings of the chords.</T>
          </Tool>
          {!SM.L && sc.staves > 1 ? (
            <Tool title="You play">
              <Row gap={4}>
                <Btn label="Nobody" pressed={v.nobody} onPress={() => M.smTool('mine', 'none')} />
                {hands.map((n, i) => <Btn key={n} label={n} pressed={!!o.mine[i]} onPress={() => M.smTool('mine', i)} />)}
              </Row>
              <Check label="Wait for me" value={!!o.wait} onChange={x => M.smTool('wait', x)} />
              <T small>The app plays the rest. With Wait for me it holds at each of your notes until you play them, so you set the pace.</T>
            </Tool>
          ) : null}
          <Tool title="Key">
            <Row>
              <Btn label="−" a11y="Down a half step" onPress={() => M.smTool('keyDown')} />
              <Select a11y="Key to play in" value={o.shift} onChange={x => M.smTool('key', x)} options={v.keys} />
              <Btn label="+" a11y="Up a half step" onPress={() => M.smTool('keyUp')} />
            </Row>
            <Check label="Each time it ends, go on to the next key round the circle" value={!!o.roll} onChange={x => M.smTool('roll', x)} />
          </Tool>
          <Tool title="Chords on the page">
            <Select value={o.chords} onChange={x => M.smTool('chords', x)} options={[{ value: 'off', label: 'Off' }, { value: 'sym', label: 'Chord symbols' }, { value: 'rn', label: 'Roman numerals' }, { value: 'both', label: 'Both' }]} />
            <T small>Worked out from the notes, so take them as a strong guess. V/x is a secondary dominant; a key name marks a modulation.</T>
          </Tool>
          <Tool title="Read ahead">
            <Select value={+o.ahead} onChange={x => M.smTool('ahead', x)} options={[{ value: 0, label: 'Off' }, { value: 1, label: 'Hide the bar being played' }, { value: 2, label: 'Hide that bar and the next' }]} />
            <T small>While it plays, the bar you are on is covered, so your eyes have to stay ahead of your hands.</T>
          </Tool>
          <Tool title="Brush up">
            <Row>{v.brush.map((b: any) => <Chip key={b.id} label={b.label} onPress={() => M.smBStart(b.id)} />)}</Row>
            <T small>A minute on one skill away from the page: the clefs, the key signature, or the chords and voicings in this piece.</T>
          </Tool>
          {!SM.L ? (
            <Tool title="Tricky bars">
              <Btn primary label="Drill the tricky bars" disabled={!v.cells.length} onPress={() => M.smTool('tricky')} />
              <T small>Two bars at a time, hardest first. The ones that take longest come round first next time.</T>
              {v.cells.length ? <Row>{v.cells.map((q: any) => <Chip key={q.from} label={q.label} a11y={q.label + '. Go there'} onPress={() => M.smTool('trickyGo', q.from)} />)}</Row>
                : <T small>Nothing here stands out as harder than the rest.</T>}
            </Tool>
          ) : null}
        </Grid>
      ) : null}
    </Panel>
  );
}
/* where to look for PDFs this screen can read */
function Sources() {
  const [open, setOpen] = useState(false), B = ({ children }: { children: React.ReactNode }) => <T small b>{children}</T>;
  return (
    <View style={{ alignSelf: 'stretch', gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}><T small>{open ? '▾' : '▸'} Where to find free sheet music that works here</T></Pressable>
      {open ? <>
        <T small>• <B>MuseScore-made PDFs</B> read best: OpenScore (openscore.cc) and the public-domain scores on musescore.com export clean PDFs.</T>
        <T small>• <B>CPDL</B> (cpdl.org) and <B>Hymnary.org</B>: four-part hymns and choral pieces, great for reading block chords. Pick the editions typeset in Sibelius, Finale or MuseScore.</T>
        <T small>• <B>IMSLP</B> (imslp.org): the biggest library, but most of it is scans of old printed pages, which this screen cannot read yet. Look for editions marked as typeset.</T>
        <T small>• <B>Mutopia</B> (mutopiaproject.org) is engraved with LilyPond, whose PDFs this screen cannot read yet.</T>
      </> : null}
    </View>
  );
}

export function Sheet() {
  useStore();
  const c = useC(), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const ref = useRef<any>(null), lay = useRef({ pages: 0, sticky: 0, y: {} as Record<number, [number, number]> }), sc = SM.score, req = M.smScroll.use(), top = V.top;
  useEffect(() => { ref.current?.scrollTo({ y: 0, animated: false }); }, [top]);
  /* keep the playing line in view, and bring a lesson's section up under the panel */
  useEffect(() => {
    if (!req) return;
    const p = lay.current.y[req.page]; if (!p) return;
    const y = lay.current.pages + p[0] + p[1] * req.y;
    ref.current?.scrollTo({ y: Math.max(0, req.top ? y - lay.current.sticky - 20 : y - (height - insets.top - insets.bottom) * .45), animated: true });
  }, [req]);
  const col = { width: '100%' as const, maxWidth: 980, alignSelf: 'center' as const };
  const hands = sc && sc.staves === 2 ? ['Right hand', 'Left hand'] : sc ? Array.from({ length: sc.staves }, (_, i) => 'Staff ' + (i + 1)) : [];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <ScrollView ref={ref} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" stickyHeaderIndices={[1]}
        contentContainerStyle={{ paddingTop: 14, paddingBottom: 24, paddingLeft: 16 + insets.left, paddingRight: 16 + insets.right }}>
        <View style={[col, { gap: 14, paddingBottom: 14 }]}>
          <Row spread>
            <View style={{ flexShrink: 1 }}>
              <H2 big>Sheet music</H2>
              <T small>Open a PDF of sheet music and hear it played. The page follows along, and tapping a measure starts from there.</T>
            </View>
            <Row>
              <MidiButtons />
              <Btn primary label="Back to editing" onPress={() => M.sheetOpen(false)} />
            </Row>
          </Row>
          <Panel>
            <MidiStatus drill />
            <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line, borderRadius: 12, paddingVertical: 18, paddingHorizontal: 16, alignItems: 'center', gap: 10 }}>
              <Btn primary label="Choose a PDF" disabled={SM.busy} onPress={M.smPick} />
              <T small style={{ textAlign: 'center' }}>Works with PDFs saved from notation software such as Sibelius, Finale, MuseScore or Dorico, which is how most downloaded sheet music is made. Scans and photos of paper pages are not read yet. The file stays on this device.</T>
              <Sources />
            </View>
            {SM.status.t ? <Status warn={SM.status.warn}>{SM.status.t}</Status> : null}
          </Panel>
          {sc ? (
            <Panel>
              <Row>
                {!SM.L && sc.staves > 1 ? <Row gap={4}>{hands.map((n, i) => <Btn key={n} label={n} pressed={!SM.mute[i]} onPress={() => M.smHand(i)} />)}</Row> : null}
                {!SM.L ? <Check label="Follow repeats" value={SM.follow} onChange={M.smFollow} /> : null}
                <Row><T small>Sound</T><Select value={S.inst} onChange={C.setInst} options={instOptions()} /></Row>
              </Row>
              {V.inst.t ? <Status warn={V.inst.warn}>{V.inst.t}</Status> : null}
              {!SM.L ? (
                <Row>
                  <Btn primary label="Teach me this piece" onPress={() => M.smLStart('piece')} />
                  <Row><T small>Bars at a time</T><Select value={SM.bars} onChange={v => M.smLSet('bars', v)} options={[1, 2, 4, 8].map(v => ({ value: v, label: String(v) }))} /></Row>
                  <Row><T small>Clean runs to move on</T><Select value={SM.goal} onChange={v => M.smLSet('goal', v)} options={[2, 3].map(v => ({ value: v, label: String(v) }))} /></Row>
                  {sc.staves === 2 ? <Check label="Each hand alone first" value={SM.apart} onChange={v => M.smLSet('apart', v)} /> : null}
                  <Check label="Start each section from its skeleton" value={SM.layers} onChange={v => M.smLSet('layers', v)} />
                </Row>
              ) : null}
            </Panel>
          ) : null}
          {sc ? <Tools hands={hands} /> : null}
        </View>
        {/* this row stays at the top of the screen while the pages scroll under it */}
        <View onLayout={e => { lay.current.sticky = e.nativeEvent.layout.height; }} style={{ backgroundColor: c.bg }}>
          {sc ? <View style={[col, { paddingBottom: 14, paddingTop: 4 }]}>{SM.B ? <Brush /> : SM.L ? <Lesson /> : <Transport />}</View> : null}
        </View>
        <View style={col} onLayout={e => { lay.current.pages = e.nativeEvent.layout.y; }}>
          {sc ? sc.pages.map((_: any, i: number) => <Page key={i} i={i} onY={(j, y, h) => { lay.current.y[j] = [y, h]; }} />) : null}
        </View>
      </ScrollView>
      {sc ? <View style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: c.surface, paddingVertical: 6, paddingLeft: 8 + insets.left, paddingRight: 8 + insets.right }}><Keys /></View> : null}
    </View>
  );
}
