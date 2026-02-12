export type DataSourceType = 'MYSQL' | 'POSTGRES' | 'API' | 'FILE';
export type DataSourceStatus = 'DRAFT' | 'CONNECTED' | 'FAILED' | 'UNHEALTHY' | 'DELETED';
export type Environment = 'PROD' | 'UAT' | 'DEV';
export type SecurityLevel = 'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_CONFIDENTIAL' | 'L4_RESTRICTED';

export type ErrorCode = 'AUTH_ERROR' | 'TIMEOUT' | 'NETWORK_ERROR' | 'VALIDATION_ERROR' | 'UNKNOWN';

export interface ConnectionResult {
    status: 'CONNECTED' | 'FAILED';
    errorCode?: ErrorCode;
    latencyMs: number;
    errorMsg?: string;
}

export interface SyncResult {
    status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
    rowsProcessed: number;
    durationMs: number;
    logId?: number;
    errorMsg?: string;
}

export interface SchemaTable {
    name: string;
    columns: { name: string; type: string }[];
    pk: string[];
    fk: { column: string; refTable: string }[];
}

export interface SchemaResult {
    tables: SchemaTable[];
    hash: string; // SHA-256 of canonical schema
}

export interface DataSourceConfig {
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
    url?: string;
    headers?: Record<string, string>;
    ssl?: boolean;
    encrypted?: boolean; // Flag to indicate if config is encrypted in DB
}

export interface DataSourceAdapter {
    testConnection(): Promise<ConnectionResult>;
    syncMetadata(): Promise<SyncResult>;
    getSchema(): Promise<SchemaResult>;
    destroy(): Promise<void>; // Clean up pool/resources
}
