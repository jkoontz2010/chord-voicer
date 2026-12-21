/* The musical pieces every screen shares: the playable keyboard, the tappable keyboard picture,
   a voicing with its diagram, and the score with its moving playhead. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Rect } from 'react-native-svg';
import { F } from '../core/theme';
import { KBH, Sys, kbDots, kbKeyAt, kbSvg, kbWidth, vName } from '../core/svg';
import { S, cursor, lit, noteName, setWidth } from '../core/controller';
import { T, Tag, Xml, useC } from './kit';
import { place, useScreen } from './screen';

const isB = (n: number) => [1, 3, 6, 8, 10].includes(n % 12);

/* the fingers of a touch event, each with its place inside the view that listens.
   On the device React Native gives locationX/Y (the children take no touches, so it is relative to that view);
   the web build used for testing gets raw browser touches and works it out from the view's box. */
export const pts = (e: any) => {
  const list = Array.from(e.nativeEvent.changedTouches || []) as any[];
  if (list.length && list[0].locationX == null && e.currentTarget?.getBoundingClientRect) {
    const r = e.currentTarget.getBoundingClientRect();
    return list.map(t => ({ identifier: t.identifier, locationX: t.clientX - r.left, locationY: t.clientY - r.top }));
  }
  return list;
};

/* the on-screen piano: two octaves from S.base, any number of fingers at once */
export function PianoKeys({ onDown, onUp, a11y }: { onDown: (m: number) => void; onUp: (m: number) => void; a11y: string }) {
  const c = useC(), on = lit.use(), { lock } = useScreen(), size = useRef({ w: 1, h: 128 }), fingers = useRef(new Map<any, number>());
  const lo = S.base, hi = S.base + 24;
  const whites = useMemo(() => { const w: number[] = []; for (let n = lo; n <= hi; n++) if (!isB(n)) w.push(n); return w; }, [lo]);
  const ww = 100 / whites.length;
  const keyAt = (x: number, y: number) => {
    const { w, h } = size.current, px = x / w * 100;
    if (y <= h * .6) for (let n = lo; n <= hi; n++) if (isB(n)) { const left = (whites.indexOf(n - 1) + 1) * ww - ww * .31; if (px >= left && px <= left + ww * .62) return n; }
    return whites[Math.max(0, Math.min(whites.length - 1, Math.floor(px / ww)))];
  };
  const down = (e: any) => { pts(e).forEach((t: any) => { const m = keyAt(t.locationX, t.locationY); fingers.current.set(t.identifier, m); onDown(m); }); lock(true); };
  const up = (e: any) => { pts(e).forEach((t: any) => { const m = fingers.current.get(t.identifier); if (m != null) { fingers.current.delete(t.identifier); onUp(m); } }); if (!fingers.current.size) lock(false); };
  return (
    <View accessibilityLabel={a11y} onLayout={e => { size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
      onTouchStart={down} onTouchEnd={up} onTouchCancel={up} onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      style={{ height: 128, flexDirection: 'row', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: c.keyLine }}>
      {whites.map((n, i) => (
        <View key={n} pointerEvents="none" style={{ flex: 1, backgroundColor: on.has(n) ? c.mel : c.keyWhite, borderRightWidth: i === whites.length - 1 ? 0 : 1, borderRightColor: c.keyLine, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 }}>
          {n % 12 === 0 ? <Text style={{ fontFamily: F.monoMed, fontSize: 10.9, color: '#5d6a67' }}>{'C' + (n / 12 - 1)}</Text> : null}
        </View>
      ))}
      {Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).filter(isB).map(n => (
        <View key={n} pointerEvents="none" style={{ position: 'absolute', top: 0, height: '60%', width: (ww * .62 + '%') as any, left: (((whites.indexOf(n - 1) + 1) * ww - ww * .31) + '%') as any, backgroundColor: on.has(n) ? c.mel : c.keyBlack, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 }} />
      ))}
    </View>
  );
}

/* the picture of the keys used by teaching mode and the drills: every key can be touched, and dots show what is held.
   It is as wide as the page allows, between 1.7 and 3.6 points per unit, and slides sideways when it does not fit. */
export function KbPicture({ xml, lo, hi, dots, onDown, onUp, centre, maxH }: { xml: string; lo: number; hi: number; dots: { use: () => Set<number> }; onDown: (m: number) => boolean | void; onUp: (m: number) => void; centre?: number | null; maxH?: number }) {
  const c = useC(), on = dots.use(), [cw, setCw] = useState(0), fingers = useRef(new Map<any, number>()), sc = useRef<any>(null);
  /* maxH: no taller than this, but never squeezed below 1.4 times its drawing (or the room there is) */
  const x = kbWidth(lo, hi), w = !cw ? 0 : maxH ? Math.round(Math.min(cw, x * 3.6, Math.max(maxH * x / KBH, Math.min(cw, x * 1.4)))) : Math.max(Math.round(x * 1.7), Math.min(cw, Math.round(x * 3.6))), h = w * KBH / x, pos = useMemo(() => kbDots(lo, hi), [lo, hi]);
  /* on a narrow screen the keyboard scrolls sideways; start it centred on the chord */
  useEffect(() => { if (w > cw && centre != null) sc.current?.scrollTo({ x: Math.max(0, (centre - lo) / (hi - lo) * w - cw / 2), animated: false }); }, [xml, w, cw]);
  const down = (e: any) => pts(e).forEach((t: any) => { const m = kbKeyAt(lo, hi, t.locationX / w * x, t.locationY / h * KBH); if (m == null) return; if (onDown(m) !== false) fingers.current.set(t.identifier, m); });
  const up = (e: any) => pts(e).forEach((t: any) => { const m = fingers.current.get(t.identifier); if (m != null) { fingers.current.delete(t.identifier); onUp(m); } });
  return (
    <ScrollView ref={sc} horizontal onLayout={e => setCw(e.nativeEvent.layout.width)} showsHorizontalScrollIndicator={w > cw} contentContainerStyle={{ paddingBottom: 4 }}>
      {w ? (
        <View style={{ width: w, height: h }} onTouchStart={down} onTouchEnd={up} onTouchCancel={up}>
          <View pointerEvents="none">
            <Xml xml={xml} width={w} height={h} />
            <Svg pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }} width={w} height={h} viewBox={'0 0 ' + x + ' ' + KBH}>
              {[...on].map(m => pos[m] ? <Circle key={m} cx={pos[m].cx} cy={pos[m].cy} r={pos[m].r} fill={c.accent} stroke={c.surface} strokeWidth={1} /> : null)}
            </Svg>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

/* one voicing: its name, the fingered keyboard (tap to hear it) and the notes of each hand */
export const Voicing = React.memo(function Voicing({ v, vkey, lo, hi, ch, onPlay, bare, big }: { v: any; vkey: any; lo: number; hi: number; ch?: any; onPlay: () => void; bare?: boolean; big?: boolean }) {
  const c = useC();
  const names = (a: number[]) => a.map(n => vName(n, ch, vkey)).join(' ');
  const rh = v.rh.filter((n: number) => n !== v.T);
  const xml = useMemo(() => kbSvg(v, lo, hi), [v, lo, hi]);
  const fs = big ? 16.3 : bare ? 15.2 : 12.8;
  const txt = { fontFamily: F.mono, fontSize: fs, lineHeight: fs * 1.6, color: c.ink };
  return (
    <View style={[{ gap: 6 }, !bare && { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ fontFamily: F.bodySemi, fontSize: 13.76, color: c.ink }}>{v.name}</Text>
        <Text style={{ fontFamily: F.body, fontSize: 12.8, color: c.muted, textAlign: 'right', flexShrink: 1 }}>{v.adds || ''}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={'Play ' + v.name} onPress={onPlay}><Xml xml={xml} ratio={kbWidth(lo, hi) / KBH} /></Pressable>
      <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }, bare && { minHeight: fs * 3.2 }]}>
        {v.lh.length ? <><Tag kind="lh">LH</Tag><Text style={txt}>{names(v.lh) + ' '}</Text></> : null}
        {rh.length ? <><Tag kind="rh">RH</Tag><Text style={txt}>{names(rh) + ' '}</Text></> : null}
        {v.T >= 0 ? <><Tag kind="mel">Top</Tag><Text style={txt}>{noteName(v.T, vkey)}</Text></> : null}
      </View>
      {v.tip ? <Text style={{ fontFamily: F.body, fontSize: 13.1, color: c.muted }}>{v.tip}</Text> : null}
    </View>
  );
});

/* sideways layout: one keyboard in a fixed spot shows the chord that is playing or about to play */
export function NowBox({ now, onPlay }: { now: any; onPlay: (seg: number) => void }) {
  const c = useC();
  return (
    <View style={{ maxWidth: 600, width: '100%', alignSelf: 'center', borderWidth: 1, borderColor: c.line, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: c.surface, gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <Text style={{ fontFamily: F.display, fontSize: 27.2, lineHeight: 30, color: c.ink }}>{now.sym}</Text>
        <Text style={{ fontFamily: F.monoMed, fontSize: 14.4, color: c.muted }}>{now.rn}</Text>
      </View>
      <Voicing bare v={now.v} vkey={now.key} lo={now.lo} hi={now.hi} ch={now.ch} onPlay={() => onPlay(now.seg)} />
    </View>
  );
}

/* the playhead, the notes sounding now and the chord being played, drawn over one line of the score */
function Playhead({ id, index, sys, w, h }: { id: string; index: number; sys: Sys; w: number; h: number }) {
  const c = useC(), cur = cursor.use();
  if (!cur || cur.key !== id || cur.sys !== index) return null;
  return (
    <Svg pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }} width={w} height={h} viewBox={'0 0 ' + sys.vbW + ' ' + sys.H}>
      {sys.kbhl.filter(k => k.c === cur.chord).map((k, i) => <Rect key={'k' + i} x={k.x} y={k.y} width={k.w} height={k.h} rx={4} fill={c.accent} fillOpacity={.1} stroke={c.accent} strokeWidth={1.6} />)}
      {cur.on.map(i => { const hd = sys.heads[i]; return hd ? <Ellipse key={i} cx={hd.cx} cy={hd.cy} rx={hd.open ? 4.4 : 5} ry={hd.open ? 3 : 3.5} transform={'rotate(-22 ' + hd.cx + ' ' + hd.cy + ')'} fill={hd.open ? c.surface : c.mel} stroke={hd.open ? c.mel : 'none'} strokeWidth={hd.open ? 1.6 : 0} /> : null; })}
      <Rect x={cur.cx - 1.5} y={sys.curY} width={3} height={sys.curH} rx={1.5} fill={c.mel} opacity={.45} />
    </Svg>
  );
}
/* sideways: slide the long line under a playhead held about a third of the way across */
function Slide({ id, scroller, zoom, view, content }: { id: string; scroller: React.RefObject<any>; zoom: number; view: number; content: number }) {
  const cur = cursor.use();
  useEffect(() => {
    if (!cur || cur.key !== id || !cur.scroll) return;
    scroller.current?.scrollTo({ x: Math.max(0, Math.min(content - view, cur.cx * zoom - view * .32)), animated: false });
  }, [cur]);
  return null;
}
export function ScoreView({ id, systems, horiz, gap }: { id: string; systems: Sys[]; horiz: boolean; gap: number }) {
  const [w, setW] = useState(0), sc = useRef<any>(null);
  const onLayout = (e: any) => { const nw = e.nativeEvent.layout.width; setW(nw); setWidth(id, nw); };
  if (horiz) {
    const s = systems[0], zoom = 1.2;
    return (
      <View ref={place('host:' + id + ':0')} collapsable={false} onLayout={onLayout}>
        <ScrollView ref={sc} horizontal contentContainerStyle={{ paddingBottom: 6 }}>
          {s ? <View style={{ width: Math.round(s.vbW * zoom), height: s.H * zoom }}>
            <Xml xml={s.xml} width={Math.round(s.vbW * zoom)} height={s.H * zoom} />
            <Playhead id={id} index={0} sys={s} w={Math.round(s.vbW * zoom)} h={s.H * zoom} />
          </View> : null}
        </ScrollView>
        {s ? <Slide id={id} scroller={sc} zoom={zoom} view={w} content={Math.round(s.vbW * zoom)} /> : null}
      </View>
    );
  }
  return (
    <View onLayout={onLayout} style={{ gap }}>
      {w ? systems.map((s, i) => { const h = w * s.H / s.vbW; return (
        <View key={i} ref={place('sys:' + id + ':' + i)} collapsable={false} style={{ width: w, height: h }}>
          <Xml xml={s.xml} width={w} height={h} />
          <Playhead id={id} index={i} sys={s} w={w} h={h} />
        </View>
      ); }) : null}
    </View>
  );
}
export const Empty = ({ children }: { children: React.ReactNode }) => <T muted style={{ paddingVertical: 18 }}>{children}</T>;
