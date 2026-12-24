import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { NotAvailable } from '@/modules/access';
import { loadViewer } from '@/modules/access/services';
import { SearchPage } from '@/modules/search';

export const dynamic = 'force-dynamic';

/**
 * Search, from the Search tab and the top-bar search icon (Design, Search
 * entry points). A removed relative gets Not available and is signed out
 * here too (Design, Removed relative's next visit).
 */
export default async function Search() {
  const viewer = await pageData(loadViewer);
  if (viewer.kind === 'offline') {
    return <OfflinePage />;
  }
  if (!viewer.data) {
    return <NotAvailable />;
  }
  return <SearchPage />;
}
