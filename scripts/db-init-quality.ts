import 'dotenv/config';
import { getPool } from '../lib/db';

async function init() {
    const pool = getPool();
    console.log('--- Initializing Data Quality Logs Table (Enhanced) ---');
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS data_quality_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                table_name VARCHAR(255) NOT NULL,
                source VARCHAR(100),
                version VARCHAR(50),
                profile_mode VARCHAR(20),
                row_count INT,
                null_rates JSON,
                uniqueness JSON,
                ai_health_score INT,
                ai_summary TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_table_time (table_name, created_at)
            )
        `);
        console.log('✅ Table data_quality_logs updated or created.');
    } catch (err) {
        console.error('❌ Error creating table:', err);
    } finally {
        await pool.end();
    }
}

init();
