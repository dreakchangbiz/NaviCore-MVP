import { executeQuery } from './db';

/**
 * Fetch sample data from a specific column
 * @param tableName Name of the table
 * @param columnName Name of the column
 * @param limit Number of samples to fetch (default: 5)
 * @returns Array of sample values
 */
export async function getSampleData(
    tableName: string,
    columnName: string,
    limit: number = 5
): Promise<any[]> {
    try {
        // Validate input to prevent SQL injection
        if (!tableName || !columnName) {
            throw new Error('表名和欄位名不能為空');
        }

        // Simple validation for table and column names (alphanumeric + underscore)
        const namePattern = /^[a-zA-Z0-9_]+$/;
        if (!namePattern.test(tableName) || !namePattern.test(columnName)) {
            throw new Error('表名或欄位名包含非法字符');
        }

        // Use backticks to safely quote identifiers, parameterized limit
        const query = `
      SELECT \`${columnName}\` 
      FROM \`${tableName}\` 
      WHERE \`${columnName}\` IS NOT NULL
      LIMIT ?
    `;

        const rows = await executeQuery<Record<string, any>>(query, [limit]);

        // Extract column values
        const samples = rows.map(row => row[columnName]);

        return samples;
    } catch (error) {
        console.error('數據採樣失敗:', error);
        throw new Error(
            `無法從 ${tableName}.${columnName} 採集樣本數據: ${error instanceof Error ? error.message : '未知錯誤'
            }`
        );
    }
}

/**
 * Check if a table exists in the database
 */
export async function tableExists(tableName: string): Promise<boolean> {
    try {
        const query = `
      SELECT COUNT(*) as count 
      FROM information_schema.TABLES 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
    `;

        const dbName = process.env.DB_NAME || 'classicmodels';
        const result = await executeQuery<{ count: number }>(query, [dbName, tableName]);

        return result[0]?.count > 0;
    } catch (error) {
        console.error('檢查表是否存在失敗:', error);
        return false;
    }
}

/**
 * Check if a column exists in a table
 */
export async function columnExists(
    tableName: string,
    columnName: string
): Promise<boolean> {
    try {
        const query = `
      SELECT COUNT(*) as count 
      FROM information_schema.COLUMNS 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?
    `;

        const dbName = process.env.DB_NAME || 'classicmodels';
        const result = await executeQuery<{ count: number }>(query, [
            dbName,
            tableName,
            columnName,
        ]);

        return result[0]?.count > 0;
    } catch (error) {
        console.error('檢查欄位是否存在失敗:', error);
        return false;
    }
}
