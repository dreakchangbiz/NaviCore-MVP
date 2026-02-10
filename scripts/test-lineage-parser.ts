import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Fix __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root BEFORE importing gemini
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

console.log('Environment loaded. API Key present:', !!process.env.GEMINI_API_KEY);

async function testParser() {
    // Dynamic import to ensure env vars are ready
    const { parseSQLToLineage } = await import('../lib/gemini');

    console.log('🧪 Starting Lineage Parser Tests...');

    // 1-5: Success Fixtures
    const fixtures = [
        { id: 1, sql: 'SELECT * FROM orders', expectedNodes: 1, desc: 'Simple SELECT' },
        { id: 2, sql: 'SELECT o.* FROM orders o JOIN customers c ON o.cid = c.id', expectedNodes: 2, desc: 'JOIN' },
        { id: 3, sql: 'INSERT INTO summary SELECT * FROM orders', expectedNodes: 2, desc: 'INSERT SELECT' },
        { id: 4, sql: 'CREATE VIEW v1 AS SELECT * FROM t1', expectedNodes: 2, desc: 'CREATE VIEW' },
        { id: 5, sql: 'WITH cte AS (SELECT * FROM raw) SELECT * FROM cte', expectedNodes: 1, desc: 'CTE (Single Source)' }
    ];

    // 6-11: Failure Fixtures
    const failureFixtures = [
        { id: 6, sql: '', error: 'INVALID_INPUT', desc: 'Empty SQL' },
        { id: 7, sql: 'NOT SQL AT ALL', fallback: true, desc: 'Gibberish' },
        { id: 8, sql: 'SELECT '.repeat(2000), error: 'SQL_TOO_LONG', desc: 'Long SQL' },
    ];

    let passed = 0;
    let failed = 0;

    // Run Success Fixtures
    for (const test of fixtures) {
        try {
            console.log(`\nRx ${test.id}: ${test.desc}`);
            const result = await parseSQLToLineage(test.sql);
            console.log(`   Nodes: ${result.nodes.length}, Edges: ${result.edges.length}, Fallback: ${result.fallback_used}`);

            if (result.nodes.length >= test.expectedNodes) {
                console.log('   ✅ PASS');
                passed++;
            } else {
                console.error(`   ❌ FAIL: Expected >= ${test.expectedNodes} nodes`);
                failed++;
            }
        } catch (e: any) {
            console.error(`   ❌ ERROR: ${e.message}`);
            // If API key is invalid/quota, it might fallback
            // If fallback handles it, good. If not, and it throws, assume fail.
            // For dev environment without key, this will fail unless fallback covers it.
            // Regular fallback handles SELECT/JOIN, so Rx 1-5 SHOULD pass even without AI if fallback logic is triggered on error.
            // But parseSQLToLineage catches error and calls fallback.
            // So we expect PASS or fallback PASS.
            failed++;
        }
    }

    // Run Failure Fixtures (Subset relevant to Lib)
    try {
        console.log(`\nRx 7: Gibberish`);
        const result = await parseSQLToLineage('NOT SQL AT ALL');

        // Fallback returns empty edges -> warnings
        // OR AI returns empty graph -> valid
        if (result.fallback_used) {
            console.log('   ✅ PASS (Fallback triggered)');
            passed++;
        } else if (result.nodes.length === 0) {
            console.log('   ✅ PASS (Handled gracefully as empty)');
            passed++;
        } else {
            console.log('   ❓ Result:', result);
            console.error('   ❌ FAIL: Expected fallback or empty');
            failed++;
        }
    } catch (e: any) {
        console.error(`   ❌ ERROR: ${e.message}`);
        failed++;
    }

    console.log(`\nSummary: ${passed} Passed, ${failed} Failed`);
    if (failed > 0) process.exit(1);
}

testParser();
