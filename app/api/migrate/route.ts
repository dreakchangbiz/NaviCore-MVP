import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

// GET handler to create metadata_assets table
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const force = searchParams.get('force') === 'true';

        const pool = getPool();

        if (force) {
            await pool.execute('DROP TABLE IF EXISTS metadata_assets');
            console.log('已強制刪除舊表 metadata_assets');
        }

        // Create metadata_assets table
        const createTableSQL = `
      CREATE TABLE IF NOT EXISTS metadata_assets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        table_name VARCHAR(255) NOT NULL COMMENT '資料表名稱',
        column_name VARCHAR(255) NOT NULL COMMENT '欄位名稱',
        business_name VARCHAR(255) COMMENT 'AI 建議的中文業務名稱',
        description TEXT COMMENT '業務描述',
        tags JSON COMMENT '資產標籤（如：PII、財務等）',
        status ENUM('PENDING', 'VERIFIED', 'EDITED') DEFAULT 'PENDING' COMMENT '驗證狀態',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '建立時間',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新時間',
        UNIQUE KEY unique_column (table_name, column_name) COMMENT '防止重複記錄'
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='元數據資產表'
    `;

        await pool.execute(createTableSQL);

        // Create indexes
        const createIndexes = [
            'CREATE INDEX IF NOT EXISTS idx_table_name ON metadata_assets(table_name)',
            'CREATE INDEX IF NOT EXISTS idx_status ON metadata_assets(status)',
            'CREATE INDEX IF NOT EXISTS idx_created_at ON metadata_assets(created_at)',
        ];

        for (const indexSQL of createIndexes) {
            try {
                await pool.execute(indexSQL);
            } catch (error) {
                // Index might already exist, ignore error
                console.warn('索引可能已存在:', error);
            }
        }

        return NextResponse.json({
            success: true,
            message: 'metadata_assets 資料表建立成功',
        });
    } catch (error) {
        console.error('建立資料表失敗:', error);

        return NextResponse.json(
            {
                success: false,
                error: '資料表建立失敗',
                message: error instanceof Error ? error.message : '未知錯誤',
            },
            { status: 500 }
        );
    }
}
