import 'dotenv/config';
const { getPool } = require('../lib/db');

async function main() {
    const pool = getPool();
    try {
        console.log('Starting Lineage Request Localization...');

        // Update 1
        const [res1] = await pool.execute(
            "UPDATE lineage_requests SET title = '影響分析測試圖表' WHERE title = 'Impact Analysis Test Graph'"
        );
        console.log(`Updated 'Impact Analysis Test Graph': ${res1.affectedRows} rows`);

        // Update 2
        const [res2] = await pool.execute(
            "UPDATE lineage_requests SET title = '遞迴測試臨時圖表' WHERE title = 'Temporary graph for testing recursion'"
        );
        console.log(`Updated 'Recursion Graph': ${res2.affectedRows} rows`);

        // Update 4 (Evidence)
        const [res4] = await pool.execute(
            "UPDATE lineage_requests SET title = '憑證測試請求' WHERE title = 'Evidence Test Request'"
        );
        console.log(`Updated 'Evidence Test Request': ${res4.affectedRows} rows`);

        // Update 5 (E2E)
        const [res5] = await pool.execute(
            "UPDATE lineage_requests SET title = REPLACE(title, 'E2E Test Request', '端到端測試請求') WHERE title LIKE 'E2E Test Request%'"
        );
        console.log(`Updated 'E2E Test Requests': ${res5.affectedRows} rows`);

        // Verify
        const [rows] = await pool.query('SELECT id, title FROM lineage_requests ORDER BY id DESC LIMIT 10');
        console.log('Verification Sample:', JSON.stringify(rows, null, 2));

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await pool.end();
        process.exit(0);
    }
}

main();
