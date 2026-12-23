import { NotAvailablePage } from '@/components/NotAvailablePage';
import { OfflinePage } from '@/components/OfflinePage';
import { pageData } from '@/lib/api/server';
import { AdminRefusal, InvitePage } from '@/modules/access';
import { loadAccess, loadAdminViewer } from '@/modules/access/services';
import { loadPerson } from '@/modules/person/services';

export const dynamic = 'force-dynamic';

type InviteProps = { params: Promise<{ id: string }> };

/** Invite and access (admin only, living people only; E01-OQ-5). */
export default async function Invite({ params }: InviteProps) {
  const { id } = await params;
  const admin = await loadAdminViewer();
  if (admin.kind !== 'admin') {
    return <AdminRefusal reason={admin.kind} />;
  }
  const result = await pageData(() => Promise.all([loadPerson(id), loadAccess(id)]));
  if (result.kind === 'offline') {
    return <OfflinePage />;
  }
  const [person, access] = result.data;
  if (!person.effectiveLiving) {
    return <NotAvailablePage />;
  }
  return <InvitePage person={person} access={access} />;
}
