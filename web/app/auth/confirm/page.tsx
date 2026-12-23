import { SignInLinkPage } from '@/modules/access';

type ConfirmProps = { searchParams: Promise<{ token_hash?: string; type?: string; expired?: string }> };

/** The sign-in and invitation emails open this page; nothing is verified until "Sign in" is tapped. */
export default async function Confirm({ searchParams }: ConfirmProps) {
  const { token_hash: tokenHash, type, expired } = await searchParams;
  return <SignInLinkPage tokenHash={tokenHash} linkType={type === 'invite' ? 'invite' : 'email'} isExpired={expired === '1'} />;
}
