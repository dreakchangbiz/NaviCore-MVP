import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { getPool } from '@/lib/db';
import { DataSourceFactory } from '@/lib/drivers/Factory';
import { DriverConfig, SchemaResult, SyncResult } from '@/lib/drivers/interfaces';
import { ResultSetHeader, RowDataPacket } from 'mysql2';

function buildSchemaHash(schema: SchemaResult): string {
    const canonical = schema.tables
        .map((table) => ({
            name: table.name,
            columns: [...table.columns].map((col) => col.name).sort(),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

    return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const mode = new URL(request.url).searchParams.get('mode') || 'incremental';

    try {
        const pool = getPool();
        const [sources] = await pool.query<RowDataPacket[]>('SELECT * FROM data_sources WHERE id = ?', [id]);
        if (sources.length === 0) {
            return NextResponse.json({ success: false, message: 'Not Found' }, { status: 404 });
        }

        const source = sources[0];
        if (source.status === 'DELETED') {
            return NextResponse.json({ success: false, message: 'Cannot sync deleted source' }, { status: 409 });
        }

        const config = typeof source.config === 'string' ? JSON.parse(source.config) : source.config;
        const driverConfig: DriverConfig = { type: source.type, ...config, env: source.environment };
        const provider = DataSourceFactory.create(driverConfig);

        const start = Date.now();
        const schema = await provider.fetchMetadata();
        await provider.disconnect();
        const durationMs = Date.now() - start;

        const nextHash = buildSchemaHash(schema);
        const prevHash = source.schema_hash as string | null;

        let syncStatus: SyncResult['status'] = 'SUCCESS';
        let rowsProcessed = schema.tables.length;

        if (mode === 'incremental' && prevHash && prevHash === nextHash) {
            rowsProcessed = 0;
            syncStatus = 'SUCCESS';
        } else {
            if (mode === 'full') {
                await pool.query('DELETE FROM metadata_assets WHERE source = ?', [source.name]);
            }

            for (const table of schema.tables) {
                for (const col of table.columns) {
                    await pool.query(
                        `INSERT INTO metadata_assets (table_name, column_name, source, status)
                         VALUES (?, ?, ?, 'PENDING')
                         ON DUPLICATE KEY UPDATE source = VALUES(source), updated_at = NOW()`,
                        [table.name, col.name, source.name]
                    );
                }
            }

            await pool.query('UPDATE data_sources SET schema_hash = ?, last_success_at = NOW() WHERE id = ?', [nextHash, id]);
        }

        const [logResult] = await pool.query<ResultSetHeader>(
            `INSERT INTO connection_logs (source_id, check_type, status, error_code, latency_ms, message)
             VALUES (?, 'sync', ?, 'UNKNOWN', ?, ?)`,
            [id, syncStatus === 'FAILED' ? 'FAILED' : 'CONNECTED', durationMs, `${mode} sync rows=${rowsProcessed}`]
        );

        const result: SyncResult = {
            status: syncStatus,
            rowsProcessed,
            durationMs,
            logId: String(logResult.insertId),
        };

        return NextResponse.json({ success: true, data: result });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return NextResponse.json({ success: false, message }, { status: 500 });
    }
}
