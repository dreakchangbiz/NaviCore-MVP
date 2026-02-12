
import { DataSourceAdapter, DataSourceConfig, DataSourceType } from './types';
import { MySqlAdapter } from './MySqlAdapter';
import { PostgresAdapter } from './PostgresAdapter';
import { ApiAdapter } from './ApiAdapter';
import { FileAdapter } from './FileAdapter';

// Placeholder for ApiAdapter and FileAdapter until implemented
class NotImplementedAdapter implements DataSourceAdapter {
    async testConnection(): Promise<any> { throw new Error('Not Implemented'); }
    async syncMetadata(): Promise<any> { throw new Error('Not Implemented'); }
    async getSchema(): Promise<any> { throw new Error('Not Implemented'); }
    async destroy(): Promise<void> { }
}

export class DataSourceAdapterFactory {
    static create(type: DataSourceType, config: DataSourceConfig): DataSourceAdapter {
        switch (type) {
            case 'MYSQL':
                return new MySqlAdapter(config);
            case 'POSTGRES':
                return new PostgresAdapter(config);
            case 'API':
                return new ApiAdapter(config);
            case 'FILE':
                return new FileAdapter(config);
            default:
                throw new Error(`Unsupported Data Source Type: ${type}`);
        }
    }
}
