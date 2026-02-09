import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { DataSourceFactory } from '@/lib/drivers/Factory';
import { DriverConfig } from '@/lib/drivers/interfaces';

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        // 1. Get Config
        const rows = await executeQuery<any>('SELECT * FROM data_sources WHERE id = ?', [id]);
        if (rows.length === 0) return NextResponse.json({ success: false, message: 'Not Found' }, { status: 404 });

        const source = rows[0];
        const config = typeof source.config === 'string' ? JSON.parse(source.config) : source.config;

        // 2. Validate using Driver Provider
        const driverConfig: DriverConfig = { type: source.type, ...config, env: source.environment };
        const provider = DataSourceFactory.create(driverConfig);

        const result = await provider.testConnection();
        await provider.disconnect();

        // 3. Update Status
        if (result.success) {
            await executeQuery('UPDATE data_sources SET status = ?, last_check_at = NOW(), fail_count = 0 WHERE id = ?', ['CONNECTED', id]);
        } else {
            await executeQuery('UPDATE data_sources SET status = ?, last_check_at = NOW(), fail_count = fail_count + 1 WHERE id = ?', ['FAILED', id]); // Simplify logic: FAILED if test fails
        }

        return NextResponse.json({ success: true, result });

    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
