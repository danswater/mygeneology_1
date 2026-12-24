// Design tokens, copied from the Family record epic's DESIGN.md. Every colour
// has its dark partner, used when the phone is in dark mode.
import * as stylex from '@stylexjs/stylex';

const DARK = '@media (prefers-color-scheme: dark)';

export const colors = stylex.defineVars({
  surface: { default: '#F7F7F8', [DARK]: '#0F1012' },
  card: { default: '#FFFFFF', [DARK]: '#17181B' },
  ink: { default: '#16171A', [DARK]: '#EDEEF0' },
  inkMuted: { default: '#5C5F66', [DARK]: '#9A9DA6' },
  hairline: { default: '#E4E5E9', [DARK]: '#2A2C31' },
  hover: { default: '#EFEFF2', [DARK]: '#202227' },
  cover: { default: '#EDEEF1', [DARK]: '#1D1F23' },
  primary: { default: '#4A55C9', [DARK]: '#8C95F0' },
  onPrimary: { default: '#FFFFFF', [DARK]: '#16171A' },
  primarySoft: { default: '#EEEFFB', [DARK]: '#23264A' },
  danger: { default: '#C42B1C', [DARK]: '#FF8A7A' },
  dangerSoft: { default: '#FCEDEB', [DARK]: '#3A1B18' },
  warn: { default: '#8A5A00', [DARK]: '#F2C46B' },
  warnSoft: { default: '#FFF5DE', [DARK]: '#3A2E12' },
});

// typography.family: the phone's system font; no web font download (INV-4).
export const font = stylex.defineVars({
  family: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  letterSpacing: '-0.01em',
});

export const fontSize = stylex.defineVars({
  body: '17px',
  small: '15px',
  caption: '13px',
  name: '24px',
  label: '13px',
  number: '28px',
});

export const lineHeight = stylex.defineVars({
  body: '1.45',
  small: '1.4',
  caption: '1.4',
  name: '1.2',
});

export const fontWeight = stylex.defineVars({
  body: '400',
  name: '650',
  label: '600',
  number: '600',
  strong: '600',
});

export const letterSpacing = stylex.defineVars({
  name: '-0.02em',
  label: '0.06em',
});

export const radii = stylex.defineVars({
  sm: '8px',
  md: '10px',
  full: '9999px',
});

// DESIGN.md spacing '1' to '5' and touch, named so they can be keys.
export const space = stylex.defineVars({
  xxs: '4px', // spacing.1
  xs: '8px', // spacing.2
  sm: '12px', // spacing.3
  md: '16px', // spacing.4
  lg: '24px', // spacing.5
  touch: '44px',
});

// Sizes from DESIGN.md's components and layout.
export const sizes = stylex.defineVars({
  avatarProfile: '96px',
  avatarRing: '4px',
  avatarRow: '48px',
  personRow: '64px',
  cover: '96px',
  tabBar: '56px',
  tabIndicator: '3px',
  sheetItem: '52px',
  focusRing: '3px',
  focusOffset: '2px',
  column: '600px',
  hairline: '1px',
});
