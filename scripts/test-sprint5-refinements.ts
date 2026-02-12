import axios from 'axios';
import 'dotenv/config';

async function verifyRefinements() {
    const baseUrl = 'http://localhost:3000';
    const apiKey = 'navicore_demo_key';
    const tableName = 'area'; // Confirmed to exist in dataease10 and metadata_assets
    const pendingTable = 'pending_test_table';

    console.log('--- Sprint 5 Refinement Verification ---');

    try {
        // 1. Test Data API - Authorized
        console.log('\n1. Testing Data API (Authorized)...');
        const res1 = await axios.get(`${baseUrl}/api/data/${tableName}`, {
            headers: { 'x-api-key': apiKey }
        });
        console.log('Success:', res1.data.success);
        console.log('Rate Limit Headers:', {
            limit: res1.headers['x-ratelimit-limit'],
            remaining: res1.headers['x-ratelimit-remaining']
        });

        // 2. Test Data API - Forbidden (Pending/Unmanaged)
        console.log('\n2. Testing Data API (Forbidden/Not Governed)...');
        try {
            await axios.get(`${baseUrl}/api/data/unmanaged_table`, {
                headers: { 'x-api-key': apiKey }
            });
        } catch (e: any) {
            console.log('Expected 403:', e.response?.status);
            console.log('Error Message:', e.response?.data?.message);
        }

        // 3. Test Data API - Rate Limit (100 RPM)
        console.log('\n3. Testing Data API Rate Limit (should trigger 429 after 100 requests)...');
        let triggered429 = false;
        for (let i = 0; i < 110; i++) {
            try {
                await axios.get(`${baseUrl}/api/data/${tableName}`, {
                    headers: { 'x-api-key': apiKey }
                });
                if (i % 20 === 0) console.log(`Request ${i} sent...`);
            } catch (e: any) {
                if (e.response?.status === 429) {
                    console.log('✅ Correctly triggered 429 Too Many Requests at i=', i);
                    triggered429 = true;
                    break;
                }
            }
        }
        if (!triggered429) console.log('⚠️ Warning: 429 not triggered. Check if rate limiter window reset or maxRequests is higher.');

        // 4. Test Data API - Sanitization
        console.log('\n4. Testing Data API Sanitization...');
        try {
            await axios.get(`${baseUrl}/api/data/table;drop table`, {
                headers: { 'x-api-key': apiKey }
            });
        } catch (e: any) {
            console.log('Expected 400:', e.response?.status);
        }

    } catch (err: any) {
        if (err.response) {
            console.error('Verification Script Failed (API Error):', err.response.status, err.response.data);
        } else {
            console.error('Verification Script Failed (Local Error):', err.message);
        }
    }
}

verifyRefinements();
