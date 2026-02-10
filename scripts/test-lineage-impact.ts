
import { strict as assert } from 'assert';

const BASE = 'http://localhost:3000';

async function runTest() {
    console.log('🚀 Starting Impact Analysis API Tests (Sprint 3)...');

    // Setup: Create a new Request to hold our test edges
    const reqRes = await fetch(`${BASE}/api/lineage/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            title: 'Impact Analysis Test Graph',
            description: 'Temporary graph for testing recursion',
            status: 'OPEN'
        })
    });
    const reqData = await reqRes.json();
    const requestId = reqData.data.id;
    console.log(`   Created Test Request ID: ${requestId}`);

    // Helper to create edge
    const createEdge = async (src: string, tgt: string) => {
        await fetch(`${BASE}/api/lineage/edges`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                request_id: requestId,
                source_table: src,
                source_column: 'id',
                target_table: tgt,
                target_column: 'ref_id',
                relation_type: 'MANUAL',
                status: 'ACCEPTED' // Must be ACCEPTED to be seen by Impact API
            })
        });
    };

    // Build Graph: A -> B -> C -> D
    await createEdge('tbl_A', 'tbl_B');
    await createEdge('tbl_B', 'tbl_C');
    await createEdge('tbl_C', 'tbl_D');

    // Cycle: X -> Y -> X
    await createEdge('tbl_X', 'tbl_Y');
    await createEdge('tbl_Y', 'tbl_X');

    console.log('   Seeded Graph (A->B->C->D, X<->Y)');

    // Transition Request to ACCEPTED
    // Flow: OPEN -> IN_PROGRESS -> PENDING_ACCEPTANCE -> ACCEPTED
    await fetch(`${BASE}/api/lineage/requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'IN_PROGRESS' })
    });

    const resSubmit = await fetch(`${BASE}/api/lineage/requests/${requestId}/submit`, { method: 'POST' });
    assert.equal(resSubmit.status, 200, 'Submit Request -> 200');

    const resAccept = await fetch(`${BASE}/api/lineage/requests/${requestId}/accept`, { method: 'POST' });
    assert.equal(resAccept.status, 200, 'Accept Request -> 200');
    console.log('   Request ACCEPTED (Edges visible to API)');

    // --- TC-IMP-01: Depth Limit Enforcement ---
    console.log('\n--- TC-IMP-01: Depth Limit Enforcement (>10) ---');
    const resDepth = await fetch(`${BASE}/api/lineage/analysis/impact?table=tbl_A&depth=11`);
    if (resDepth.status !== 400) {
        const text = await resDepth.text();
        try {
            const err = JSON.parse(text);
            console.error('❌ FAIL: Expected 400, got', resDepth.status, err);
        } catch (e) {
            console.error('❌ FAIL: Expected 400, got', resDepth.status, text.substring(0, 500));
        }
    }
    assert.equal(resDepth.status, 400, 'Should return 400 for depth > 10');
    console.log('✅ PASS: Depth limit enforced (400)');

    // --- TC-IMP-02: Downstream Traversal (Depth 2) ---
    console.log('\n--- TC-IMP-02: Downstream Traversal (A, Depth=2) ---');
    const resDown = await fetch(`${BASE}/api/lineage/analysis/impact?table=tbl_A&direction=DOWNSTREAM&depth=2`);
    const dataDown = await resDown.json();

    assert.equal(resDown.status, 200);
    const nodes = dataDown.data.nodes.map((n: any) => n.id);
    assert.ok(nodes.includes('tbl_A'), 'Includes root A');
    assert.ok(nodes.includes('tbl_B'), 'Includes L1 B');
    assert.ok(nodes.includes('tbl_C'), 'Includes L2 C');
    assert.ok(!nodes.includes('tbl_D'), 'Excludes L3 D (Depth limit)');
    console.log('✅ PASS: Traversal stopped at Depth 2');

    // --- TC-IMP-03: Cycle Detection ---
    console.log('\n--- TC-IMP-03: Cycle Detection (X<->Y) ---');
    const resCycle = await fetch(`${BASE}/api/lineage/analysis/impact?table=tbl_X&depth=5`);
    const dataCycle = await resCycle.json();
    assert.equal(resCycle.status, 200);
    const cycleNodes = dataCycle.data.nodes.map((n: any) => n.id);
    assert.ok(cycleNodes.includes('tbl_X'));
    assert.ok(cycleNodes.includes('tbl_Y'));
    assert.ok(dataCycle.data.edges.length >= 2, 'Should have both edges');
    console.log('✅ PASS: Cycle traversed without infinite loop');

    // Cleanup (Optional, assume DB reset later or irrelevant)
    console.log('\nDone.');
}

runTest().catch(console.error);
