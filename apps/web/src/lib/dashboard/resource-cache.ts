/** In-memory cache for dashboard-style reads. Cleared after any successful write. */
export const resourceCache = new Map<string, { value: unknown; at: number }>();

export function invalidateCachedResources(prefix = '') {
  for (const key of resourceCache.keys()) {
    if (key.startsWith(prefix)) resourceCache.delete(key);
  }
}
