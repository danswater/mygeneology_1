import { describe, expect, it } from 'vitest';
import { createAppearTimer } from './appearTimer';

describe('appear timer (AD-20)', () => {
  it('times a page the browser loaded from navigation start', () => {
    const timer = createAppearTimer();
    expect(timer.take('/people/lola', 1450, '/people/lola')).toBe(1450);
  });

  it('times a move inside the app from the tap', () => {
    const timer = createAppearTimer();
    timer.take('/people/peter', 900, '/people/peter');
    timer.noteTap('/people/lola', 5000);
    expect(timer.take('/people/lola', 5620, '/people/peter')).toBe(620);
  });

  it('times the first profile after a tap from another page', () => {
    const timer = createAppearTimer();
    timer.noteTap('/people/lola', 3000);
    expect(timer.take('/people/lola', 3400, '/search')).toBe(400);
  });

  it('leaves out a profile no tap or page load led to, such as Back', () => {
    const timer = createAppearTimer();
    timer.take('/people/peter', 900, '/people/peter');
    timer.noteTap('/people/lola', 5000);
    timer.take('/people/lola', 5620, '/people/peter');
    expect(timer.take('/people/peter', 9000, '/people/peter')).toBeUndefined();
  });

  it('counts each tap and the page load once', () => {
    const timer = createAppearTimer();
    expect(timer.take('/people/lola', 800, '/people/lola')).toBe(800);
    expect(timer.take('/people/lola', 810, '/people/lola')).toBeUndefined();
    timer.noteTap('/people/mia', 2000);
    expect(timer.take('/people/mia', 2300, '/people/lola')).toBe(300);
    expect(timer.take('/people/mia', 2310, '/people/lola')).toBeUndefined();
  });

  it('ignores a tap that led somewhere else', () => {
    const timer = createAppearTimer();
    timer.take('/search', 500, '/search');
    timer.noteTap('/people/lola/edit', 1000);
    expect(timer.take('/people/lola', 1300, '/search')).toBeUndefined();
  });
});
