/* One scrolling page, like the website's <main> or one of its views. It also does what the browser does for the site:
   jumps to the top when asked, and scrolls a row or card into view while something is playing. */
import React, { createContext, useContext, useEffect, useRef } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from './safe';
import { V, followCh, userTouched } from '../core/controller';
import { useC } from './kit';

const places = new Map<string, any>();
/* give an element a name so playback can scroll to it */
export const place = (id: string) => (node: any) => { if (node) places.set(id, node); else places.delete(id); };

export const ScreenCtx = createContext<{ lock: (on: boolean) => void; height: number; inner: React.RefObject<any>; padTop: number }>({ lock: () => {}, height: 800, inner: { current: null }, padTop: 0 });
export const useScreen = () => useContext(ScreenCtx);

export function Screen({ children, maxWidth, pad }: { children: React.ReactNode; maxWidth: number; pad: [number, number, number] }) {
  const c = useC(), ref = useRef<any>(null), inner = useRef<any>(null), { height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const top = V.top, f = followCh.use();
  useEffect(() => { ref.current?.scrollTo({ y: 0, animated: false }); }, [top]);
  useEffect(() => {
    if (!f) return;
    const node = places.get(f.kind + ':' + f.key + ':' + (f.kind === 'host' ? 0 : f.index));
    if (!node || !inner.current) return;
    try {
      node.measureLayout(inner.current, (_x: number, ny: number, _w: number, nh: number) => {
        const view = height - insets.top - insets.bottom;
        ref.current?.scrollTo({ y: Math.max(0, f.block === 'center' ? ny - (view - nh) / 2 : ny - 12), animated: false });   /* jump, no glide */
      }, () => {});
    } catch (e) {}
  }, [f]);
  const ctx = React.useMemo(() => ({
    /* while a finger is on a keyboard the page must not scroll under it */
    lock: (on: boolean) => { try { (ref.current as any)?.setNativeProps({ scrollEnabled: !on }); } catch (e) {} },
    height, inner, padTop: pad[0] + insets.top,
  }), [height, insets.top]);
  return (
    <ScreenCtx.Provider value={ctx}>
      <ScrollView ref={ref} style={{ flex: 1, backgroundColor: c.bg }} keyboardShouldPersistTaps="handled"
        onTouchStart={userTouched}
        contentContainerStyle={{ paddingTop: pad[0] + insets.top, paddingBottom: pad[2] + insets.bottom, paddingLeft: pad[1] + insets.left, paddingRight: pad[1] + insets.right }}>
        <View ref={inner} collapsable={false} style={{ width: '100%', maxWidth, alignSelf: 'center' }}>{children}</View>
      </ScrollView>
    </ScreenCtx.Provider>
  );
}

/* "below the fold": pushes what follows down past the first screenful, so an answer sheet cannot be read while being tested */
export function BelowFold({ children }: { children: React.ReactNode }) {
  const { height, inner, padTop } = useScreen(), [gap, setGap] = React.useState(0), mark = useRef<any>(null);
  const measure = () => {
    try {
      (mark.current as any)?.measureLayout(inner.current, (_x: number, y: number) => {
        const need = Math.max(0, Math.ceil(height + 8 - (y + padTop)));
        setGap(g => (Math.abs(g - need) > 1 ? need : g));
      }, () => {});
    } catch (e) {}
  };
  useEffect(measure, [height]);
  return (
    <View>
      <View ref={mark} collapsable={false} onLayout={measure} style={{ height: 0 }} />
      <View style={{ height: gap }} />
      {children}
    </View>
  );
}
