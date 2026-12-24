import { describe, expect, it } from 'vitest';
import { cameBackFill, cameBackShare, deviceOf, formatMonth, formatPercent, formatSeconds, loadFill, peopleFill } from './index';

const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

describe('activity measures', () => {
  it('Heading: names the month and year', () => {
    expect(formatMonth('2026-12')).toBe('December 2026');
    expect(formatMonth('2027-01')).toBe('January 2027');
  });

  it('Came-back row: the share of relatives with access, as a whole percent', () => {
    expect(formatPercent(cameBackShare({ relativesCameBack: 2, relativesWithAccess: 3 }) ?? -1)).toBe('67%');
    expect(cameBackShare({ relativesCameBack: 0, relativesWithAccess: 0 })).toBeUndefined();
    // Removed relatives still count as came back, so the share can pass 100%.
    expect(formatPercent(cameBackShare({ relativesCameBack: 5, relativesWithAccess: 4 }) ?? -1)).toBe('125%');
  });

  it('People bar, Came-back bar, Load-time bar: fill toward the Passable band and stop at full', () => {
    expect(peopleFill(10)).toBe(0.25);
    expect(peopleFill(55)).toBe(1);
    expect(cameBackFill(0.3)).toBe(1);
    expect(cameBackFill(0.1)).toBe(0.5);
    expect(cameBackFill(undefined)).toBe(0);
    expect(loadFill(5000)).toBe(0.8);
    expect(loadFill(4000)).toBe(1);
    expect(loadFill(2500)).toBe(1);
    expect(loadFill(undefined)).toBe(0);
  });

  it('shows the load time in seconds with one decimal', () => {
    expect(formatSeconds(3000)).toBe('3.0 s');
    expect(formatSeconds(2849)).toBe('2.8 s');
  });

  it('AD-20, Phone or other: phone when the browser reports a mobile device', () => {
    expect(deviceOf({ userAgent: PIXEL })).toBe('phone');
    expect(deviceOf({ userAgent: IPHONE })).toBe('phone');
    expect(deviceOf({ userAgent: DESKTOP })).toBe('other');
    expect(deviceOf({ userAgent: DESKTOP, userAgentData: { mobile: true } })).toBe('phone');
    expect(deviceOf({ userAgent: DESKTOP, userAgentData: { mobile: false } })).toBe('other');
  });
});
