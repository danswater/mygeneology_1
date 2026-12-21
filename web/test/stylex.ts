// Vitest stand-in for @stylexjs/stylex: tests check behaviour, not compiled CSS.
type Styles = Record<string, unknown>;

export const create = <T extends Styles>(styles: T): T => styles;
export const props = (): { className?: string } => ({});
export const defineVars = <T extends Styles>(vars: T): T => vars;
export const defineConsts = <T extends Styles>(consts: T): T => consts;
export const createTheme = (): Styles => ({});
export const keyframes = (): string => '';
export type StyleXStyles = unknown;
