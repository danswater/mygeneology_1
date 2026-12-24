import { AdminRefusal } from '@/modules/access';
import { loadAdminViewer } from '@/modules/access/services';
import { EMPTY_PERSON_FORM, PersonForm } from '@/modules/person';

type NewPersonProps = { searchParams: Promise<{ self?: string }> };

export default async function NewPerson({ searchParams }: NewPersonProps) {
  const { self } = await searchParams;
  const admin = await loadAdminViewer();
  if (admin.kind !== 'admin') {
    return <AdminRefusal reason={admin.kind} />;
  }
  const isSelf = self === '1' && !admin.viewer.personId && !admin.viewer.ownRecordHidden;
  // A fresh key per visit gives a blank form, even when opened from this page's own menu.
  return <PersonForm key={crypto.randomUUID()} mode={isSelf ? 'self' : 'add'} initialValues={isSelf ? { ...EMPTY_PERSON_FORM, livingStatus: 'living' } : EMPTY_PERSON_FORM} />;
}
