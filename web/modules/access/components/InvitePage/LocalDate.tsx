'use client';

type LocalDateProps = { iso: string };

/** A date in the viewer's own time zone, such as "24 December 2026". */
export function LocalDate({ iso }: LocalDateProps) {
  const text = new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text}
    </time>
  );
}
