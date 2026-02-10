
// Native fetch


async function testVerify() {
    try {
        console.log('Testing /api/metadata/verify...');
        const response = await fetch('http://localhost:3000/api/metadata/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tableName: 'ZIPCODE',
                columnName: 'post code',
                businessName: 'Postal Code',
                description: 'Zip code from external API',
                tags: ['geo', 'location'],
                status: 'VERIFIED'
            })
        });

        const data = await response.json();
        console.log('Status:', response.status);
        console.log('Response:', JSON.stringify(data, null, 2));

    } catch (error) {
        console.error('Test Failed:', error);
    }
}

testVerify();
