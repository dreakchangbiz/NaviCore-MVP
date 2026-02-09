import cron from 'node-cron';
import { executeQuery } from '@/lib/db';
import { checkGate2 } from '@/lib/governance';
import { LifecycleMonitor } from '@/lib/services/LifecycleMonitor';
import fs from 'fs';
import path from 'path';

let isSchedulerRunning = false;
let previousSchemaSnapshot: Map<string, number> = new Map(); // Table -> Column Count

export function initScheduler() {
    if (isSchedulerRunning) {
        console.log('Scheduler already running.');
        return;
    }

    // Hourly: 0 * * * *
    cron.schedule('0 * * * *', async () => {
        console.log('⏰ Running Hourly Governance & Drift Scan...');
        await runHourlyScan();
        console.log('✅ Hourly Scan Complete');
    });

    // Every 5 Minutes: Lifecycle Monitor
    cron.schedule('*/5 * * * *', async () => {
        console.log('💓 Running Lifecycle Monitor...');
        await LifecycleMonitor.scanAll();
    });

    isSchedulerRunning = true;
    console.log('🚀 Governance Scheduler Initialized (Schedule: Hourly)');
}

export async function runHourlyScan() {
    try {
        // 1. Get current schema state
        const tables = await executeQuery<any>('SELECT table_name, count(*) as col_count FROM information_schema.columns WHERE table_schema = DATABASE() GROUP BY table_name');

        // 2. Diff (Drift Detection)
        for (const row of tables) {
            const table = row.table_name;
            const count = row.col_count;

            if (previousSchemaSnapshot.has(table)) {
                const prev = previousSchemaSnapshot.get(table);
                if (prev !== count) {
                    logAlert(table, `Schema Drift Detected: Column count changed from ${prev} to ${count}`);
                }
            }
            previousSchemaSnapshot.set(table, count);
        }

        // 3. Quality Check
        const tableList = tables.map((t: any) => t.table_name);
        for (const t of tableList) {
            const result = await checkGate2(t);
            if (result.status === 'FAIL') {
                logAlert(t, `Quality Fail: ${result.evidence}`);
            }
        }

    } catch (e) {
        console.error('Hourly Scan Failed:', e);
    }
}

function logAlert(table: string, issue: string) {
    const logPath = path.join(process.cwd(), 'logs', 'navicore_trace.md');
    const timestamp = new Date().toISOString();
    const alert = `[${timestamp}] | SYSTEM | ALERT | Asset: ${table} | Issue: ${issue}\n`;
    try {
        const dir = path.dirname(logPath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.appendFileSync(logPath, alert);
    } catch (e) {
        console.error('Failed to write alert log');
    }
}
