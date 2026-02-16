import { IDataSourceProvider, DriverConfig, SchemaResult, ConnectionResult, ConnectionErrorCode } from './interfaces';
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
                ssl: this.config.env === 'PROD' ? { rejectUnauthorized: true } : false,
            },
            pool: this.config.pool || { min: 0, max: 10 },
            acquireConnectionTimeout: 5000,
        });
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        try {
            await this.client.raw('SELECT 1');
            return {
                status: 'CONNECTED',
                errorCode: 'UNKNOWN',
                latencyMs: Date.now() - start,
                errorMsg: '',
            };
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : 'Unknown error';
            const lower = msg.toLowerCase();
            let code: ConnectionErrorCode = 'UNKNOWN';
            if (lower.includes('access denied') || lower.includes('password') || lower.includes('auth')) code = 'AUTH_ERROR';
            else if (lower.includes('timeout') || lower.includes('timed out')) code = 'TIMEOUT';
            else if (lower.includes('refused') || lower.includes('network') || lower.includes('connect')) code = 'NETWORK_ERROR';
            else if (lower.includes('invalid') || lower.includes('database') || lower.includes('schema')) code = 'VALIDATION_ERROR';

            return {
                status: 'FAILED',
                errorCode: code,
                latencyMs: Date.now() - start,
                errorMsg: msg,
            };
        }
    }

    async fetchMetadata(): Promise<SchemaResult> {
        const schema = this.config.database || 'public';
        const columns = await this.client('information_schema.columns')
            .where('table_schema', schema)
            .select('table_name', 'column_name', 'data_type', 'column_key')
            .orderBy(['table_name', 'ordinal_position']);

        const tables = new Map<string, { name: string; columns: { name: string; type: string }[]; pk: string[]; fk: { column: string; refTable: string }[] }>();

        for (const col of columns as Array<Record<string, unknown>>) {
            const tableName = String(col.table_name || col.TABLE_NAME || '');
            if (!tableName) continue;
            if (!tables.has(tableName)) {
                tables.set(tableName, { name: tableName, columns: [], pk: [], fk: [] });
            }

            const columnName = String(col.column_name || col.COLUMN_NAME || '');
            const dataType = String(col.data_type || col.DATA_TYPE || 'unknown');
            tables.get(tableName)?.columns.push({ name: columnName, type: dataType });
            if (String(col.column_key || '').toUpperCase() === 'PRI') {
                tables.get(tableName)?.pk.push(columnName);
            }
        }

        return { tables: Array.from(tables.values()) };
    }

    async executeQuery(sql: string, params?: unknown[]): Promise<unknown[]> {
        const timeout = this.config.env === 'PROD' ? 10000 : 30000;
        const result = await this.client.raw(sql, params || []).timeout(timeout);
        if (this.config.type === 'MYSQL') return result[0] as unknown[];
        return (result.rows || result) as unknown[];
    }

    async disconnect(): Promise<void> {
        await this.client.destroy();
    }
}
