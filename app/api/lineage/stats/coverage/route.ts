import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

interface CoverageCountRow extends RowDataPacket {
    count: number;
}

export async function GET() {
    try {
        const [totalRows] = await getPool().query<CoverageCountRow[]>(
            `SELECT COUNT(DISTINCT table_name) AS count
             FROM metadata_assets`
        );

        const [coveredRows] = await getPool().query<CoverageCountRow[]>(
            `SELECT COUNT(DISTINCT m.table_name) AS count
             FROM metadata_assets m
             INNER JOIN (
                SELECT source_table AS table_name FROM lineage_edges WHERE status = 'ACCEPTED'
                UNION
                SELECT target_table AS table_name FROM lineage_edges WHERE status = 'ACCEPTED'
             ) covered ON LOWER(covered.table_name) = LOWER(m.table_name)`
        );

        const total = Number(totalRows[0]?.count || 0);
        const covered = Number(coveredRows[0]?.count || 0);
        const percentage = total === 0 ? 0 : Number(((covered / total) * 100).toFixed(2));

        return NextResponse.json({
            success: true,
            data: {
                total,
                covered,
                percentage,
            },
        });
    } catch (error) {
        console.error('Coverage stats error:', error);
        return NextResponse.json(
            { success: false, message: 'Failed to load lineage coverage stats' },
            { status: 500 }
        );
    }
}
