import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { ProfilePage } from '@/modules/person';
import { loadPerson } from '@/modules/person/services';

type PersonProps = { params: Promise<{ id: string }> };

export default async function Person({ params }: PersonProps) {
  const { id } = await params;
  const result = await pageData(() => loadPerson(id));
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  // In story S1 only the admin can read a person, so the reader is the admin.
  return <ProfilePage person={result.data} isAdmin={result.data.livingStatus !== undefined} />;
}
