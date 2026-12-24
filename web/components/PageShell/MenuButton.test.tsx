import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MenuButton } from './MenuButton';

describe('MenuButton', () => {
  it('Menu item: offers the admin Activity', () => {
    render(<MenuButton isAdmin signOut={async () => {}} tabStyle={undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByRole('link', { name: 'Activity' }).getAttribute('href')).toBe('/activity');
  });

  it('E01-REQ-33: offers a relative no Activity', () => {
    render(<MenuButton isAdmin={false} signOut={async () => {}} tabStyle={undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.queryByRole('link', { name: 'Activity' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
  });
});
