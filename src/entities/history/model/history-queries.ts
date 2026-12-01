import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';

import { historyStorage } from '../api/history-storage';
import type { HistoryRecord } from './types';

const historyQueryKey = ['history'] as const;

export const historyQueryOptions = () =>
  queryOptions({
    queryKey: historyQueryKey,
    queryFn: () => historyStorage.list(),
    // Local data: always available offline, cheap to re-read. Refetching on focus picks up
    // products viewed in other tabs. Not persisted: IndexedDB is already its source of truth.
    networkMode: 'always',
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

// `void` default mirrors useMutation: lets `clear.mutate()` be called without arguments.
function useHistoryMutation<TVariables = void>(
  mutationFn: (variables: TVariables) => Promise<void>,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    networkMode: 'always',
    onSettled: () => queryClient.invalidateQueries({ queryKey: historyQueryKey }),
  });
}

export const useRecordHistoryEntry = () =>
  useHistoryMutation((snapshot: HistoryRecord) => historyStorage.record(snapshot));

export const useRemoveHistoryEntry = () =>
  useHistoryMutation((nm: number) => historyStorage.remove(nm));

export const useClearHistory = () => useHistoryMutation(() => historyStorage.clear());
