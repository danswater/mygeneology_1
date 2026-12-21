'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Icon } from '@/components/Icon';

/** Shown to every viewer while the database is unavailable; no error details (E01-REQ-32). */
export function OfflinePage() {
  const router = useRouter();
  const handleTryAgain = () => router.refresh();
  return (
    <CenteredMessage
      title="MyGeneology is resting"
      icon={<Icon name="cloud" size={56} />}
      action={<Button onClick={handleTryAgain}>Try again</Button>}
    >
      The family record can&apos;t be reached right now. Try again in a few minutes.
    </CenteredMessage>
  );
}
