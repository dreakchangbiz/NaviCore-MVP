import { executeQuery } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        console.log('Migrating Phase 6-1 Schema...');

        // Add columns if they don't exist (simulated via ignore or catch logic in raw sql usually, but here strict)
        // Note: MySQL doesn't support IF NOT EXISTS for columns easily in one line without procedure, 
        // but for MVP we assume we are adding to the existing table. 
        // If rerunning, it might error, so we catch.

        const cols = [
            `ALTER TABLE data_sources ADD COLUMN category VARCHAR(20) DEFAULT 'OLTP'`,
            `ALTER TABLE data_sources ADD COLUMN update_frequency VARCHAR(50) DEFAULT 'Daily'`,
            `ALTER TABLE data_sources ADD COLUMN fail_count INT DEFAULT 0`,
            `ALTER TABLE data_sources ADD COLUMN last_success_at DATETIME`
        ];

        for (const sql of cols) {
            try {
                await executeQuery(sql);
            } catch (e: any) {
                // Ignore "Undo" or "Duplicate column" errors
                console.log('Migration note:', e.message);
            }
        }

        return NextResponse.json({ success: true, message: 'Phase 6-1 Schema Updated' });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
