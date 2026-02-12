// test script might not use it directly, but let's check.
import axios from 'axios';

async function testQualityApi() {
    const table = 'area'; // 已知受納管的真實資料表
    const baseUrl = 'http://localhost:3000/api/quality/analyze';

    console.log(`--- Testing AI Data Quality API for table: ${table} ---`);

    try {
        const res = await axios.post(baseUrl, { tableName: table });

        console.log('Result Success:', res.data.success);
        console.log('AI Health Score:', res.data.data.score);
        console.log('AI Summary:', res.data.data.summary);
        console.log('Row Count:', res.data.data.stats.rowCount);
        console.log('Null Rates (Sample - id):', res.data.data.stats.nullRates.id);
        console.log('Uniqueness (Sample - id):', res.data.data.stats.uniqueness.id);

        if (res.data.data.score > 0) {
            console.log('\n✅ Quality scan completed successfully with AI score!');
        } else {
            console.warn('\n⚠️ Quality scan completed, but AI score is 0. Check Gemini connectivity.');
        }

    } catch (err: any) {
        if (err.response && err.response.data) {
            console.error('API Error:', err.response.data.message || err.response.data);
        } else {
            console.error('Network Error:', err.message);
        }
    }
}

testQualityApi();
