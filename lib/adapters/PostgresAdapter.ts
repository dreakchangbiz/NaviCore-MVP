
import { Pool, PoolClient } from 'pg';
import { createHash } from 'crypto';
import {
    DataSourceAdapter,
    ConnectionResult,
    SyncResult,
    SchemaResult,
    DataSourceConfig
} from './types';

export class PostgresAdapter implements DataSourceAdapter {
    private pool: Pool;
    private config: DataSourceConfig;

    constructor(config: DataSourceConfig) {
        this.config = config;
        this.pool = new Pool({
            host: config.host,
            user: config.user,
            password: config.password,
            database: config.database,
            port: config.port || 5432,
            ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
            connectionTimeoutMillis: 5000
        });
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        let client: PoolClient | null = null;
        try {
            client = await this.pool.connect();
            await client.query('SELECT 1');
            return {
                status: 'CONNECTED',
                latencyMs: Date.now() - start
            };
        } catch (error: any) {
            let errorCode: any = 'UNKNOWN';
            if (error.code === 'ECONNREFUSED' || error.message.includes('connect')) errorCode = 'NETWORK_ERROR';
            if (error.code === '28P01') errorCode = 'AUTH_ERROR'; // invalid_password
            if (error.message.includes('timeout')) errorCode = 'TIMEOUT';

            return {
                status: 'FAILED',
                errorCode,
                latencyMs: Date.now() - start,
                errorMsg: error.message
            };
        } finally {
            if (client) client.release();
        }
    }

    async getSchema(): Promise<SchemaResult> {
        let client: PoolClient | null = null;
        try {
            client = await this.pool.connect();

            // 1. Fetch Tables
            const { rows: tables } = await client.query(
                `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`
            );

            const schema: any[] = [];

            for (const row of tables) {
                const tableName = row.table_name;

                // 2. Fetch Columns
                const { rows: columns } = await client.query(
                    `SELECT column_name, data_type, is_nullable
                     FROM information_schema.columns 
                     WHERE table_schema = 'public' AND table_name = $1
                     ORDER BY column_name`,
                    [tableName]
                );

                // 3. Simple PK extraction
                const { rows: pks } = await client.query(`
                    SELECT kcu.column_name
                    FROM information_schema.table_constraints tc
                    JOIN information_schema.key_column_usage kcu
                      ON tc.constraint_name = kcu.constraint_name
                      AND tc.table_schema = kcu.table_schema
                    WHERE tc.constraint_type = 'PRIMARY KEY' 
                      AND tc.table_name = $1
                `, [tableName]);

                schema.push({
                    name: tableName,
                    columns: columns.map((c: any) => ({ name: c.column_name, type: c.data_type })),
                    pk: pks.map((p: any) => p.column_name),
                    fk: []
                });
            }

            // Canonical Sort
            schema.sort((a, b) => a.name.localeCompare(b.name));

            return {
                tables: schema,
                hash: this.calculateHash(schema)
            };
        } catch (error: any) {
            throw new Error(`Failed to fetch Postgres schema: ${error.message}`);
        } finally {
            if (client) client.release();
        }
    }

    async syncMetadata(): Promise<SyncResult> {
        const start = Date.now();
        try {
            const schema = await this.getSchema();
            return {
                status: 'SUCCESS',
                rowsProcessed: schema.tables.length,
                durationMs: Date.now() - start
            };
        } catch (error: any) {
            return {
                status: 'FAILED',
                rowsProcessed: 0,
                durationMs: Date.now() - start,
                errorMsg: error.message
            };
        }
    }

    async destroy(): Promise<void> {
        await this.pool.end();
    }

    private calculateHash(schema: any[]): string {
        const canonicalString = JSON.stringify(schema);
        return createHash('sha256').update(canonicalString).digest('hex');
    }
}
