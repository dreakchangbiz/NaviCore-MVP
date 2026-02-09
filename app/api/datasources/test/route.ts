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

        console.log(`Testing connection for ${type}...`);

        // Merge type into config for the new Factory
        const driverConfig: DriverConfig = { type, ...config };

        const provider = DataSourceFactory.create(driverConfig);
        const result = await provider.testConnection();
        await provider.disconnect();

        return NextResponse.json({ success: true, result });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message, result: { success: false, status: 'FAILED', message: error.message } }, { status: 500 });
    }
}
