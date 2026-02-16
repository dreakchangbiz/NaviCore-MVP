import mysql from 'mysql2/promise';
import { IDataSourceAdapter, DataSourceConfig, ConnectionResult, SyncResult, SchemaResult } from '../types';

export class MysqlAdapter implements IDataSourceAdapter {
    private config: DataSourceConfig;

    constructor(config: DataSourceConfig) {
        this.config = config;
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        let connection: mysql.Connection | undefined;
        try {
            connection = await mysql.createConnection({
                host: this.config.host,
                port: this.config.port,
                user: this.config.user,
                password: this.config.password,
                database: this.config.database,
                connectTimeout: 5000,
            });
            await connection.ping();
            return { status: 'CONNECTED', errorCode: 'UNKNOWN', latencyMs: Date.now() - start, errorMsg: '' };
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : 'Unknown error';
            const lower = msg.toLowerCase();
            const errorCode = lower.includes('access denied')
                ? 'AUTH_ERROR'
                : lower.includes('timeout')
                  ? 'TIMEOUT'
                  : lower.includes('refused') || lower.includes('connect')
                    ? 'NETWORK_ERROR'
                    : 'UNKNOWN';
            return { status: 'FAILED', errorCode, latencyMs: Date.now() - start, errorMsg: msg };
        } finally {
            if (connection) await connection.end();
        }
    }

    async syncMetadata(): Promise<SyncResult> {
        return { status: 'SUCCESS', rowsProcessed: 0, durationMs: 0, logId: 'N/A' };
    }

    async fetchSchema(): Promise<SchemaResult> {
        return { tables: [] };
    }
}
