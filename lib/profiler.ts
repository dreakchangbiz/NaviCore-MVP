// Recompile trigger: 1770815173.54778
import { getPool } from './db';
import { RowDataPacket } from 'mysql2';

export interface ProfileResult {
    tableName: string;
    rowCount: number;
    nullRates: Record<string, number>;
    uniqueness: Record<string, number>;
    timestamp: Date;
    source?: string;
    version?: string;
    profileMode?: 'sync' | 'background';
}

export async function profileTable(
    tableName: string,
    source = 'mysql_default',
    profileMode: 'sync' | 'background' = 'sync'
): Promise<ProfileResult> {
    const pool = getPool();
    const version = 'v1.0.0'; // Sprint 5 Version

    // 1. Get row count
    const [countRes] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM \`${tableName}\``);
    const rowCount = countRes[0].total;

    if (rowCount === 0) {
        return {
            tableName,
            rowCount: 0,
            nullRates: {},
            uniqueness: {},
            timestamp: new Date(),
            source,
            version,
            profileMode
        };
    }

    // 2. Get all columns in order
    const [cols] = await pool.query<RowDataPacket[]>(`SHOW COLUMNS FROM \`${tableName}\``);
    const allColumnNames = cols.map(c => c.Field);

    // 3. Get Index columns for prioritization
    const [indices] = await pool.query<RowDataPacket[]>(`SHOW INDEX FROM \`${tableName}\``);
    const indexColumnNames = Array.from(new Set(indices.map(idx => idx.Column_name)));

    // 4. Prioritize: Index columns first, then others in order
    const prioritizedColumns = [
        ...indexColumnNames,
        ...allColumnNames.filter(c => !indexColumnNames.includes(c))
    ];

    // Cost Control: Limit sync profiling to first 20 prioritized columns
    const MAX_COLUMNS_SYNC = 20;
    let columnNames = prioritizedColumns;
    if (profileMode === 'sync' && columnNames.length > MAX_COLUMNS_SYNC) {
        columnNames = columnNames.slice(0, MAX_COLUMNS_SYNC);
    }

    const nullRates: Record<string, number> = {};
    const uniqueness: Record<string, number> = {};

    // 5. Batch profile for each column
    const selectParts = columnNames.map(col => `
    SUM(CASE WHEN \`${col}\` IS NULL THEN 1 ELSE 0 END) as \`${col}_nulls\`,
    COUNT(DISTINCT \`${col}\`) as \`${col}_distinct\`
  `).join(',');

    const [stats] = await pool.query<RowDataPacket[]>(`SELECT ${selectParts} FROM \`${tableName}\``);
    const results = stats[0];

    for (const col of columnNames) {
        const nulls = results[`${col}_nulls`] || 0;
        const distinct = results[`${col}_distinct`] || 0;

        nullRates[col] = parseFloat((nulls / rowCount).toFixed(4));
        uniqueness[col] = parseFloat((distinct / rowCount).toFixed(4));
    }

    return {
        tableName,
        rowCount,
        nullRates,
        uniqueness,
        timestamp: new Date(),
        source,
        version,
        profileMode
    };
}

export async function saveProfile(result: ProfileResult, aiScore: number, aiSummary: string) {
    const pool = getPool();
    await pool.execute(
        `INSERT INTO data_quality_logs 
         (table_name, source, version, profile_mode, row_count, null_rates, uniqueness, ai_health_score, ai_summary)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            result.tableName,
            result.source || 'unknown',
            result.version || 'v1',
            result.profileMode || 'sync',
            result.rowCount,
            JSON.stringify(result.nullRates),
            JSON.stringify(result.uniqueness),
            aiScore,
            aiSummary
        ]
    );
}

export async function getColumnProfile(tableName: string, columnName: string) {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN \`${columnName}\` IS NULL THEN 1 ELSE 0 END) as nulls
    FROM \`${tableName}\`
  `);

    const total = rows[0].total;
    const nulls = rows[0].nulls || 0;

    return {
        rowCount: total,
        nullCount: nulls,
        nullPercentage: total > 0 ? ((nulls / total) * 100).toFixed(2) + '%' : '0%'
    };
}
