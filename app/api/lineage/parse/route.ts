import { NextRequest, NextResponse } from 'next/server';
import { parseSQLToLineage } from '@/lib/gemini';
import { checkRateLimit } from '@/lib/rate-limiter';

// Config
const MAX_SQL_SIZE = 10 * 1024; // 10KB

export async function POST(request: NextRequest) {
    try {
        // 1. Rate Limiting
        // In Next.js App Router, extracting IP can be tricky. 
        // We'll use 'x-forwarded-for' or falling back to a default for dev.
        const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';

        const limit = checkRateLimit(ip);
        if (!limit.allowed) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'RATE_LIMITED',
                    message: `請求過於頻繁，請於 ${Math.ceil((limit.resetAt - Date.now()) / 1000)} 秒後再試`,
                },
                { status: 429 }
            );
        }

        // 2. Body Parsing & Input Validation
        const body = await request.json();
        const { sql } = body;

        if (!sql || typeof sql !== 'string' || !sql.trim()) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'INVALID_INPUT',
                    message: '請提供有效的 SQL 語句',
                },
                { status: 400 }
            );
        }

        // 3. Size Limit
        if (new TextEncoder().encode(sql).length > MAX_SQL_SIZE) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'SQL_TOO_LONG',
                    message: `SQL 語句超過 10KB 限制`,
                },
                { status: 413 }
            );
        }

        // 4. Lineage Parsing (Gemini + Fallback)
        const lineage = await parseSQLToLineage(sql);

        // 5. Response
        return NextResponse.json({
            success: true,
            data: lineage,
        });

    } catch (error) {
        console.error('API Error (Lineage Parse):', error);

        return NextResponse.json(
            {
                success: false,
                error: 'INTERNAL_ERROR',
                message: error instanceof Error ? error.message : 'SQL 解析時發生未知錯誤',
            },
            { status: 500 }
        );
    }
}
