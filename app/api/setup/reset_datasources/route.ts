import { executeQuery } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        // Descriptive log
        console.log('Resetting data_sources table...');

        // 1. Drop old table
        await executeQuery(`DROP TABLE IF EXISTS data_sources`);

        // 2. Re-create with ENABLED config column
        await executeQuery(`
            CREATE TABLE data_sources (
                id VARCHAR(36) PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                type VARCHAR(50) NOT NULL,
                config JSON NOT NULL,  -- Ensuring this exists
                environment VARCHAR(20) NOT NULL,
                security_level VARCHAR(20) NOT NULL,
                status VARCHAR(20) DEFAULT 'UNKNOWN',
                last_check_at DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        return NextResponse.json({ success: true, message: 'Table data_sources has been hard-reset.' });
    } catch (e: any) {
        return NextResponse.json({ success: false, message: e.message }, { status: 500 });
    }
}
