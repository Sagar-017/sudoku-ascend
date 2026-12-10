// Two calm palettes. One accent colour, gold reserved for the GOD level.
export interface Palette {
  mode: 'light' | 'dark';
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  line: string;
  lineStrong: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  peer: string;
  selected: string;
  sameDigit: string;
  error: string;
  errorSoft: string;
  success: string;
  gold: string;
  goldSoft: string;
  overlay: string;
}

export const light: Palette = {
  mode: 'light',
  bg: '#F6F4EF',
  surface: '#FFFFFF',
  surfaceAlt: '#EEEBE4',
  text: '#1D1D1F',
  textMuted: '#6E6C68',
  line: '#DEDAD2',
  lineStrong: '#3A3936',
  accent: '#4C5FD5',
  accentSoft: '#DCE1FA',
  accentText: '#FFFFFF',
  peer: '#EFEDE7',
  selected: '#AFBCF4',
  sameDigit: '#D6DCF8',
  error: '#D64545',
  errorSoft: '#F9DEDE',
  success: '#2E9E6A',
  gold: '#B8902B',
  goldSoft: '#F4EBD2',
  overlay: 'rgba(20,20,20,0.35)',
};

export const dark: Palette = {
  mode: 'dark',
  bg: '#111214',
  surface: '#1B1C20',
  surfaceAlt: '#24252B',
  text: '#EDEDEF',
  textMuted: '#9A9AA2',
  line: '#2E3036',
  lineStrong: '#C9C9CF',
  accent: '#8C99FF',
  accentSoft: '#2A3060',
  accentText: '#0E1020',
  peer: '#262830',
  selected: '#46509E',
  sameDigit: '#2C3363',
  error: '#FF6B6B',
  errorSoft: '#4A2424',
  success: '#4CC38A',
  gold: '#E2BC5A',
  goldSoft: '#3A3120',
  overlay: 'rgba(0,0,0,0.55)',
};
