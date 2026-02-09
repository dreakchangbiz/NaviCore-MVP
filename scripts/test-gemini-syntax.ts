
import { analyzeTableSchema } from '../lib/gemini';

console.log('Successfully imported analyzeTableSchema');

try {
    // Just checking if the file parses and exports correctly.
    // We won't actually call the function because it requires API key and runtime environment.
    console.log('Syntax check passed.');
} catch (error) {
    console.error('Syntax check failed:', error);
    process.exit(1);
}
