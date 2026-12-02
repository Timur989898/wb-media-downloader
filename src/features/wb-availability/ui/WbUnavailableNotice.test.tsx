import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mockFetch, renderWithProviders } from '@/shared/lib/test';

import { WbUnavailableNotice } from './WbUnavailableNotice';

const upstreams = {
  origin: {
    mediabasket_route_map: [{ method: 'range', hosts: [] }],
    videonme_route_map: [{ method: 'range', hosts: [] }],
  },
};

const timeout = () => {
  throw new DOMException('The operation timed out.', 'TimeoutError');
};

const TITLE = 'Нет доступа к серверам Wildberries';

describe('WbUnavailableNotice', () => {
  afterEach(() => sessionStorage.clear());

  it('explains that WB is unreachable and offers the demo mode', async () => {
    const user = userEvent.setup();
    mockFetch(timeout);
    const onOpenDemo = vi.fn();
    renderWithProviders(<WbUnavailableNotice onOpenDemo={onOpenDemo} />);

    expect(await screen.findByText(TITLE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Открыть демо-режим' }));
    expect(onOpenDemo).toHaveBeenCalled();
  });

  it('closes by itself when a new check succeeds', async () => {
    const user = userEvent.setup();
    let reachable = false;
    mockFetch(() => (reachable ? Response.json(upstreams) : timeout()));
    renderWithProviders(<WbUnavailableNotice onOpenDemo={vi.fn()} />);
    await screen.findByText(TITLE);

    reachable = true;
    await user.click(screen.getByRole('button', { name: 'Проверить снова' }));

    await waitFor(() => expect(screen.queryByText(TITLE)).not.toBeInTheDocument());
  });

  it('stays silent when WB answers or fails for another reason', async () => {
    const fetchMock = mockFetch(() => new Response(null, { status: 500 }));
    renderWithProviders(<WbUnavailableNotice onOpenDemo={vi.fn()} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it('does not come back once closed in this session', async () => {
    mockFetch(timeout);
    sessionStorage.setItem('wb-unavailable-dismissed', '1');
    const fetchMock = mockFetch(timeout);
    renderWithProviders(<WbUnavailableNotice onOpenDemo={vi.fn()} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });
});
