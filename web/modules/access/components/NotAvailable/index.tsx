import { NotAvailablePage } from '@/components/NotAvailablePage';
import { isRefusedViewer } from '@/modules/access/services';
import { signOutRefused } from '@/modules/access/services/actions';
import { SignOutOnRefusal } from './SignOutOnRefusal';

/**
 * The Not available page, which also signs out a viewer the API refused, such
 * as a removed relative (E01-REQ-08; Design, Removed relative's next visit).
 */
export async function NotAvailable() {
  const refused = await isRefusedViewer();
  return (
    <>
      <NotAvailablePage />
      {refused ? <SignOutOnRefusal signOut={signOutRefused} /> : null}
    </>
  );
}
