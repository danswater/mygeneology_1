import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { loadViewer } from '@/modules/access/services';
import { ProfilePage } from '@/modules/person';
import { loadPerson } from '@/modules/person/services';

type PersonProps = { params: Promise<{ id: string }> };

export default async function Person({ params }: PersonProps) {
  const { id } = await params;
  const result = await pageData(() => Promise.all([loadViewer(), loadPerson(id)]));
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  const [viewer, person] = result.data;
  return <ProfilePage person={person} isAdmin={viewer?.role === 'admin'} />;
}
