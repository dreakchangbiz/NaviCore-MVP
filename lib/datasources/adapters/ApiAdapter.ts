import { IDataSourceAdapter, DataSourceConfig, ConnectionStatus } from '../types';

export class ApiAdapter implements IDataSourceAdapter {
    private config: DataSourceConfig;

    constructor(config: DataSourceConfig) {
        this.config = config;
    }

    async testConnection(): Promise<{ success: boolean; message: string; status: ConnectionStatus }> {
        try {
            if (!this.config.url) throw new Error('URL is required');

            console.log(`Fetching ${this.config.url}...`);
            const res = await fetch(this.config.url, {
                method: this.config.method || 'GET',
                headers: this.config.headers || {}
            });

            if (!res.ok) {
                if (res.status === 401 || res.status === 403) return { success: false, message: 'Authentication Failed', status: 'AUTH_ERROR' };
                if (res.status === 404) return { success: false, message: 'Endpoint Not Found', status: 'FAILED' };
                return { success: false, message: `HTTP Error ${res.status}`, status: 'FAILED' };
            }

            // Check JSON
            const text = await res.text();
            try {
                JSON.parse(text);
            } catch (e) {
                return { success: false, message: 'Invalid JSON Response', status: 'FAILED' };
            }

            return { success: true, message: 'API Connected Successfully', status: 'CONNECTED' };

        } catch (error: any) {
            return { success: false, message: error.message, status: 'FAILED' };
        }
    }

    async syncMetadata(): Promise<void> {
        console.log('Syncing API Schema (Stub - Need JSON Schema inference)');
    }
}
