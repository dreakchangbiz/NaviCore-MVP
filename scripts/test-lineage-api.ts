const BASE_URL = 'http://127.0.0.1:3000/api/lineage';
const TIMESTAMP = Date.now();

async function runTest() {
    console.log('🚀 Starting Lineage API E2E Tests...');

    let requestId: number;
    let edge1Id: number;
    let edge2Id: number;

    const headers = { 'Content-Type': 'application/json' };

    // Helper
    const assert = (condition: boolean, msg: string) => {
        if (!condition) {
            console.error(`❌ FAIL: ${msg}`);
            process.exit(1);
        } else {
            console.log(`✅ PASS: ${msg}`);
        }
    };

    try {
        // 1. Create Request
        console.log('\n--- 1. Create Request ---');
        const reqRes = await fetch(`${BASE_URL}/requests`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                title: `E2E Test Request ${TIMESTAMP}`,
                description: 'Testing full lifecycle',
                conditions: 'WHERE region="CN"'
            })
        });
        const reqData = await reqRes.json();
        assert(reqRes.status === 201, 'Create Request -> 201');
        assert(reqData.success && reqData.data.status === 'OPEN', 'Status is OPEN');
        requestId = reqData.data.id;
        console.log(`   Request ID: ${requestId}`);

        // 2. Assign Request (OPEN -> IN_PROGRESS)
        console.log('\n--- 2. Assign Request ---');
        const assignRes = await fetch(`${BASE_URL}/requests/${requestId}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ status: 'IN_PROGRESS', assigned_to: 'IT_User' })
        });
        const assignData = await assignRes.json();
        assert(assignRes.status === 200, 'Assign Request -> 200');
        assert(assignData.data.status === 'IN_PROGRESS', 'Status is IN_PROGRESS');

        // 3. Create Edge
        console.log('\n--- 3. Create Edge (Column Level) ---');
        const edgeRes = await fetch(`${BASE_URL}/edges`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                request_id: requestId,
                source_table: 'orders',
                source_column: 'id',
                target_table: 'summary_report',
                target_column: 'order_count',
                relation_type: 'AI_INFERRED'
            })
        });
        const edgeData = await edgeRes.json();
        assert(edgeRes.status === 201, 'Create Edge -> 201');
        edge1Id = edgeData.data.id;

        // 4. Create Edge (Duplicate Check)
        console.log('\n--- 4. Duplicate Edge Check ---');
        const dupRes = await fetch(`${BASE_URL}/edges`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                request_id: requestId,
                source_table: 'orders',
                source_column: 'id',
                target_table: 'summary_report',
                target_column: 'order_count', // Same
            })
        });
        assert(dupRes.status === 409, 'Duplicate Edge -> 409 Conflict');

        // 5. Submit Request (IN_PROGRESS -> PENDING_ACCEPTANCE)
        console.log('\n--- 5. Submit Request ---');
        const submitRes = await fetch(`${BASE_URL}/requests/${requestId}/submit`, {
            method: 'POST',
            headers
        });
        const submitData = await submitRes.json();
        assert(submitRes.status === 200, 'Submit Request -> 200');

        // Verify Status
        const getRes = await fetch(`${BASE_URL}/requests/${requestId}`);
        const getData = await getRes.json();
        assert(getData.data.status === 'PENDING_ACCEPTANCE', 'Request Status is PENDING_ACCEPTANCE');

        // Verify Edge Status
        const edgesRes = await fetch(`${BASE_URL}/edges?request_id=${requestId}`);
        const edgesData = await edgesRes.json();
        assert(edgesData.data[0].status === 'SUBMITTED', 'Edge Status is SUBMITTED');

        // 6. Accept Request (PENDING_ACCEPTANCE -> ACCEPTED)
        console.log('\n--- 6. Accept Request ---');
        const acceptRes = await fetch(`${BASE_URL}/requests/${requestId}/accept`, {
            method: 'POST',
            headers
        });
        assert(acceptRes.status === 200, 'Accept Request -> 200');

        // Verify Edge Status
        const edgesFinalRes = await fetch(`${BASE_URL}/edges?request_id=${requestId}`);
        const edgesFinalData = await edgesFinalRes.json();
        assert(edgesFinalData.data[0].status === 'ACCEPTED', 'Edge Status is ACCEPTED');

        // 7. Graph API & Filtering
        console.log('\n--- 7. Graph API ---');
        const graphRes = await fetch(`${BASE_URL}/graph?status=ACCEPTED`);
        const graphData = await graphRes.json();
        assert(graphRes.status === 200, 'Graph API -> 200');
        const found = graphData.data.edges.find((e: any) => e.data.requestId === requestId);
        assert(!!found, 'Found created edge in Global Graph');
        assert(found.style.stroke === '#4CAF50', 'Edge color is Green (Accepted)');

        // 8. Negative Test: Invalid Transition (ACCEPTED -> SUBMIT)
        console.log('\n--- 8. Invalid Transition (ACCEPTED -> SUBMIT) ---');
        const invalidRes = await fetch(`${BASE_URL}/requests/${requestId}/submit`, {
            method: 'POST',
            headers
        });
        assert(invalidRes.status === 409, 'Re-submit Accepted Request -> 409');

    } catch (e: any) {
        console.error(`❌ TEST CRASHED: ${e.message}`);
        process.exit(1);
    }
}

runTest();
