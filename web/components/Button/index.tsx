import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import { colors, fontSize, fontWeight, radii, sizes, space } from '@/app/tokens.stylex';

type Variant = 'primary' | 'secondary' | 'danger';

type CommonProps = {
  children: React.ReactNode;
  variant?: Variant;
  icon?: React.ReactNode;
  sx?: stylex.StyleXStyles;
};

type ButtonProps = CommonProps & {
  type?: 'button' | 'submit';
  onClick?: () => void;
  disabled?: boolean;
  /** Shows this label and disables the button while work is in progress. */
  pendingLabel?: string;
  isPending?: boolean;
  name?: string;
  value?: string;
  title?: string;
};

type ButtonLinkProps = CommonProps & { href: string };

const styles = stylex.create({
  base: {
    alignItems: 'center',
    borderColor: 'transparent',
    borderRadius: radii.sm,
    borderStyle: 'solid',
    borderWidth: sizes.hairline,
    cursor: { default: 'pointer', ':disabled': 'default' },
    display: 'flex',
    flexGrow: 1,
    fontFamily: 'inherit',
    fontSize: fontSize.body,
    fontWeight: fontWeight.strong,
    gap: space.xs,
    justifyContent: 'center',
    minHeight: space.touch,
    opacity: { default: 1, ':disabled': 0.5 },
    paddingInline: space.md,
    textDecoration: 'none',
    outlineColor: colors.primary,
    outlineOffset: sizes.focusOffset,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: sizes.focusRing,
  },
  primary: { backgroundColor: colors.primary, color: colors.onPrimary },
  secondary: { backgroundColor: colors.card, borderColor: colors.hairline, color: colors.ink },
  danger: { backgroundColor: colors.dangerSoft, color: colors.danger },
});

const VARIANTS = { primary: styles.primary, secondary: styles.secondary, danger: styles.danger };

/** A 44 px button; `isPending` swaps in `pendingLabel` and disables it. */
export function Button({ children, variant = 'primary', icon, sx, type = 'button', onClick, disabled, pendingLabel, isPending, name, value, title }: ButtonProps) {
  const label = isPending && pendingLabel ? pendingLabel : children;
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || isPending}
      name={name}
      value={value}
      title={title}
      {...stylex.props(styles.base, VARIANTS[variant], sx)}
    >
      {icon}
      {label}
    </button>
  );
}

/** A link that looks like a button. */
export function ButtonLink({ children, variant = 'primary', icon, sx, href }: ButtonLinkProps) {
  return (
    <Link href={href} {...stylex.props(styles.base, VARIANTS[variant], sx)}>
      {icon}
      {children}
    </Link>
  );
}
