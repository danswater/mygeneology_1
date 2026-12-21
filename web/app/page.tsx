import { redirect } from 'next/navigation';
import { NotAvailablePage } from '@/components/NotAvailablePage';
import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { landingPath, loadViewer } from '@/modules/access/services';

export const dynamic = 'force-dynamic';

/** After sign-in: the viewer's own profile, or the "Add yourself first" prompt. */
export default async function Home() {
  const result = await pageData(loadViewer);
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  if (!result.data) {
    return <NotAvailablePage />;
  }
  redirect(landingPath(result.data));
}
