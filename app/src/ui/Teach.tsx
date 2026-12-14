/* Teaching mode: the website's #teachView. */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { F } from '../core/theme';
import { useStore } from '../core/store';
import * as C from '../core/controller';
import { SheetRow } from '../core/svg';
import { Badge, Btn, Chip, Field, Grid, H2, H3, Panel, Row, Seg, Select, Slider, Swatches, T, Tag, Xml, useC } from './kit';
import { Empty, KbPicture, PianoKeys } from './music';
import { Screen } from './screen';
import { Status, instOptions, keyOptions } from './Main';

const { S, V, TM } = C;

/* the whole exercise on one sheet; tap a bar to hear it and see it on the keys */
function Sheet({ rows }: { rows: SheetRow[] }) {
  const c = useC(), [w, setW] = useState(0);
  return (
    <View onLayout={e => { const nw = e.nativeEvent.layout.width; setW(nw); C.setWidth('tSheet', nw + 22); }} style={{ gap: 6 }}>
      {w ? rows.map((r, k) => {
        const scale = w / r.VW, h = r.H * scale;
        return (
          <View key={k}>
            {r.hd ? <><Text style={{ fontFamily: F.display, fontSize: 16, color: c.ink, marginTop: k ? 10 : 0 }}>{r.hd.title}</Text><T style={{ fontSize: 15.2, lineHeight: 22.8, maxWidth: 700, marginBottom: 2 }}>{r.hd.think}</T></> : null}
            <Pressable style={{ width: w, height: h }} onPress={e => { const x = e.nativeEvent.locationX / scale, b = r.bars.find(q => x >= q.x && x < q.x + q.w); if (b) C.teach.tapBar(b.i); }}>
              <View pointerEvents="none"><Xml xml={r.xml} width={w} height={h} /></View>
            </Pressable>
          </View>
        );
      }) : null}
    </View>
  );
}

