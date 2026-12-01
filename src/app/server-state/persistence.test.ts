// @vitest-environment node
import { QueryClient } from '@tanstack/react-query';
import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client';
import { describe, expect, it } from 'vitest';

import { persistOptions } from './persistence';

const { persister, buster, maxAge, dehydrateOptions } = persistOptions;

const restoreInto = async (options: { buster: string }) => {
  const client = new QueryClient();
  await persistQueryClientRestore({ queryClient: client, persister, maxAge, ...options });
  return client;
};

describe('query cache persistence', () => {
  it('restores opted-in queries after a reload and drops them on a cache version change', async () => {
    const beforeReload = new QueryClient();
    await beforeReload.query({
      queryKey: ['card', 1],
      queryFn: () => ({ name: 'Sneakers' }),
      meta: { persist: true },
    });
    await beforeReload.query({ queryKey: ['volatile'], queryFn: () => 'not persisted' });
    await persistQueryClientSave({
      queryClient: beforeReload,
      persister,
      buster,
      dehydrateOptions,
    });

    const afterReload = await restoreInto({ buster });
    expect(afterReload.getQueryData(['card', 1])).toEqual({ name: 'Sneakers' });
    expect(afterReload.getQueryData(['volatile'])).toBeUndefined();

    const afterUpgrade = await restoreInto({ buster: `${buster}-next` });
    expect(afterUpgrade.getQueryData(['card', 1])).toBeUndefined();

    // The incompatible cache is removed from storage, not just ignored.
    const afterNextReload = await restoreInto({ buster });
    expect(afterNextReload.getQueryData(['card', 1])).toBeUndefined();
  });
});
