import { executeQuery } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        await executeQuery(`
            CREATE TABLE IF NOT EXISTS data_sources (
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

        await executeQuery(`
            CREATE TABLE IF NOT EXISTS connection_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                source_id VARCHAR(36),
                check_type ENUM('test','health_check','sync') NOT NULL,
                status VARCHAR(50),
                error_code VARCHAR(32),
                latency_ms INT DEFAULT 0,
                message TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        const alterStatements = [
            "ALTER TABLE data_sources ADD COLUMN business_domain VARCHAR(50)",
            "ALTER TABLE data_sources ADD COLUMN region VARCHAR(50)",
            "ALTER TABLE data_sources ADD COLUMN description TEXT",
            "ALTER TABLE data_sources ADD COLUMN fail_count INT DEFAULT 0",
            "ALTER TABLE data_sources ADD COLUMN schema_hash CHAR(64)",
            "ALTER TABLE data_sources ADD COLUMN last_success_at DATETIME",
            "ALTER TABLE data_sources ADD COLUMN deleted_at DATETIME",
            "ALTER TABLE connection_logs ADD COLUMN check_type ENUM('test','health_check','sync') NOT NULL DEFAULT 'test'",
            "ALTER TABLE connection_logs ADD COLUMN error_code VARCHAR(32)",
            "ALTER TABLE connection_logs ADD COLUMN latency_ms INT DEFAULT 0",
        ];

        for (const sql of alterStatements) {
            try {
                await executeQuery(sql);
            } catch {
                // ignore duplicate-column errors
            }
        }

        return NextResponse.json({ success: true, message: 'Phase 6 Tables Ready' });
    } catch (e: unknown) {
        return NextResponse.json(
            { success: false, error: e instanceof Error ? e.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
