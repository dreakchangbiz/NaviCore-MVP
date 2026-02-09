import { executeQuery } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        // 1. Create table data_sources
        await executeQuery(`
            CREATE TABLE IF NOT EXISTS data_sources (
                id VARCHAR(36) PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                type VARCHAR(50) NOT NULL,
                config JSON NOT NULL,
                environment VARCHAR(20) NOT NULL,
                security_level VARCHAR(20) NOT NULL,
                status VARCHAR(20) DEFAULT 'UNKNOWN',
                last_check_at DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        // 2. Create table connection_logs
        await executeQuery(`
            CREATE TABLE IF NOT EXISTS connection_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                source_id VARCHAR(36),
                status VARCHAR(50),
                message TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        return NextResponse.json({ success: true, message: 'Phase 6 Tables Created' });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
