package com.agrirent.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;

/**
 * Simple thread-safe in-memory sliding-window rate limiter for login attempts.
 * Suitable for single-instance deployments; multi-node production environments
 * should back rate limiting with Redis or an API gateway/WAF.
 */
@Component
public class LoginRateLimiter {

    private final int maxAttempts;
    private final long windowSeconds;
    private final ConcurrentHashMap<String, Deque<Instant>> attemptsByKey = new ConcurrentHashMap<>();

    public LoginRateLimiter(
            @Value("${app.auth.rate-limit.max-attempts:5}") int maxAttempts,
            @Value("${app.auth.rate-limit.window-seconds:60}") long windowSeconds) {
        this.maxAttempts = maxAttempts;
        this.windowSeconds = windowSeconds;
    }

    public boolean isBlocked(String key) {
        Deque<Instant> timestamps = attemptsByKey.get(key);
        if (timestamps == null) {
            return false;
        }
        pruneExpired(timestamps, Instant.now().minusSeconds(windowSeconds));
        return timestamps.size() >= maxAttempts;
    }

    public void recordFailure(String key) {
        Instant now = Instant.now();
        Instant cutoff = now.minusSeconds(windowSeconds);
        Deque<Instant> timestamps = attemptsByKey.computeIfAbsent(key, k -> new ConcurrentLinkedDeque<>());
        pruneExpired(timestamps, cutoff);
        timestamps.addLast(now);
    }

    public void reset(String key) {
        attemptsByKey.remove(key);
    }

    private void pruneExpired(Deque<Instant> timestamps, Instant cutoff) {
        while (true) {
            Instant head = timestamps.peekFirst();
            if (head == null || !head.isBefore(cutoff)) {
                break;
            }
            timestamps.pollFirst();
        }
    }
}
