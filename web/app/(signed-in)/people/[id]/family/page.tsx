import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { AdminRefusal } from '@/modules/access';
import { loadAdminViewer } from '@/modules/access/services';
import { LinkFamilyPage } from '@/modules/family';
import { loadPerson } from '@/modules/person/services';

type LinkFamilyProps = { params: Promise<{ id: string }> };

export default async function LinkFamily({ params }: LinkFamilyProps) {
  const { id } = await params;
  const admin = await loadAdminViewer();
  if (admin.kind !== 'admin') {
    return <AdminRefusal reason={admin.kind} />;
  }
  const result = await pageData(() => loadPerson(id));
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  return <LinkFamilyPage person={result.data} />;
}
