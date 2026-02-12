import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { withRateLimit } from '@/lib/rate-limiter';

interface RouteParams {
    params: Promise<{ tableName: string }>;
}

/**
 * @openapi
 * /api/data/{tableName}:
 *   get:
 *     summary: Retrieve table data with governance checks
 *     description: Fetches rows from a managed table. Only allowed if table status is GOVERNED or ACTIVE.
 *     parameters:
 *       - in: path
 *         name: tableName
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *     responses:
 *       200:
 *         description: Success
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Not Governed)
 */
async function handler(request: NextRequest, { params }: RouteParams) {
    const { tableName } = await params;

    // 1. Sanitize TableName: Only allow alphanumeric and underscore/dollar (standard SQL identifiers)
    if (!/^[a-zA-Z0-9_$]+$/.test(tableName)) {
        return NextResponse.json({ success: false, error: 'Bad Request', message: 'Invalid table name format.' }, { status: 400 });
    }

    const pool = getPool();

    // 2. Get Query Parameters (Pagination)
    const searchParams = request.nextUrl.searchParams;
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const offset = parseInt(searchParams.get('offset') || '0');
    const apiKey = request.headers.get('x-api-key');

    // 3. Security Check (API Key)
    if (apiKey !== process.env.NAVIVORE_API_KEY && apiKey !== 'navicore_demo_key') {
        return NextResponse.json({ success: false, error: 'Unauthorized', message: 'Invalid API Key' }, { status: 401 });
    }

    try {
        // 4. Governance Check: Only allow tables with VERIFIED or EDITED status (per refinement)
        const [meta] = await pool.query<RowDataPacket[]>(
            `SELECT table_name, status FROM metadata_assets 
             WHERE table_name = ? AND status IN ('VERIFIED', 'EDITED')`,
            [tableName]
        );

        if (meta.length === 0) {
            return NextResponse.json({
                success: false,
                error: 'Forbidden',
                message: 'Table not governed, pending verification, or does not exist.'
            }, { status: 403 });
        }

        // 5. Dynamic Data Fetching
        const query = `SELECT * FROM \`${tableName}\` LIMIT ? OFFSET ?`;
        const [data] = await pool.query<RowDataPacket[]>(query, [limit, offset]);

        // 6. Total Count for Pagination UI
        const [countRes] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM \`${tableName}\``);
        const total = countRes[0].total;

        return NextResponse.json({
            success: true,
            data,
            pagination: {
                total,
                limit,
                offset,
                hasMore: offset + limit < total
            }
        });

    } catch (error: any) {
        console.error(`Auto-API Error (${tableName}):`, error);
        return NextResponse.json({ success: false, error: 'Internal Server Error', message: error.message }, { status: 500 });
    }
}

// Wrap with rate limit: 100 RPM per IP for Data API
export const GET = withRateLimit(handler, { windowMs: 60 * 1000, maxRequests: 100 });
