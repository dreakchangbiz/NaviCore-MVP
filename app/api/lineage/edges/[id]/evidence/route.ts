import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { generateEvidenceQuery, validateSafeSelect } from '@/lib/gemini';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

const QUERY_TIMEOUT_MS = 10_000; // 10 seconds

/**
 * POST /api/lineage/edges/[id]/evidence
 * Generate and store SQL sampling evidence for a lineage edge.
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: edgeIdStr } = await params;
        const edgeId = parseInt(edgeIdStr, 10);
        if (isNaN(edgeId)) {
            return NextResponse.json(
                { success: false, errorCode: 'VALIDATION_FAILED', message: 'Invalid edge ID' },
                { status: 422 }
            );
        }

        const pool = await getPool();

        // 1. Fetch edge + associated request conditions
        const [edgeRows] = await pool.query<RowDataPacket[]>(
            `SELECT e.*, r.conditions 
             FROM lineage_edges e 
             LEFT JOIN lineage_requests r ON e.request_id = r.id 
             WHERE e.id = ?`,
            [edgeId]
        );

        if (edgeRows.length === 0) {
            return NextResponse.json(
                { success: false, errorCode: 'NOT_FOUND', message: 'Edge not found' },
                { status: 404 }
            );
        }

        const edge = edgeRows[0];

        // 2. Generate safe queries
        let queries;
        try {
            queries = generateEvidenceQuery(
                {
                    source_table: edge.source_table,
                    source_column: edge.source_column,
                    target_table: edge.target_table,
                    target_column: edge.target_column,
                },
                edge.conditions
            );
        } catch (err: any) {
            return NextResponse.json(
                {
                    success: false,
                    errorCode: 'VALIDATION_FAILED',
                    message: err.message || 'Failed to generate evidence query',
                },
                { status: 422 }
            );
        }

        // 3. Execute queries with timeout
        const executeWithTimeout = async (sql: string): Promise<RowDataPacket[]> => {
            // Final safety check
            validateSafeSelect(sql);

            const conn = await pool.getConnection();
            try {
                await conn.query('SET SESSION MAX_EXECUTION_TIME = ?', [QUERY_TIMEOUT_MS]);
                const [rows] = await conn.query<RowDataPacket[]>(sql);
                return rows;
            } catch (err: any) {
                if (err.code === 'ER_QUERY_TIMEOUT' || err.errno === 3024) {
                    const timeoutErr = new Error('TIMEOUT');
                    (timeoutErr as any).isTimeout = true;
                    throw timeoutErr;
                }
                throw err;
            } finally {
                conn.release();
            }
        };

        let sourceRows: RowDataPacket[];
        let targetRows: RowDataPacket[];
        let matchCount: number;

        try {
            [sourceRows, targetRows] = await Promise.all([
                executeWithTimeout(queries.sourceQuery),
                executeWithTimeout(queries.targetQuery),
            ]);

            // Get match count from join query
            const joinRows = await executeWithTimeout(queries.joinQuery);
            matchCount = joinRows.length;
        } catch (err: any) {
            if (err.isTimeout || err.message === 'TIMEOUT') {
                return NextResponse.json(
                    { success: false, errorCode: 'TIMEOUT', message: 'Evidence query exceeded 10s timeout' },
                    { status: 504 }
                );
            }
            throw err;
        }

        // 4. Persist to lineage_evidence
        const sampleData = JSON.stringify({
            source: sourceRows.slice(0, 50),
            target: targetRows.slice(0, 50),
        });

        const [insertResult] = await pool.query<ResultSetHeader>(
            `INSERT INTO lineage_evidence (edge_id, sample_data, query_used, match_count) VALUES (?, ?, ?, ?)`,
            [edgeId, sampleData, queries.joinQuery, matchCount]
        );

        // 5. Return EvidenceResponse
        const generatedAt = new Date().toISOString();
        return NextResponse.json({
            success: true,
            data: {
                id: insertResult.insertId,
                edge_id: edgeId,
                query_used: queries.joinQuery,
                sample_rows: {
                    source: sourceRows.slice(0, 50),
                    target: targetRows.slice(0, 50),
                },
                match_count: matchCount,
                generated_at: generatedAt,
            },
        });
    } catch (error: any) {
        console.error('Evidence API Error:', error);
        return NextResponse.json(
            { success: false, errorCode: 'INTERNAL_ERROR', message: error.message || 'Internal server error' },
            { status: 500 }
        );
    }
}
