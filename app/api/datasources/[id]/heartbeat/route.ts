import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { DataSourceFactory } from '@/lib/drivers/Factory';
import { DriverConfig, ConnectionResult } from '@/lib/drivers/interfaces';

function deriveStatusFromHealth(currentStatus: string, result: ConnectionResult): string {
    if (currentStatus === 'DELETED') return 'DELETED';

    if (result.status === 'CONNECTED') {
        if (currentStatus === 'UNHEALTHY' || currentStatus === 'FAILED' || currentStatus === 'DRAFT') return 'CONNECTED';
        return currentStatus === 'DISABLED' ? 'DISABLED' : 'CONNECTED';
    }

    if (currentStatus === 'CONNECTED') return 'UNHEALTHY';
    if (currentStatus === 'UNHEALTHY' || currentStatus === 'FAILED' || currentStatus === 'DRAFT') return 'FAILED';
    return currentStatus;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        const rows = await executeQuery<Record<string, unknown>>('SELECT * FROM data_sources WHERE id = ?', [id]);
        if (rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Not Found' }, { status: 404 });
        }

        const source = rows[0];
        if (source.status === 'DELETED') {
            return NextResponse.json({ success: false, message: 'Cannot heartbeat deleted source' }, { status: 409 });
        }

        const config = typeof source.config === 'string' ? JSON.parse(String(source.config)) : source.config;
        const driverConfig: DriverConfig = { type: String(source.type) as DriverConfig['type'], ...(config as object), env: source.environment as DriverConfig['env'] };
        const provider = DataSourceFactory.create(driverConfig);

        const result = await provider.testConnection();
        await provider.disconnect();

        const nextStatus = deriveStatusFromHealth(String(source.status || 'DRAFT'), result);
        await executeQuery(
            'UPDATE data_sources SET status = ?, last_check_at = NOW(), fail_count = CASE WHEN ? = \"CONNECTED\" THEN 0 ELSE COALESCE(fail_count,0)+1 END WHERE id = ?',
            [nextStatus, result.status, id]
        );

        await executeQuery(
            `INSERT INTO connection_logs (source_id, check_type, status, error_code, latency_ms, message)
             VALUES (?, 'health_check', ?, ?, ?, ?)`,
            [id, result.status, result.errorCode, result.latencyMs, result.errorMsg || 'health check']
        );

        return NextResponse.json({ success: true, result, lifecycleStatus: nextStatus });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
