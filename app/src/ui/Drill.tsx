/* Drills and flash cards: the website's #drillView and #flashView. */
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { F } from '../core/theme';
import { useStore } from '../core/store';
import * as C from '../core/controller';
import { Badge, Btn, Chip, Field, Grid, Full, H2, MultiSelect, Panel, Row, Select, Slider, T, Xml, useC } from './kit';
import { KbPicture } from './music';
import { BelowFold, Screen } from './screen';
import { MidiButtons, MidiStatus, instOptions } from './Main';

const { S, V, DR, FL } = C;
const lvColor = (c: any, lv: string) => lv === 'work' ? c.warn : lv === 'learn' ? c.lh : lv === 'master' ? c.rh : c.line;

function Msg({ m }: { m: { t: string; cls: string } }) {
  const c = useC();
  return <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.bodySemi, fontSize: 16.8, lineHeight: 22.7, color: m.cls === 'good' ? c.rh : m.cls === 'bad' ? c.warn : c.ink }}>{m.t}</Text>;
}
/* the one thing to remember for this drill, always on screen */
function Trick({ t, f }: { t: string; f?: string }) {
  const c = useC();
  return t ? <View style={{ borderLeftWidth: 4, borderLeftColor: c.accent, backgroundColor: c.accent08, borderTopRightRadius: 10, borderBottomRightRadius: 10, paddingVertical: 10, paddingHorizontal: 14 }}>
    <Text style={{ fontFamily: F.bodyMed, fontSize: 16.8, lineHeight: 23.5, color: c.ink }}><Text style={{ fontFamily: F.bodySemi, color: c.accent }}>Trick  </Text>{t}</Text>
    {f ? <Text style={{ fontFamily: F.bodyMed, fontSize: 16.8, lineHeight: 23.5, color: c.ink, marginTop: 6 }}><Text style={{ fontFamily: F.bodySemi, color: c.accent }}>Fingers  </Text>{f}</Text> : null}</View> : null;
}
/* chords by number: a row per key round the circle, a column per chosen numeral */
function NumTable({ table }: { table: any }) {
  const c = useC();
  const cell = { paddingVertical: 7, paddingHorizontal: 10, width: 86 }, key = { ...cell, width: 64 };
  return (
    <ScrollView horizontal>
      <View>
        <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.line }}>
          <Text style={[key, { fontFamily: F.display, fontSize: 16, color: c.muted }]}>Key</Text>
          {table.heads.map((h: string, i: number) => <Text key={i} style={[cell, { fontFamily: F.display, fontSize: 16, color: c.muted }]}>{h}</Text>)}
        </View>
        {table.rows.map((r: any) => (
          <View key={r.key} style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: r.on ? c.accent14 : 'transparent' }}>
            <Text style={[key, { fontFamily: F.display, fontSize: 16, color: c.ink }]}>{r.key}</Text>
            {r.cells.map((x: string, i: number) => <Text key={i} style={[cell, { fontFamily: F.monoMed, fontSize: 16, color: c.ink }]}>{x}</Text>)}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
function Slots({ slots }: { slots: any[] }) {
  const c = useC();
  return (
    <View accessibilityLabel="Notes as you play them" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {slots.map((s, i) => s.turn ? <View key={i} style={{ width: '100%', height: 0 }} />
        : s.bar ? <T small key={i} style={{ marginRight: -2 }}>{s.bar}</T>
        : (
          <View key={i} style={{ minWidth: s.fing ? 52 : 40, height: s.fing ? 54 : 40, paddingHorizontal: 6, borderWidth: s.cur ? 2.5 : 1.5, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
            borderColor: s.play ? c.accent : s.ok ? (s.miss ? c.warn : c.rh) : s.cur ? (s.miss ? c.warn : c.accent) : c.line, backgroundColor: s.play ? c.accent08 : s.ok ? (s.miss ? c.warn : c.rh) : 'transparent' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontFamily: F.monoMed, fontSize: 15.2, color: s.ok ? '#fff' : s.cur && s.miss ? c.warn : c.muted }}>{s.t}</Text>
            {s.small ? <Text style={{ fontFamily: F.monoMed, fontSize: 12, marginLeft: 4, opacity: .85, color: s.ok ? '#fff' : c.muted }}>{s.small}</Text> : null}
            </View>
            {s.fing ? <Text style={{ fontFamily: F.monoMed, fontSize: 15.2, color: s.ok ? '#fff' : c.accent }}>{s.fing}</Text> : null}
          </View>
        ))}
    </View>
  );
}

export function Drill() {
  useStore();
  const c = useC(), o = V.d, ref = o.ref, { width: ww, height: wh } = useWindowDimensions(), [pw, setPw] = useState(0);
  if (!o.kb) return null;
  const read = !!o.staff, side = read && ww > wh * 1.3 && wh < 560;
  const sw = read ? Math.round(Math.min(o.staff.w * 2.1, side ? pw * .55 : pw, (side ? Math.min(Math.max(wh * .55, 90), 240) : Math.min(Math.max(wh * .34, 100), 200)) * o.staff.w / 78)) : 0;
  const kb = <KbPicture xml={o.kb.xml} lo={o.kb.lo} hi={o.kb.hi} dots={C.dDots} onDown={C.drill.keyDown} onUp={C.drill.keyUp} maxH={read ? (side ? Math.min(Math.max(wh * .5, 80), 240) : Math.min(Math.max(wh * .3, 90), 240)) : undefined} />;
  return (
    <Screen maxWidth={900} pad={[14, 16, 48]}>
      <View style={{ gap: 14 }}>
        <Row spread>
          <View style={{ flexShrink: 1 }}><H2 big>Drills</H2><T small>Play what it asks for. It checks every note.</T></View>
          <Row><MidiButtons /><Btn label="Flash cards" onPress={() => C.flashOpen(true)} /><Btn primary label="Back to editing" onPress={() => C.drillOpen(false)} /></Row>
        </Row>
        <MidiStatus drill />
        <Panel>
          <Row>
            <Field label="Drill"><Select value={DR.kind} onChange={C.drill.kind} options={C.drill.kinds()} /></Field>
            <Field label="Order"><Select value={DR.order} onChange={C.drill.order} options={[{ value: 'smart', label: 'Adaptive: weakest most often' }, { value: 'fifths', label: 'Circle of fifths' }, { value: 'chrom', label: 'Up by half steps' }, { value: 'shuf', label: 'Shuffled' }]} /></Field>
            {o.tonicsHidden ? null : <Field label="Keys"><MultiSelect a11y="Keys to drill" text={o.tonicsText} options={o.tonics.map((q: any) => ({ value: q.k, label: q.label, on: q.on }))} onToggle={C.drill.tonic} /></Field>}
            {o.pulseHidden ? null : <Field label="Beats a chord"><Select value={DR.pulse} onChange={v => C.drill.pulse(+v)} options={[{ value: 4, label: 'Four' }, { value: 2, label: 'Two' }, { value: 1, label: 'One' }, { value: 0, label: 'No click' }]} /></Field>}
            {o.plenHidden ? null : <Field label="Notes at a time"><Select value={DR.plen} onChange={v => C.drill.plen(+v)} options={[{ value: 1, label: 'One' }, { value: 4, label: 'Four' }, { value: 8, label: 'Eight' }]} /></Field>}
            {o.dirHidden ? null : <Field label="Direction"><Select value={DR.dir} onChange={C.drill.dir} options={[{ value: 'up', label: 'Up one octave' }, { value: 'updown', label: 'Up and back down' }]} /></Field>}
            <Field label="Sound"><Select value={S.inst} onChange={C.setInst} options={instOptions()} /></Field>
          </Row>
          {o.qualHidden ? null : <Row><T small>{o.qualText}</T>{o.quals.map((q: any) => <Chip key={q.k} tog label={q.label} pressed={q.on} style={{ minHeight: 34 }} onPress={() => C.drill.qual(q.k)} />)}</Row>}
          {V.inst.t ? <T small warn={V.inst.warn}>{V.inst.t}</T> : null}
        </Panel>
        <Panel>
          {o.board.focus ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 12, alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: c.warn, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 }}>
              <Text style={{ fontFamily: F.bodySemi, fontSize: 16, color: c.warn, flexShrink: 1 }}>{o.board.focus}</Text><Chip label="End session" onPress={C.drill.focusEnd} />
            </View>
          ) : null}
          <Row spread>
            <View style={{ flexShrink: 1 }}>
              <T small>{o.ask}</T>
              {read ? null : <Text style={{ fontFamily: F.display, fontSize: 54, lineHeight: 56, letterSpacing: -1, color: c.ink }}>{o.name}</Text>}
            </View>
            <Badge>{o.prog}</Badge>
          </Row>
          {read ? null : <Trick t={o.trick} f={o.fingers} />}
          {read ? (
            /* reading: the staff with the keys right under it (side by side on a short, wide screen), sized so both are on screen at once */
            <View onLayout={e => { const nw = Math.round(e.nativeEvent.layout.width); if (nw !== pw) setPw(nw); }} style={{ flexDirection: side ? 'row' : 'column', gap: side ? 16 : 10, alignItems: side ? 'center' : 'stretch' }}>
              {pw ? <Xml xml={o.staff.xml} width={sw} ratio={o.staff.w / 78} /> : null}
              <View style={side ? { flex: 1, minWidth: 0 } : null}>{kb}</View>
            </View>
          ) : <Slots slots={o.slots || []} />}
          {/* reading keeps room for the messages, so nothing moves when a note is played */}
          <View style={read ? { minHeight: 68 } : null}>{o.msg ? <Msg m={o.msg} /> : null}</View>
          {o.count || read ? <Text style={{ fontFamily: F.bodyMed, fontSize: 14.7, lineHeight: 19.9, color: c.rh, minHeight: read ? 60 : undefined }}>{o.count || ''}</Text> : null}
          {o.play ? (
            <Row>
              <Btn label={o.play.on ? '■ Stop' : '▶ Play'} primary={o.play.on} onPress={C.drill.play} style={{ minWidth: 104 }} />
              <Btn label="Back to start" disabled={o.play.top} onPress={C.drill.top} />
              <Btn label="−" a11y="Slower" onPress={() => C.drill.tempo(o.play.bpm - 5)} style={{ minWidth: 44 }} />
              <Slider a11y="Tempo in beats per minute" min={20} max={160} step={1} value={o.play.bpm} onChange={C.drill.tempo} width={220} />
              <Btn label="+" a11y="Faster" onPress={() => C.drill.tempo(o.play.bpm + 5)} style={{ minWidth: 44 }} />
              <T mono>{o.play.bpm + ' BPM'}</T>
            </Row>
          ) : null}
          <Row>
            {o.play ? null : <Btn label="Hear it" onPress={C.drill.hear} />}
            <Btn label={o.show} pressed={o.showOn} onPress={C.drill.show} />
            <Btn label="Start over" onPress={C.drill.again} />
            <Btn primary label="Next →" onPress={C.drill.next} />
          </Row>
          {read ? <Trick t={o.trick} /> : kb}
          {o.fing ? <T small>{o.fing.map((p: any, i: number) => p.m ? <Text key={i} style={{ fontFamily: F.mono }}>{p.m}</Text> : p.t)}</T> : null}
          <Row>
            {o.keys.map((k: any) => (
              <Chip key={k.k} label={k.short} a11y={k.label} current={k.cur} fill={k.done ? c.rh : undefined} style={{ minWidth: 44, minHeight: 34 }} onPress={() => C.drill.pick(k.k)}>
                <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, height: 3, width: (k.pc + '%') as any, backgroundColor: k.done ? '#fff' : lvColor(c, k.lv) }} />
              </Chip>
            ))}
          </Row>
          {o.resetHidden ? null : <Row><Chip label="Clear the ticks" onPress={C.drill.reset} /></Row>}
        </Panel>
        <Panel>
          <Row spread>
            <View><H2>Your progress</H2><T small>{o.board.sum}</T></View>
            <Row><Btn label="Focus on my weakest three" disabled={o.board.focusDisabled} onPress={C.drill.focus} /><Chip label={o.forgetArmed ? 'Tap again to reset' : 'Reset mastery for this drill'} onPress={C.drill.forget} /></Row>
          </Row>
          <View style={{ gap: 2 }}>
            {o.board.secs.length ? o.board.secs.map((s: any) => (
              <View key={s.title}>
                <Text style={{ fontFamily: F.display, fontSize: 13.1, color: c.muted, textTransform: 'uppercase', letterSpacing: .5, marginTop: 10, marginBottom: 2 }}>{s.title}</Text>
                {s.rows.map((r: any) => (
                  <Pressable key={r.k} onPress={() => C.drill.boardPick(r.k)} style={({ pressed }) => ({ paddingVertical: 6, paddingHorizontal: 4, borderRadius: 8, backgroundColor: pressed ? c.accent08 : 'transparent' })}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text numberOfLines={1} style={{ fontFamily: F.bodySemi, fontSize: 15.2, color: c.ink, width: 150 }}>{r.label}</Text>
                      <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.line, overflow: 'hidden' }}><View style={{ height: 8, borderRadius: 4, width: (r.pct + '%') as any, backgroundColor: lvColor(c, r.lv) }} /></View>
                      <Text style={{ fontFamily: F.monoMed, fontSize: 13.6, color: c.ink, width: 44, textAlign: 'right' }}>{r.pct + '%'}</Text>
                    </View>
                    <Text style={{ fontFamily: F.body, fontSize: 12.5, color: c.muted, marginTop: 4 }}>{r.small}</Text>
                  </Pressable>
                ))}
              </View>
            )) : <T small>Nothing scored yet. Finish an item and it will show up here.</T>}
          </View>
          <T small>Only your first go at an item counts each time it comes up. Clean and quick scores highest. The score fades if you leave an item alone. 80% and up is mastered. Adaptive order asks for your weakest items more often. If three items keep going wrong, a focus session starts and repeats just those three.</T>
        </Panel>
        <T small>{o.help}</T>
        {ref ? (
          <BelowFold>
            <Panel>
              <View><H2 style={{ marginBottom: 2 }}>{ref.title}</H2><T small>{ref.text}</T></View>
              {ref.kind === 'num' ? <NumTable table={ref.table} /> : (
                <Grid min={ref.wide ? 210 : 150} gap={16} rowGap={14}>
                  {ref.groups.flatMap((g: any, gi: number) => [
                    g.b ? <Full full key={'g' + gi}><View style={{ marginTop: 6 }}><Text style={{ fontFamily: F.display, fontSize: 16.8, color: c.ink }}>{g.b}</Text><T small>{g.small}</T></View></Full> : null,
                    ...g.figs.map((f: any, i: number) => (
                      <View key={gi + ':' + i} style={{ gap: 4 }}>
                        <Xml xml={f.xml} ratio={f.ratio} />
                        <Text style={{ fontFamily: F.display, fontSize: 14.4, color: c.ink }}>{f.b}</Text>
                        <Text style={{ fontFamily: F.mono, fontSize: 14.4, color: c.ink }}>{f.cap}</Text>
                      </View>
                    )),
                  ])}
                </Grid>
              )}
            </Panel>
          </BelowFold>
        ) : null}
      </View>
    </Screen>
  );
}

