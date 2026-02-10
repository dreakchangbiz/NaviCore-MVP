import { NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import pLimit from 'p-limit';

// TypeScript interface for column metadata
export interface ColumnMetadata {
    TABLE_NAME: string;
    COLUMN_NAME: string;
    DATA_TYPE: string;
    IS_NULLABLE: string;
    COLUMN_COMMENT: string;
    business_name?: string;
    description?: string;
    tags?: string[]; // Standardized to string array
    status?: string; // Standardized enum
    source?: string;
}

// In-memory cache for ingestion results (Simple TTL implementation)
const CACHE_TTL_MS = 60 * 1000; // 60 seconds
let ingestionCache: { data: any, timestamp: number, hash: string } | null = null;

// Helper: Generate specific fingerprint for a data source to avoid duplicates
function getSourceFingerprint(config: any): string {
    // Determine effective host (localhost vs 127.0.0.1 normalization)
    let host = config.host || '';
    if (host === 'localhost') host = '127.0.0.1';
    return `${host}:${config.port || 3306}:${config.database}`;
}

// Helper: Retry logic wrapper
async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
    try {
        return await fn();
    } catch (error) {
        if (retries > 0) {
            console.warn(`Retrying operation... (${retries} left)`);
            return withRetry(fn, retries - 1);
        }
        throw error;
    }
}

