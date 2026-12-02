import { useState } from 'react';
import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { wbAvailabilityQueryOptions } from '@/entities/product';
import { classifyNetworkError } from '@/shared/lib/download';

import { WB_UNAVAILABLE_TEXT, WB_UNAVAILABLE_TITLE } from '../model/copy';

const DISMISSED_KEY = 'wb-unavailable-dismissed';

type WbUnavailableModalProps = {
  onOpenDemo: () => void;
};

/**
 * Checks in the background whether WB's servers answer and, if they can't be reached, explains
 * why and offers the demo mode. Closed once, it stays closed for the session.
 */
export function WbUnavailableModal({ onOpenDemo }: WbUnavailableModalProps) {
  const probe = useQuery(wbAvailabilityQueryOptions());
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(DISMISSED_KEY) === '1');

  // Only a server that can't be reached (timeout, dropped connection) means "no access";
  // other failures are handled where they happen.
  const unreachable = probe.isError && classifyNetworkError(probe.error) === 'unreachable';

  const dismiss = () => {
    sessionStorage.setItem(DISMISSED_KEY, '1');
    setDismissed(true);
  };

  return (
    <Modal
      opened={unreachable && !dismissed}
      onClose={dismiss}
      title={WB_UNAVAILABLE_TITLE}
      centered
      radius="lg"
      size="lg"
    >
      <Stack gap="lg">
        <Text c="dimmed">{WB_UNAVAILABLE_TEXT}</Text>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" loading={probe.isFetching} onClick={() => void probe.refetch()}>
            Проверить снова
          </Button>
          <Button data-autofocus onClick={onOpenDemo}>
            Открыть демо-режим
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
