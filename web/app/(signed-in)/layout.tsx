import { PageShell } from '@/components/PageShell';
import { pageData } from '@/lib/api/server';
import { loadViewer } from '@/modules/access/services';
import { signOut } from '@/modules/access/services/actions';

export const dynamic = 'force-dynamic';

export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
  const viewer = await pageData(loadViewer);
  const isAdmin = viewer.kind === 'ok' && viewer.data?.role === 'admin';
  return (
    <PageShell isAdmin={isAdmin} signOut={signOut}>
      {children}
    </PageShell>
  );
}
