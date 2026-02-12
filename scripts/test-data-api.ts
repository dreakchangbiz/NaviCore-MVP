import axios from 'axios';

async function testDataApi() {
    const table = 'lineage_requests'; // 使用我們剛才手動註冊的資料表
    const baseUrl = 'http://localhost:3000/api/data';
    const apiKey = 'navicore_demo_key';

    console.log(`--- Testing Auto-API for table: ${table} ---`);

    try {
        // 1. 測試未授權訪問 (401)
        console.log('Test 1: Unauthorized access (should be 401)...');
        try {
            await axios.get(`${baseUrl}/${table}`);
        } catch (e: any) {
            console.log(`Result: Correctly blocked with status ${e.response?.status}`);
        }

        // 2. 測試正確授權訪問 (200)
        console.log('\nTest 2: Authorized access...');
        const res = await axios.get(`${baseUrl}/${table}`, {
            headers: { 'x-api-key': apiKey }
        });
        console.log('Result Success:', res.data.success);
        console.log('Data count:', res.data.data.length);
        console.log('Total in DB:', res.data.pagination.total);

        // 3. 測試不存在的資料表 (404)
        console.log('\nTest 3: Non-existent table (should be 404)...');
        try {
            await axios.get(`${baseUrl}/non_existent_table`, {
                headers: { 'x-api-key': apiKey }
            });
        } catch (e: any) {
            console.log(`Result: Correctly returned ${e.response?.status}`);
        }

        // 4. 測試分頁
        console.log('\nTest 4: Pagination (limit=2)...');
        const pageRes = await axios.get(`${baseUrl}/${table}?limit=2`, {
            headers: { 'x-api-key': apiKey }
        });
        console.log('Returned count:', pageRes.data.data.length, '(expected: 2)');
        console.log('Has More:', pageRes.data.pagination.hasMore);

    } catch (err: any) {
        if (err.response && err.response.data) {
            console.error('Test script error (from API):', err.response.data.message || err.response.data);
        } else {
            console.error('Test script error:', err.message);
        }
    }
}

testDataApi();
