import { executeQuery } from '@/lib/db';

export interface SourceDependency {
    type: 'lineage_node' | 'lineage_request' | 'metadata_asset';
    id: string;
}

export async function checkSourceDependencies(sourceId: string): Promise<SourceDependency[]> {
    const dependencies: SourceDependency[] = [];

    const sourceRows = await executeQuery<{ name: string }>('SELECT name FROM data_sources WHERE id = ?', [sourceId]);
    if (sourceRows.length === 0) return dependencies;

    const sourceName = sourceRows[0].name;

    try {
        const metadataDeps = await executeQuery<{ table_name: string }>(
            'SELECT DISTINCT table_name FROM metadata_assets WHERE source = ? LIMIT 10',
            [sourceName]
        );
        metadataDeps.forEach((dep) => dependencies.push({ type: 'metadata_asset', id: dep.table_name }));
    } catch {
        // metadata_assets may not have source column in some environments
    }

    try {
        const lineageRequestDeps = await executeQuery<{ id: number }>(
            `SELECT DISTINCT r.id
             FROM lineage_requests r
             INNER JOIN lineage_edges e ON e.request_id = r.id
             WHERE e.source_table = ? OR e.target_table = ?
             LIMIT 10`,
            [sourceName, sourceName]
        );
        lineageRequestDeps.forEach((dep) => dependencies.push({ type: 'lineage_request', id: String(dep.id) }));
    } catch {
        // lineage tables may not be initialized
    }

    return dependencies;
}
