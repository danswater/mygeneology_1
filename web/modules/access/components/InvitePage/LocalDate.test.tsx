import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LocalDate } from '@/modules/access/components/InvitePage/LocalDate';

// 23:30 UTC on 23 December is already 24 December in Manila.
const ISO = '2026-12-23T23:30:00Z';

describe('LocalDate', () => {
  it("shows the date in the browser's own time zone", () => {
    render(<LocalDate iso={ISO} />);
    const expected = new Date(ISO).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    expect(screen.getByText(expected).getAttribute('dateTime')).toBe(ISO);
  });

  it("leaves the date out of the server's HTML, which cannot know that zone", () => {
    expect(renderToString(<LocalDate iso={ISO} />)).toBe(`<time dateTime="${ISO}"></time>`);
  });
});
