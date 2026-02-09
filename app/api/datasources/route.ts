import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

// GET: List all data sources
export async function GET() {
    try {
        const rows = await executeQuery<any>('SELECT * FROM data_sources ORDER BY created_at DESC');
        // Parse config JSON
        const data = rows.map((row: any) => ({
            ...row,
            config: typeof row.config === 'string' ? JSON.parse(row.config) : row.config
        }));
        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}

// POST: Create new data source
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        let { type, name, config, business_domain, region, description, environment, security_level } = body;

        // Sanitization
        name = name?.trim();
        business_domain = business_domain?.trim();
        region = region?.trim();
        description = description?.trim();

        // Validation
        if (!type || !name || !config) {
            return NextResponse.json({ success: false, message: 'Missing required fields' }, { status: 400 });
        }
        if (description && description.length > 500) {
            return NextResponse.json({ success: false, message: 'Description exceeds 500 characters' }, { status: 400 });
        }
        if (business_domain === 'Other') {
            return NextResponse.json({ success: false, message: 'Please specify the business domain' }, { status: 400 });
        }

        const id = uuidv4();
        const sql = `
            INSERT INTO data_sources (id, name, type, config, environment, security_level, business_domain, region, description, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNKNOWN')
        `;

        await executeQuery(sql, [
            id,
            name,
            type,
            JSON.stringify(config),
            environment || null,
            security_level || null,
            business_domain || null,
            region || null,
            description || null
        ]);

        return NextResponse.json({ success: true, id, message: 'Data Source Created' });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}

// PUT: Update data source
export async function PUT(request: NextRequest) {
    try {
        const url = new URL(request.url);
        // Extract ID from URL path via request.url parsing or use a dynamic route file [id]/route.ts
        // Since this file is at /api/datasources/route.ts, it handles collection operations.
        // Single resource operations should be in /api/datasources/[id]/route.ts.
        // However, the frontend sends PUT to /api/datasources/[id].
        // We need to check if we are in the correct file.
        // The user prompt implied modifying current file for PUT. 
        // If the structure is standard Next.js App Router, [id]/route.ts is needed.
        // Let's check if [id]/route.ts exists.

        return NextResponse.json({ success: false, message: 'Method not allowed on collection' }, { status: 405 });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}
