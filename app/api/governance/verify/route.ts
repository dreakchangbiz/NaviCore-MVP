import { NextRequest, NextResponse } from 'next/server';
import { runReleaseProtocol } from '@/lib/governance';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { tableName } = body;

        if (!tableName) {
            return NextResponse.json({ success: false, message: 'Table name is required' }, { status: 400 });
        }

        const verdict = await runReleaseProtocol(tableName);

        return NextResponse.json({
            success: true,
            data: verdict
        });

    } catch (error) {
        console.error('Governance Check Failed:', error);
        return NextResponse.json(
            { success: false, error: 'Internal Server Error' },
            { status: 500 }
        );
    }
}