export function Flash() {
  useStore();
  const c = useC(), o = V.f;
  if (!o.msg) return null;
  const optStyle = (x: any) => {
    const bg = x.cls === 'ok' ? c.rh : x.cls === 'bad' ? c.warn : x.pressed ? c.ink : c.surface;
    return { bg, fg: x.cls === 'ok' || x.cls === 'bad' || x.pressed ? c.bg : c.ink, border: x.cls === 'missed' ? c.rh : x.cls === 'ok' || x.cls === 'bad' || x.pressed ? bg : c.line };
  };
  const opt = (x: any, key: any, onPress: () => void) => {
    const s = optStyle(x);
    return (
      <Pressable key={key} disabled={x.disabled} accessibilityRole="button" accessibilityState={{ selected: !!x.pressed, disabled: !!x.disabled }} onPress={onPress}
        style={{ minHeight: 56, paddingVertical: 12, paddingHorizontal: 16, borderWidth: x.cls === 'missed' ? 2 : 1.5, borderStyle: x.cls === 'missed' ? 'dashed' : 'solid', borderColor: s.border, backgroundColor: s.bg, borderRadius: 12, flexDirection: 'row', alignItems: 'baseline', justifyContent: o.fset ? 'center' : 'flex-start', opacity: x.cls === 'dim' ? .5 : 1 }}>
        <Text style={{ fontFamily: F.monoMed, fontSize: 12.5, color: s.fg === c.ink ? c.muted : s.fg, opacity: s.fg === c.ink ? 1 : .8, marginRight: 10 }}>{x.n}</Text>
        <Text style={{ fontFamily: o.fset ? F.monoMed : F.bodyMed, fontSize: 17.9, lineHeight: 23.3, color: s.fg, flexShrink: 1 }}>{x.t}</Text>
      </Pressable>
    );
  };
  return (
    <Screen maxWidth={640} pad={[14, 16, 48]}>
      <View style={{ gap: 14 }}>
        <Row spread>
          <View style={{ flexShrink: 1 }}><H2 big>Flash cards</H2><T small>The drills without a piano: tap the answer. Cards you miss come round more often.</T></View>
          <Row><Btn label="Piano drills" onPress={C.flash.toDrills} /><Btn primary label="Back to editing" onPress={() => C.flashOpen(false)} /></Row>
        </Row>
        <Panel>
          <Field label="Deck"><Select wide value={FL.deck} onChange={C.flash.deck} options={C.flash.decks()} /></Field>
          <T small>{o.about}</T>
          {o.quals ? <Row><T small>{o.quals.text}</T>{o.quals.items.map((q: any) => <Chip key={q.k} tog label={q.label} pressed={q.on} style={{ minHeight: 36 }} onPress={() => C.flash.qual(q.k)} />)}</Row> : null}
        </Panel>
        <Panel style={{ gap: 12 }}>
          <Row spread><T small style={{ flexShrink: 1 }}>{o.ask}</T><Badge>{o.prog}</Badge></Row>
          {o.q ? <Text style={{ fontFamily: F.display, fontSize: 36, lineHeight: 41.4, letterSpacing: -.36, color: c.ink }}>{o.q}</Text> : null}
          {o.playHidden ? null : <Btn label="▶ Play it again" onPress={C.flash.hear} style={{ minHeight: 72, borderRadius: 14 }} textStyle={{ fontSize: 19.2 }} />}
          {o.fset
            ? <Grid min={130} gap={10}>{[...o.opts.map((x: any) => opt(x, x.pc, () => C.flash.toggle(x.pc))), o.check ? <Full full key="check"><Btn primary label="Check" onPress={() => C.flash.answer()} style={{ minHeight: 56, borderRadius: 12 }} textStyle={{ fontSize: 17.9 }} /></Full> : null]}</Grid>
            : <View style={{ gap: 10 }}>{o.opts.map((x: any) => opt(x, x.i, () => C.flash.answer(x.i)))}</View>}
          {o.msg.t ? <Msg m={o.msg} /> : null}
          {o.why ? <T style={{ fontSize: 15.7, lineHeight: 23.5 }}>{o.why}</T> : null}
          <Row>
            {o.hearHidden ? null : <Btn label="Hear it" onPress={C.flash.hear} style={{ minHeight: 50, paddingHorizontal: 20, flexGrow: 1, flexBasis: 140 }} textStyle={{ fontSize: 16.3 }} />}
            <Btn primary label={o.next} onPress={C.flash.next} style={{ minHeight: 50, paddingHorizontal: 20, flexGrow: 1, flexBasis: 140 }} textStyle={{ fontSize: 16.3 }} />
          </Row>
          {o.tally ? <T small>{o.tally}</T> : null}
        </Panel>
        <Panel>
          <Row spread><H2>Your progress</H2>{o.forgetHidden ? null : <Chip label={o.forgetArmed ? 'Tap again to reset' : 'Reset this deck'} onPress={C.flash.forget} />}</Row>
          <T small>{o.sum}</T>
          <T small>Each card is scored the way the drills score an item: right first time and quick counts most, and it fades if you leave it alone. 80% and up counts as mastered.</T>
        </Panel>
        {o.ref ? (
          <BelowFold>
            <Panel>
              <View><H2>The chosen numbers in every key</H2><T small>Each number you picked and the chord it is, round the circle of fifths. The key on the card is marked once you have answered. Scroll back up to be tested on them.</T></View>
              <NumTable table={o.ref} />
            </Panel>
          </BelowFold>
        ) : null}
      </View>
    </Screen>
  );
}
