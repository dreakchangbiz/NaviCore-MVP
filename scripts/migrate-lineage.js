const fs = require('fs');
const { createPool } = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config();

async function migrateLineage() {
    const config = {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 3307,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || 'password',
        database: process.env.DB_NAME || 'navicore_db',
        multipleStatements: true
    };

    console.log('Connecting to database:', { ...config, password: '***' });
    const pool = createPool(config);

    try {
        const sqlPath = path.join(__dirname, 'create-lineage-tables.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        console.log('Executing SQL from:', sqlPath);

        // Execute the entire script as multiple statements
        await pool.query(sql);

        console.log('✅ Lineage tables created successfully.');

        // Verify tables exist
        const [tables] = await pool.query("SHOW TABLES LIKE 'lineage_%'");
        console.log('Created tables:', tables.map(t => Object.values(t)[0]));

    } catch (err) {
        console.error('❌ Migration failed:', err);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

migrateLineage();
