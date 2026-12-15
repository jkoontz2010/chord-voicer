/* The website's building blocks (buttons, chips, panels, selects) as native components, with its sizes and colours. */
import React, { createContext, useContext, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleProp, Text, TextStyle, View, ViewStyle, useColorScheme, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import SliderBase from '@react-native-community/slider';
import { Colors, F, dark, light } from '../core/theme';
import { paint } from '../core/svg';

const ThemeCtx = createContext<Colors>(light);
export const useC = () => useContext(ThemeCtx);
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  return <ThemeCtx.Provider value={scheme === 'dark' ? dark : light}>{children}</ThemeCtx.Provider>;
}

type TP = { children?: React.ReactNode; style?: StyleProp<TextStyle>; small?: boolean; mono?: boolean; warn?: boolean; muted?: boolean; b?: boolean; numberOfLines?: number; color?: string };
/* body text: 16px IBM Plex Sans, line height 1.5 */
export function T({ children, style, small, mono, warn, muted, b, numberOfLines, color }: TP) {
  const c = useC();
  return <Text numberOfLines={numberOfLines} style={[{ fontFamily: mono ? F.mono : b ? F.bodySemi : F.body, fontSize: small ? 13.76 : 16, lineHeight: small ? 20.6 : 24, color: color || (warn ? c.warn : small || muted ? c.muted : c.ink) }, style]}>{children}</Text>;
}
export function H1({ children }: { children: React.ReactNode }) {
  const c = useC(), { width } = useWindowDimensions();
  const size = Math.min(38.4, Math.max(27.2, width * .05));
  return <Text style={{ fontFamily: F.display, fontSize: size, lineHeight: size * 1.05, letterSpacing: -.02 * size, color: c.ink }}>{children}</Text>;
}
export function H2({ children, big, style }: { children: React.ReactNode; big?: boolean; style?: StyleProp<TextStyle> }) {
  const c = useC(), size = big ? 24 : 16.8;
  return <Text style={[{ fontFamily: F.display, fontSize: size, lineHeight: size * 1.2, letterSpacing: -.01 * size, color: c.ink }, style]}>{children}</Text>;
}
export function H3({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const c = useC();
  return <Text style={[{ fontFamily: F.display, fontSize: 14.4, color: c.ink, marginBottom: 6 }, style]}>{children}</Text>;
}

export function Panel({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useC();
  return <View style={[{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 16, gap: 14 }, style]}>{children}</View>;
}
export function Row({ children, spread, style, gap }: { children: React.ReactNode; spread?: boolean; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', rowGap: gap ?? 8, columnGap: gap ?? 10, alignItems: 'center' }, spread && { justifyContent: 'space-between' }, style]}>{children}</View>;
}

type BP = { label: string; onPress?: () => void; onPressIn?: () => void; primary?: boolean; pressed?: boolean; disabled?: boolean; rec?: boolean; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>; a11y?: string };
export function Btn({ label, onPress, onPressIn, primary, pressed, disabled, rec, style, textStyle, a11y }: BP) {
  const c = useC(), on = primary || pressed;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y || label} accessibilityState={{ disabled: !!disabled, selected: !!pressed }} disabled={disabled} onPress={onPress} onPressIn={onPressIn}
      style={[{ borderWidth: 1, borderColor: rec ? c.mel : on ? c.accent : c.line, backgroundColor: rec ? c.mel : on ? c.accent : c.surface, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14, minHeight: 38, justifyContent: 'center', alignItems: 'center', opacity: disabled ? .5 : 1 }, style]}>
      <Text style={[{ fontFamily: primary ? F.bodySemi : F.bodyMed, fontSize: 16, color: rec ? '#fff' : on ? c.accentInk : c.ink }, textStyle]}>{label}</Text>
    </Pressable>
  );
}
type CP = { label: string; onPress?: () => void; pinned?: boolean; tog?: boolean; pressed?: boolean; style?: StyleProp<ViewStyle>; children?: React.ReactNode; a11y?: string; current?: boolean; fill?: string };
export function Chip({ label, onPress, pinned, tog, pressed, style, children, a11y, current, fill }: CP) {
  const c = useC();
  const fg = fill ? '#fff' : pinned ? c.bg : tog && pressed ? c.accent : c.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y || label} accessibilityState={{ selected: !!(pressed || pinned || current) }} onPress={onPress}
      style={[{ borderWidth: 1, borderColor: fill || (pinned ? c.ink : tog && pressed ? c.accent : c.line), backgroundColor: fill || (pinned ? c.ink : 'transparent'), borderRadius: 999, paddingVertical: 3, paddingHorizontal: 10, minHeight: 28, justifyContent: 'center', alignItems: 'center', opacity: tog && !pressed ? .7 : 1, overflow: 'hidden' }, style]}>
      <Text style={{ fontFamily: F.monoMed, fontSize: 12.8, color: fg, textDecorationLine: tog && !pressed ? 'line-through' : 'none' }}>{label}</Text>
      {children}
      {current ? <View pointerEvents="none" style={{ position: 'absolute', left: -1, right: -1, top: -1, bottom: -1, borderRadius: 999, borderWidth: 2, borderColor: c.accent }} /> : null}
    </Pressable>
  );
}
export function Seg({ items, value, onChange }: { items: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  const c = useC();
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: c.line, borderRadius: 999, padding: 3, gap: 3 }}>
      {items.map(it => {
        const on = it.value === value;
        return (
          <Pressable key={it.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(it.value)} style={{ borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14, minHeight: 34, justifyContent: 'center', backgroundColor: on ? c.ink : 'transparent' }}>
            <Text style={{ fontFamily: F.bodyMed, fontSize: 16, color: on ? c.bg : c.ink }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Badge({ children }: { children: React.ReactNode }) {
  const c = useC();
  return <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8 }}><Text style={{ fontFamily: F.monoMed, fontSize: 12.5, color: c.muted }}>{children}</Text></View>;
}
export function Tag({ kind, children }: { kind: 'lh' | 'rh' | 'mel'; children: React.ReactNode }) {
  const c = useC();
  return <View style={{ backgroundColor: c[kind], borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1, marginRight: 4 }}><Text style={{ fontFamily: F.bodySemi, fontSize: 10.9, color: c.tagInk }}>{children}</Text></View>;
}
export function Field({ label, children, style }: { label: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useC();
  return <View style={[{ gap: 4 }, style]}><Text style={{ fontFamily: F.bodyMed, fontSize: 13.1, color: c.muted }}>{label}</Text>{children}</View>;
}
export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useC();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 38 }}>
      <View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: value ? c.accent : c.muted, backgroundColor: value ? c.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {value ? <Text style={{ color: c.accentInk, fontSize: 12, lineHeight: 14, fontFamily: F.bodyBold }}>✓</Text> : null}
      </View>
      <T small>{label}</T>
    </Pressable>
  );
}
export function Slider(p: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; width?: number; a11y?: string }) {
  const c = useC();
  return <SliderBase accessibilityLabel={p.a11y} style={{ width: p.width || 130, height: 38 }} value={p.value} minimumValue={p.min} maximumValue={p.max} step={p.step} onValueChange={p.onChange} minimumTrackTintColor={c.accent} maximumTrackTintColor={c.line} thumbTintColor={c.accent} />;
}
export const Swatches = ({ playing }: { playing?: boolean }) => {
  const c = useC();
  const sw = (col: string, label: string, round?: boolean) => <View key={label} style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ width: 11, height: 11, borderRadius: round ? 6 : 3, backgroundColor: col, marginRight: 5 }} /><Text style={{ fontFamily: F.body, fontSize: 13.4, color: c.muted }}>{label}</Text></View>;
  return <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>{sw(c.lh, 'Left hand')}{sw(c.rh, 'Right hand')}{sw(c.mel, 'Melody')}{playing ? sw(c.accent, 'What you are playing', true) : null}</View>;
};

