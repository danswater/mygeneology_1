import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DuplicateBanner } from '@/modules/person/components/DuplicateBanner';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

describe('DuplicateBanner', () => {
  it('Hidden matches marked: names both Richards and marks the hidden one, with a way to restore him', () => {
    render(
      <DuplicateBanner
        matches={[
          { id: 'r', name: 'Richard Reyes', birthYear: 1969, sex: 'male' },
          { id: 'd', name: 'Richard Reyes', birthYear: 1969, sex: 'male', hidden: true },
        ]}
        onKeepAdding={vi.fn()}
      />,
    );
    const banner = screen.getByRole('alert');
    expect(banner.textContent).toContain('Richard Reyes, born 1969, is already in the family record. Open his profile.');
    expect(banner.textContent).toContain('Richard Reyes, born 1969, is hidden. Restore him from Hidden people.');
    expect(screen.getByRole('link', { name: 'Open his profile' }).getAttribute('href')).toBe('/people/r');
    expect(screen.getByRole('link', { name: 'Restore him from Hidden people' }).getAttribute('href')).toBe('/hidden');
    expect(screen.getByRole('button', { name: 'keep adding' })).toBeTruthy();
  });
});
