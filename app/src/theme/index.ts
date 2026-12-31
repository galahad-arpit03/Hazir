import { Platform } from 'react-native';

/** Hazir design tokens. Light theme; every status colour is always paired with a word. */
export const colors = {
  brand: '#0B5D5E',
  brandDark: '#073B3F',
  brandSoft: '#E2F0EE',
  brandTint: '#C6E0DD',

  /** The hostel after dark: headers and the sidebar. `lamp` is a lit window, and is only used on night. */
  night: '#062C30',
  nightRaised: '#0D4146',
  nightLine: '#2C666A',
  haze: '#B5D2D0',
  lamp: '#FFBF3F',

  bg: '#F3F7F6',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF3F2',
  border: '#DDE7E5',
  borderStrong: '#BFCECB',

  ink: '#08262A',
  text: '#1D3437',
  muted: '#566B6D',
  subtle: '#839697',
  inverse: '#FFFFFF',

  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#C62828',
  dangerSoft: '#FDE8E8',
  info: '#1D4ED8',
  infoSoft: '#E0EAFF',
  violet: '#6D28D9',
  violetSoft: '#EDE7FE',
  neutral: '#475569',
  neutralSoft: '#EEF1F4',

  overlay: 'rgba(6, 44, 48, 0.5)',
} as const;

export type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'violet' | 'neutral';

export const tones: Record<Tone, { fg: string; bg: string }> = {
  brand: { fg: colors.brand, bg: colors.brandSoft },
  success: { fg: colors.success, bg: colors.successSoft },
  warning: { fg: colors.warning, bg: colors.warningSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  info: { fg: colors.info, bg: colors.infoSoft },
  violet: { fg: colors.violet, bg: colors.violetSoft },
  neutral: { fg: colors.neutral, bg: colors.neutralSoft },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

export const type = {
  display: { fontFamily: font.extrabold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  h1: { fontFamily: font.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  h2: { fontFamily: font.bold, fontSize: 19, lineHeight: 25, letterSpacing: -0.2 },
  h3: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: font.semibold, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: font.semibold, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: font.medium, fontSize: 11.5, lineHeight: 15, letterSpacing: 0.3 },
} as const;

export type TypeVariant = keyof typeof type;

export const shadow = Platform.select({
  web: { boxShadow: '0 1px 2px rgba(6,44,48,0.04), 0 4px 16px rgba(6,44,48,0.05)' },
  default: {
    shadowColor: '#062C30',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
}) as object;

export const shadowLg = Platform.select({
  web: { boxShadow: '0 12px 40px rgba(6,44,48,0.18)' },
  default: {
    shadowColor: '#062C30',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
}) as object;

/** Width at which the layout switches from bottom tabs to a sidebar. */
export const WIDE_BREAKPOINT = 900;
export const CONTENT_MAX_WIDTH = 1080;
