import { Anchor, Text } from '@mantine/core';

type DemoModeLinkProps = {
  onOpen: () => void;
};

export function DemoModeLink({ onOpen }: DemoModeLinkProps) {
  return (
    <Text size="sm" c="dimmed" ta="center">
      Нет доступа к Wildberries?{' '}
      <Anchor component="button" type="button" size="sm" onClick={onOpen}>
        Откройте демо-режим
      </Anchor>
    </Text>
  );
}
