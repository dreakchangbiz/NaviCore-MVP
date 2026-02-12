
import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { DataSourceAdapterFactory } from '@/lib/adapters/DataSourceFactory';
import { DataSourceType, DataSourceConfig } from '@/lib/adapters/types';

export async function GET() {
    try {
        const pool = getPool();
        const [rows] = await pool.query('SELECT * FROM data_sources ORDER BY created_at DESC');
        return NextResponse.json({ success: true, data: rows });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { name, type, config, environment, security_level } = body;

        // 1. Validate Input
        if (!name || !type || !config || !environment || !security_level) {
            return NextResponse.json({ success: false, error: 'Missing mandatory fields' }, { status: 422 });
        }

        // 2. Encrypt Config (Mock for MVP)
        const configStr = JSON.stringify(config);

        // 3. Insert
        const pool = getPool();
        const [result]: any = await pool.query(
            `INSERT INTO data_sources (name, type, config, environment, security_level, status) 
             VALUES (?, ?, ?, ?, ?, 'DRAFT')`,
            [name, type, configStr, environment, security_level]
        );

        return NextResponse.json({ success: true, data: { id: result.insertId } }, { status: 201 });

    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
