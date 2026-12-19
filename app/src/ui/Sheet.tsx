/* Sheet music: the website's #sheetView. A PDF's own pages, with the playing measure, notes and keys lit, and lessons. */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { F } from '../core/theme';
import { useStore } from '../core/store';
import * as C from '../core/controller';
import * as M from '../core/sheet';
import { Btn, Check, Chip, H2, Panel, Row, Select, Slider, T, useC } from './kit';
import { useSafeAreaInsets } from './safe';
import { MidiButtons, MidiStatus, Status, instOptions } from './Main';

const { S, V } = C, { SM } = M;
const PAPER = { shade: 'rgba(15,107,92,.13)', section: 'rgba(53,88,214,.09)', cursor: '#dd4f1c', odd: '#a15c00', missed: '#c8102e', staff: ['#0c8f7a', '#3558d6', '#dd4f1c'] };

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
    const ms: number[] = SM.score.measures.flatMap((m: any) => m.notes.map((n: any) => n.midi));
    let lo = Math.min(48, ...ms), hi = Math.max(72, ...ms); lo -= lo % 12; hi += 11 - hi % 12; hi = Math.min(hi + 1, 108); lo = Math.max(lo, 21);
    const white: number[] = [], black: { m: number; at: number }[] = [];
    for (let n = lo; n <= hi; n++) { if (isB(n)) black.push({ m: n, at: white.length }); else white.push(n); }
    return { white, black };
  }, [SM.score]);
  const col = (m: number, base: string) => { const k = cur.keys[m]; return k === 's0' ? c.rh : k === 's1' ? c.lh : k ? c.mel : base; };
  return (
    <View accessibilityLabel="Keyboard showing the notes being played" style={{ height: 62, flexDirection: 'row' }}>
      {range.white.map(m => <View key={m} style={{ flex: 1, backgroundColor: col(m, c.keyWhite), borderWidth: .5, borderColor: c.keyLine, borderRadius: 2 }} />)}
      {range.black.map(b => <View key={b.m} style={{ position: 'absolute', top: 0, height: '62%', width: (60 / range.white.length) + '%' as any, left: ((b.at - .3) * 100 / range.white.length) + '%' as any, backgroundColor: col(b.m, c.keyBlack), borderRadius: 2 }} />)}
    </View>
  );
}
function Transport() {
  return (
    <Panel style={{ paddingVertical: 10, paddingHorizontal: 14, gap: 8 }}>
      <Row>
        <Btn primary label={SM.playing ? 'Pause' : 'Play'} onPress={M.smPlay} style={{ minWidth: 92 }} />
        <Btn label="From the start" onPress={() => M.smSeek(0)} />
        <T small>Tempo</T>
        <Slider a11y="Tempo" value={SM.bpm} min={30} max={220} step={1} onChange={M.smTempo} width={200} />
        <T small mono>{SM.bpm} bpm</T>
      </Row>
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
                  <Btn primary label="Teach me this piece" onPress={M.smLStart} />
                  <Row><T small>Bars at a time</T><Select value={SM.bars} onChange={v => M.smLSet('bars', v)} options={[1, 2, 4, 8].map(v => ({ value: v, label: String(v) }))} /></Row>
                  <Row><T small>Clean runs to move on</T><Select value={SM.goal} onChange={v => M.smLSet('goal', v)} options={[2, 3].map(v => ({ value: v, label: String(v) }))} /></Row>
                  {sc.staves === 2 ? <Check label="Each hand alone first" value={SM.apart} onChange={v => M.smLSet('apart', v)} /> : null}
                </Row>
              ) : null}
            </Panel>
          ) : null}
        </View>
        {/* this row stays at the top of the screen while the pages scroll under it */}
        <View onLayout={e => { lay.current.sticky = e.nativeEvent.layout.height; }} style={{ backgroundColor: c.bg }}>
          {sc ? <View style={[col, { paddingBottom: 14, paddingTop: 4 }]}>{SM.L ? <Lesson /> : <Transport />}</View> : null}
        </View>
        <View style={col} onLayout={e => { lay.current.pages = e.nativeEvent.layout.y; }}>
          {sc ? sc.pages.map((_: any, i: number) => <Page key={i} i={i} onY={(j, y, h) => { lay.current.y[j] = [y, h]; }} />) : null}
        </View>
      </ScrollView>
      {sc ? <View style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: c.surface, paddingVertical: 6, paddingLeft: 8 + insets.left, paddingRight: 8 + insets.right }}><Keys /></View> : null}
    </View>
  );
}
