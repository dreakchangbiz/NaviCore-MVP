// Phase 1: In-Memory Rate Limiter (Single Instance)
// Upgrade to Redis in Phase 2 for multi-instance support

interface RateLimitEntry {
    count: number;
    resetAt: number;
}

const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS = 10;     // 10 requests per minute

const ipLimits = new Map<string, RateLimitEntry>();

export function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetAt: number } {
    const now = Date.now();
    let entry = ipLimits.get(ip);

    // Cleanup expired
    if (entry && now > entry.resetAt) {
        ipLimits.delete(ip);
        entry = undefined;
    }

    if (!entry) {
        entry = { count: 0, resetAt: now + WINDOW_MS };
        ipLimits.set(ip, entry);
    }

    if (entry.count >= MAX_REQUESTS) {
        return {
            allowed: false,
            remaining: 0,
            resetAt: entry.resetAt
        };
    }

    entry.count++;

    return {
        allowed: true,
        remaining: MAX_REQUESTS - entry.count,
        resetAt: entry.resetAt
    };
}