// GET handler for metadata ingestion
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const forceRefresh = searchParams.get('refresh') === 'true';
        const cacheKey = searchParams.toString(); // Simple cache key based on query params

        // 0. Cache Check (Performance P1)
        if (!forceRefresh && ingestionCache && ingestionCache.hash === cacheKey && (Date.now() - ingestionCache.timestamp < CACHE_TTL_MS)) {
            console.log('Serving ingestion results from cache');
            return NextResponse.json(ingestionCache.data);
        }

        const databaseName = process.env.DB_NAME || 'classicmodels';

        // 1. Resolve Data Source Name dynamically
        let localSourceName = 'Local System';
        try {
            const sourceRows = await executeQuery<any>(
                `SELECT name FROM data_sources WHERE JSON_UNQUOTE(JSON_EXTRACT(config, '$.database')) = ? LIMIT 1`,
                [databaseName]
            );
            if (sourceRows.length > 0) {
                localSourceName = sourceRows[0].name;
            }
        } catch (e) {
            console.warn('Could not resolve data source name', e);
        }

        // 2. Fetch Metadata (Local DB) - [SECURITY P0: FIX QUERY ORDER]
        // Original Issue: ORDER BY was in base string, then AND appended after.
        // Fix: Construct WHERE clauses first, then append ORDER BY at the end.
        let baseQuery = `
          SELECT 
            c.TABLE_NAME,
            c.COLUMN_NAME,
            c.DATA_TYPE,
            c.IS_NULLABLE,
            c.COLUMN_COMMENT,
            m.business_name,
            m.description,
            m.tags,
            m.status
          FROM information_schema.COLUMNS c
          LEFT JOIN metadata_assets m ON c.TABLE_NAME = m.table_name AND c.COLUMN_NAME = m.column_name
          WHERE c.TABLE_SCHEMA = ?
        `;

        const queryParams: any[] = [databaseName];

        // Apply filters (if any) - ALWAYS append to WHERE clause, BEFORE Order By
        // Example filter logic could go here if searchParams has filters

        // Exclude system tables
        baseQuery += ` AND c.TABLE_NAME NOT IN ('data_sources', 'metadata_assets', '_knex_migrations', '_knex_migrations_lock')`;

        // Finalize with ORDER BY
        baseQuery += ` ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION`;

        const results = await executeQuery<ColumnMetadata>(baseQuery, queryParams);

        // 3. Fetch & Infer Metadata (External REST APIs & MySQL)
        let apiResults: ColumnMetadata[] = [];
        const limit = pLimit(5); // [RELIABILITY P0: Concurrency Limit]

        try {
            // Fetch all active sources
            const [mysqlSources, apiSources] = await Promise.all([
                executeQuery<any>("SELECT name, config FROM data_sources WHERE type = 'MYSQL' AND status != 'DISABLED'"),
                executeQuery<any>("SELECT name, config FROM data_sources WHERE type = 'REST_API' AND status != 'DISABLED'")
            ]);

            // [FIX] Fetch existing metadata assets to hydrate external sources
            // The Local DB query uses a LEFT JOIN, but external sources need manual merging.
            const metadataAssets = await executeQuery<any>("SELECT * FROM metadata_assets");
            const assetMap = new Map<string, any>();
            metadataAssets.forEach(asset => {
                // Key: tableName:columnName (Normalized to Lowercase for Case-Insensitive Matching)
                assetMap.set(`${asset.table_name.toLowerCase()}:${asset.column_name.toLowerCase()}`, asset);
            });

            const tasks: Promise<void>[] = [];
            const processedFingerprints = new Set<string>();

            // Add Local DB fingerprint to prevent self-ingestion
            processedFingerprints.add(`127.0.0.1:3306:${databaseName}`); // Assumption for local default

            // 3.1 MySQL Sources Task Generation
            for (const source of mysqlSources) {
                tasks.push(limit(async () => {
                    try {
                        const config = typeof source.config === 'string' ? JSON.parse(source.config) : source.config;

                        // [ROBUSTNESS P1: Canonical Fingerprint Dedup]
                        const fingerprint = getSourceFingerprint(config);
                        if (processedFingerprints.has(fingerprint)) {
                            console.log(`Skipping duplicate source: ${source.name} (${fingerprint})`);
                            return;
                        }
                        processedFingerprints.add(fingerprint);

                        console.log(`Ingesting MySQL Source: ${source.name} [${config.host}:${config.port}]...`);

                        // Dynamic Connection with SSL Bypass for Dev
                        // [RELIABILITY P0: Retry Logic]
                        await withRetry(async () => {
                            const allowInsecure = process.env.ALLOW_INSECURE_SSL === 'true';
                            const connection = await require('mysql2/promise').createConnection({
                                host: config.host,
                                port: config.port,
                                user: config.user,
                                password: config.password,
                                database: config.database,
                                ssl: { rejectUnauthorized: !allowInsecure }, // [SECURITY: Env Controlled]
                                connectTimeout: 10000 // 10s timeout
                            });

                            try {
                                const [columns] = await connection.execute(`
                                    SELECT 
                                        TABLE_NAME, 
                                        COLUMN_NAME, 
                                        DATA_TYPE, 
                                        IS_NULLABLE, 
                                        COLUMN_COMMENT 
                                    FROM information_schema.COLUMNS 
                                    WHERE TABLE_SCHEMA = ? 
                                    ORDER BY TABLE_NAME, ORDINAL_POSITION
                                `, [config.database]);

                                const mappedColumns = (columns as any[]).map(col => {
                                    // [FIX] Check for existing metadata (Case Insensitive)
                                    const key = `${col.TABLE_NAME.toLowerCase()}:${col.COLUMN_NAME.toLowerCase()}`;
                                    const existing = assetMap.get(key);

                                    return {
                                        TABLE_NAME: col.TABLE_NAME,
                                        COLUMN_NAME: col.COLUMN_NAME,
                                        DATA_TYPE: col.DATA_TYPE,
                                        IS_NULLABLE: col.IS_NULLABLE,
                                        COLUMN_COMMENT: col.COLUMN_COMMENT || '',
                                        source: source.name,
                                        business_name: existing?.business_name,
                                        description: existing?.description,
                                        tags: existing?.tags ? (typeof existing.tags === 'string' ? JSON.parse(existing.tags) : existing.tags) : [],
                                        status: existing?.status || 'PENDING' // Use saved status or default
                                    };
                                });

                                apiResults.push(...mappedColumns);
                            } finally {
                                await connection.end();
                            }
                        });
                    } catch (e) {
                        console.error(`Failed to ingest MySQL source ${source.name}:`, e);
                    }
                }));
            }

            // 3.2 REST API Sources Task Generation
            for (const source of apiSources) {
                tasks.push(limit(async () => {
                    try {
                        const config = typeof source.config === 'string' ? JSON.parse(source.config) : source.config;
                        if (!config.url) return;

                        console.log(`Probing API Source: ${source.name} [${config.url}]...`);

                        // [RELIABILITY P0: Timeout & Retry with cleanup]
                        await withRetry(async () => {
                            const controller = new AbortController();
                            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout
                            try {
                                const apiRes = await fetch(config.url, { signal: controller.signal });
                                if (!apiRes.ok) throw new Error(`Status ${apiRes.status}`);
                                const jsonData = await apiRes.json();

                                // [QUALITY P1: Enhanced Schema Inference]
                                const inferred = inferSchemaFromData(jsonData, source.name, config.url);

                                // [FIX] Merge existing metadata for inferred columns (Case Insensitive)
                                const mergedInferred = inferred.map(col => {
                                    const key = `${col.TABLE_NAME.toLowerCase()}:${col.COLUMN_NAME.toLowerCase()}`;
                                    const existing = assetMap.get(key);
                                    return {
                                        ...col,
                                        business_name: existing?.business_name || col.business_name,
                                        description: existing?.description || col.description,
                                        tags: existing?.tags ? (typeof existing.tags === 'string' ? JSON.parse(existing.tags) : existing.tags) : col.tags,
                                        status: existing?.status || col.status
                                    };
                                });

                                apiResults.push(...mergedInferred);

                            } finally {
                                clearTimeout(timeoutId); // Ensure cleanup
                            }
                        });
                    } catch (e) {
                        console.error(`Failed to probe API source ${source.name}:`, e);
                    }
                }));
            }

            await Promise.all(tasks);

        } catch (e) {
            console.error('Failed to load external sources processing', e);
        }

        // 4. Merge Results
        const enrichedResults = [
            ...results.map(r => ({ ...r, source: localSourceName, status: r.status || 'PENDING' })),
            ...apiResults
        ];

        // 5. Update Cache
        const responseData = {
            success: true,
            data: enrichedResults,
            count: enrichedResults.length,
            database: databaseName,
        };

        ingestionCache = {
            data: responseData,
            timestamp: Date.now(),
            hash: cacheKey
        };

        return NextResponse.json(responseData);

    } catch (error) {
        console.error('元數據採集失敗:', error);

        // Check if it's a connection error
        if (error instanceof Error && error.message.includes('ECONNREFUSED')) {
            return NextResponse.json(
                {
                    success: false,
                    error: '資料庫連線失敗',
                    message: '無法連接到 MySQL 資料庫，請檢查資料庫服務是否正常運行',
                    details: process.env.NODE_ENV === 'development' ? error.message : undefined,
                },
                { status: 500 }
            );
        }

        // Generic error response
        return NextResponse.json(
            {
                success: false,
                error: '元數據採集失敗',
                message: '讀取資料庫元數據時發生錯誤',
                details: process.env.NODE_ENV === 'development' ? error instanceof Error ? error.message : '未知錯誤' : undefined,
            },
            { status: 500 }
        );
    }
}

