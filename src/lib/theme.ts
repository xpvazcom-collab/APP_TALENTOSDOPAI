import { useColorScheme } from 'react-native';

// Manual da marca Talentos do Pai:
// verde-sálvia #2E5B3F (confiança, vida, crescimento) · dourado #D4AF7A (propósito, excelência)
// creme #F8F4E9 (acolhimento) · bege #E8DCC6 (equilíbrio, base).
// Tipografia: Fraunces nos títulos, Montserrat nos textos.
const accent = '#2E5B3F';
export const GOLD = '#D4AF7A';

const light = {
  bg: '#F8F4E9',
  surface: '#F0E9DA',
  card: '#FFFDF8',
  text: '#1F3A2A',
  textMuted: '#5F6F63',
  border: '#E8DCC6',
  accent,
  accentSoft: '#E6EDE3',
  onAccent: '#FFFFFF',
  gold: GOLD,
  goldText: '#8A6A35', // dourado escurecido para texto legível sobre creme
  whatsapp: '#1FA855',
  danger: '#C2255C',
  warning: '#9C6B12',
  warningSoft: '#FBF0DA',
  success: '#2F7D45',
  successSoft: '#E6F2E6',
  skeleton: '#EDE6D6',
  brandPlate: '#F9F5EC',
};

const dark: typeof light = {
  bg: '#0F1612',
  surface: '#18221C',
  card: '#1B2620',
  text: '#F1EEE4',
  textMuted: '#A3ADA2',
  border: '#2C3A31',
  accent: '#A9CDB1',
  accentSoft: '#22392C',
  onAccent: '#0F1612',
  gold: '#D4AF7A',
  goldText: '#D4AF7A',
  whatsapp: '#2BC26A',
  danger: '#F06595',
  warning: '#F2B544',
  warningSoft: '#2C2414',
  success: '#51CF66',
  successSoft: '#15261A',
  skeleton: '#222C25',
  brandPlate: '#F9F5EC',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Nomes das fontes carregadas em app/_layout.tsx (um nome por peso, como o iOS/Android exigem). */
export const font = {
  display: 'Fraunces_600SemiBold',
  regular: 'Montserrat_400Regular',
  medium: 'Montserrat_500Medium',
  semibold: 'Montserrat_600SemiBold',
  bold: 'Montserrat_700Bold',
};

export const type = {
  title: { fontSize: 26, fontFamily: font.display, letterSpacing: -0.2 },
  body: { fontSize: 16, fontFamily: font.regular },
  caption: { fontSize: 13, fontFamily: font.medium },
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };
export const space = (n: number) => n * 8;
