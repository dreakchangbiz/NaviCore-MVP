import { z } from 'zod';

// --- Zod Schemas ---

export const LineageNodeSchema = z.object({
    id: z.string().min(1),
    type: z.enum(['table', 'report', 'view', 'dashboard', 'TABLE', 'REPORT', 'VIEW', 'DASHBOARD']).optional().default('table').transform(t => t.toUpperCase()),
    data: z.object({
        label: z.string().min(1),
    }),
    position: z.object({
        x: z.number().default(0),
        y: z.number().default(0),
    }).default({ x: 0, y: 0 }),
});

export const LineageEdgeSchema = z.object({
    id: z.string().min(1),
    source: z.string().min(1),
    target: z.string().min(1),
    label: z.string().optional(),
    data: z.object({
        relationType: z.enum(['FK', 'AI_INFERRED', 'MANUAL']).default('AI_INFERRED'),
        description: z.string().optional(),
    }).optional(),
});

export const LineageResultSchema = z.object({
    nodes: z.array(LineageNodeSchema),
    edges: z.array(LineageEdgeSchema),
    fallback_used: z.boolean().optional(),
    warnings: z.array(z.string()).optional(),
});

export type LineageNode = z.infer<typeof LineageNodeSchema>;
export type LineageEdge = z.infer<typeof LineageEdgeSchema>;
export type LineageResult = z.infer<typeof LineageResultSchema>;

// --- Canonicalizer ---

export function canonicalizeLineage(raw: unknown): LineageResult {
    // 1. Zod Parse (tolerant)
    const result = LineageResultSchema.safeParse(raw);

    if (!result.success) {
        throw new Error(`Validation failed: ${result.error.issues.map(i => i.message).join(', ')}`);
    }

    const data = result.data;

    // 2. Dedup nodes by ID
    const uniqueNodes = new Map<string, LineageNode>();
    data.nodes.forEach(node => {
        if (!uniqueNodes.has(node.id)) {
            uniqueNodes.set(node.id, node);
        }
    });

    // 3. Filter orphan edges
    const validEdges = data.edges.filter(edge =>
        uniqueNodes.has(edge.source) && uniqueNodes.has(edge.target)
    );

    return {
        ...data,
        nodes: Array.from(uniqueNodes.values()),
        edges: validEdges,
    };
}

// --- Fallback Parser (Regex) ---

export function fallbackSQLParse(sql: string): LineageResult {
    const nodes = new Map<string, LineageNode>();
    const edges: LineageEdge[] = [];

    // Normalize SQL
    const cleanSQL = sql.replace(/\s+/g, ' ').toUpperCase();

    // Helper to add node
    const addNode = (name: string, type: 'TABLE' | 'VIEW' | 'REPORT' = 'TABLE') => {
        const id = name.toLowerCase().replace(/[`"']/g, ''); // Simple ID normalization
        if (!nodes.has(id)) {
            nodes.set(id, {
                id,
                type,
                data: { label: name.replace(/[`"']/g, '') },
                position: { x: 0, y: 0 }
            });
        }
        return id;
    };

    // 1. Extract FROM / JOIN (Sources)
    const fromRegex = /\bFROM\s+([`"']?\w+[`"']?)/g;
    const joinRegex = /\bJOIN\s+([`"']?\w+[`"']?)/g;

    let match;
    const sources: string[] = [];

    while ((match = fromRegex.exec(cleanSQL)) !== null) {
        sources.push(addNode(match[1]));
    }
    while ((match = joinRegex.exec(cleanSQL)) !== null) {
        sources.push(addNode(match[1]));
    }

    // 2. Extract INSERT INTO (Target)
    const insertRegex = /\bINSERT\s+INTO\s+([`"']?\w+[`"']?)/g;
    let targetId: string | null = null;

    if ((match = insertRegex.exec(cleanSQL)) !== null) {
        targetId = addNode(match[1]);
    }

    // 3. Extract CREATE VIEW (Target)
    const viewRegex = /\bCREATE\s+VIEW\s+([`"']?\w+[`"']?)/g;
    if ((match = viewRegex.exec(cleanSQL)) !== null) {
        targetId = addNode(match[1], 'VIEW');
    }

    // 4. Create Edges
    if (targetId && sources.length > 0) {
        sources.forEach(sourceId => {
            if (sourceId !== targetId) {
                edges.push({
                    id: `${sourceId}-${targetId}`,
                    source: sourceId,
                    target: targetId,
                    data: { relationType: 'AI_INFERRED' }
                });
            }
        });
    }

    const result: LineageResult = {
        nodes: Array.from(nodes.values()),
        edges,
        fallback_used: true,
        warnings: edges.length === 0 ? ['NO_EDGES_EXTRACTED'] : []
    };

    return result;
}
