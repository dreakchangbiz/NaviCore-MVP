export interface DataSourceConfig {
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
    url?: string;
    method?: string;
    headers?: Record<string, string>;
    jsonPath?: string;
    filePath?: string;
}

export type SourceType = 'MYSQL' | 'POSTGRES' | 'ORACLE' | 'SQLSERVER' | 'CLICKHOUSE' | 'DORIS' | 'REST_API' | 'FILE';
export type SourceCategory = 'OLTP' | 'OLAP' | 'API' | 'FILE';
export type Environment = 'PROD' | 'UAT' | 'DEV';
export type SecurityLevel = 'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_CONFIDENTIAL' | 'L4_RESTRICTED';

export type ConnectionErrorCode = 'AUTH_ERROR' | 'TIMEOUT' | 'NETWORK_ERROR' | 'VALIDATION_ERROR' | 'UNKNOWN';
export interface ConnectionResult {
    status: 'CONNECTED' | 'FAILED';
    errorCode: ConnectionErrorCode;
    latencyMs: number;
    errorMsg: string;
}

export interface SyncResult {
    status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
    rowsProcessed: number;
    durationMs: number;
    logId: string;
}

export interface SchemaResult {
    tables: {
        name: string;
        columns: { name: string; type: string }[];
        pk: string[];
        fk: { column: string; refTable: string }[];
    }[];
}

export interface IDataSourceAdapter {
    testConnection(): Promise<ConnectionResult>;
    syncMetadata(): Promise<SyncResult>;
    fetchSchema(): Promise<SchemaResult>;
}
