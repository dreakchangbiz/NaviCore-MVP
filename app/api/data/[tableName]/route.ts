import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ tableName: string }> }
) {
    try {
        const { tableName } = await params;
        const { searchParams } = new URL(request.url);
        const limit = parseInt(searchParams.get('limit') || '100');
        const offset = parseInt(searchParams.get('offset') || '0');

        // 1. Security: API Key Verification
        const apiKey = request.headers.get('x-api-key');
        const validKey = process.env.API_ACCESS_TOKEN; // Define this in env

        if (!validKey) {
            console.warn('Warning: API_ACCESS_TOKEN not set in env. Allowing all requests for dev.');
        } else if (apiKey !== validKey) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized', message: 'Invalid API Key' },
                { status: 401 }
            );
        }

        // 2. Security: Input Validation
        const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '');
        if (safeTable !== tableName) {
            return NextResponse.json(
                { success: false, error: 'Bad Request', message: 'Invalid table name' },
                { status: 400 }
            );
        }

        // 3. Check if table is governed (optional but good practice)
        // For MVP, we assume any table is accessible if authenticated.

        // 4. Query Data
        // Use parameterized query for limit/offset, but table name must be interpolated safely
        const sql = `SELECT * FROM ${safeTable} LIMIT ? OFFSET ?`;

        const rows = await executeQuery(sql, [limit, offset]);

        return NextResponse.json({
            success: true,
            meta: {
                table: safeTable,
                limit,
                offset,
                count: Array.isArray(rows) ? rows.length : 0
            },
            data: rows
        });

    } catch (error) {
        console.error('Auto-API Error:', error);
        return NextResponse.json(
            { success: false, error: 'Server Error', message: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
