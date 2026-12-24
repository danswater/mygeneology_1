import { PageShell } from '@/components/PageShell';
import { pageData } from '@/lib/api/server';
import { loadViewer } from '@/modules/access/services';
import { signOut } from '@/modules/access/services/actions';
import { TapTimer } from '@/modules/activity';
import { UndoNote } from '@/modules/hide';

export const dynamic = 'force-dynamic';

export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
  const viewer = await pageData(loadViewer);
  const isAdmin = viewer.kind === 'ok' && viewer.data?.role === 'admin';
  return (
    <PageShell isAdmin={isAdmin} signOut={signOut} notice={isAdmin ? <UndoNote /> : undefined}>
      <TapTimer />
      {children}
    </PageShell>
  );
}
