import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

interface RouteParams {
    params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;
        const body = await request.json();
        const { source_table, source_column, target_table, target_column, relation_type, description } = body;

        const pool = getPool();

        // Build Update Query
        let updateFields: string[] = [];
        let queryParams: any[] = [];

        if (source_table !== undefined) { updateFields.push('source_table = ?'); queryParams.push(source_table); }
        if (source_column !== undefined) { updateFields.push('source_column = ?'); queryParams.push(source_column); }
        if (target_table !== undefined) { updateFields.push('target_table = ?'); queryParams.push(target_table); }
        if (target_column !== undefined) { updateFields.push('target_column = ?'); queryParams.push(target_column); }
        if (relation_type !== undefined) { updateFields.push('relation_type = ?'); queryParams.push(relation_type); }
        if (description !== undefined) { updateFields.push('description = ?'); queryParams.push(description); }

        if (updateFields.length === 0) {
            return NextResponse.json({ success: true, message: 'No changes' });
        }

        queryParams.push(id);
        const query = `UPDATE lineage_edges SET ${updateFields.join(', ')} WHERE id = ?`;

        const [result] = await pool.execute<ResultSetHeader>(query, queryParams);

        if (result.affectedRows === 0) {
            return NextResponse.json(
                { success: false, error: 'Edge not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            data: { id, ...body }
        });

    } catch (error) {
        console.error('API Error (Update Edge):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to update edge' },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params;
        const pool = getPool();

        const [result] = await pool.execute<ResultSetHeader>(
            'DELETE FROM lineage_edges WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return NextResponse.json(
                { success: false, error: 'Edge not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            message: 'Edge deleted'
        });

    } catch (error) {
        console.error('API Error (Delete Edge):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to delete edge' },
            { status: 500 }
        );
    }
}
