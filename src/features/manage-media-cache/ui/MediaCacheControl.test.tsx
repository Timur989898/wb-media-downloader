import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { mediaCache } from '@/shared/lib/media-cache';
import { renderWithProviders } from '@/shared/lib/test';

import { MediaCacheControl } from './MediaCacheControl';

// Normalises the non-breaking spaces Intl puts between numbers and units.
const text = (value: string) => (content: string) => content.replace(/\s/g, ' ') === value;

describe('MediaCacheControl', () => {
  beforeEach(() => mediaCache.clear());

  it('reports an empty cache without offering to clear it', async () => {
    renderWithProviders(<MediaCacheControl />);

    expect(await screen.findByText('Кэш скачанных файлов пуст')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the used space and clears the cache after confirmation', async () => {
    const user = userEvent.setup();
    await mediaCache.set('photo', new Blob(['x'.repeat(2048)]));
    renderWithProviders(<MediaCacheControl />);

    expect(
      await screen.findByText(text('Кэш скачанных файлов: 2 кБ из 300 МБ')),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Очистить кэш' }));
    await user.click(screen.getByRole('button', { name: 'Точно очистить?' }));

    expect(await screen.findByText('Кэш скачанных файлов пуст')).toBeInTheDocument();
  });
});
