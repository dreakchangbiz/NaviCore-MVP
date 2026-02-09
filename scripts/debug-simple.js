
require('dotenv').config();
const mysql = require('mysql2/promise');

async function run() {
    console.log('Starting DB Check...');
    try {
        const conn = await mysql.createConnection({
            host: process.env.DB_HOST || '127.0.0.1',
            port: parseInt(process.env.DB_PORT || '3307'),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME
        });
        console.log('✅ Connected to DB');

        const [rows] = await conn.execute('SELECT * FROM data_sources');
        console.log('👉 Data Sources Found:');
        console.log(JSON.stringify(rows, null, 2));

        await conn.end();
    } catch (e) {
        console.error('❌ Error:', e);
    }
}
run();
