import { Button, Group, Modal, Stack, Text } from '@mantine/core';

import { WB_UNAVAILABLE_TEXT, WB_UNAVAILABLE_TITLE } from '../model/copy';

type WbUnavailableModalProps = {
  isChecking: boolean;
  onRecheck: () => void;
  onOpenDemo: () => void;
  onClose: () => void;
};

/** Loaded lazily by WbUnavailableNotice: only people who can't reach WB ever need it. */
export default function WbUnavailableModal({
  isChecking,
  onRecheck,
  onOpenDemo,
  onClose,
}: WbUnavailableModalProps) {
  return (
    <Modal opened onClose={onClose} title={WB_UNAVAILABLE_TITLE} centered radius="lg" size="lg">
      <Stack gap="lg">
        <Text c="dimmed">{WB_UNAVAILABLE_TEXT}</Text>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" loading={isChecking} onClick={onRecheck}>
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
