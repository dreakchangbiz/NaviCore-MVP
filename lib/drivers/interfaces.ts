export type SourceType = 'MYSQL' | 'POSTGRES' | 'ORACLE' | 'SQLSERVER' | 'REST_API' | 'FILE';

export type ConnectionErrorCode =
    | 'AUTH_ERROR'
    | 'TIMEOUT'
    | 'NETWORK_ERROR'
    | 'VALIDATION_ERROR'
    | 'UNKNOWN';

export type ConnectionStatus = 'CONNECTED' | 'FAILED';

export interface ConnectionResult {
    status: ConnectionStatus;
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

export interface SchemaTable {
    name: string;
    columns: {
        name: string;
        type: string;
    }[];
    pk: string[];
    fk: {
        column: string;
        refTable: string;
    }[];
}

export interface SchemaResult {
    tables: SchemaTable[];
}

export interface DriverConfig {
    type: SourceType;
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
    pool?: { min: number; max: number };
    env?: 'PROD' | 'UAT' | 'DEV';
}

export interface IDataSourceProvider {
    testConnection(): Promise<ConnectionResult>;
    fetchMetadata(): Promise<SchemaResult>;
    executeQuery(sql: string, params?: unknown[]): Promise<unknown[]>;
    disconnect(): Promise<void>;
}
