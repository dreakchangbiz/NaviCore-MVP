import { NextRequest, NextResponse } from 'next/server';

interface RateLimitEntry {
    count: number;
    resetAt: number;
}

const ipLimits = new Map<string, RateLimitEntry>();

export interface RateLimitConfig {
    windowMs: number;
    maxRequests: number;
}

/**
 * Higher-Order Function to apply rate limiting to a Next.js API Route Handler.
 * @param handler The original route handler
 * @param config Configuration for window and max requests
 */
export function withRateLimit(
    handler: (request: NextRequest, ...args: any[]) => Promise<NextResponse>,
    config: RateLimitConfig = { windowMs: 60 * 1000, maxRequests: 30 }
) {
    return async (request: NextRequest, ...args: any[]) => {
        // Get IP (Mock for local dev or use x-forwarded-for if available)
        const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';
        const now = Date.now();
        let entry = ipLimits.get(ip);

        // Cleanup expired
        if (entry && now > entry.resetAt) {
            ipLimits.delete(ip);
            entry = undefined;
        }

        if (!entry) {
            entry = { count: 0, resetAt: now + config.windowMs };
            ipLimits.set(ip, entry);
        }

        if (entry.count >= config.maxRequests) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Too Many Requests',
                    message: `Rate limit exceeded. Try again in ${Math.ceil((entry.resetAt - now) / 1000)} seconds.`,
                    retryAfter: Math.ceil((entry.resetAt - now) / 1000)
                },
                {
                    status: 429,
                    headers: {
                        'Retry-After': Math.ceil((entry.resetAt - now) / 1000).toString(),
                        'X-RateLimit-Reset': entry.resetAt.toString()
                    }
                }
            );
        }

        entry.count++;

        // Call the original handler
        const response = await handler(request, ...args);

        // Add headers to response
        response.headers.set('X-RateLimit-Limit', config.maxRequests.toString());
        response.headers.set('X-RateLimit-Remaining', (config.maxRequests - entry.count).toString());
        response.headers.set('X-RateLimit-Reset', entry.resetAt.toString());

        return response;
    };
}
