import { IDataSourceProvider, DriverConfig, SchemaResult, ConnectionResult } from './interfaces';
import * as xlsx from 'xlsx';

export class FileDriver implements IDataSourceProvider {
    private config: DriverConfig;

    constructor(config: DriverConfig) {
        this.config = config;
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        if (!this.config.filePath) {
            return { status: 'FAILED', errorCode: 'VALIDATION_ERROR', latencyMs: Date.now() - start, errorMsg: 'filePath is required' };
        }
        return { status: 'CONNECTED', errorCode: 'UNKNOWN', latencyMs: Date.now() - start, errorMsg: '' };
    }

    async fetchMetadata(): Promise<SchemaResult> {
        if (!this.config.filePath) {
            return { tables: [{ name: 'file_result', columns: [], pk: [], fk: [] }] };
        }

        const workbook = xlsx.readFile(this.config.filePath);
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) return { tables: [{ name: 'file_result', columns: [], pk: [], fk: [] }] };

        const sheet = workbook.Sheets[firstSheet];
        const rows = xlsx.utils.sheet_to_json<Record<string, unknown>>(sheet);
        const sample = rows[0] || {};

        return {
            tables: [
                {
                    name: firstSheet,
                    columns: Object.keys(sample).map((key) => ({ name: key, type: typeof sample[key] })),
                    pk: [],
                    fk: [],
                },
            ],
        };
    }

    async executeQuery(): Promise<unknown[]> {
        if (!this.config.filePath) return [];
        const workbook = xlsx.readFile(this.config.filePath);
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) return [];
        const sheet = workbook.Sheets[firstSheet];
        return xlsx.utils.sheet_to_json(sheet) as unknown[];
    }

    async disconnect(): Promise<void> {
        return;
    }
}
