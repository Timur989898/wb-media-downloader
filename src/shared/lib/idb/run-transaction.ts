type Transaction = {
  readonly done: Promise<void>;
  abort: () => void;
};

/**
 * Runs `work` inside an already opened transaction and waits for it to commit.
 *
 * If `work` throws, the transaction is aborted so partial writes are rolled back. Without
 * this, IndexedDB would auto-commit whatever requests succeeded before the error.
 */
export async function runTransaction<T>(transaction: Transaction, work: () => Promise<T>) {
  // Observe `done` up front: after an abort it rejects, and nobody else may be awaiting it.
  transaction.done.catch(() => {
    // The failure is surfaced by `work` or by `await transaction.done` below.
  });

  try {
    const result = await work();
    await transaction.done;
    return result;
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // Already committed or aborted.
    }
    throw error;
  }
}
