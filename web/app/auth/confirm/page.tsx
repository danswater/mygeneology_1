import { SignInLinkPage } from '@/modules/access';

type ConfirmProps = { searchParams: Promise<{ token_hash?: string; expired?: string }> };

/** The Magic Link email opens this page; nothing is verified until "Sign in" is tapped. */
export default async function Confirm({ searchParams }: ConfirmProps) {
  const { token_hash: tokenHash, expired } = await searchParams;
  return <SignInLinkPage tokenHash={tokenHash} isExpired={expired === '1'} />;
}
