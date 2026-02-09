import { IDataSourceProvider, DriverConfig, SchemaTable } from './interfaces';
import knex, { Knex } from 'knex';

export class JdbcDriver implements IDataSourceProvider {
    private client: Knex;
    private config: DriverConfig;

    constructor(config: DriverConfig) {
        this.config = config;
        this.client = this.initializeClient();
    }

    private initializeClient(): Knex {
        let clientDialect = 'mysql2';
        if (this.config.type === 'POSTGRES') clientDialect = 'pg';
        if (this.config.type === 'SQLSERVER') clientDialect = 'mssql';

        return knex({
            client: clientDialect,
            connection: {
                host: this.config.host,
                port: this.config.port,
                user: this.config.user,
                password: this.config.password,
                database: this.config.database,
                ssl: this.config.env === 'PROD' ? { rejectUnauthorized: true } : false
            },
            pool: this.config.pool || { min: 0, max: 10 },
            acquireConnectionTimeout: 5000
        });
    }

    async testConnection(): Promise<{ success: boolean; message: string }> {
        try {
            await this.client.raw('SELECT 1');
            return { success: true, message: 'Connection Successful' };
        } catch (error: any) {
            return { success: false, message: error.message };
        }
    }

    async fetchMetadata(): Promise<SchemaTable[]> {
        const schema = this.config.database || 'public';
        let columns: any[] = [];

        // Unified Information Schema Query
        try {
            columns = await this.client('information_schema.columns')
                .where('table_schema', schema)
                .select('table_name', 'column_name', 'data_type', 'is_nullable')
                .orderBy(['table_name', 'ordinal_position']);
        } catch (e) {
            console.error('Metadata fetch failed:', e);
            throw e;
        }

        const tables = new Map<string, SchemaTable>();

        for (const col of columns) {
            const tableName = col.table_name || col.TABLE_NAME; // Case sensitivity handling
            if (!tables.has(tableName)) {
                tables.set(tableName, { name: tableName, columns: [] });
            }
            tables.get(tableName)?.columns.push({
                name: col.column_name || col.COLUMN_NAME,
                type: col.data_type || col.DATA_TYPE,
                nullable: (col.is_nullable === 'YES' || col.IS_NULLABLE === 'YES')
            });
        }

        return Array.from(tables.values());
    }

    async executeQuery(sql: string, params?: any[]): Promise<any[]> {
        // Security: PROD Timeout
        const timeout = this.config.env === 'PROD' ? 10000 : 30000;

        try {
            const result = await this.client.raw(sql, params || []).timeout(timeout);
            // Knex returns [rows, fields] for MySQL, but just rows for PG mostly.
            // Need normalization.
            if (this.config.type === 'MYSQL') return result[0];
            return result.rows || result;
        } catch (error: any) {
            throw new Error(`Query Failed: ${error.message}`);
        }
    }

    async disconnect(): Promise<void> {
        await this.client.destroy();
    }
}
