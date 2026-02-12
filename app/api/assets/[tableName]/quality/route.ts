import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';
import { withRateLimit } from '@/lib/rate-limiter';
import { getColumnProfile, profileTable } from '@/lib/profiler';
import { analyzeDataQuality } from '@/lib/gemini';

async function handler(
    request: NextRequest,
    { params }: { params: Promise<{ tableName: string }> }
) {
    try {
        const { tableName } = await params;

        // 1. Sanitize
        if (!/^[a-zA-Z0-9_$]+$/.test(tableName)) {
            return NextResponse.json({ success: false, error: 'Bad Request', message: 'Invalid table name format.' }, { status: 400 });
        }

        const pool = getPool();

        // 2. Governance Check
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

        // 3. Profile Columns (Use refined profileTable for consistency)
        // Note: For real-time UI, we use 'sync' mode which limits to 20 cols
        const profile = await profileTable(tableName, 'mysql_ui', 'sync');

        // 4. AI Analysis
        const aiResult = await analyzeDataQuality({
            tableName: profile.tableName,
            columnCount: profile.rowCount,
            sampledColumns: Object.keys(profile.nullRates).map(col => ({
                column: col,
                nullPercentage: (profile.nullRates[col] * 100).toFixed(2) + '%',
                uniqueness: profile.uniqueness[col]
            }))
        });

        // 5. Build response structure matching V2 UI
        return NextResponse.json({
            success: true,
            data: {
                tableName: profile.tableName,
                score: aiResult.score || 85,
                aiSummary: aiResult.summary || '',
                columnStats: Object.keys(profile.nullRates).map(col => ({
                    column: col,
                    nullPercentage: (profile.nullRates[col] * 100).toFixed(2) + '%',
                    uniqueness: profile.uniqueness[col],
                    totalRows: profile.rowCount
                }))
            }
        });

    } catch (error: any) {
        console.error('Quality API Failed:', error);
        return NextResponse.json(
            { success: false, error: 'Analysis failed', message: error.message },
            { status: 500 }
        );
    }
}

// Wrap with rate limit: 30 RPM for Quality API
export const GET = withRateLimit(handler, { windowMs: 60 * 1000, maxRequests: 30 });
