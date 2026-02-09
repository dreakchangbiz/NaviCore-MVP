import { NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';

// TypeScript interface for column metadata
export interface ColumnMetadata {
    TABLE_NAME: string;
    COLUMN_NAME: string;
    DATA_TYPE: string;
    IS_NULLABLE: string;
    COLUMN_COMMENT: string;
    business_name?: string;
    description?: string;
    tags?: any; // JSON or string
    status?: string;
    source?: string;
}

// GET handler for metadata ingestion
export async function GET() {
    try {
        // SQL query to scan information_schema.COLUMNS and join with metadata_assets
        const query = `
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
      ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION
    `;

        const databaseName = process.env.DB_NAME || 'classicmodels';

        // 1. Resolve Data Source Name dynamically
        let sourceName = 'Local System';
        try {
            const sourceRows = await executeQuery<any>(
                `SELECT name FROM data_sources WHERE JSON_UNQUOTE(JSON_EXTRACT(config, '$.database')) = ? LIMIT 1`,
                [databaseName]
            );
            if (sourceRows.length > 0) {
                sourceName = sourceRows[0].name;
            }
        } catch (e) {
            console.warn('Could not resolve data source name', e);
        }

        // 2. Fetch Metadata (Local DB) - Re-enabled with filtering
        const results = await executeQuery<ColumnMetadata>(
            query + ` AND c.TABLE_NAME NOT IN ('data_sources', 'metadata_assets', '_knex_migrations', '_knex_migrations_lock')`,
            [databaseName]
        );

        // 3. Fetch & Infer Metadata (External REST APIs & MySQL)
        let apiResults: ColumnMetadata[] = [];
        try {
            // 3.1 Fetch MySQL Sources
            const mysqlSources = await executeQuery<any>(
                "SELECT name, config FROM data_sources WHERE type = 'MYSQL' AND status != 'DISABLED'"
            );

            for (const source of mysqlSources) {
                try {
                    const config = typeof source.config === 'string' ? JSON.parse(source.config) : source.config;
                    // Skip if it's the local DB (avoid duplicates)
                    if (config.database === databaseName && (config.host === 'localhost' || config.host === '127.0.0.1')) {
                        continue;
                    }

                    console.log(`Ingesting MySQL Source: ${source.name} [${config.host}:${config.port}]...`);

                    // Dynamic Connection with SSL Bypass for Dev
                    const connection = await require('mysql2/promise').createConnection({
                        host: config.host,
                        port: config.port,
                        user: config.user,
                        password: config.password,
                        database: config.database,
                        ssl: { rejectUnauthorized: false } // WORKAROUND: Allow self-signed certs
                    });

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

                    await connection.end();

                    const mappedColumns = (columns as any[]).map(col => ({
                        TABLE_NAME: col.TABLE_NAME,
                        COLUMN_NAME: col.COLUMN_NAME,
                        DATA_TYPE: col.DATA_TYPE,
                        IS_NULLABLE: col.IS_NULLABLE,
                        COLUMN_COMMENT: col.COLUMN_COMMENT || '',
                        source: source.name,
                        business_name: undefined,
                        description: undefined,
                        tags: [],
                        status: 'New'
                    }));

                    apiResults.push(...mappedColumns);

                } catch (e) {
                    console.error(`Failed to ingest MySQL source ${source.name}:`, e);
                }
            }

            // 3.2 Fetch REST API Sources
            const apiSources = await executeQuery<any>(
                "SELECT name, config FROM data_sources WHERE type = 'REST_API' AND status != 'DISABLED'"
            );

            for (const source of apiSources) {
                try {
                    const config = typeof source.config === 'string' ? JSON.parse(source.config) : source.config;
                    if (!config.url) continue;

                    // Fetch API with 4s timeout
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 4000);

                    console.log(`Probing API Source: ${source.name} [${config.url}]...`);
                    const apiRes = await fetch(config.url, { signal: controller.signal });
                    clearTimeout(timeoutId);

                    if (!apiRes.ok) {
                        console.warn(`API Source ${source.name} returned status ${apiRes.status}`);
                        continue;
                    }

                    const jsonData = await apiRes.json();

                    // Schema Inference Logic
                    let sampleItem = jsonData;
                    // If array, grab first item
                    if (Array.isArray(jsonData)) {
                        sampleItem = jsonData.length > 0 ? jsonData[0] : null;
                    }
                    // If nested "data" object pattern (common), try that
                    else if (jsonData.data && typeof jsonData.data === 'object') {
                        if (Array.isArray(jsonData.data)) {
                            sampleItem = jsonData.data.length > 0 ? jsonData.data[0] : null;
                        } else {
                            sampleItem = jsonData.data;
                        }
                    }

                    if (sampleItem && typeof sampleItem === 'object') {
                        const keys = Object.keys(sampleItem);
                        const inferredColumns: ColumnMetadata[] = keys.map(key => {
                            const val = sampleItem[key];
                            let type = 'VARCHAR(255)'; // Default
                            if (typeof val === 'number') type = Number.isInteger(val) ? 'INT' : 'DECIMAL';
                            else if (typeof val === 'boolean') type = 'BOOLEAN';
                            else if (typeof val === 'object' && val !== null) type = 'JSON';

                            return {
                                TABLE_NAME: source.name, // Use dynamic source name as table name
                                COLUMN_NAME: key,
                                DATA_TYPE: type,
                                IS_NULLABLE: 'YES',
                                COLUMN_COMMENT: 'Inferred from REST API Response',
                                source: source.name,
                                business_name: key, // Init with key name
                                description: `Field inferred from external API: ${config.url}`,
                                tags: [],
                                status: 'New'
                            };
                        });
                        apiResults.push(...inferredColumns);
                    }
                } catch (e) {
                    console.error(`Failed to probe API source ${source.name}:`, e);
                }
            }
        } catch (e) {
            console.error('Failed to load external sources processing', e);
        }

        // 4. Merge Results (Inject Source Name for DB results)
        // Note: DB results use the 'sourceName' resolved earlier (Local System or other DB)
        const enrichedResults = [
            ...results.map(r => ({ ...r, source: sourceName })),
            ...apiResults
        ];

        // Return successful response
        return NextResponse.json({
            success: true,
            data: enrichedResults,
            count: enrichedResults.length,
            database: databaseName,
        });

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
