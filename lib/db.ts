import mysql from 'mysql2/promise';

// Database connection configuration
const dbConfig = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3307'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'classicmodels',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
};

// Create connection pool
let pool: mysql.Pool | null = null;

export function getPool(): mysql.Pool {
    if (!pool) {
        // Validate required environment variables
        if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_NAME) {
            throw new Error(
                '資料庫配置不完整，請檢查 .env 文件中的 DB_HOST, DB_USER, DB_NAME 設定'
            );
        }

        pool = mysql.createPool(dbConfig);
    }
    return pool;
}

// Test database connection
export async function testConnection(): Promise<boolean> {
    try {
        const connection = await getPool().getConnection();
        await connection.ping();
        connection.release();
        return true;
    } catch (error) {
        console.error('資料庫連線測試失敗:', error);
        return false;
    }
}

// Execute query with error handling
export async function executeQuery<T>(
    query: string,
    params?: any[]
): Promise<T[]> {
    try {
        const [rows] = await getPool().execute(query, params);
        return rows as T[];
    } catch (error) {
        console.error('SQL 查詢執行失敗:', error);
        throw new Error(
            `資料庫查詢失敗: ${error instanceof Error ? error.message : '未知錯誤'}`
        );
    }
}

// Graceful shutdown
export async function closePool(): Promise<void> {
    if (pool) {
        await pool.end();
        pool = null;
    }
}
