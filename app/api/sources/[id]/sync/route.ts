
import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { DataSourceAdapterFactory } from '@/lib/adapters/DataSourceFactory';
import { DataSourceType, DataSourceConfig } from '@/lib/adapters/types';

async function logConnection(sourceId: number, checkType: 'TEST' | 'HEALTH_CHECK' | 'SYNC', result: any) {
    try {
        const pool = getPool();
        await pool.query(
            `INSERT INTO connection_logs (source_id, check_type, status, duration_ms, error_code, error_msg)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [sourceId, checkType, result.status, result.latencyMs || result.durationMs, result.errorCode, result.errorMsg]
        );
    } catch (e) {
        console.error('Failed to write log', e);
    }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    const { id } = await params;
    const sourceId = Number(id);

    try {
        const pool = getPool();

        // 1. Fetch Source
        const [rows]: any[] = await pool.query('SELECT * FROM data_sources WHERE id = ?', [sourceId]);
        if (rows.length === 0) return NextResponse.json({ success: false, error: 'Source not found' }, { status: 404 });
        const source = rows[0];
        const config: DataSourceConfig = JSON.parse(source.config);

        // 2. Factory & Get Schema
        const adapter = DataSourceAdapterFactory.create(source.type as DataSourceType, config);
        const start = Date.now();
        let schemaResult;

        try {
            schemaResult = await adapter.getSchema();
        } catch (adaptError: any) {
            await logConnection(sourceId, 'SYNC', { status: 'FAILED', durationMs: Date.now() - start, errorMsg: adaptError.message });
            return NextResponse.json({ success: false, error: adaptError.message }, { status: 500 });
        }

        // 3. Hash Check
        if (schemaResult.hash === source.schema_hash) {
            await logConnection(sourceId, 'SYNC', { status: 'SUCCESS', durationMs: Date.now() - start, latencyMs: 0 }); // 0 updates
            // Update last_sync_at even if no change
            await pool.query('UPDATE data_sources SET last_sync_at = NOW() WHERE id = ?', [sourceId]);

            return NextResponse.json({
                success: true,
                data: { status: 'SUCCESS', rowsProcessed: 0, message: 'Schema unchanged' }
            });
        }

        // 4. Persistence (Upsert)
        let upsertCount = 0;
        const connection = await pool.getConnection(); // Transaction
        await connection.beginTransaction();

        try {
            for (const table of schemaResult.tables) {
                for (const col of table.columns) {
                    // Update metadata_assets
                    // Preserves business_name, description, tags, status if they exist
                    // Updates data_type, is_nullable, column_comment
                    // We assume table_name + column_name is unique key (logic from ingest route)

                    // Note: SchemaResult doesn't have comment/nullable yet in all adapters (MySQL has, API inferred).
                    // We map available fields.

                    await connection.query(`
                        INSERT INTO metadata_assets 
                        (table_name, column_name, data_type, source, status,  updated_at)
                        VALUES (?, ?, ?, ?, 'ACTIVE', NOW())
                        ON DUPLICATE KEY UPDATE
                            data_type = VALUES(data_type),
                            updated_at = NOW()
                    `, [table.name, col.name, col.type, source.name]);
                    upsertCount++;
                }
            }

            // 5. Update Source Hash
            await connection.query(
                'UPDATE data_sources SET schema_hash = ?, last_sync_at = NOW() WHERE id = ?',
                [schemaResult.hash, sourceId]
            );

            await connection.commit();
        } catch (dbError) {
            await connection.rollback();
            throw dbError;
        } finally {
            connection.release();
        }

        const duration = Date.now() - start;
        await logConnection(sourceId, 'SYNC', { status: 'SUCCESS', durationMs: duration });
        await adapter.destroy();

        return NextResponse.json({
            success: true,
            data: { status: 'SUCCESS', rowsProcessed: upsertCount, durationMs: duration }
        });

    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
