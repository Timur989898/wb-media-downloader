import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { mockFetch, renderWithProviders } from '@/shared/lib/test';

import { DemoModeBanner } from './DemoModeBanner';

const catalog = {
  products: [
    {
      article: 900000000001,
      title: 'Кроссовки беговые',
      brand: 'Polar Step',
      photoCount: 8,
      hqPhotos: [],
      hasVideo: true,
      updatedAt: '2026-12-02T00:00:00Z',
    },
    {
      article: 900000000003,
      title: 'Рюкзак городской',
      brand: 'Trail Kit',
      photoCount: 5,
      hqPhotos: [],
      hasVideo: false,
      updatedAt: '2026-12-02T00:00:00Z',
    },
  ],
};

describe('DemoModeBanner', () => {
  it('offers the demo products and a way out', async () => {
    const user = userEvent.setup();
    mockFetch(() => Response.json(catalog));
    const onOpen = vi.fn();
    const onExit = vi.fn();
    renderWithProviders(<DemoModeBanner onOpen={onOpen} onExit={onExit} />);

    await user.click(await screen.findByRole('button', { name: 'Рюкзак городской' }));
    expect(onOpen).toHaveBeenCalledWith(900000000003);

    await user.click(screen.getByRole('button', { name: 'Выйти из демо' }));
    expect(onExit).toHaveBeenCalled();
  });
});
