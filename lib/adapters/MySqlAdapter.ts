
import { createPool, Pool } from 'mysql2/promise';
import { createHash } from 'crypto';
import {
    DataSourceAdapter,
    ConnectionResult,
    SyncResult,
    SchemaResult,
    DataSourceConfig
} from './types';

export class MySqlAdapter implements DataSourceAdapter {
    private pool: Pool;
    private config: DataSourceConfig;

    constructor(config: DataSourceConfig) {
        this.config = config;
        this.pool = createPool({
            host: config.host,
            user: config.user,
            password: config.password,
            database: config.database,
            port: config.port || 3306,
            waitForConnections: true,
            connectionLimit: 5,
            queueLimit: 0,
            ssl: config.ssl ? { rejectUnauthorized: false } : undefined
        });
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        try {
            const connection = await this.pool.getConnection();
            await connection.ping();
            connection.release();
            return {
                status: 'CONNECTED',
                latencyMs: Date.now() - start
            };
        } catch (error: any) {
            let errorCode: any = 'UNKNOWN';
            if (error.code === 'ECONNREFUSED') errorCode = 'NETWORK_ERROR';
            if (error.code === 'ER_ACCESS_DENIED_ERROR') errorCode = 'AUTH_ERROR';
            if (error.code === 'PROTOCOL_CONNECTION_LOST') errorCode = 'TIMEOUT';

            return {
                status: 'FAILED',
                errorCode,
                latencyMs: Date.now() - start,
                errorMsg: error.message
            };
        }
    }

    async getSchema(): Promise<SchemaResult> {
        // 1. Fetch Tables
        const [tables]: any[] = await this.pool.query(
            `SELECT table_name FROM information_schema.tables WHERE table_schema = ?`,
            [this.config.database]
        );

        const schema: any[] = [];

        for (const row of tables) {
            const tableName = row.TABLE_NAME;

            // 2. Fetch Columns
            const [columns]: any[] = await this.pool.query(
                `SELECT column_name, data_type, column_key 
                 FROM information_schema.columns 
                 WHERE table_schema = ? AND table_name = ?
                 ORDER BY column_name`,
                [this.config.database, tableName]
            );

            // 3. Simple PK/FK extraction (MVP)
            const pk = columns.filter((c: any) => c.COLUMN_KEY === 'PRI').map((c: any) => c.COLUMN_NAME);

            schema.push({
                name: tableName,
                columns: columns.map((c: any) => ({ name: c.COLUMN_NAME, type: c.DATA_TYPE })),
                pk,
                fk: [] // TODO: Implement FK extraction query
            });
        }

        // Canonical Sort for Hash Stability
        schema.sort((a, b) => a.name.localeCompare(b.name));

        return {
            tables: schema,
            hash: this.calculateHash(schema)
        };
    }

    async syncMetadata(): Promise<SyncResult> {
        const start = Date.now();
        try {
            const schema = await this.getSchema();
            // In a real implementation, this would update the Metadata Assets in DB
            // For MVP Adapter check, we return success with stats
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
        const canonicalString = JSON.stringify(schema); // Relies on sort order above
        return createHash('sha256').update(canonicalString).digest('hex');
    }
}
