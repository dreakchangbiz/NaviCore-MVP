const http = require('http');

const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/lineage/stats/coverage',
    method: 'GET',
};

const req = http.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
        data += chunk;
    });

    res.on('end', () => {
        console.log('Response Status:', res.statusCode);
        try {
            const json = JSON.parse(data);
            console.log('Body:', JSON.stringify(json, null, 2));
            if (json.success && typeof json.data.percentage === 'number') {
                console.log('SUCCESS: Coverage API returned valid data');
                process.exit(0);
            } else {
                console.error('FAILURE: Invalid response structure');
                process.exit(1);
            }
        } catch (e) {
            console.error('FAILURE: Invalid JSON', e);
            process.exit(1);
        }
    });
});

req.on('error', (error) => {
    console.error('Error:', error);
    process.exit(1);
});

req.end();
