package com.wandersphere.common;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 本地内存缓存实现（默认 dev 模式启用，接口与 RedisCacheService 完全一致）
 */
@Component
@ConditionalOnProperty(name = "wandersphere.cache.mode", havingValue = "local", matchIfMissing = true)
public class LocalCacheService implements CacheService {

    private record Entry(String value, long expireAt) {}
    private record CounterEntry(AtomicLong count, long expireAt) {}

    private final ConcurrentHashMap<String, Entry> store = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, CounterEntry> counters = new ConcurrentHashMap<>();

    @Override
    public String get(String key) {
        Entry e = store.get(key);
        if (e == null) return null;
        if (System.currentTimeMillis() > e.expireAt()) {
            store.remove(key);
            return null;
        }
        return e.value();
    }

    @Override
    public void set(String key, String value, Duration ttl) {
        long expireAt = System.currentTimeMillis() + ttl.toMillis();
        store.put(key, new Entry(value, expireAt));
    }

    @Override
    public long increment(String key, Duration ttlIfNew) {
        long now = System.currentTimeMillis();
        CounterEntry entry = counters.compute(key, (k, existing) -> {
            if (existing == null || now > existing.expireAt()) {
                return new CounterEntry(new AtomicLong(1), now + ttlIfNew.toMillis());
            }
            existing.count().incrementAndGet();
            return existing;
        });
        return entry.count().get();
    }

    @Override
    public long getLong(String key) {
        CounterEntry entry = counters.get(key);
        if (entry == null || System.currentTimeMillis() > entry.expireAt()) {
            return 0L;
        }
        return entry.count().get();
    }
}
