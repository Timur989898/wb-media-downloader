/**
 * Runs a storage operation that must never break the app: on failure it logs and returns
 * `fallback`. Browser storage can fail for reasons outside our control (quota, privacy mode,
 * storage cleared by the user), and caching is an optimisation, not a requirement.
 */
export async function bestEffort<T>(operation: string, run: () => Promise<T>, fallback: T) {
  try {
    return await run();
  } catch (error) {
    console.warn(`[storage] ${operation} failed, continuing without it.`, error);
    return fallback;
  }
}
