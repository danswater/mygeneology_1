import { NotAvailablePage } from '@/components/NotAvailablePage';
import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { loadViewer } from '@/modules/access/services';
import { LinkFamilyPage } from '@/modules/family';
import { loadPerson } from '@/modules/person/services';

type LinkFamilyProps = { params: Promise<{ id: string }> };

export default async function LinkFamily({ params }: LinkFamilyProps) {
  const { id } = await params;
  const viewer = await pageData(loadViewer);
  if (viewer.kind === 'offline') {
    return <OfflinePage />;
  }
  if (viewer.data?.role !== 'admin') {
    return <NotAvailablePage />;
  }
  const result = await pageData(() => loadPerson(id));
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  return <LinkFamilyPage person={result.data} />;
}
