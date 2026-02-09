import { executeQuery } from '@/lib/db';
import { DataSourceFactory } from '@/lib/drivers/Factory';
import { DriverConfig } from '@/lib/drivers/interfaces';
import * as fs from 'fs';
import * as path from 'path';

export class LifecycleMonitor {
    static async scanAll(): Promise<void> {
        const logPath = path.join(process.cwd(), '../logs/navicore_trace.md');
        const timestamp = new Date().toISOString();

        try {
            console.log(`[${timestamp}] Starting Lifecycle Scan...`);

            // 1. Fetch Sources that are not disabled (assuming status != 'DISABLED')
            const sources = await executeQuery<any>('SELECT * FROM data_sources WHERE status != ?', ['DISABLED']);

            for (const source of sources) {
                try {
                    const config = typeof source.config === 'string' ? JSON.parse(source.config) : source.config;
                    const driverConfig: DriverConfig = { type: source.type, ...config, env: source.environment };

                    const provider = DataSourceFactory.create(driverConfig);
                    const result = await provider.testConnection();
                    await provider.disconnect();

                    if (result.success) {
                        // Success Logic
                        if (source.status !== 'CONNECTED' || source.fail_count > 0) {
                            await executeQuery('UPDATE data_sources SET status = ?, fail_count = 0, last_check_at = NOW() WHERE id = ?', ['CONNECTED', source.id]);
                            this.log(logPath, timestamp, `[Monitor] Source ${source.name} recovered to CONNECTED.`);
                        }
                    } else {
                        // Failure Logic
                        const newFailCount = (source.fail_count || 0) + 1;
                        let newStatus = source.status;

                        // Rule: 3 strikes -> OFFLINE/INVALID
                        if (newFailCount >= 3) newStatus = 'OFFLINE'; // or FAILED/INVALID per requirement "INVALID"

                        await executeQuery('UPDATE data_sources SET status = ?, fail_count = ?, last_check_at = NOW() WHERE id = ?', [newStatus, newFailCount, source.id]);

                        this.log(logPath, timestamp, `[Monitor] Source ${source.name} check failed (${result.message}). Fail Count: ${newFailCount}. Status: ${newStatus}`);
                    }

                } catch (e: any) {
                    // Critical Driver Error
                    console.error(`Monitor Error on ${source.name}:`, e);
                    await executeQuery('UPDATE data_sources SET status = ?, fail_count = fail_count + 1 WHERE id = ?', ['ERROR', source.id]);
                }
            }

        } catch (params) {
            console.error('Lifecycle Scan Failed:', params);
        }
    }

    private static log(filepath: string, timestamp: string, message: string) {
        // Simple append logic
        try {
            const line = `[${timestamp}] | MONITOR | STATUS | ${message}\n`;
            fs.appendFileSync(filepath, line);
        } catch (e) {
            console.error('Log write failed', e);
        }
    }
}
