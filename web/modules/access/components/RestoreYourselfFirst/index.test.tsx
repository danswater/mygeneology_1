import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RestoreYourselfFirst } from '@/modules/access/components/RestoreYourselfFirst';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

describe('RestoreYourselfFirst', () => {
  it('sends the admin whose own record is hidden to Hidden people, not to Add yourself', () => {
    render(<RestoreYourselfFirst />);
    expect(screen.getByRole('heading', { name: 'Your own record is hidden.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Hidden people/ }).getAttribute('href')).toBe('/hidden');
    expect(screen.queryByRole('link', { name: /Add yourself/ })).toBeNull();
  });
});
