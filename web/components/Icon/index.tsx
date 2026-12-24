import * as stylex from '@stylexjs/stylex';

type IconName = 'cake' | 'pin' | 'dove' | 'lock' | 'search' | 'me' | 'tree' | 'menu' | 'plus' | 'edit' | 'out' | 'cloud' | 'person' | 'mail' | 'eye' | 'chart';

type IconProps = { name: IconName; size?: number; sx?: stylex.StyleXStyles };

// Paths from the key-screens mockup.
const PATHS: Record<IconName, React.ReactNode> = {
  cake: <path d="M4 21h16M5 21v-8h14v8M12 13V9M12 6a1.5 1.5 0 0 0 0-3" />,
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  dove: <path d="M12 3v18M6 9h12" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  me: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
    </>
  ),
  tree: (
    <>
      <circle cx="12" cy="5" r="2.5" />
      <circle cx="6" cy="19" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M12 7.5V12M6 16.5V12h12v4.5" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  plus: <path d="M12 5v14M5 12h14" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  out: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  cloud: <path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9zM4 4l16 16" />,
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
};

const styles = stylex.create({
  icon: { flexShrink: 0 },
});

/** A decorative line icon; the text beside it carries the meaning. */
export function Icon({ name, size = 22, sx }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'cloud' ? 1.5 : 2}
      aria-hidden="true"
      focusable="false"
      {...stylex.props(styles.icon, sx)}
    >
      {PATHS[name]}
    </svg>
  );
}
