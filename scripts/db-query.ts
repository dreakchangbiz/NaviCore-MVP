
import 'dotenv/config';
import { getPool } from "../lib/db";

const query = process.argv[2];

if (!query) {
    console.error("Please provide a SQL query as an argument.");
    process.exit(1);
}

async function run() {
    try {
        console.log(`Executing: ${query}`);
        const [rows] = await getPool().query(query);
        console.log(JSON.stringify(rows, null, 2));
    } catch (error) {
        console.error("Error executing query:", error);
    } finally {
        process.exit();
    }
}

run();
