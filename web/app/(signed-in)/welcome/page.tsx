import { redirect } from 'next/navigation';
import { AddYourselfFirst, AdminRefusal } from '@/modules/access';
import { landingPath, loadAdminViewer } from '@/modules/access/services';

export default async function Welcome() {
  const admin = await loadAdminViewer();
  if (admin.kind !== 'admin') {
    return <AdminRefusal reason={admin.kind} />;
  }
  if (admin.viewer.personId) {
    redirect(landingPath(admin.viewer));
  }
  return <AddYourselfFirst />;
}
