import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { historyStorage } from '@/entities/history';
import { mockFetch, renderWithProviders } from '@/shared/lib/test';

import { ProductMediaDialog } from './ProductMediaDialog';

const NM = 604174866;

const upstreams = {
  origin: {
    mediabasket_route_map: [
      {
        method: 'range',
        hosts: [{ vol_range_from: 0, vol_range_to: 99_999, host: 'basket-30.wbbasket.ru' }],
      },
    ],
    videonme_route_map: [
      {
        method: 'range',
        hosts: [{ vol_range_from: 0, vol_range_to: 143, host: 'videonme-basket-10.wbbasket.ru' }],
      },
    ],
  },
};

const card = {
  nm_id: NM,
  imt_name: 'Джинсы бананы широкие',
  selling: { brand_name: 'OBO' },
  media: { has_video: true, photo_count: 3, best_qualities_photos: [1] },
  update_date: '2026-12-01T13:43:37Z',
};

const serveCdn = (cardResponse: () => Response) =>
  mockFetch((url) => (url.includes('/upstreams') ? Response.json(upstreams) : cardResponse()));

describe('ProductMediaDialog', () => {
  beforeEach(() => historyStorage.clear());

  it('shows the product with all photos selected and records it in history', async () => {
    serveCdn(() => Response.json(card));
    renderWithProviders(
      <ProductMediaDialog article={NM} source="wb" onOpenDemo={vi.fn()} onClose={vi.fn()} />,
    );

    expect(
      await screen.findByRole('heading', { name: 'Джинсы бананы широкие' }),
    ).toBeInTheDocument();
    expect(screen.getByText(`OBO · арт. ${NM}`)).toBeInTheDocument();
    expect(screen.getAllByRole('checkbox', { name: /^Фото \d+$/ })).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Скачать фото (3)' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Скачать видео' })).toBeEnabled();

    await waitFor(async () => {
      expect(await historyStorage.list()).toMatchObject([
        { nm: NM, title: 'Джинсы бананы широкие', photoCount: 3, hasVideo: true },
      ]);
    });
  });

  it('disables photo download when nothing is selected', async () => {
    const user = userEvent.setup();
    serveCdn(() => Response.json(card));
    renderWithProviders(
      <ProductMediaDialog article={NM} source="wb" onOpenDemo={vi.fn()} onClose={vi.fn()} />,
    );

    await user.click(await screen.findByRole('checkbox', { name: 'Выбрать все' }));

    expect(screen.getByRole('button', { name: 'Скачать фото' })).toBeDisabled();
  });

  it('explains that WB is unreachable and offers the demo mode', async () => {
    const user = userEvent.setup();
    const onOpenDemo = vi.fn();
    mockFetch(() => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    });
    renderWithProviders(
      <ProductMediaDialog article={NM} source="wb" onOpenDemo={onOpenDemo} onClose={vi.fn()} />,
    );

    expect(await screen.findByText('Нет доступа к серверам Wildberries')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Открыть демо-режим' }));
    expect(onOpenDemo).toHaveBeenCalled();
  });

  it('explains a missing product and closes on request', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    serveCdn(() => new Response(null, { status: 404 }));
    renderWithProviders(
      <ProductMediaDialog article={NM} source="wb" onOpenDemo={vi.fn()} onClose={onClose} />,
    );

    expect(await screen.findByText('Товар не найден')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument();

    // Both the header cross and the button in the message close the dialog.
    const [, closeButton] = screen.getAllByRole('button', { name: 'Закрыть' });
    await user.click(closeButton!);
    expect(onClose).toHaveBeenCalled();
  });
});
