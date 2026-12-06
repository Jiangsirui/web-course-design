package com.wandersphere.common;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Redis 7.2 缓存与配额计数实现（mysql/生产 profile 自动激活）
 */
@Component
@ConditionalOnProperty(name = "wandersphere.cache.mode", havingValue = "redis")
public class RedisCacheService implements CacheService {

    private final StringRedisTemplate redis;

    public RedisCacheService(StringRedisTemplate redis) {
        this.redis = redis;
    }

    @Override
    public String get(String key) {
        return redis.opsForValue().get(key);
    }

    @Override
    public void set(String key, String value, Duration ttl) {
        redis.opsForValue().set(key, value, ttl);
    }

    @Override
    public long increment(String key, Duration ttlIfNew) {
        Long val = redis.opsForValue().increment(key);
        if (val != null && val == 1L) {
            redis.expire(key, ttlIfNew);
        }
        return val == null ? 0L : val;
    }

    @Override
    public long getLong(String key) {
        String raw = redis.opsForValue().get(key);
        if (raw == null || raw.isBlank()) return 0L;
        try {
            return Long.parseLong(raw);
        } catch (NumberFormatException ex) {
            return 0L;
        }
    }
}
