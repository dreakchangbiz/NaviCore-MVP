import { executeQuery } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const cols = [
            `ALTER TABLE data_sources ADD COLUMN category VARCHAR(20) DEFAULT 'OLTP'`,
            `ALTER TABLE data_sources ADD COLUMN update_frequency VARCHAR(50) DEFAULT 'Daily'`,
            `ALTER TABLE data_sources ADD COLUMN fail_count INT DEFAULT 0`,
            `ALTER TABLE data_sources ADD COLUMN last_success_at DATETIME`,
            `ALTER TABLE data_sources ADD COLUMN schema_hash CHAR(64)`,
            `ALTER TABLE data_sources ADD COLUMN deleted_at DATETIME`,
        ];

        for (const sql of cols) {
            try {
                await executeQuery(sql);
            } catch {
                // ignore duplicate-column errors
            }
        }

        return NextResponse.json({ success: true, message: 'Phase 6-1 Schema Updated' });
    } catch (e: unknown) {
        return NextResponse.json(
            { success: false, error: e instanceof Error ? e.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
