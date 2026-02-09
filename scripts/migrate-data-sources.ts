
import { createPool } from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function migrate() {
    const config = {
        host: process.env.DB_HOST || '127.0.0.1',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME || 'classicmodels',
        port: parseInt(process.env.DB_PORT || '3306'),
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    };

    console.log('Connecting with config:', { ...config, password: '***' });

    const pool = createPool(config);

    try {
        console.log('Starting migration for data_sources table...');

        // Add business_domain column
        try {
            await pool.execute(`
        ALTER TABLE data_sources 
        ADD COLUMN business_domain VARCHAR(50) COMMENT '業務領域 (ERP, CRM, etc.)',
        ADD COLUMN region VARCHAR(50) COMMENT '地區 (CN, EU, etc.)',
        ADD COLUMN description TEXT COMMENT '備註描述'
      `);
            console.log('✅ Columns added successfully.');
        } catch (error: any) {
            if (error.code === 'ER_DUP_FIELDNAME') {
                console.log('⚠️ Columns already exist. Skipping.');
            } else {
                throw error;
            }
        }

    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

migrate();
