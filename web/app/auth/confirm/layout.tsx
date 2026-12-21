import { SignInLayout } from '@/modules/access';

// FAMILY_NAME and ADMIN_NAME are read when the page is served, not at build time.
export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SignInLayout>{children}</SignInLayout>;
}
