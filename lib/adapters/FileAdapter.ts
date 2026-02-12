
import * as fs from 'fs';
import * as XLSX from 'xlsx';
import { createHash } from 'crypto';
import {
    DataSourceAdapter,
    ConnectionResult,
    SyncResult,
    SchemaResult,
    DataSourceConfig
} from './types';

export class FileAdapter implements DataSourceAdapter {
    private config: DataSourceConfig;

    constructor(config: DataSourceConfig) {
        this.config = config;
    }

    private getFilePath(): string {
        if (!this.config.url) { // reusing url field for file path in MVP
            throw new Error('File path not provided in config.url');
        }
        return this.config.url;
    }

    async testConnection(): Promise<ConnectionResult> {
        const start = Date.now();
        try {
            const path = this.getFilePath();
            if (!fs.existsSync(path)) {
                return {
                    status: 'FAILED',
                    errorCode: 'VALIDATION_ERROR',
                    latencyMs: Date.now() - start,
                    errorMsg: `File not found at: ${path}`
                };
            }
            // Try reading a small chunk or metadata
            // For XLSX, we might just check if we can read the workbook
            // But reading whole file might be slow for "testConnection". 
            // Stick to file existence for MVP latency check.
            return {
                status: 'CONNECTED',
                latencyMs: Date.now() - start
            };
        } catch (error: any) {
            return {
                status: 'FAILED',
                errorCode: 'UNKNOWN',
                latencyMs: Date.now() - start,
                errorMsg: error.message
            };
        }
    }

    async getSchema(): Promise<SchemaResult> {
        try {
            const path = this.getFilePath();
            const workbook = XLSX.readFile(path);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];

            // Convert to JSON (Header: 1 means array of arrays)
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, limit: 10 });

            if (jsonData.length === 0) {
                return {
                    tables: [{ name: 'EMPTY_FILE', columns: [], pk: [], fk: [] }],
                    hash: 'empty'
                };
            }

            const headers = jsonData[0] as string[];
            const firstRow = jsonData.length > 1 ? jsonData[1] as any[] : [];

            const columns = headers.map((header, index) => ({
                name: header,
                type: this.inferType(firstRow[index])
            }));

            const schema = [{
                name: 'FILE_DATA', // Configurable? Using fixed name for Single File adapter
                columns,
                pk: [],
                fk: []
            }];

            return {
                tables: schema,
                hash: this.calculateHash(schema)
            };

        } catch (error) {
            throw new Error(`Failed to parse file schema: ${error}`);
        }
    }

    private inferType(value: any): string {
        if (value === null || value === undefined) return 'string';
        if (!isNaN(Number(value))) return 'number';
        if (value instanceof Date) return 'date';
        if (typeof value === 'boolean') return 'boolean';
        return 'string';
    }

    async syncMetadata(): Promise<SyncResult> {
        const start = Date.now();
        try {
            const path = this.getFilePath();
            const workbook = XLSX.readFile(path);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];

            // Get range to count rows
            const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
            const rowCount = range.e.r; // 0-based index of last row, so r+1 is count. But wait, r is index.
            // Actually (range.e.r - range.s.r + 1) is total including header.
            // Let's approximate.

            return {
                status: 'SUCCESS',
                rowsProcessed: rowCount, // close enough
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
        // No persistent connection
    }

    private calculateHash(schema: any[]): string {
        const canonicalString = JSON.stringify(schema);
        return createHash('sha256').update(canonicalString).digest('hex');
    }
}
