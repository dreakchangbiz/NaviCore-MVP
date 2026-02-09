
import 'dotenv/config';
import { executeQuery } from '../lib/db';

async function listSources() {
    try {
        const rows = await executeQuery('SELECT * FROM data_sources');
        console.log(JSON.stringify(rows, null, 2));
    } catch (e) {
        console.error(e);
    }
    process.exit(0);
}

listSources();
