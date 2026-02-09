export interface DriverConfig {
    type: 'MYSQL' | 'POSTGRES' | 'ORACLE' | 'SQLSERVER' | 'REST_API' | 'FILE';
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
    url?: string; // For API
    method?: string; // GET, POST
    headers?: Record<string, string>;
    jsonPath?: string; // For extraction
    pool?: { min: number; max: number };
    env?: 'PROD' | 'UAT' | 'DEV'; // For security checks
}

export interface SchemaTable {
    name: string;
    columns: SchemaColumn[];
}

export interface SchemaColumn {
    name: string;
    type: string;
    nullable?: boolean;
}

export interface IDataSourceProvider {
    testConnection(): Promise<{ success: boolean; message: string }>;
    fetchMetadata(): Promise<SchemaTable[]>;
    executeQuery(sql: string, params?: any[]): Promise<any[]>;
    disconnect(): Promise<void>;
}
