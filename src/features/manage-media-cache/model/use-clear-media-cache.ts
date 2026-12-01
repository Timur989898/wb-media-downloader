import { useMutation, useQueryClient } from '@tanstack/react-query';

import { mediaCache, mediaCacheQueryKey } from '@/shared/lib/media-cache';

export function useClearMediaCache() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => mediaCache.clear(),
    networkMode: 'always',
    onSettled: () => queryClient.invalidateQueries({ queryKey: mediaCacheQueryKey }),
  });
}
