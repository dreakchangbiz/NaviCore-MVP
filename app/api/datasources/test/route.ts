import { NextRequest, NextResponse } from 'next/server';
import { DataSourceFactory } from '@/lib/drivers/Factory';
import { DriverConfig } from '@/lib/drivers/interfaces';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { type, config } = body;

        if (!type || !config) {
            return NextResponse.json({ success: false, message: 'Missing type or config' }, { status: 400 });
        }

        const driverConfig: DriverConfig = { type, ...config };
        const provider = DataSourceFactory.create(driverConfig);
        const result = await provider.testConnection();
        await provider.disconnect();

        return NextResponse.json({ success: true, result });
    } catch (error: unknown) {
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
                result: {
                    status: 'FAILED',
                    errorCode: 'UNKNOWN',
                    latencyMs: 0,
                    errorMsg: error instanceof Error ? error.message : 'Unknown error',
                },
            },
            { status: 500 }
        );
    }
}
