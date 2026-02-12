
import axios, { AxiosRequestConfig } from 'axios';
import { createHash } from 'crypto';
import {
    DataSourceAdapter,
    ConnectionResult,
    SyncResult,
    SchemaResult,
    DataSourceConfig
} from './types';

export class ApiAdapter implements DataSourceAdapter {
    private config: DataSourceConfig;

    constructor(config: DataSourceConfig) {
        this.config = config;
    }

    private getAxiosConfig(): AxiosRequestConfig {
        const headers: Record<string, string> = { ...this.config.headers };

        // Handle Auth
        if (this.config.user && this.config.password) {
            const token = Buffer.from(`${this.config.user}:${this.config.password}`).toString('base64');
            headers['Authorization'] = `Basic ${token}`;
        } else if (this.config.password) { // Bearer Token assumption if only password provided
            headers['Authorization'] = `Bearer ${this.config.password}`;
        }

        return {
            url: this.config.url,
            method: 'GET', // Default to GET for data fetch
            headers,
            timeout: 5000 // 5s Strict Timeout
        };
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        try {
            await axios.request({ ...this.getAxiosConfig(), method: 'HEAD' }); // Try HEAD first
            return {
                status: 'CONNECTED',
                latencyMs: Date.now() - start
            };
        } catch (error: any) {
            // If HEAD fails (404/405), try GET with limit
            try {
                await axios.request({ ...this.getAxiosConfig(), params: { limit: 1 } });
                return {
                    status: 'CONNECTED',
                    latencyMs: Date.now() - start
                };
            } catch (innerError: any) {
                let errorCode: any = 'UNKNOWN';
                if (innerError.code === 'ECONNABORTED') errorCode = 'TIMEOUT';
                if (innerError.response?.status === 401 || innerError.response?.status === 403) errorCode = 'AUTH_ERROR';
                if (!innerError.response) errorCode = 'NETWORK_ERROR';

                return {
                    status: 'FAILED',
                    errorCode,
                    latencyMs: Date.now() - start,
                    errorMsg: innerError.message
                };
            }
        }
    }

    async getSchema(): Promise<SchemaResult> {
        // Fetch sample data to infer schema
        try {
            const response = await axios.request(this.getAxiosConfig());
            const data = response.data;

            let sampleItem = Array.isArray(data) ? data[0] : data;

            // If data is nested (e.g. { data: [...] }), try to find array
            if (!Array.isArray(data) && typeof data === 'object') {
                const arrayKey = Object.keys(data).find(k => Array.isArray(data[k]));
                if (arrayKey) sampleItem = data[arrayKey][0];
            }

            const columns = [];
            if (sampleItem && typeof sampleItem === 'object') {
                for (const [key, value] of Object.entries(sampleItem)) {
                    columns.push({
                        name: key,
                        type: typeof value
                    });
                }
            } else {
                columns.push({ name: 'payload', type: 'object' });
            }

            const schema = [{
                name: 'API_RESPONSE',
                columns,
                pk: [],
                fk: []
            }];

            return {
                tables: schema,
                hash: this.calculateHash(schema)
            };

        } catch (error) {
            throw new Error(`Failed to infer schema: ${error}`);
        }
    }

    async syncMetadata(): Promise<SyncResult> {
        const start = Date.now();
        try {
            const schema = await this.getSchema();
            return {
                status: 'SUCCESS',
                rowsProcessed: schema.tables.length,
                durationMs: Date.now() - start
            };
        } catch (error: any) {
            return {
                status: 'FAILED',
                rowsProcessed: 0,
                durationMs: Date.now() - start,
                errorMsg: error.message
            };
        }
    }

    async destroy(): Promise<void> {
        // Axios doesn't need cleanup
    }

    private calculateHash(schema: any[]): string {
        const canonicalString = JSON.stringify(schema);
        return createHash('sha256').update(canonicalString).digest('hex');
    }
}
