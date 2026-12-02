import { Checkbox, Group, Text } from '@mantine/core';

import type { PhotoSelection } from '../model/use-photo-selection';

type SelectAllCheckboxProps = {
  total: number;
  selection: Pick<PhotoSelection, 'selected' | 'allSelected' | 'someSelected' | 'setAll'>;
};

export function SelectAllCheckbox({ total, selection }: SelectAllCheckboxProps) {
  return (
    <Group gap="sm" wrap="nowrap">
      <Checkbox
        label="Выбрать все"
        checked={selection.allSelected}
        indeterminate={selection.someSelected}
        onChange={() => selection.setAll(!selection.allSelected)}
      />
      <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {selection.selected.length} из {total}
      </Text>
    </Group>
  );
}
