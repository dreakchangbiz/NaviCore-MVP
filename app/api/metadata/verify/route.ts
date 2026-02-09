import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

// Request body interface
interface VerifyMetadataRequest {
    tableName: string;
    columnName: string;
    businessName: string;
    description: string;
    tags: string[];
    status: 'VERIFIED' | 'EDITED';
}

// POST handler for verifying/saving metadata
export async function POST(request: NextRequest) {
    try {
        // Parse request body
        const body: VerifyMetadataRequest = await request.json();
        const { tableName, columnName, businessName, description, tags, status } = body;

        // Validate required fields
        if (!tableName || !columnName || !businessName || !description) {
            return NextResponse.json(
                {
                    success: false,
                    error: '缺少必要參數',
                    message: '請提供完整的元數據資訊',
                },
                { status: 400 }
            );
        }

        // Validate status
        if (status !== 'VERIFIED' && status !== 'EDITED') {
            return NextResponse.json(
                {
                    success: false,
                    error: '無效的狀態',
                    message: 'status 必須為 VERIFIED 或 EDITED',
                },
                { status: 400 }
            );
        }

        // Convert tags to JSON string
        const tagsJSON = JSON.stringify(tags || []);

        // UPSERT: Insert or update if exists
        const upsertSQL = `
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

        const pool = getPool();
        await pool.execute(upsertSQL, [
            tableName,
            columnName,
            businessName,
            description,
            tagsJSON,
            status,
        ]);

        return NextResponse.json({
            success: true,
            message: '元數據已成功儲存',
            data: {
                tableName,
                columnName,
                businessName,
                description,
                tags,
                status,
            },
        });
    } catch (error) {
        console.error('儲存元數據失敗:', error);

        // Log error to file for debugging (Always)
        try {
            const fs = require('fs');
            const path = require('path');
            const logPath = path.join(process.cwd(), 'logs', 'api_errors_force.log');
            const errorMessage = `[${new Date().toISOString()}] ENV=${process.env.NODE_ENV} VERIFY ERROR: ${error instanceof Error ? error.message : 'Unknown'}\nStack: ${error instanceof Error ? error.stack : ''}\n\n`;
            fs.appendFileSync(logPath, errorMessage);
        } catch (e) {
            console.error('Failed to write error log', e);
        }

        // Check if table doesn't exist
        if (error instanceof Error && error.message.includes("doesn't exist")) {
            return NextResponse.json(
                {
                    success: false,
                    error: '資料表不存在',
                    message: 'metadata_assets 資料表尚未建立，請先執行資料庫遷移',
                    hint: '請訪問 /api/migrate 建立資料表',
                },
                { status: 500 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                error: '儲存失敗',
                message: '無法儲存元數據',
                details:
                    process.env.NODE_ENV === 'development' && error instanceof Error
                        ? error.message
                        : undefined,
            },
            { status: 500 }
        );
    }
}

// GET handler to fetch verified metadata
export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const tableName = searchParams.get('tableName');
        const columnName = searchParams.get('columnName');

        let query = 'SELECT * FROM metadata_assets';
        const params: string[] = [];

        if (tableName && columnName) {
            query += ' WHERE table_name = ? AND column_name = ?';
            params.push(tableName, columnName);
        } else if (tableName) {
            query += ' WHERE table_name = ?';
            params.push(tableName);
        }

        query += ' ORDER BY created_at DESC';

        const pool = getPool();
        const [rows] = await pool.execute(query, params);

        return NextResponse.json({
            success: true,
            data: rows,
        });
    } catch (error) {
        console.error('讀取元數據失敗:', error);

        return NextResponse.json(
            {
                success: false,
                error: '讀取失敗',
                message: '無法讀取已驗證的元數據',
            },
            { status: 500 }
        );
    }
}
