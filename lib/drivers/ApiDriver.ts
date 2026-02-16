import { IDataSourceProvider, DriverConfig, SchemaResult, ConnectionResult, ConnectionErrorCode } from './interfaces';
import axios, { AxiosInstance } from 'axios';

export class ApiDriver implements IDataSourceProvider {
    private client: AxiosInstance;
    private config: DriverConfig;

    constructor(config: DriverConfig) {
        this.config = config;
        this.client = axios.create({
            baseURL: config.url,
            timeout: 10000,
            headers: config.headers,
        });
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        try {
            await this.client.request({ method: this.config.method || 'GET' });
            return { status: 'CONNECTED', errorCode: 'UNKNOWN', latencyMs: Date.now() - start, errorMsg: '' };
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : 'Unknown error';
            const lower = msg.toLowerCase();
            let code: ConnectionErrorCode = 'UNKNOWN';
            if (lower.includes('401') || lower.includes('403') || lower.includes('unauthorized') || lower.includes('forbidden')) code = 'AUTH_ERROR';
            else if (lower.includes('timeout')) code = 'TIMEOUT';
            else if (lower.includes('network') || lower.includes('econn')) code = 'NETWORK_ERROR';
            else if (lower.includes('url') || lower.includes('invalid') || lower.includes('schema')) code = 'VALIDATION_ERROR';
            return { status: 'FAILED', errorCode: code, latencyMs: Date.now() - start, errorMsg: msg };
        }
    }

    async fetchMetadata(): Promise<SchemaResult> {
        const res = await this.client.request({ method: this.config.method || 'GET' });
        let data = res.data;

        if (!Array.isArray(data)) {
            const key = Object.keys(data).find((k) => Array.isArray(data[k]));
            if (key) data = data[key];
            else if (this.config.jsonPath) data = data[this.config.jsonPath as keyof typeof data];
        }

        if (!Array.isArray(data) || data.length === 0) {
            return { tables: [{ name: 'api_result', columns: [], pk: [], fk: [] }] };
        }

        const first = data[0] as Record<string, unknown>;
        return {
            tables: [
                {
                    name: 'api_result',
                    columns: Object.keys(first).map((key) => ({ name: key, type: typeof first[key] })),
                    pk: [],
                    fk: [],
                },
            ],
        };
    }

    async executeQuery(): Promise<unknown[]> {
        const res = await this.client.request({ method: this.config.method || 'GET' });
        let data = res.data;
        if (!Array.isArray(data)) {
            const key = Object.keys(data).find((k) => Array.isArray(data[k]));
            if (key) data = data[key];
        }
        return Array.isArray(data) ? data : [data];
    }

    async disconnect(): Promise<void> {
        return;
    }
}