// [QUALITY P1: Helper for Enhanced Schema Inference]
function inferSchemaFromData(jsonData: any, sourceName: string, url: string): ColumnMetadata[] {
    let samples: any[] = [];

    // Flatten logic
    if (Array.isArray(jsonData)) {
        samples = jsonData.slice(0, 10); // Sample up to 10
    } else if (jsonData.data && Array.isArray(jsonData.data)) {
        samples = jsonData.data.slice(0, 10);
    } else if (jsonData.data) {
        samples = [jsonData.data];
    } else {
        samples = [jsonData];
    }

    if (samples.length === 0) return [];

    // Type Voting
    const fieldTypes: Record<string, Set<string>> = {};
    const fieldKeys = new Set<string>();

    samples.forEach(item => {
        if (item && typeof item === 'object') {
            Object.keys(item).forEach(key => {
                fieldKeys.add(key);
                if (!fieldTypes[key]) fieldTypes[key] = new Set();

                const val = item[key];
                if (val === null || val === undefined) {
                    fieldTypes[key].add('NULL');
                } else if (typeof val === 'number') {
                    fieldTypes[key].add(Number.isInteger(val) ? 'INT' : 'DECIMAL');
                } else if (typeof val === 'boolean') {
                    fieldTypes[key].add('BOOLEAN');
                } else if (typeof val === 'object') {
                    fieldTypes[key].add('JSON');
                } else {
                    fieldTypes[key].add('VARCHAR');
                }
            });
        }
    });

    return Array.from(fieldKeys).map(key => {
        const types = fieldTypes[key];
        let finalType = 'VARCHAR(255)';
        let isNullable = 'NO';

        if (types.has('NULL')) {
            isNullable = 'YES';
            types.delete('NULL');
        }

        if (types.size === 1) {
            finalType = Array.from(types)[0];
        } else if (types.has('VARCHAR') || types.has('JSON')) {
            finalType = 'VARCHAR(255)'; // Fallback to string for mixed types
        } else if (types.has('DECIMAL') && types.has('INT')) {
            finalType = 'DECIMAL';
        }

        return {
            TABLE_NAME: sourceName,
            COLUMN_NAME: key,
            DATA_TYPE: finalType,
            IS_NULLABLE: 'YES', // Default to nullable for loose schema
            COLUMN_COMMENT: 'Inferred from REST API Response',
            source: sourceName,
            business_name: key,
            description: `Field inferred from external API: ${url}`,
            tags: [],
            status: 'PENDING'
        };
    });
}
