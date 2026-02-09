import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { getColumnProfile } from '@/lib/profiler';
import { analyzeDataQuality } from '@/lib/gemini';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ tableName: string }> }
) {
    try {
        const { tableName } = await params;
        const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '');

        if (safeTable !== tableName) {
            return NextResponse.json({ success: false, error: 'Invalid table name' }, { status: 400 });
        }

        // 1. Get Columns
        const colsSql = `
            SELECT COLUMN_NAME 
            FROM information_schema.COLUMNS 
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
        `;
        const cols = await executeQuery<any>(colsSql, [safeTable]);

        if (!cols || cols.length === 0) {
            return NextResponse.json({ success: false, error: 'Table not found or empty' }, { status: 404 });
        }

        // 2. Profile Columns (Limit to first 10 for performance in MVP)
        const profilePromises = cols.slice(0, 10).map(async (col: any) => {
            const stats = await getColumnProfile(safeTable, col.COLUMN_NAME);
            return {
                column: col.COLUMN_NAME,
                ...stats
            };
        });

        const columnStats = await Promise.all(profilePromises);

        // 3. AI Analysis
        const summary = await analyzeDataQuality({
            tableName: safeTable,
            columnCount: cols.length,
            sampledColumns: columnStats
        });

        return NextResponse.json({
            success: true,
            data: {
                tableName: safeTable,
                columnStats,
                aiSummary: summary
            }
        });

    } catch (error) {
        console.error('Quality API Failed:', error);
        return NextResponse.json(
            { success: false, error: 'Analysis failed' },
            { status: 500 }
        );
    }
}
