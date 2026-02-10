import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

interface RouteParams {
    params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;
    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        const body = await request.json();
        const { reject_reason } = body;

        await connection.beginTransaction();

        // 1. Check current status
        const [rows] = await connection.execute<RowDataPacket[]>(
            'SELECT status FROM lineage_requests WHERE id = ? FOR UPDATE',
            [id]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return NextResponse.json({ success: false, error: 'Request not found' }, { status: 404 });
        }

        const currentStatus = rows[0].status;
        if (currentStatus !== 'PENDING_ACCEPTANCE') {
            await connection.rollback();
            return NextResponse.json(
                { success: false, error: 'INVALID_TRANSITION', message: `Cannot reject from ${currentStatus}. Must be PENDING_ACCEPTANCE.` },
                { status: 409 }
            );
        }

        // 2. Update Request Status
        await connection.execute(
            'UPDATE lineage_requests SET status = ?, reject_reason = ? WHERE id = ?',
            ['REJECTED', reject_reason || 'Business rejected', id]
        );

        // 3. Update Edges Status
        await connection.execute(
            'UPDATE lineage_edges SET status = ? WHERE request_id = ?',
            ['REJECTED', id]
        );

        await connection.commit();

        return NextResponse.json({ success: true, message: 'Request rejected' });

    } catch (error) {
        await connection.rollback();
        console.error('API Error (Reject Request):', error);
        return NextResponse.json(
            { success: false, error: 'Transaction failed' },
            { status: 500 }
        );
    } finally {
        connection.release();
    }
}
