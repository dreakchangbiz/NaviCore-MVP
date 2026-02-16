import { IDataSourceAdapter, SourceType, DataSourceConfig } from './types';
import { MysqlAdapter } from './adapters/MysqlAdapter';
import { ApiAdapter } from './adapters/ApiAdapter';

export class DataSourceFactory {
    static createAdapter(type: SourceType, config: DataSourceConfig): IDataSourceAdapter {
        switch (type) {
            case 'MYSQL':
            case 'DORIS':
            case 'POSTGRES':
            case 'CLICKHOUSE':
            case 'ORACLE':
            case 'SQLSERVER':
                return new MysqlAdapter(config);
            case 'REST_API':
            case 'FILE':
                return new ApiAdapter(config);
            default:
                throw new Error(`Unsupported Data Source Type: ${type}`);
        }
    }
}
