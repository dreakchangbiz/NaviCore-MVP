import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const pool = getPool();
        const dbName = process.env.DB_NAME || 'classicmodels';

        // 1. Get Total Tables from Information Schema
        const [tablesResult] = await pool.query<RowDataPacket[]>(
            `SELECT COUNT(*) as count 
             FROM information_schema.tables 
             WHERE table_schema = ? AND table_type = 'BASE TABLE'`,
            [dbName]
        );
        const totalTables = tablesResult[0]?.count || 0;

        // 2. Get Covered Tables from Lineage Edges (Source OR Target in ACCEPTED edges)
        // usage: involved in at least one accepted edge
        const [coveredResult] = await pool.query<RowDataPacket[]>(
            `SELECT COUNT(DISTINCT t_name) as count FROM (
                SELECT source_table as t_name FROM lineage_edges WHERE status = 'ACCEPTED' AND relation_type != 'MANUAL'
                UNION
                SELECT target_table as t_name FROM lineage_edges WHERE status = 'ACCEPTED' AND relation_type != 'MANUAL'
             ) as distinct_tables`
        );
        // Note: Excluding MANUAL edges might be desired for "Automated Coverage", 
        // but for general coverage, we probably want ALL accepted edges.
        // Let's remove the relation_type filter to show ALL coverage.

        const [coveredResultAll] = await pool.query<RowDataPacket[]>(
            `SELECT COUNT(DISTINCT t_name) as count FROM (
                SELECT source_table as t_name FROM lineage_edges WHERE status = 'ACCEPTED'
                UNION
                SELECT target_table as t_name FROM lineage_edges WHERE status = 'ACCEPTED'
             ) as distinct_tables`
        );

        const coveredTables = coveredResultAll[0]?.count || 0;

        return NextResponse.json({
            success: true,
            data: {
                total: totalTables,
                covered: coveredTables,
                percentage: totalTables > 0 ? Math.round((coveredTables / totalTables) * 100) : 0
            }
        });

    } catch (err: any) {
        console.error('Lineage Coverage API Error:', err);
        return NextResponse.json(
            { success: false, message: 'Internal Server Error' },
            { status: 500 }
        );
    }
}
