import { lazy, Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { wbAvailabilityQueryOptions } from '@/entities/product';
import { classifyNetworkError } from '@/shared/lib/download';

// A separate chunk: the check itself is tiny, the dialog is needed only when WB is unreachable.
const WbUnavailableModal = lazy(() => import('./WbUnavailableModal'));

const DISMISSED_KEY = 'wb-unavailable-dismissed';

type WbUnavailableNoticeProps = {
  onOpenDemo: () => void;
};

/**
 * Checks in the background whether WB's servers answer and, if they can't be reached, explains
 * why and offers the demo mode. Closed once, it stays closed for the session.
 */
export function WbUnavailableNotice({ onOpenDemo }: WbUnavailableNoticeProps) {
  const probe = useQuery(wbAvailabilityQueryOptions());
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(DISMISSED_KEY) === '1');

  // Only a server that can't be reached (timeout, dropped connection) means "no access";
  // other failures are handled where they happen.
  const unreachable = probe.isError && classifyNetworkError(probe.error) === 'unreachable';
  if (!unreachable || dismissed) return null;

  return (
    <Suspense fallback={null}>
      <WbUnavailableModal
        isChecking={probe.isFetching}
        onRecheck={() => void probe.refetch()}
        onOpenDemo={onOpenDemo}
        onClose={() => {
          sessionStorage.setItem(DISMISSED_KEY, '1');
          setDismissed(true);
        }}
      />
    </Suspense>
  );
}
