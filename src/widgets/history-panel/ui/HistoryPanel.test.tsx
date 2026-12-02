import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type HistoryRecord, historyStorage } from '@/entities/history';
import { renderWithProviders } from '@/shared/lib/test';

import { HistoryPanel } from './HistoryPanel';

const product = (nm: number, overrides: Partial<HistoryRecord> = {}): HistoryRecord => ({
  nm,
  source: 'wb',
  title: `Товар ${nm}`,
  brand: null,
  photoCount: 3,
  hasVideo: false,
  mediaVersion: '1',
  ...overrides,
});

/** Records products one minute apart, oldest first. */
const seedHistory = async (...products: HistoryRecord[]) => {
  for (const [index, item] of products.entries()) {
    vi.setSystemTime(Date.UTC(2026, 11, 2, 12, index));
    await historyStorage.record(item);
  }
};

const renderPanel = (onOpen = vi.fn()) => {
  renderWithProviders(<HistoryPanel onOpen={onOpen} />);
  return onOpen;
};

const cardTitles = () =>
  within(screen.getByRole('region', { name: /История/ }))
    .getAllByRole('button', { name: /^(Товар|Кроссовки)/ })
    .map((button) => within(button).getByText(/^(Товар \d+|Кроссовки)$/).textContent);

describe('HistoryPanel', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await historyStorage.clear();
  });

  afterEach(() => vi.useRealTimers());

  it('shows an empty state when nothing was opened yet', async () => {
    renderPanel();

    expect(await screen.findByText('Пока пусто')).toBeInTheDocument();
  });

  it('lists products most recent first with their media summary', async () => {
    await seedHistory(
      product(1),
      product(2, { title: 'Кроссовки', brand: 'Joycity', photoCount: 19, hasVideo: true }),
    );
    renderPanel();

    const card = await screen.findByRole('button', { name: /^Кроссовки/ });
    expect(within(card).getByText('Joycity · арт. 2')).toBeInTheDocument();
    expect(within(card).getByText('19 фото')).toBeInTheDocument();
    expect(within(card).getByText('видео')).toBeInTheDocument();
    expect(cardTitles()).toEqual(['Кроссовки', 'Товар 1']);
  });

  it('shows the first photo of each product, keeping the placeholder if it fails', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await seedHistory(
      product(900000000001, { source: 'demo', title: 'Кроссовки', mediaVersion: '7' }),
      product(2, { photoCount: 0 }),
      product(3),
    );
    renderPanel();

    const demo = await screen.findByRole('button', { name: /^Кроссовки/ });
    const image = demo.querySelector('img');
    if (!image) throw new Error('The thumbnail is missing');
    expect(image.getAttribute('src')).toMatch(
      /\/demo\/900000000001\/images\/c246x328\/1\.webp\?v=7$/,
    );

    fireEvent.error(image);
    expect(demo.querySelector('img')).toBeNull();

    // No photos, or a WB product while the route map is unknown: the placeholder, no request.
    for (const name of [/^Товар 2/, /^Товар 3/]) {
      expect(screen.getByRole('button', { name }).querySelector('img')).toBeNull();
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('opens a product on click', async () => {
    const user = userEvent.setup();
    await seedHistory(product(604174866));
    const onOpen = renderPanel();

    await user.click(await screen.findByRole('button', { name: /^Товар 604174866/ }));

    expect(onOpen).toHaveBeenCalledWith(604174866, 'wb');
  });

  it('marks demo products and opens them in the demo mode', async () => {
    const user = userEvent.setup();
    await seedHistory(product(900000000001, { source: 'demo', title: 'Кроссовки беговые' }));
    const onOpen = renderPanel();

    const card = await screen.findByRole('button', { name: /^Кроссовки беговые/ });
    expect(within(card).getByText('демо')).toBeInTheDocument();

    await user.click(card);
    expect(onOpen).toHaveBeenCalledWith(900000000001, 'demo');
  });

  it('removes a single product', async () => {
    const user = userEvent.setup();
    await seedHistory(product(1), product(2));
    renderPanel();

    await user.click(await screen.findByRole('button', { name: 'Удалить «Товар 1» из истории' }));

    await vi.waitFor(() => expect(cardTitles()).toEqual(['Товар 2']));
  });

  it('clears the whole history after confirmation', async () => {
    const user = userEvent.setup();
    await seedHistory(product(1), product(2));
    renderPanel();

    await user.click(await screen.findByRole('button', { name: 'Очистить историю' }));
    await user.click(screen.getByRole('button', { name: 'Точно очистить?' }));

    expect(await screen.findByText('Пока пусто')).toBeInTheDocument();
  });
});
