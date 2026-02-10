import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const status = searchParams.get('status');
        const pool = getPool();

        let query = 'SELECT * FROM lineage_requests';
        const params: any[] = [];

        if (status) {
            query += ' WHERE status = ?';
            params.push(status);
        }

        query += ' ORDER BY created_at DESC';

        const [rows] = await pool.execute<RowDataPacket[]>(query, params);

        return NextResponse.json({
            success: true,
            data: rows,
        });

    } catch (error) {
        console.error('API Error (Get Requests):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch requests' },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { title, description, conditions, data_source_id } = body;

        if (!title) {
            return NextResponse.json(
                { success: false, error: 'Title is required' },
                { status: 400 }
            );
        }

        const pool = getPool();
        const query = `
            INSERT INTO lineage_requests 
            (title, description, conditions, data_source_id, status, requested_by) 
            VALUES (?, ?, ?, ?, 'OPEN', 'Business User')
        `;

        const [result] = await pool.execute<ResultSetHeader>(query, [
            title,
            description || '',
            conditions || '',
            data_source_id || null
        ]);

        return NextResponse.json({
            success: true,
            data: {
                id: result.insertId,
                title,
                status: 'OPEN'
            }
        }, { status: 201 });

    } catch (error) {
        console.error('API Error (Create Request):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to create request' },
            { status: 500 }
        );
    }
}
