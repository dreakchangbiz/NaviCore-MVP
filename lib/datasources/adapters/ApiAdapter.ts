import axios from 'axios';
import { IDataSourceAdapter, DataSourceConfig, ConnectionResult, SyncResult, SchemaResult } from '../types';

export class ApiAdapter implements IDataSourceAdapter {
    private config: DataSourceConfig;

    constructor(config: DataSourceConfig) {
        this.config = config;
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        try {
            await axios.request({
                url: this.config.url,
                method: this.config.method || 'GET',
                headers: this.config.headers,
                timeout: 10000,
            });
            return { status: 'CONNECTED', errorCode: 'UNKNOWN', latencyMs: Date.now() - start, errorMsg: '' };
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : 'Unknown error';
            const lower = msg.toLowerCase();
            const errorCode = lower.includes('401') || lower.includes('403')
                ? 'AUTH_ERROR'
                : lower.includes('timeout')
                  ? 'TIMEOUT'
                  : lower.includes('network') || lower.includes('econn')
                    ? 'NETWORK_ERROR'
                    : lower.includes('invalid')
                      ? 'VALIDATION_ERROR'
                      : 'UNKNOWN';
            return { status: 'FAILED', errorCode, latencyMs: Date.now() - start, errorMsg: msg };
        }
    }

    async syncMetadata(): Promise<SyncResult> {
        return { status: 'SUCCESS', rowsProcessed: 0, durationMs: 0, logId: 'N/A' };
    }

    async fetchSchema(): Promise<SchemaResult> {
        return { tables: [] };
    }
}
