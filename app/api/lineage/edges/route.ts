import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const request_id = searchParams.get('request_id');

        if (!request_id) {
            return NextResponse.json(
                { success: false, error: 'request_id is required' },
                { status: 400 }
            );
        }

        const pool = getPool();
        const [edges] = await pool.execute<RowDataPacket[]>(
            `SELECT e.*,
                    COUNT(ev.id) AS evidence_count,
                    MAX(ev.created_at) AS last_evidence_at,
                    SUBSTRING_INDEX(
                      GROUP_CONCAT(ev.match_count ORDER BY ev.created_at DESC SEPARATOR ','),
                      ',',
                      1
                    ) AS last_match_count
             FROM lineage_edges e
             LEFT JOIN lineage_evidence ev ON ev.edge_id = e.id
             WHERE e.request_id = ?
             GROUP BY e.id
             ORDER BY e.id`,
            [request_id]
        );

        return NextResponse.json({
            success: true,
            data: edges,
        });

    } catch (error) {
        console.error('API Error (Get Edges):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch edges' },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { request_id, source_table, source_column, target_table, target_column, relation_type, description } = body;

        // Basic validation (Gate 1 Requirement: Valid Edge)
        if (!request_id || !source_table || !source_column || !target_table || !target_column) {
            return NextResponse.json(
                { success: false, error: 'Missing required fields' },
                { status: 422 }
            );
        }

        const pool = getPool();

        // Check if Request exists
        const [req] = await pool.execute<RowDataPacket[]>(
            'SELECT id FROM lineage_requests WHERE id = ?',
            [request_id]
        );
        if (req.length === 0) {
            return NextResponse.json(
                { success: false, error: 'Request not found' },
                { status: 404 }
            );
        }

        const query = `
            INSERT INTO lineage_edges 
            (request_id, source_table, source_column, target_table, target_column, relation_type, description, status, confidence, created_method)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'DRAFT', 'HIGH', 'MANUAL')
        `;

        const [result] = await pool.execute<ResultSetHeader>(query, [
            request_id,
            source_table,
            source_column,
            target_table,
            target_column,
            relation_type || 'MANUAL',
            description || ''
        ]);

        return NextResponse.json({
            success: true,
            data: {
                id: result.insertId,
                request_id, source_table, source_column, target_table, target_column,
                relation_type: relation_type || 'MANUAL', description: description || '',
                status: 'DRAFT', confidence: 'HIGH', created_method: 'MANUAL'
            }
        }, { status: 201 });

    } catch (error: unknown) {
        // Handle DUPLICATE Key
        if (typeof error === 'object' && error !== null && "code" in error && (error as { code?: string }).code === 'ER_DUP_ENTRY') {
            return NextResponse.json(
                { success: false, error: 'Duplicate edge exists' },
                { status: 409 }
            );
        }

        console.error('API Error (Create Edge):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to create edge' },
            { status: 500 }
        );
    }
}
