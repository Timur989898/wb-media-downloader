import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { sleep } from '@/shared/lib/async';

import { type CancellableTaskContext, useCancellableMutation } from './use-cancellable-mutation';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

/** A task that reports progress, then waits until it's cancelled. */
const longTask = vi.fn(
  async (_: { id: number }, { signal, onProgress }: CancellableTaskContext<number>) => {
    onProgress(0.5);
    await sleep(60_000, signal);
    return 'done';
  },
);

describe('useCancellableMutation', () => {
  it('exposes progress and treats a user cancel as cancelled, not failed', async () => {
    const { result } = renderHook(() => useCancellableMutation({ mutationFn: longTask }), {
      wrapper,
    });

    act(() => result.current.mutate({ id: 1 }));
    await waitFor(() => expect(result.current.progress).toBe(0.5));

    act(() => result.current.cancel());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isCancelled).toBe(true);
  });

  it('aborts a running task when the component unmounts', async () => {
    let signal: AbortSignal | undefined;
    const { result, unmount } = renderHook(
      () =>
        useCancellableMutation({
          mutationFn: (_: { id: number }, context: CancellableTaskContext<number>) => {
            signal = context.signal;
            return sleep(60_000, context.signal);
          },
        }),
      { wrapper },
    );

    act(() => result.current.mutate({ id: 1 }));
    await waitFor(() => expect(signal).toBeDefined());
    unmount();

    expect(signal?.aborted).toBe(true);
  });

  it('runs onSettled after the task', async () => {
    const onSettled = vi.fn();
    const { result } = renderHook(
      () =>
        useCancellableMutation({
          mutationFn: ({ id }: { id: number }) => Promise.resolve(id),
          onSettled,
        }),
      { wrapper },
    );

    await act(() => result.current.mutateAsync({ id: 1 }));

    expect(onSettled).toHaveBeenCalledOnce();
  });
});
