import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

interface LineageNode {
    id: string;
    type: string;
    data: { label: string };
    position: { x: number; y: number };
}

interface LineageEdge {
    id: string;
    source: string;
    target: string;
    label?: string;
    data?: any;
    animated?: boolean;
    style?: any;
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get('status');
        const statuses = statusParam ? statusParam.split(',') : [];

        const pool = getPool();

        // 1. Fetch Edges
        let query = 'SELECT * FROM lineage_edges';
        const params: any[] = [];

        if (statuses.length > 0) {
            query += ` WHERE status IN (${statuses.map(() => '?').join(',')})`;
            params.push(...statuses);
        }

        const [edgesRows] = await pool.execute<RowDataPacket[]>(query, params);

        // 2. Identify Unique Nodes
        const nodeIds = new Set<string>();
        edgesRows.forEach((edge: any) => {
            nodeIds.add(edge.source_table);
            nodeIds.add(edge.target_table);
        });

        // 3. Fetch Node Metadata (for virtual nodes)
        let virtualNodes: any[] = [];
        if (nodeIds.size > 0) {
            // We need to find if any of these IDs exist in lineage_nodes
            // This is slightly tricky because lineage_nodes.node_name maps to table name usage
            // But lineage_nodes might be scoped by request... 
            // For global graph, we take the latest definition or distinct?
            // Let's assume global name uniqueness for simplicity or just take any match.

            // Optimization: Fetch all lineage_nodes where node_name IN (...)
            const placeholders = Array.from(nodeIds).map(() => '?').join(',');
            if (placeholders) {
                const [vNodes] = await pool.execute<RowDataPacket[]>(
                    `SELECT node_name, node_type FROM lineage_nodes WHERE node_name IN (${placeholders})`,
                    Array.from(nodeIds)
                );
                virtualNodes = vNodes;
            }
        }

        const nodeTypeMap = new Map<string, string>();
        virtualNodes.forEach((n: any) => {
            nodeTypeMap.set(n.node_name, n.node_type);
        });

        // 4. Construct React Flow Elements
        const nodes: LineageNode[] = Array.from(nodeIds).map((id, index) => {
            const type = nodeTypeMap.get(id) || 'TABLE';
            return {
                id,
                type,
                data: { label: id },
                position: { x: index * 200, y: index * 100 } // Basic layout, frontend handles auto-layout
            };
        });

        const edges: LineageEdge[] = edgesRows.map((edge: any) => ({
            id: `e-${edge.id}`,
            source: edge.source_table,
            target: edge.target_table,
            label: edge.relation_type === 'FK' ? '' : edge.relation_type,
            animated: edge.status === 'DRAFT',
            style: { stroke: edge.status === 'ACCEPTED' ? '#4CAF50' : '#ccc' },
            data: {
                originalId: edge.id,
                requestId: edge.request_id,
                status: edge.status,
                description: edge.description
            }
        }));

        return NextResponse.json({
            success: true,
            data: { nodes, edges }
        });

    } catch (error) {
        console.error('API Error (Get Graph):', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch graph' },
            { status: 500 }
        );
    }
}
