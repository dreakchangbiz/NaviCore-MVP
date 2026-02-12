
import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
    const { id } = await params;
    const sourceId = Number(id);

    try {
        const pool = getPool();

        // 1. Check Source
        const [rows]: any[] = await pool.query('SELECT * FROM data_sources WHERE id = ?', [sourceId]);
        if (rows.length === 0) return NextResponse.json({ success: false, error: 'Source not found' }, { status: 404 });
        const source = rows[0];

        // 2. Dependency Check (Heuristic: User Curation)
        // If user has annotated any column (tags or description or business_name), prevent delete.
        const [assets]: any[] = await pool.query(`
            SELECT * FROM metadata_assets 
            WHERE source = ? 
            AND (tags IS NOT NULL AND JSON_LENGTH(tags) > 0 OR business_name IS NOT NULL)
            LIMIT 5
        `, [source.name]);

        if (assets.length > 0) {
            return NextResponse.json({
                success: false,
                error: 'Source is in use (User Curation detected)',
                errorCode: 'SOURCE_IN_USE',
                dependencies: assets.map((a: any) => ({
                    type: 'metadata_asset',
                    id: `${a.table_name}.${a.column_name}`,
                    name: a.business_name || a.column_name
                }))
            }, { status: 409 });
        }

        // 3. Soft Delete
        await pool.query('UPDATE data_sources SET status = "DELETED" WHERE id = ?', [sourceId]);

        return NextResponse.json({ success: true, message: 'Source deleted (soft)' });

    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