/* a select that takes several choices: shows a summary; a tap opens a list that stays open while you tick, until Done */
export function MultiSelect({ text, options, onToggle, a11y }: { text: string; options: { value: string; label: string; on: boolean }[]; onToggle: (v: string) => void; a11y?: string }) {
  const c = useC(), [open, setOpen] = useState(false), { height } = useWindowDimensions();
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={() => setOpen(true)}
        style={{ borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 10, minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
        <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: 16, color: c.ink, flexShrink: 1 }}>{text}</Text>
        <Text style={{ fontSize: 11, color: c.muted }}>▼</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} supportedOrientations={['portrait', 'landscape', 'portrait-upside-down', 'landscape-left', 'landscape-right']}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.35)', alignItems: 'center', justifyContent: 'center', padding: 24 }} onPress={() => setOpen(false)}>
          <Pressable onPress={() => {}} style={{ backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.line, maxHeight: height * .8, minWidth: 280, maxWidth: 480, overflow: 'hidden' }}>
            <ScrollView contentContainerStyle={{ paddingVertical: 6 }}>
              {options.map(o => (
                <Pressable key={o.value} accessibilityRole="checkbox" accessibilityState={{ checked: o.on }} onPress={() => onToggle(o.value)}
                  style={({ pressed }) => ({ paddingVertical: 11, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: pressed ? c.accent10 : 'transparent' })}>
                  <Text style={{ width: 16, color: c.accent, fontSize: 15 }}>{o.on ? '✓' : ''}</Text>
                  <Text style={{ fontFamily: o.on ? F.bodySemi : F.body, fontSize: 16, color: c.ink, flexShrink: 1 }}>{o.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={{ borderTopWidth: 1, borderColor: c.line, padding: 10, alignItems: 'flex-end' }}>
              <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={{ backgroundColor: c.accent, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18, minHeight: 38, justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.bodySemi, fontSize: 16, color: c.accentInk }}>Done</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export type Opt = { value?: any; label?: string; disabled?: boolean; group?: string };
/* a <select>: shows the chosen option; a tap opens the list */
export function Select({ value, options, onChange, placeholder, style, a11y, wide }: { value?: any; options: Opt[]; onChange: (v: any) => void; placeholder?: string; style?: StyleProp<ViewStyle>; a11y?: string; wide?: boolean }) {
  const c = useC(), [open, setOpen] = useState(false), { height } = useWindowDimensions();
  const cur = options.find(o => o.group == null && String(o.value) === String(value));
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={() => setOpen(true)}
        style={[{ borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 10, minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' }, wide && { alignSelf: 'stretch', justifyContent: 'space-between', minHeight: 44 }, style]}>
        <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: 16, color: c.ink, flexShrink: 1 }}>{placeholder != null ? placeholder : cur ? cur.label : ''}</Text>
        <Text style={{ fontSize: 11, color: c.muted }}>▼</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} supportedOrientations={['portrait', 'landscape', 'portrait-upside-down', 'landscape-left', 'landscape-right']}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.35)', alignItems: 'center', justifyContent: 'center', padding: 24 }} onPress={() => setOpen(false)}>
          <Pressable onPress={() => {}} style={{ backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.line, maxHeight: height * .7, minWidth: 280, maxWidth: 480, overflow: 'hidden' }}>
            <ScrollView contentContainerStyle={{ paddingVertical: 6 }}>
              {options.map((o, i) => o.group != null
                ? <Text key={'g' + i} style={{ fontFamily: F.display, fontSize: 12.5, color: c.muted, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, textTransform: 'uppercase', letterSpacing: .5 }}>{o.group}</Text>
                : (
                  <Pressable key={String(o.value) + i} disabled={o.disabled} accessibilityRole="button" accessibilityState={{ selected: cur === o, disabled: !!o.disabled }} onPress={() => { setOpen(false); onChange(o.value); }}
                    style={({ pressed }) => ({ paddingVertical: 11, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: o.disabled ? .45 : 1, backgroundColor: pressed ? c.accent10 : 'transparent' })}>
                    <Text style={{ width: 16, color: c.accent, fontSize: 15 }}>{cur === o && placeholder == null ? '✓' : ''}</Text>
                    <Text style={{ fontFamily: cur === o && placeholder == null ? F.bodySemi : F.body, fontSize: 16, color: c.ink, flexShrink: 1 }}>{o.label}</Text>
                  </Pressable>
                ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/* one of the drawings from svg.ts, in the current colours. Without a height it keeps the drawing's own proportions. */
export const Xml = React.memo(function Xml({ xml, width, height, ratio, style }: { xml: string; width?: number | string; height?: number; ratio?: number; style?: StyleProp<ViewStyle> }) {
  const c = useC();
  const painted = useMemo(() => paint(xml, c as any), [xml, c]);
  if (height != null) return <SvgXml xml={painted} width={width as any} height={height} style={style as any} />;
  return <View style={[{ width: (width ?? '100%') as any, aspectRatio: ratio }, style]}><SvgXml xml={painted} width="100%" height="100%" /></View>;
});

/* CSS grid "repeat(auto-fill, minmax(min, 1fr))": as many equal columns as fit */
export function Grid({ min, gap = 14, rowGap, children, style }: { min: number; gap?: number; rowGap?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const [w, setW] = useState(0);
  const cols = Math.max(1, Math.floor((w + gap) / (min + gap))), iw = w ? Math.floor((w - gap * (cols - 1)) / cols * 100) / 100 : undefined;
  return (
    <View onLayout={e => { const nw = e.nativeEvent.layout.width; if (Math.abs(nw - w) > .5) setW(nw); }} style={[{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: rowGap ?? gap }, style]}>
      {w ? React.Children.map(children, ch => ch == null || ch === false ? null : (ch as any).props && (ch as any).props.full ? <View style={{ width: w }}>{ch}</View> : <View style={{ width: iw }}>{ch}</View>) : null}
    </View>
  );
}
export const Full = ({ children }: { full: true; children: React.ReactNode }) => <>{children}</>;
