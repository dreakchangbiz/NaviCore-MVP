import { IDataSourceAdapter, SourceType, DataSourceConfig } from './types';
import { MysqlAdapter } from './adapters/MysqlAdapter';
import { PostgresAdapter } from './adapters/PostgresAdapter';
import { ApiAdapter } from './adapters/ApiAdapter';

export class DataSourceFactory {
    static createAdapter(type: SourceType, config: DataSourceConfig): IDataSourceAdapter {
        switch (type) {
            case 'MYSQL':
            case 'DORIS': // Doris uses MySQL protocol
            case 'CLICKHOUSE': // ClickHouse often compatible or has simple driver
                return new MysqlAdapter(config);

            case 'POSTGRES':
            case 'ORACLE':
            case 'SQLSERVER':
                return new PostgresAdapter(config);

            case 'REST_API':
                return new ApiAdapter(config);

            case 'FILE':
                // Return stub for now
                return new PostgresAdapter(config);

            default:
                throw new Error(`Unsupported Data Source Type: ${type}`);
        }
    }
}
