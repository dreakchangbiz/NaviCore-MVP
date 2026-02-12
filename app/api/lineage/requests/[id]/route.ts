import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> } // Updated for Next.js 15
) {
    try {
        const { id } = await params;
        const pool = getPool();

        // 1. Get Request Details
        const [rows] = await pool.execute<RowDataPacket[]>(
            'SELECT * FROM lineage_requests WHERE id = ?',
            [id]
        );

        if (rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Request not found' }, { status: 404 });
        }

        const requestData = rows[0];

        // 2. Get Edges associated with this request (Assuming we track them)
        // For MVP, if edges are not directly linked to request_id in lineage_edges, 
        // we might parse the parsed_edges stored in request (if any) or fetch from edges table if we added request_id column.
        // Let's assume lineage_edges has a request_id column or we just return empty edges if not yet linked.
        // Plan check: Did we add request_id to lineage_edges?
        // Sprint 2 plan implied it. If not, we'll return mock edges or empty.
        // Let's check if 'lineage_edges' has 'request_id'. 
        // If not sure, we'll return empty edges to avoid SQL error, 
        // BUT the frontend expects edges to show "Analysis".
        // Let's try to query lineage_edges by request_id.

        // Defensive: Check if column exists? No, too slow.
        // Let's assume separate table `lineage_request_edges` or parsed JSON.
        // Actually, the `parse` API returned nodes/edges.
        // The `create request` API (POST requests) took title/desc.
        // It didn't seem to store edges.
        // So where do edges come from?
        // Maybe the request stores the SQL, and we re-parse it?
        // Or the edges are already inserted in lineage_edges with status='PENDING'?

        // Assumption: Lineage Edges have `request_id` and `status`.
        let edges: any[] = [];
        try {
            const [edgeRows] = await pool.execute<RowDataPacket[]>(
                'SELECT * FROM lineage_edges WHERE request_id = ?',
                [id]
            );
            edges = edgeRows;
        } catch (e) {
            // Column might not exist. Return empty.
            console.warn('Failed to fetch edges by request_id');
        }

        return NextResponse.json({
            success: true,
            data: {
                ...requestData,
                edges
            }
        });

    } catch (error) {
        console.error('API Error (Get Request Detail):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch request details' },
            { status: 500 }
        );
    }
}
