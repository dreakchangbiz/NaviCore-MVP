
import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { DataSourceAdapterFactory } from '@/lib/adapters/DataSourceFactory';
import { DataSourceType, DataSourceConfig } from '@/lib/adapters/types';

async function logConnection(sourceId: number, checkType: 'TEST' | 'HEALTH_CHECK' | 'SYNC', result: any) {
    try {
        const pool = getPool();
        await pool.query(
            `INSERT INTO connection_logs (source_id, check_type, status, duration_ms, error_code, error_msg)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [sourceId, checkType, result.status, result.latencyMs || result.durationMs, result.errorCode, result.errorMsg]
        );
    } catch (e) {
        console.error('Failed to write log', e);
    }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    // Wait for params in NextJS 15+ (if applicable), but standard usage for our version:
    // Actually we can just await it to be safe across versions or access property
    const { id } = await params;
    const sourceId = Number(id);

    try {
        const pool = getPool();
        // 1. Fetch Config
        const [rows]: any[] = await pool.query('SELECT * FROM data_sources WHERE id = ?', [sourceId]);
        if (rows.length === 0) return NextResponse.json({ success: false, error: 'Source not found' }, { status: 404 });

        const source = rows[0];
        const config: DataSourceConfig = JSON.parse(source.config);

        // 2. Factory
        const adapter = DataSourceAdapterFactory.create(source.type as DataSourceType, config);

        // 3. Test
        const result = await adapter.testConnection();
        await adapter.destroy();

        // 4. Log
        await logConnection(sourceId, 'TEST', result);

        // 5. Update Status
        const newStatus = result.status === 'CONNECTED' ? 'CONNECTED' : 'FAILED';
        await pool.query('UPDATE data_sources SET status = ? WHERE id = ?', [newStatus, sourceId]);

        return NextResponse.json({ success: true, data: result });

    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
