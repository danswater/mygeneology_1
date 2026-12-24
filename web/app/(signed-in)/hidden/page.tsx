import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { AdminRefusal } from '@/modules/access';
import { loadAdminViewer } from '@/modules/access/services';
import { HiddenPeoplePage } from '@/modules/hide';
import { loadHiddenPeople } from '@/modules/hide/services/load';

export const dynamic = 'force-dynamic';

/** Menu › Hidden people (admin only). */
export default async function Hidden() {
  const admin = await loadAdminViewer();
  if (admin.kind !== 'admin') {
    return <AdminRefusal reason={admin.kind} />;
  }
  const result = await pageData(loadHiddenPeople);
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  return <HiddenPeoplePage people={result.data} />;
}
