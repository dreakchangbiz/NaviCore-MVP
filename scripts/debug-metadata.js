
const { createPool } = require('mysql2/promise');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config();

async function checkMetadata() {
    const config = {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 3307,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || 'password',
        database: process.env.DB_NAME || 'navicore_db',
    };
    console.log('Connecting with:', { ...config, password: '***' });
    const pool = createPool(config);

    try {
        console.log('--- Checking for ZIPCODE asset ---');
        const [rows] = await pool.execute("SELECT * FROM metadata_assets WHERE table_name = 'ZIPCODE'");
        console.log(`Found ${rows.length} assets for ZIPCODE`);
        if (rows.length > 0) console.log(JSON.stringify(rows[0], null, 2));

        console.log('--- ALL Count ---');
        const [count] = await pool.execute("SELECT COUNT(*) as c FROM metadata_assets");
        console.log('Total metadata_assets:', count[0].c);

    } catch (err) {
        console.error(err);
    } finally {
        await pool.end();
    }
}

checkMetadata();
