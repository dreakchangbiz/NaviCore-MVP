
import 'dotenv/config';
import mysql from 'mysql2/promise';

async function testConnect() {
    const config = {
        host: process.env.DB_HOST || '127.0.0.1',
        port: parseInt(process.env.DB_PORT || '3307'),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'classicmodels',
    };

    console.log('Testing connection with config:', {
        ...config,
        password: '***'
    });

    try {
        const conn = await mysql.createConnection(config);
        console.log('✅ Connection Successful!');
        await conn.end();
        process.exit(0);
    } catch (e) {
        console.error('❌ Connection Failed:', e);
        process.exit(1);
    }
}

testConnect();
