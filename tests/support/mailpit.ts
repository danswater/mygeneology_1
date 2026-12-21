import { stack } from './stack';

type Message = { ID: string; To: { Address: string }[] };

/** Messages Mailpit holds for an address, newest first. */
export async function messagesTo(email: string): Promise<Message[]> {
  const reply = await fetch(`${stack().MAILPIT_URL}/api/v1/messages?limit=200`);
  const { messages } = (await reply.json()) as { messages: Message[] };
  return messages.filter((m) => m.To.some((to) => to.Address.toLowerCase() === email.toLowerCase()));
}

/**
 * Waits for a sign-in email to the address that is not in `known`, and returns
 * the link in it, or undefined after the timeout. Compares message ids, not
 * times, because the mail container's clock can drift.
 */
export async function newSignInLink(email: string, known: Set<string>, timeoutMs: number): Promise<string | undefined> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const fresh = (await messagesTo(email)).find((m) => !known.has(m.ID));
    if (fresh) {
      const reply = await fetch(`${stack().MAILPIT_URL}/api/v1/message/${fresh.ID}`);
      const { HTML } = (await reply.json()) as { HTML: string };
      const href = /href="([^"]+\/auth\/confirm[^"]+)"/.exec(HTML)?.[1];
      if (href) {
        return href.replaceAll('&amp;', '&');
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return undefined;
}
