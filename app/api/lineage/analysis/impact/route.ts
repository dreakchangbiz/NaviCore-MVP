import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

// Force dynamic to prevent caching of analysis results
export const dynamic = 'force-dynamic';

// Types
type Direction = 'UPSTREAM' | 'DOWNSTREAM' | 'BOTH';
interface Edge {
    source_table: string;
    source_column: string;
    target_table: string;
    target_column: string;
    relation_type: string;
}
interface Node {
    id: string;
    data: { label: string; type: 'TABLE' | 'VIEW' | 'REPORT' };
    position: { x: number; y: number };
}

const MAX_DEPTH = 10;
const TIMEOUT_MS = 5000;

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const table = searchParams.get('table');
    const direction = (searchParams.get('direction') || 'BOTH') as Direction;
    const depthStr = searchParams.get('depth') || '3';
    const depth = parseInt(depthStr, 10);

    // 1. Validation (NFR-18, FR-29C)
    if (!table) {
        return NextResponse.json({ success: false, message: 'Missing table parameter' }, { status: 400 });
    }
    if (isNaN(depth) || depth < 1 || depth > MAX_DEPTH) {
        return NextResponse.json({ success: false, message: `Depth must be between 1 and ${MAX_DEPTH}` }, { status: 400 });
    }

    const startTime = Date.now();
    const visited = new Set<string>();
    const edgesResult = new Map<string, Edge>();
    const nodesResult = new Set<string>();

    nodesResult.add(table);

    // Helper: Timeout Check
    const checkTimeout = () => {
        if (Date.now() - startTime > TIMEOUT_MS) {
            throw new Error('TIMEOUT');
        }
    };

    try {
        // 2. Recursive Traversal
        const traverse = async (currentTable: string, currentDepth: number, dir: 'UP' | 'DOWN') => {
            checkTimeout();
            if (currentDepth >= depth) return;
            if (visited.has(`${currentTable}:${dir}`)) return; // Cycle detection (simple visited check)
            visited.add(`${currentTable}:${dir}`);

            let query = '';
            let params: string[] = [];

            if (dir === 'DOWN') {
                // Find where source = current (Outgoing)
                query = `SELECT source_table, source_column, target_table, target_column, relation_type 
                         FROM lineage_edges WHERE source_table = ? AND status = 'ACCEPTED'`;
            } else {
                // Find where target = current (Incoming)
                query = `SELECT source_table, source_column, target_table, target_column, relation_type 
                         FROM lineage_edges WHERE target_table = ? AND status = 'ACCEPTED'`;
            }
            params = [currentTable];

            const [rows] = await getPool().query<RowDataPacket[]>(query, params);
            const foundEdges = rows as Edge[];

            for (const edge of foundEdges) {
                const key = `${edge.source_table}.${edge.source_column}->${edge.target_table}.${edge.target_column}`;
                if (!edgesResult.has(key)) {
                    edgesResult.set(key, edge);

                    const nextTable = dir === 'DOWN' ? edge.target_table : edge.source_table;
                    nodesResult.add(nextTable);

                    // Recursive call
                    await traverse(nextTable, currentDepth + 1, dir);
                }
            }
        };

        const tasks = [];
        if (direction === 'DOWNSTREAM' || direction === 'BOTH') {
            tasks.push(traverse(table, 0, 'DOWN'));
        }
        if (direction === 'UPSTREAM' || direction === 'BOTH') {
            tasks.push(traverse(table, 0, 'UP'));
        }

        await Promise.all(tasks);

        // 3. Batched Column Fetching (for UI Node rendering)
        const tableNames = Array.from(nodesResult);
        const columnMap = new Map<string, { name: string; type: string }[]>();

        if (tableNames.length > 0) {
            // Using placeholders for IN clause
            const placeholders = tableNames.map(() => '?').join(',');
            const dbName = process.env.DB_NAME || 'classicmodels';

            const [cols] = await getPool().query<RowDataPacket[]>(
                `SELECT table_name, column_name, data_type 
                 FROM information_schema.columns 
                 WHERE table_schema = ? AND table_name IN (${placeholders})
                 ORDER BY ordinal_position`,
                [dbName, ...tableNames]
            );

            (cols as any[]).forEach((row) => {
                if (!columnMap.has(row.table_name)) {
                    columnMap.set(row.table_name, []);
                }
                columnMap.get(row.table_name)?.push({ name: row.column_name, type: row.data_type });
            });
        }

        // 4. Format Response (React Flow format)
        const nodesArray = tableNames.map((tableName, index) => ({
            id: tableName,
            type: 'tableNode', // Custom node type
            data: {
                label: tableName,
                type: 'TABLE',
                columns: columnMap.get(tableName) || []
            },
            position: { x: index * 400, y: index * 150 } // Spaced out layout
        }));

        const edgesArray = Array.from(edgesResult.values()).map((e, index) => ({
            id: `e${index}`,
            source: e.source_table,
            sourceHandle: e.source_column,
            target: e.target_table,
            targetHandle: e.target_column,
            label: e.relation_type
        }));

        return NextResponse.json({
            success: true,
            data: {
                nodes: nodesArray,
                edges: edgesArray,
                meta: {
                    root: table,
                    direction,
                    depth,
                    cols_scanned: nodesResult.size
                }
            }
        });

    } catch (err: any) {
        if (err.message === 'TIMEOUT') {
            return NextResponse.json({ success: false, errorCode: 'TIMEOUT', message: 'Analysis timed out (limit 5s)' }, { status: 504 });
        }
        console.error('Impact Analysis Error:', err);
        return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
    }
}
