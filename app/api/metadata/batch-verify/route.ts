
import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

interface VerifyItem {
    tableName: string;
    columnName: string;
    businessName: string;
    description: string;
    tags: string[];
    status: 'VERIFIED' | 'EDITED';
}

interface BatchVerifyRequest {
    items: VerifyItem[];
}

export async function POST(request: NextRequest) {
    try {
        const body: BatchVerifyRequest = await request.json();
        const { items } = body;

        if (!items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json({ success: false, message: 'No items to verify' }, { status: 400 });
        }

        const pool = getPool();
        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            const query = `
                INSERT INTO metadata_assets 
                (table_name, column_name, business_name, description, tags, status)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                business_name = VALUES(business_name),
                description = VALUES(description),
                tags = VALUES(tags),
                status = VALUES(status),
                updated_at = CURRENT_TIMESTAMP
            `;

            for (const item of items) {
                const tagsJSON = JSON.stringify(item.tags || []);
                await connection.execute(query, [
                    item.tableName,
                    item.columnName,
                    item.businessName,
                    item.description,
                    tagsJSON,
                    item.status
                ]);
            }

            await connection.commit();

            return NextResponse.json({
                success: true,
                message: `Successfully verified ${items.length} items`,
                count: items.length
            });

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    } catch (error: any) {
        console.error('Batch Verify Failed:', error);
        return NextResponse.json({
            success: false,
            message: 'Batch verification failed',
            details: error.message
        }, { status: 500 });
    }
}
