import { executeQuery } from '@/lib/db';

export interface ColumnProfile {
    totalRows: number;
    nullCount: number;
    distinctCount: number;
    min?: string | number | null;
    max?: string | number | null;
    nullPercentage: string;
}

/**
 * Generate basic profile statistics for a column
 * @param tableName Name of the table
 * @param columnName Name of the column
 */
export async function getColumnProfile(tableName: string, columnName: string): Promise<ColumnProfile> {
    try {
        // Validate inputs to prevent SQL injection (basic check)
        const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '');
        const safeColumn = columnName.replace(/[^a-zA-Z0-9_]/g, '');

        if (safeTable !== tableName || safeColumn !== columnName) {
            throw new Error('Invalid table or column identifier');
        }

        const sql = `
            SELECT 
                COUNT(*) as total,
                COUNT(${safeColumn}) as non_null,
                COUNT(DISTINCT ${safeColumn}) as distinct_count,
                MIN(${safeColumn}) as min_val,
                MAX(${safeColumn}) as max_val
            FROM ${safeTable}
        `;

        const rows = await executeQuery<any>(sql);
        const result = rows[0];

        const total = Number(result.total);
        const nonNull = Number(result.non_null);
        const nullCount = total - nonNull;

        return {
            totalRows: total,
            nullCount,
            distinctCount: Number(result.distinct_count),
            min: result.min_val,
            max: result.max_val,
            nullPercentage: total > 0 ? ((nullCount / total) * 100).toFixed(2) + '%' : '0%'
        };

    } catch (error) {
        console.error(`Profiling failed for ${tableName}.${columnName}:`, error);
        // Return fallback or rethrow. For UI safety, returning zeroed stats is often better.
        return {
            totalRows: 0,
            nullCount: 0,
            distinctCount: 0,
            nullPercentage: '0%'
        };
    }
}
