import { redirect } from 'next/navigation';
import { NotAvailablePage } from '@/components/NotAvailablePage';
import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { AddYourselfFirst } from '@/modules/access';
import { landingPath, loadViewer } from '@/modules/access/services';

export default async function Welcome() {
  const result = await pageData(loadViewer);
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  if (result.data?.role !== 'admin') {
    return <NotAvailablePage />;
  }
  if (result.data.personId) {
    redirect(landingPath(result.data));
  }
  return <AddYourselfFirst />;
}
