import { IDataSourceProvider, DriverConfig } from './interfaces';
import { JdbcDriver } from './JdbcDriver';
import { ApiDriver } from './ApiDriver';
import { FileDriver } from './FileDriver';

export class DataSourceFactory {
    static create(config: DriverConfig): IDataSourceProvider {
        switch (config.type) {
            case 'MYSQL':
            case 'POSTGRES':
            case 'SQLSERVER':
            case 'ORACLE':
                return new JdbcDriver(config);

            case 'REST_API':
                return new ApiDriver(config);

            case 'FILE':
                return new FileDriver(config);

            default:
                throw new Error(`Unsupported Driver Type: ${config.type}`);
        }
    }
}
