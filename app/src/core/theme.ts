/* The website's colours and type, light and dark. */
export type Colors = typeof light;
const mix = (hex: string, pct: number) => {            /* color-mix(in srgb, hex pct%, #000) */
  const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.round(v * pct).toString(16).padStart(2, '0');
  return '#' + f((n >> 16) & 255) + f((n >> 8) & 255) + f(n & 255);
};
const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
};
const make = (c: { bg: string; surface: string; ink: string; muted: string; line: string; accent: string; accentInk: string; lh: string; rh: string; mel: string; warn: string; keyWhite: string; keyBlack: string; keyLine: string; tagInk: string }) => ({
  ...c,
  lhDark: mix(c.lh, .74), rhDark: mix(c.rh, .74), melDark: mix(c.mel, .74),
  accent08: alpha(c.accent, .08), accent10: alpha(c.accent, .1), accent12: alpha(c.accent, .12), accent14: alpha(c.accent, .14), accent25: alpha(c.accent, .25),
  none: 'none',
});
export const light = make({ bg: '#f1f4f3', surface: '#ffffff', ink: '#14211f', muted: '#586966', line: '#d5dddb', accent: '#0f6b5c', accentInk: '#ffffff', lh: '#3558d6', rh: '#0c8f7a', mel: '#dd4f1c', warn: '#a15c00', keyWhite: '#fbfcfb', keyBlack: '#1c2423', keyLine: '#aab5b2', tagInk: '#ffffff' });
export const dark = make({ bg: '#0f1514', surface: '#18211f', ink: '#e7efec', muted: '#93a5a0', line: '#2b3835', accent: '#4fd1b5', accentInk: '#06211c', lh: '#8098ff', rh: '#3fd0b4', mel: '#ff8a5c', warn: '#f0b35a', keyWhite: '#dfe5e3', keyBlack: '#0b100f', keyLine: '#5b6966', tagInk: '#08110f' });

/* Font names are the fonts' own PostScript names: that is what iOS knows an embedded font by. */
export const F = {
  display: 'BricolageGrotesque-Bold',
  displayMed: 'BricolageGrotesque-Medium',
  body: 'IBMPlexSans-Regular',
  bodyMed: 'IBMPlexSans-Medium',
  bodySemi: 'IBMPlexSans-SemiBold',
  bodyBold: 'IBMPlexSans-Bold',
  mono: 'IBMPlexMono-Regular',
  monoMed: 'IBMPlexMono-Medium',
  serif: 'Times New Roman',
};
