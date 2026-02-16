import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const limitRaw = new URL(request.url).searchParams.get('limit');
        const parsedLimit = Number.parseInt(limitRaw || '10', 10);
        const limit = Number.isFinite(parsedLimit) ? Math.min(50, Math.max(1, parsedLimit)) : 10;

        const rows = await executeQuery<Record<string, unknown>>(
            `SELECT id, source_id, check_type, status, error_code, latency_ms, message, created_at
             FROM connection_logs
             WHERE source_id = ?
             ORDER BY created_at DESC
             LIMIT ${limit}`,
            [id]
        );

        return NextResponse.json({ success: true, data: rows });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, message: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
