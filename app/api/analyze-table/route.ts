
import { NextRequest, NextResponse } from 'next/server';
import { analyzeColumn } from '@/lib/gemini';
import { getSampleData, tableExists } from '@/lib/sampler';
import { executeQuery } from '@/lib/db';

interface AnalyzeTableRequest {
    tableName: string;
    source?: string;
    columns?: { name: string; type: string }[];
}

export async function POST(request: NextRequest) {
    try {
        const body: AnalyzeTableRequest = await request.json();
        const { tableName, source, columns: providedColumns, allTableNames } = body;

        if (!tableName) {
            return NextResponse.json({ success: false, message: 'Missing tableName' }, { status: 400 });
        }

        // 1. Determine Columns (Use provided or fetch from DB)
        let columns: { COLUMN_NAME: string; DATA_TYPE: string }[] = [];

        if (providedColumns && providedColumns.length > 0) {
            columns = providedColumns.map(c => ({
                COLUMN_NAME: c.name,
                DATA_TYPE: c.type
            }));
        } else {
            // Legacy/Local DB Fallback
            columns = await executeQuery<any>(
                `SELECT COLUMN_NAME, DATA_TYPE 
                 FROM information_schema.COLUMNS 
                 WHERE TABLE_NAME = ?`,
                [tableName]
            );
        }

        if (columns.length === 0) {
            return NextResponse.json({ success: false, message: `Table ${tableName} not found or has no columns.` }, { status: 404 });
        }

        // 2. Prepare Data for Batch Analysis & Fetch Samples
        const columnsData: { name: string; type: string; samples: any[] }[] = [];
        const isExternalSource = source && (source.includes('API') || source !== 'Local System');

        // Fetch samples in parallel (limit concurrency to avoid DB overload)
        const BATCH_SIZE = 5;
        for (let i = 0; i < columns.length; i += BATCH_SIZE) {
            const batch = columns.slice(i, i + BATCH_SIZE);
            await Promise.all(batch.map(async (col) => {
                let samples: any[] = [];
                if (!isExternalSource) {
                    try {
                        samples = await getSampleData(tableName, col.COLUMN_NAME, 3);
                    } catch (e) {
                        console.warn(`Sampling failed for ${tableName}.${col.COLUMN_NAME}`);
                    }
                }
                columnsData.push({
                    name: col.COLUMN_NAME,
                    type: col.DATA_TYPE,
                    samples
                });
            }));
        }

        // 3a. Consolidate Context (Global + Instance)
        // Fetch instance context for this table's source (if available)
        let dataSourceContext = {};
        if (source) {
            const contextRows = await executeQuery<any>(
                `SELECT business_domain, region, description FROM data_sources WHERE name = ?`,
                [source]
            );
            if (contextRows.length > 0) {
                dataSourceContext = contextRows[0];
            }
        }

        // 3b. Call Batch AI Analysis with Enhanced Context
        const aiResults = await import('@/lib/gemini').then(m => m.analyzeTableSchema({
            tableName,
            columns: columnsData,
            allTableNames,
            dataSourceContext // Pass the specific instance context
        }));

        // 4. Format Results
        const finalResults: Record<string, any> = {};
        for (const col of columnsData) {
            if (aiResults[col.name]) {
                finalResults[col.name] = {
                    ...aiResults[col.name],
                    sampleCount: col.samples.length
                };
            } else {
                // Fallback default if AI missed a column
                finalResults[col.name] = {
                    businessName: col.name,
                    description: 'AI 未返回分析結果',
                    tags: [],
                    sampleCount: col.samples.length
                };
            }
        }

        return NextResponse.json({
            success: true,
            results: finalResults,
            errors: {}
        });

    } catch (error: any) {
        console.error('Table Analysis Error:', error);
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}