export function Teach() {
  useStore();
  const c = useC(), t = V.t, card = t.card;
  const box = { borderWidth: 1, borderColor: c.line, borderRadius: 12 };
  return (
    <Screen maxWidth={900} pad={[14, 16, 48]}>
      <View style={{ gap: 14 }}>
        <Row spread>
          <View style={{ flexShrink: 1 }}><H2 big>Teaching mode</H2><T small>{t.srcLine}</T></View>
          <Btn primary label="Back to editing" onPress={() => C.teachOpen(false)} />
        </Row>
        <Panel>
          <Row spread>
            <H2>Your melody</H2>
            <Row>
              <Btn primary={!t.recOn} rec={t.recOn} label={t.rec} onPress={C.teach.rec} />
              {t.undoHidden ? null : <Btn label="Undo note" onPress={C.teach.undo} />}
              <Btn label={V.mel.playing ? 'Stop' : 'Play melody'} disabled={t.melPlayDisabled} onPress={C.playMelody} />
            </Row>
          </Row>
          <PianoKeys a11y="On-screen piano for your melody" onDown={C.kbDown} onUp={C.kbUp} />
          <Row>
            <Btn label="Octave −" a11y="Shift keys down an octave" onPress={() => C.octave(-1)} />
            <Btn label="Octave +" a11y="Shift keys up an octave" onPress={() => C.octave(1)} />
            <Row><T small>Key</T><Select a11y="Key of the melody" value={S.keySel} onChange={C.teach.key} options={keyOptions()} /></Row>
            <Status style={{ flex: 1, minWidth: 220 }}>{t.melStatus}</Status>
          </Row>
        </Panel>
        <Panel>
          <Row>
            <Field label="Practise"><Select value={TM.topic} onChange={v => C.teach.set('topic', v)} options={t.topics} /></Field>
            <Field label="Exercise"><Select value={TM.drill} onChange={v => C.teach.set('drill', v)} options={t.drills} /></Field>
            {t.srcHidden ? null : <Field label="Chords from"><Select value={TM.src} onChange={C.teach.src} options={t.srcs} /></Field>}
            {t.lkeyHidden ? null : <Field label="Key of the lesson"><Select value={TM.lkey} onChange={v => C.teach.set('lkey', +v)} options={C.lessonKeys()} /></Field>}
            {t.sizeHidden ? null : <Field label="Chord size"><Select value={TM.size} onChange={v => C.teach.set('size', v)} options={[{ value: '3', label: 'Triads' }, { value: '7', label: 'Sevenths' }]} /></Field>}
            {t.handHidden ? null : <Field label="Hand"><Select value={TM.hand} onChange={v => C.teach.set('hand', v)} options={[{ value: 'rh', label: 'Right' }, { value: 'lh', label: 'Left' }, { value: 'both', label: 'Both' }]} /></Field>}
            {t.orderHidden ? null : <Field label="Order"><Select value={TM.order} onChange={v => C.teach.set('order', v)} options={[{ value: 'seq', label: 'In order' }, { value: 'shuf', label: 'Shuffled' }]} /></Field>}
            <Field label="Sound"><Select value={S.inst} onChange={C.setInst} options={instOptions()} /></Field>
            <Btn label="Load a song (MIDI file)" onPress={C.pickSong} />
          </Row>
          {V.inst.t ? <T small warn={V.inst.warn}>{V.inst.t}</T> : null}
          <T small>{t.about}</T>
        </Panel>
        {t.n ? (
          <Panel>
            <Row spread>
              <Row>
                <Btn label="← Back" a11y="Previous step" disabled={t.prevDisabled} onPress={() => C.teach.go(-1)} />
                <Select a11y="Go to step" value={TM.i} onChange={v => C.teach.jump(+v)} options={t.jump} style={{ maxWidth: 300 }} />
                <Btn primary label="Next →" a11y="Next step" disabled={t.nextDisabled} onPress={() => C.teach.go(1)} />
              </Row>
              <Row><Badge>{t.prog}</Badge><Btn label={t.got} pressed={t.gotOn} onPress={C.teach.got} /></Row>
            </Row>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: c.line, overflow: 'hidden' }}><View style={{ height: 4, width: (t.bar * 100 + '%') as any, backgroundColor: c.accent }} /></View>
            <Row><Seg value={t.sheetOn ? 'sheet' : 'step'} onChange={C.teach.view} items={[{ value: 'sheet', label: 'All on one sheet' }, { value: 'step', label: 'One at a time' }]} /></Row>
            <Row>
              {t.presets.map((p: any) => <Chip key={p.k} label={p.label} pinned={p.on} onPress={() => C.teach.preset(p.k)} />)}
              <View style={{ width: 1, height: 20, backgroundColor: c.line }} />
              <T small>Showing</T>
              {t.shows.map((p: any) => <Chip key={p.k} tog label={p.label} pressed={p.on} onPress={() => C.teach.show(p.k)} />)}
            </Row>
            <Row>
              <Btn primary label="Hear it" onPress={C.teach.hear} />
              <Btn label="Hear it broken" onPress={C.teach.broken} />
              {t.melHidden ? null : <Btn label="With the melody" onPress={C.teach.mel} />}
              <Btn label={t.run} onPress={C.teach.run} />
              {t.peekHidden ? null : <Btn label={t.peek} pressed={t.peekOn} onPress={C.teach.peek} />}
              <Row gap={6} style={{ flexWrap: 'nowrap' }}><T small>Tempo slower</T><Slider a11y="Tempo, slower to faster" min={.5} max={2.5} step={.05} value={C.tSpeed()} onChange={C.teach.tempo} /><T small>faster</T></Row>
            </Row>
            {t.sheetOn && t.sheet ? <View style={[box, { padding: 10 }]}><Sheet rows={t.sheet} /></View> : null}
            <View style={[box, { padding: 14, gap: 10 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ flexShrink: 1 }}>
                  {card.nameHidden ? <Text style={{ fontFamily: F.displayMed, fontSize: 18.4, color: c.muted, paddingVertical: 9 }}>Name hidden</Text> : <>
                    <Text style={{ fontFamily: F.display, fontSize: 44, lineHeight: 46, letterSpacing: -.9, color: c.ink }}>{card.sym}</Text>
                    <Text style={{ fontFamily: F.bodySemi, fontSize: 16.8, lineHeight: 21.8, color: c.accent, marginTop: 6 }}>{card.label}</Text>
                  </>}
                </View>
                <Text style={{ fontFamily: F.monoMed, fontSize: 14.4, color: c.muted, textAlign: 'right' }}>{card.ctx}</Text>
              </View>
              {card.melline ? <Text style={{ fontFamily: F.mono, fontSize: 12.8, color: c.muted }}>{card.melline}</Text> : null}
              {card.how ? <T style={{ maxWidth: 620 }}>{card.how}</T> : null}
              <KbPicture xml={card.kb.xml} lo={card.kb.lo} hi={card.kb.hi} centre={card.kb.mid} dots={C.tDots} onDown={C.teach.keyDown} onUp={C.teach.keyUp} />
              {card.kbNote ? <T small>{card.kbNote}</T> : null}
              {card.foot ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, columnGap: 24, alignItems: 'center' }}>
                  {card.foot.staff ? <Xml xml={card.foot.staff} width={190} height={190 * 172 / 148} /> : null}
                  {card.foot.notes ? (
                    <View>
                      {([['lh', 'LH'], ['rh', 'RH'], ['top', 'Top']] as const).map(([k, lab]) => card.foot.notes[k] ? (
                        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 32 }}><Tag kind={k === 'top' ? 'mel' : k}>{lab}</Tag><Text style={{ fontFamily: F.mono, fontSize: 16, color: c.ink }}>{card.foot.notes[k]}</Text></View>
                      ) : null)}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 14 }}>
              <Grid min={240} gap={28} rowGap={12}>
                <View>
                  <H3>{t.coach.h}</H3>
                  {t.coach.think ? <T style={{ maxWidth: 580, marginBottom: 12 }}>{t.coach.think}</T> : null}
                  {t.coach.tryThis ? <H3>Try this</H3> : null}
                  {t.coach.how.map((x: string, i: number) => <View key={i} style={{ flexDirection: 'row', marginBottom: 4 }}><T style={{ width: 22 }}>{(i + 1) + '.'}</T><T style={{ flex: 1 }}>{x}</T></View>)}
                </View>
                <View><H3>Make it yours</H3><T>{t.coach.yours}</T></View>
              </Grid>
            </View>
          </Panel>
        ) : <Empty>{t.empty}</Empty>}
        <Swatches playing />
        <T small>Nothing here is graded. Tap the keys of the picture (on a narrow screen it slides sideways), or play your MIDI piano, and the dots show where your hands are. On the sheet, tap a bar to hear it and see it on the keys.</T>
      </View>
    </Screen>
  );
}
