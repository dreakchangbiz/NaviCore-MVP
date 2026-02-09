import mysql from 'mysql2/promise';
import { IDataSourceAdapter, DataSourceConfig, ConnectionStatus } from '../types';

export class MysqlAdapter implements IDataSourceAdapter {
    private config: DataSourceConfig;

    constructor(config: DataSourceConfig) {
        this.config = config;
    }

    async testConnection(): Promise<{ success: boolean; message: string; status: ConnectionStatus }> {
        let connection;
        try {
            connection = await mysql.createConnection({
                host: this.config.host,
                port: this.config.port,
                user: this.config.user,
                password: this.config.password,
                database: this.config.database,
                connectTimeout: 5000 // 5s timeout
            });
            await connection.ping();
            return { success: true, message: 'Connection Successful', status: 'CONNECTED' };
        } catch (error: any) {
            let status: ConnectionStatus = 'FAILED';
            if (error.code === 'ECONNREFUSED') status = 'FAILED';
            if (error.code === 'ER_ACCESS_DENIED_ERROR') status = 'AUTH_ERROR';
            if (error.code === 'ETIMEDOUT') status = 'TIMEOUT';

            return { success: false, message: error.message, status };
        } finally {
            if (connection) await connection.end();
        }
    }

    async syncMetadata(): Promise<void> {
        // Implementation for syncing metadata would go here
        // We can reuse logic from /api/metadata/ingest
        console.log('Syncing MySQL Metadata (Not implemented yet)');
    }
}
