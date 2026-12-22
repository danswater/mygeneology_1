import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { LinkFamilyPage } from '@/modules/family';
import { loadPerson } from '@/modules/person/services';

type LinkFamilyProps = { params: Promise<{ id: string }> };

export default async function LinkFamily({ params }: LinkFamilyProps) {
  const { id } = await params;
  // Only the admin can read a person in story S2, so only she reaches this screen.
  const result = await pageData(() => loadPerson(id));
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  return <LinkFamilyPage person={result.data} />;
}
