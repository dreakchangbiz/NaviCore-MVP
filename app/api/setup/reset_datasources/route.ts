import { executeQuery } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        await executeQuery(`DROP TABLE IF EXISTS data_sources`);

        await executeQuery(`
            CREATE TABLE data_sources (
                id VARCHAR(36) PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                type VARCHAR(50) NOT NULL,
                config JSON NOT NULL,
                environment VARCHAR(20) NOT NULL,
                security_level VARCHAR(32) NOT NULL,
                business_domain VARCHAR(50),
                region VARCHAR(50),
                description TEXT,
                status VARCHAR(20) DEFAULT 'DRAFT',
                fail_count INT DEFAULT 0,
                schema_hash CHAR(64),
                last_check_at DATETIME,
                last_success_at DATETIME,
                deleted_at DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        return NextResponse.json({ success: true, message: 'Table data_sources has been hard-reset.' });
    } catch (e: unknown) {
        return NextResponse.json(
            { success: false, message: e instanceof Error ? e.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
