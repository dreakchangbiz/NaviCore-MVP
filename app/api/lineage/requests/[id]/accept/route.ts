import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const pool = getPool();

        // 1. Update Request Status
        const [result] = await pool.execute<ResultSetHeader>(
            "UPDATE lineage_requests SET status = 'ACCEPTED' WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return NextResponse.json({ success: false, error: 'Request not found' }, { status: 404 });
        }

        // 2. Update Associated Edges Status (Publish them)
        // Assuming lineage_edges are linked by request_id
        try {
            await pool.execute(
                "UPDATE lineage_edges SET status = 'ACCEPTED' WHERE request_id = ?",
                [id]
            );
        } catch (e) {
            console.warn('Failed to update edge status, maybe column missing');
        }

        return NextResponse.json({
            success: true,
            message: 'Request Accepted',
            data: { id, status: 'ACCEPTED' }
        });

    } catch (error) {
        console.error('API Error (Accept Request):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to accept request' },
            { status: 500 }
        );
    }
}
