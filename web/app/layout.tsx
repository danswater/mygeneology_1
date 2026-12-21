import * as stylex from '@stylexjs/stylex';
import type { Metadata, Viewport } from 'next';
import { colors, font, fontSize, lineHeight } from '@/app/tokens.stylex';
import './globals.css';

export const metadata: Metadata = {
  title: 'MyGeneology',
  description: 'A private family record.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
};

const styles = stylex.create({
  html: { colorScheme: 'light dark', textSizeAdjust: '100%' },
  body: {
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: font.family,
    fontSize: fontSize.body,
    letterSpacing: font.letterSpacing,
    lineHeight: lineHeight.body,
    margin: 0,
  },
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" {...stylex.props(styles.html)}>
      <body {...stylex.props(styles.body)}>{children}</body>
    </html>
  );
}
