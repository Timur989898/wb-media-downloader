import type { ReactNode } from 'react';
import { Button, Group, Progress, Stack, Text } from '@mantine/core';

type TaskProgressProps = {
  label: ReactNode;
  /** 0..100, or null when the amount of work is unknown (shown as an animated bar). */
  value: number | null;
  onCancel?: () => void;
};

export function TaskProgress({ label, value, onCancel }: TaskProgressProps) {
  return (
    <Stack gap={6}>
      <Group justify="space-between" gap="xs" wrap="nowrap">
        <Text size="sm" truncate aria-live="polite">
          {label}
        </Text>
        {onCancel && (
          <Button size="compact-sm" variant="subtle" color="gray" onClick={onCancel}>
            Отменить
          </Button>
        )}
      </Group>
      <Progress
        value={value ?? 100}
        animated={value === null}
        striped={value === null}
        size="sm"
        transitionDuration={150}
        aria-label={typeof label === 'string' ? label : undefined}
      />
    </Stack>
  );
}
