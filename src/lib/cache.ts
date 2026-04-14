/**
 * 内存缓存模块
 * 用于短期记忆和 Tick 状态的进程内缓存
 * 未来可替换为 Redis
 */

interface CacheEntry<T> {
  value: T;
  expiresAt?: number;
}

class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs?: number): void {
    this.store.set(key, {
      value,
      expiresAt: ttlMs ? Date.now() + ttlMs : undefined,
    });
  }

  delete(key: string): boolean {
    return this.store.delete(key);
  }

  /**
   * 获取列表，不存在则返回空数组
   */
  getList<T>(key: string): T[] {
    return this.get<T[]>(key) ?? [];
  }

  /**
   * 向列表末尾追加元素，超过 maxSize 则移除最早的
   */
  pushToList<T>(key: string, item: T, maxSize: number = 20): void {
    const list = this.getList<T>(key);
    list.push(item);
    if (list.length > maxSize) {
      list.splice(0, list.length - maxSize);
    }
    this.set(key, list);
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

const globalForCache = globalThis as unknown as {
  memoryCache: MemoryCache | undefined;
};

export const cache = globalForCache.memoryCache ?? new MemoryCache();

if (process.env.NODE_ENV !== 'production') {
  globalForCache.memoryCache = cache;
}
