import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';

import { isAbortError } from '@/shared/lib/async';

export type CancellableTaskContext<TProgress> = {
  signal: AbortSignal;
  onProgress: (progress: TProgress) => void;
};

type Options<TVariables, TData, TProgress> = {
  mutationFn: (variables: TVariables, context: CancellableTaskContext<TProgress>) => Promise<TData>;
  onSuccess?: (data: TData) => unknown;
  onError?: (error: Error) => unknown;
  onSettled?: () => unknown;
};

/**
 * A mutation for long-running tasks (downloads): reports progress, can be cancelled, and is
 * cancelled automatically when the component unmounts, so closing the dialog stops the
 * network work instead of leaving it running in the background.
 */
export function useCancellableMutation<TVariables, TData, TProgress>({
  mutationFn,
  onSuccess,
  onError,
  onSettled,
}: Options<TVariables, TData, TProgress>) {
  const controllerRef = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<TProgress | null>(null);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    [],
  );

  const mutation = useMutation({
    mutationFn: (variables: TVariables) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setProgress(null);
      return mutationFn(variables, { signal: controller.signal, onProgress: setProgress });
    },
    onSuccess: (data) => onSuccess?.(data),
    onError: (error) => onError?.(error),
    onSettled: () => {
      controllerRef.current = null;
      return onSettled?.();
    },
  });

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  return {
    ...mutation,
    progress,
    cancel,
    /** The last run was cancelled by the user, which is not an error to show. */
    isCancelled: isAbortError(mutation.error),
  };
}
