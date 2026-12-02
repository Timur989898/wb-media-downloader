import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { historyStorage } from '../api/history-storage';
import { historyQueryOptions, useClearHistory, useRecordHistoryEntry } from './history-queries';

const renderWithClient = <T,>(hook: () => T) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(hook, { wrapper });
};

describe('history queries', () => {
  beforeEach(() => historyStorage.clear());

  it('refreshes the history list after recording and clearing', async () => {
    const { result } = renderWithClient(() => ({
      history: useQuery(historyQueryOptions()),
      record: useRecordHistoryEntry(),
      clear: useClearHistory(),
    }));
    await waitFor(() => expect(result.current.history.data).toEqual([]));

    await act(() =>
      result.current.record.mutateAsync({
        nm: 42,
        source: 'wb',
        title: 'Sneakers',
        brand: null,
        photoCount: 3,
        hasVideo: true,
        mediaVersion: '1',
      }),
    );
    await waitFor(() => expect(result.current.history.data?.map((e) => e.nm)).toEqual([42]));

    await act(() => result.current.clear.mutateAsync());
    await waitFor(() => expect(result.current.history.data).toEqual([]));
  });
});
