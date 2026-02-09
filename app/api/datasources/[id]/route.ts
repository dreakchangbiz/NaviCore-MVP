import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';

export async function PUT(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const id = params.id;
        const body = await request.json();
        let { name, type, config, business_domain, region, description, environment, security_level, status } = body;

        // Sanitization
        name = name?.trim();
        business_domain = business_domain?.trim();
        region = region?.trim();
        description = description?.trim();

        // Validation
        if (!name || !config) {
            return NextResponse.json({ success: false, message: 'Missing required fields' }, { status: 400 });
        }
        if (description && description.length > 500) {
            return NextResponse.json({ success: false, message: 'Description exceeds 500 characters' }, { status: 400 });
        }
        if (business_domain === 'Other') {
            return NextResponse.json({ success: false, message: 'Please specify the business domain' }, { status: 400 });
        }

        const sql = `
            UPDATE data_sources 
            SET name = ?, type = ?, config = ?, environment = ?, security_level = ?, 
                business_domain = ?, region = ?, description = ?, status = ?
            WHERE id = ?
        `;

        await executeQuery(sql, [
            name,
            type,
            JSON.stringify(config),
            environment || null,
            security_level || null,
            business_domain || null,
            region || null,
            description || null,
            status || 'UNKNOWN',
            id
        ]);

        return NextResponse.json({ success: true, message: 'Data Source Updated' });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const id = params.id;
        await executeQuery('DELETE FROM data_sources WHERE id = ?', [id]);
        return NextResponse.json({ success: true, message: 'Data Source Deleted' });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const id = params.id;
        const rows = await executeQuery<any>('SELECT * FROM data_sources WHERE id = ?', [id]);

        if (rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Data source not found' }, { status: 404 });
        }

        const data = rows[0];
        data.config = typeof data.config === 'string' ? JSON.parse(data.config) : data.config;

        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}
