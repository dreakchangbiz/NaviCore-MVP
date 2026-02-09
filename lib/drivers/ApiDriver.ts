import { IDataSourceProvider, DriverConfig, SchemaTable } from './interfaces';
import axios, { AxiosInstance } from 'axios';

export class ApiDriver implements IDataSourceProvider {
    private client: AxiosInstance;
    private config: DriverConfig;

    constructor(config: DriverConfig) {
        this.config = config;
        this.client = axios.create({
            baseURL: config.url,
            timeout: 10000,
            headers: config.headers
        });
    }

    async testConnection(): Promise<{ success: boolean; message: string }> {
        try {
            await this.client.request({ method: this.config.method || 'GET' });
            return { success: true, message: 'API Connected' };
        } catch (error: any) {
            return { success: false, message: error.message };
        }
    }

    async fetchMetadata(): Promise<SchemaTable[]> {
        // API doesn't have a schema. We must infer it from the first object in response.
        try {
            const res = await this.client.request({ method: this.config.method || 'GET' });
            let data = res.data;

            // Handle JSON Path extraction (Simple dot notation or array finding)
            // If data is { users: [...] }, we need to find the array.
            if (!Array.isArray(data)) {
                // Simple heuristic: find first array property
                const key = Object.keys(data).find(k => Array.isArray(data[k]));
                if (key) data = data[key];
                else if (this.config.jsonPath) {
                    // Basic JSONPath support (not full library yet unless requested)
                    data = data[this.config.jsonPath];
                }
            }

            if (!Array.isArray(data) || data.length === 0) {
                return [{ name: 'api_response', columns: [] }];
            }

            const firstRow = data[0];
            const columns = Object.keys(firstRow).map(key => ({
                name: key,
                type: typeof firstRow[key],
                nullable: true
            }));

            return [{ name: 'api_result', columns }];

        } catch (e: any) {
            throw new Error(`Schema Inference Failed: ${e.message}`);
        }
    }

    async executeQuery(sql: string, params?: any[]): Promise<any[]> {
        // APIs don't run SQL. We return the JSON data as "rows".
        // Params could be query parameters? For now ignore.
        try {
            const res = await this.client.request({ method: this.config.method || 'GET' });
            let data = res.data;
            // Same extraction logic needed here... or store parsed data?
            // For MVP: Return raw data array.
            if (!Array.isArray(data)) {
                const key = Object.keys(data).find(k => Array.isArray(data[k]));
                if (key) data = data[key];
            }
            return Array.isArray(data) ? data : [data];
        } catch (error: any) {
            throw new Error(`API Request Failed: ${error.message}`);
        }
    }

    async disconnect(): Promise<void> {
        // Axios is stateless
    }
}
