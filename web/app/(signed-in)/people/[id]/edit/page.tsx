import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { AdminRefusal } from '@/modules/access';
import { loadAdminViewer } from '@/modules/access/services';
import { FamilyEntry } from '@/modules/family';
import { fromPerson, isPhotoReason, PersonForm } from '@/modules/person';
import { loadPerson } from '@/modules/person/services';

type EditPersonProps = { params: Promise<{ id: string }>; searchParams: Promise<{ photo?: string }> };

export default async function EditPerson({ params, searchParams }: EditPersonProps) {
  const { id } = await params;
  const { photo } = await searchParams;
  const admin = await loadAdminViewer();
  if (admin.kind !== 'admin') {
    return <AdminRefusal reason={admin.kind} />;
  }
  const result = await pageData(() => loadPerson(id));
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  const person = result.data;
  return (
    <>
      <PersonForm
        mode="edit"
        personId={person.id}
        initialValues={fromPerson(person)}
        currentPhotoUrl={person.photo?.thumb}
        photoRefused={isPhotoReason(photo) ? photo : undefined}
      />
      <FamilyEntry personId={person.id} />
    </>
  );
}
