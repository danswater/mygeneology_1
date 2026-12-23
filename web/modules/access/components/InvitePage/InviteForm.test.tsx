import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InviteForm } from '@/modules/access/components/InvitePage/InviteForm';
import type { InviteResult } from '@/modules/access/services/actions';

const sendInvitation = vi.fn<(previous: InviteResult, form: FormData) => Promise<InviteResult>>();

vi.mock('@/modules/access/services/actions', () => ({
  sendInvitation: (previous: InviteResult, form: FormData) => sendInvitation(previous, form),
}));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

const PETER = '00000000-0000-4000-8000-000000000003';

async function submit(email: string) {
  fireEvent.change(screen.getByLabelText("Peter's email"), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: /Send invitation|Try again/ }));
  await waitFor(() => expect(sendInvitation).toHaveBeenCalled());
}

describe('InviteForm', () => {
  beforeEach(() => sendInvitation.mockReset());

  it('E01-REQ-04: sends the person and address, then confirms', async () => {
    sendInvitation.mockResolvedValue({ kind: 'sent', email: 'peter@example.com' });
    render(<InviteForm personId={PETER} firstName="Peter" />);
    await submit('peter@example.com');
    const form = sendInvitation.mock.calls[0]?.[1];
    expect(form?.get('personId')).toBe(PETER);
    expect(form?.get('email')).toBe('peter@example.com');
    expect(await screen.findByText('Invitation sent to peter@example.com.')).toBeTruthy();
  });

  it('E01-REQ-05: names the relative who already holds the address and outlines the field', async () => {
    sendInvitation.mockResolvedValue({ kind: 'inUse', holderId: 'g', holderName: 'Grace Lim', email: 'grace@example.com' });
    render(<InviteForm personId={PETER} firstName="Peter" savedEmail="peter@example.com" />);
    await submit('grace@example.com');
    expect(await screen.findByText('Grace Lim already uses this email address. Each relative needs their own.')).toBeTruthy();
    expect(screen.getByLabelText("Peter's email").getAttribute('aria-invalid')).toBe('true');
    // The refused address stays in the field, not the one saved before.
    expect((screen.getByLabelText("Peter's email") as HTMLInputElement).value).toBe('grace@example.com');
  });

  it('E01-REQ-06: shows the failure and offers Try again with the saved address', async () => {
    sendInvitation.mockResolvedValue({ kind: 'notSent', email: 'peter@example.com' });
    render(<InviteForm personId={PETER} firstName="Peter" />);
    await submit('peter@example.com');
    expect(await screen.findByText("We couldn't send Peter's invitation email. Try again — the email address is saved.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect((screen.getByLabelText("Peter's email") as HTMLInputElement).value).toBe('peter@example.com');
  });

  it('E01-REQ-32: keeps the typed address when the record is offline', async () => {
    sendInvitation.mockResolvedValue({ kind: 'offline', email: 'peter.new@example.com' });
    render(<InviteForm personId={PETER} firstName="Peter" savedEmail="peter@example.com" />);
    await submit('peter.new@example.com');
    await waitFor(() => expect((screen.getByLabelText("Peter's email") as HTMLInputElement).value).toBe('peter.new@example.com'));
  });

  it('fills in the address already saved', () => {
    render(<InviteForm personId={PETER} firstName="Peter" savedEmail="peter@example.com" />);
    expect((screen.getByLabelText("Peter's email") as HTMLInputElement).value).toBe('peter@example.com');
  });
});
