import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { AdminRefusal } from '@/modules/access';
import { loadAdminViewer } from '@/modules/access/services';
import { ActivityPage } from '@/modules/activity';
import { loadActivity } from '@/modules/activity/services/load';

export const dynamic = 'force-dynamic';

/** Menu › Activity (admin only; E01-REQ-33). */
export default async function Activity() {
  const admin = await loadAdminViewer();
  if (admin.kind !== 'admin') {
    return <AdminRefusal reason={admin.kind} />;
  }
  const result = await pageData(loadActivity);
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  return <ActivityPage activity={result.data} />;
}
