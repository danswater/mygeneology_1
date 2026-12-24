import { OfflinePage } from '@/components/OfflinePage';
import { NotAvailable } from '@/modules/access/components/NotAvailable';
import type { AdminRefusalReason } from '@/modules/access/services';

type AdminRefusalProps = { reason: AdminRefusalReason };

const REFUSALS: Record<AdminRefusalReason, React.ComponentType> = {
  offline: OfflinePage,
  notAdmin: NotAvailable,
};

/** What an admin-only page shows anyone else, or when the record is offline. */
export function AdminRefusal({ reason }: AdminRefusalProps) {
  const Refusal = REFUSALS[reason];
  return <Refusal />;
}
