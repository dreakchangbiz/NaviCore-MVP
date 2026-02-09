export interface DataSourceConfig {
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
    url?: string; // For API
    method?: string; // GET, POST
    headers?: Record<string, string>;
    jsonPath?: string; // For extraction
}

export type SourceType = 'MYSQL' | 'POSTGRES' | 'ORACLE' | 'SQLSERVER' | 'CLICKHOUSE' | 'DORIS' | 'REST_API' | 'FILE';
export type SourceCategory = 'OLTP' | 'OLAP' | 'API' | 'FILE';
export type Environment = 'PROD' | 'UAT' | 'DEV';
export type SecurityLevel = 'TOP_SECRET' | 'INTERNAL' | 'PUBLIC';
export type ConnectionStatus = 'CONNECTED' | 'FAILED' | 'TIMEOUT' | 'AUTH_ERROR' | 'UNKNOWN';

export interface IDataSourceAdapter {
    testConnection(): Promise<{ success: boolean; message: string; status: ConnectionStatus }>;
    syncMetadata(): Promise<void>;
}
