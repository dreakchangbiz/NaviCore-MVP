import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// Interface for Next.js 15+ params
interface RouteParams {
    params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;
        const pool = getPool();

        const [rows] = await pool.execute<RowDataPacket[]>(
            'SELECT * FROM lineage_requests WHERE id = ?',
            [id]
        );

        if (rows.length === 0) {
            return NextResponse.json(
                { success: false, error: 'Request not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            data: rows[0],
        });

    } catch (error) {
        console.error('API Error (Get Request):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch request' },
            { status: 500 }
        );
    }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;
        const body = await request.json();
        // Allow updating title, description, assigned_to, status (limited), conditions
        const { title, description, assigned_to, status, reject_reason, conditions } = body;

        const pool = getPool();

        // Check if exists
        const [existing] = await pool.execute<RowDataPacket[]>(
            'SELECT status FROM lineage_requests WHERE id = ?',
            [id]
        );

        if (existing.length === 0) {
            return NextResponse.json(
                { success: false, error: 'Request not found' },
                { status: 404 }
            );
        }

        const currentStatus = existing[0].status;

        // Build Update Query
        let updateFields: string[] = [];
        let queryParams: any[] = [];

        if (title !== undefined) { updateFields.push('title = ?'); queryParams.push(title); }
        if (description !== undefined) { updateFields.push('description = ?'); queryParams.push(description); }
        if (conditions !== undefined) { updateFields.push('conditions = ?'); queryParams.push(conditions); }
        if (assigned_to !== undefined) { updateFields.push('assigned_to = ?'); queryParams.push(assigned_to); }
        if (reject_reason !== undefined) { updateFields.push('reject_reason = ?'); queryParams.push(reject_reason); }

        // Status transitions allowed via PATCH:
        // OPEN -> IN_PROGRESS (Assign)
        // REJECTED -> IN_PROGRESS (Rework)
        if (status !== undefined) {
            if (status === 'IN_PROGRESS') {
                if (currentStatus === 'OPEN' || currentStatus === 'REJECTED') {
                    updateFields.push('status = ?');
                    queryParams.push(status);
                } else if (currentStatus === 'IN_PROGRESS') {
                    // No-op
                } else {
                    return NextResponse.json(
                        { success: false, error: 'INVALID_TRANSITION', message: `Cannot transition from ${currentStatus} to ${status}` },
                        { status: 409 }
                    );
                }
            } else {
                return NextResponse.json(
                    { success: false, error: 'INVALID_TRANSITION', message: 'Use dedicated endpoints for submit/accept/reject' },
                    { status: 409 }
                );
            }
        }

        if (updateFields.length === 0) {
            return NextResponse.json({ success: true, message: 'No changes' });
        }

        queryParams.push(id);
        const query = `UPDATE lineage_requests SET ${updateFields.join(', ')} WHERE id = ?`;

        await pool.execute(query, queryParams);

        return NextResponse.json({
            success: true,
            data: { id, ...body }
        });

    } catch (error) {
        console.error('API Error (Update Request):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to update request' },
            { status: 500 }
        );
    }
}
