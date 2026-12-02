import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { ProductPhoto } from '@/entities/product';
import { renderWithProviders } from '@/shared/lib/test';

import { usePhotoSelection } from '../model/use-photo-selection';
import { PhotoGrid } from './PhotoGrid';
import { SelectAllCheckbox } from './SelectAllCheckbox';

const photos: ProductPhoto[] = [1, 2, 3, 4].map((index) => ({
  index,
  thumbnailUrl: `https://cdn/thumb/${index}.webp`,
  originalUrls: [`https://cdn/big/${index}.webp`],
}));

function Harness() {
  const selection = usePhotoSelection(photos);
  return (
    <>
      <SelectAllCheckbox total={photos.length} selection={selection} />
      <PhotoGrid photos={photos} selection={selection} />
    </>
  );
}

const photo = (index: number) => screen.getByRole('checkbox', { name: `Фото ${index}` });
const selectAll = () => screen.getByRole('checkbox', { name: 'Выбрать все' });

describe('PhotoGrid with SelectAllCheckbox', () => {
  it('toggles photos by click and keyboard and reflects it in "select all"', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness />);
    expect(selectAll()).toBeChecked();
    expect(screen.getByText('4 из 4')).toBeInTheDocument();

    await user.click(photo(2));
    expect(photo(2)).not.toBeChecked();
    expect(selectAll()).toHaveAttribute('data-indeterminate', 'true');
    expect(screen.getByText('3 из 4')).toBeInTheDocument();

    photo(3).focus();
    await user.keyboard(' ');
    expect(photo(3)).not.toBeChecked();
  });

  it('selects a range with Shift', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness />);

    await user.click(photo(1));
    await user.keyboard('{Shift>}');
    await user.click(photo(3));
    await user.keyboard('{/Shift}');

    expect([1, 2, 3, 4].map((index) => (photo(index) as HTMLInputElement).checked)).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });

  it('shows a placeholder for a missing thumbnail and keeps the photo selectable', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<Harness />);
    const [, secondImage] = container.querySelectorAll('img');

    fireEvent.error(secondImage!);

    expect(screen.getByText('Нет превью')).toBeInTheDocument();
    await user.click(photo(2));
    expect(photo(2)).not.toBeChecked();
  });

  it('clears and restores the whole selection', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness />);

    await user.click(selectAll());
    expect(screen.getByText('0 из 4')).toBeInTheDocument();

    await user.click(selectAll());
    expect(photo(4)).toBeChecked();
  });
});
