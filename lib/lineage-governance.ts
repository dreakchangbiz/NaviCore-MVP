import { getPool } from '@/lib/db';
import crypto from 'crypto';
import type { RowDataPacket } from 'mysql2';

export interface GateValidationResult {
    passed: boolean;
    failures: string[];
    snapshotHash: string;
}

const DEFAULT_FRESHNESS_HOURS = 24;

/**
 * Validate lineage data against Gate 1 thresholds.
 * Checks:
 * - ≥ 1 valid edge (all 4 columns non-empty)
 * - Source/target tables exist in `metadata_assets`
 * - Freshness: updated_at within configurable hours
 * - ≥ 1 edge has evidence with match_count > 0
 *
 * @returns GateValidationResult with pass/fail, failure reasons, and snapshot hash
 */
export async function validateLineageForGate1(): Promise<GateValidationResult> {
    const pool = await getPool();
    const failures: string[] = [];
    const freshnessHours = parseInt(process.env.LINEAGE_FRESHNESS_HOURS || '', 10) || DEFAULT_FRESHNESS_HOURS;

    // 1. Fetch all ACCEPTED edges
    const [edges] = await pool.query<RowDataPacket[]>(
        `SELECT id, source_table, source_column, target_table, target_column, updated_at
         FROM lineage_edges
         WHERE status = 'ACCEPTED'
         ORDER BY id ASC`
    );

    if (edges.length === 0) {
        failures.push('No valid edges: 0 ACCEPTED edges found in lineage_edges');
        return { passed: false, failures, snapshotHash: '' };
    }

    // 2. Validate edge completeness (all 4 column fields non-empty)
    const invalidEdges = edges.filter(
        (e) => !e.source_table || !e.source_column || !e.target_table || !e.target_column
    );
    if (invalidEdges.length > 0) {
        failures.push(`Invalid edge: ${invalidEdges.length} edge(s) have empty source/target column fields (IDs: ${invalidEdges.map(e => e.id).join(', ')})`);
    }

    // 3. Check tables exist in metadata_assets
    const allTables = new Set<string>();
    edges.forEach((e) => {
        allTables.add(e.source_table.toLowerCase());
        allTables.add(e.target_table.toLowerCase());
    });

    if (allTables.size > 0) {
        const placeholders = Array.from(allTables).map(() => '?').join(', ');
        const [assetRows] = await pool.query<RowDataPacket[]>(
            `SELECT LOWER(table_name) AS table_name FROM metadata_assets WHERE LOWER(table_name) IN (${placeholders})`,
            Array.from(allTables)
        );
        const registeredTables = new Set(assetRows.map((r) => r.table_name));
        const unregistered = Array.from(allTables).filter((t) => !registeredTables.has(t));
        if (unregistered.length > 0) {
            failures.push(`Unregistered tables: ${unregistered.join(', ')} not found in metadata_assets`);
        }
    }

    // 4. Freshness check
    const now = new Date();
    const staleEdges = edges.filter((e) => {
        const updatedAt = new Date(e.updated_at);
        const hoursDiff = (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60);
        return hoursDiff > freshnessHours;
    });
    if (staleEdges.length > 0) {
        failures.push(`Stale lineage: ${staleEdges.length} edge(s) older than ${freshnessHours}h (IDs: ${staleEdges.map(e => e.id).join(', ')})`);
    }

    // 5. Evidence check (≥ 1 edge has evidence with match_count > 0)
    const edgeIds = edges.map((e) => e.id);
    const eidPlaceholders = edgeIds.map(() => '?').join(', ');
    const [evidenceRows] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT edge_id FROM lineage_evidence WHERE edge_id IN (${eidPlaceholders}) AND match_count > 0`,
        edgeIds
    );
    if (evidenceRows.length === 0) {
        failures.push('No evidence: 0 edges have evidence with match_count > 0');
    }

    // 6. Generate snapshot hash (SHA-256 of sorted edge IDs)
    const snapshotHash = generateSnapshotHash(edgeIds);

    return {
        passed: failures.length === 0,
        failures,
        snapshotHash,
    };
}

/**
 * Generate a deterministic SHA-256 hash from sorted edge IDs.
 * Idempotent on same data; changes when edges are added/removed.
 */
export function generateSnapshotHash(edgeIds: number[]): string {
    const sorted = [...edgeIds].sort((a, b) => a - b);
    const payload = sorted.join(',');
    return crypto.createHash('sha256').update(payload).digest('hex');
}
