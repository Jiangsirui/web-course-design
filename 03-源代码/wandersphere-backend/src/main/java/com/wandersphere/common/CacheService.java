package com.wandersphere.common;

import java.time.Duration;

public interface CacheService {
    String get(String key);
    void set(String key, String value, Duration ttl);
    long increment(String key, Duration ttlIfNew);
    long getLong(String key);
}
