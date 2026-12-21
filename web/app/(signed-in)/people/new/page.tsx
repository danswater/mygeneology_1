import { NotAvailablePage } from '@/components/NotAvailablePage';
import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { loadViewer } from '@/modules/access/services';
import { EMPTY_PERSON_FORM, PersonForm } from '@/modules/person';

type NewPersonProps = { searchParams: Promise<{ self?: string }> };

export default async function NewPerson({ searchParams }: NewPersonProps) {
  const { self } = await searchParams;
  const viewer = await pageData(loadViewer);
  if (viewer.kind === 'offline') {
    return <OfflinePage />;
  }
  if (viewer.data?.role !== 'admin') {
    return <NotAvailablePage />;
  }
  const isSelf = self === '1' && !viewer.data.personId;
  // A fresh key per visit gives a blank form, even when opened from this page's own menu.
  return <PersonForm key={crypto.randomUUID()} mode={isSelf ? 'self' : 'add'} initialValues={isSelf ? { ...EMPTY_PERSON_FORM, livingStatus: 'living' } : EMPTY_PERSON_FORM} />;
}
