import { createPool } from 'mysql2/promise';
import * as dotenv from 'dotenv';

dotenv.config();

const pool = createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root123',
    database: process.env.DB_NAME || 'navicore_db',
    port: Number(process.env.DB_PORT) || 3307,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function migrate() {
    console.log('🔌 Connecting to DB...');
    const connection = await pool.getConnection();

    try {
        console.log('🛠️ Creating data_sources table...');
        await connection.query(`
            CREATE TABLE IF NOT EXISTS data_sources (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                type VARCHAR(50) NOT NULL COMMENT 'MYSQL, POSTGRES, API, FILE',
                config JSON NOT NULL COMMENT 'Encrypted connection details',
                status ENUM('DRAFT', 'CONNECTED', 'FAILED', 'UNHEALTHY', 'DELETED') DEFAULT 'DRAFT',
                last_sync_at TIMESTAMP NULL,
                schema_hash VARCHAR(64) NULL COMMENT 'SHA-256 of canonical schema',
                environment ENUM('PROD', 'UAT', 'DEV') NOT NULL,
                security_level ENUM('L1_PUBLIC', 'L2_INTERNAL', 'L3_CONFIDENTIAL', 'L4_RESTRICTED') NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_TypeStatus (type, status)
            );
        `);

        console.log('🛠️ Creating connection_logs table...');
        await connection.query(`
            CREATE TABLE IF NOT EXISTS connection_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                source_id INT NOT NULL,
                check_type ENUM('TEST', 'HEALTH_CHECK', 'SYNC') NOT NULL,
                status ENUM('SUCCESS', 'FAILED') NOT NULL,
                duration_ms INT NOT NULL,
                error_code VARCHAR(50) NULL COMMENT 'AUTH_ERROR, TIMEOUT, etc.',
                error_msg TEXT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (source_id) REFERENCES data_sources(id) ON DELETE CASCADE
            );
        `);

        console.log('✅ Sprint 6 Schema Migration Complete.');
    } catch (error) {
        console.error('❌ Migration Failed:', error);
        process.exit(1);
    } finally {
        connection.release();
        await pool.end();
    }
}

migrate();
