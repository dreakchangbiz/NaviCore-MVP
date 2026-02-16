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
            const sources = await executeQuery<Record<string, unknown>>(
                'SELECT * FROM data_sources WHERE status NOT IN (?, ?)',
                ['DISABLED', 'DELETED']
            );

            for (const source of sources) {
                try {
                    const config = typeof source.config === 'string' ? JSON.parse(String(source.config)) : source.config;
                    const driverConfig: DriverConfig = {
                        type: String(source.type) as DriverConfig['type'],
                        ...(config as object),
                        env: source.environment as DriverConfig['env'],
                    };

                    const provider = DataSourceFactory.create(driverConfig);
                    const result = await provider.testConnection();
                    await provider.disconnect();

                    const currentStatus = String(source.status || 'DRAFT');
                    const nextStatus = result.status === 'CONNECTED' ? 'CONNECTED' : currentStatus === 'CONNECTED' ? 'UNHEALTHY' : 'FAILED';

                    await executeQuery(
                        `UPDATE data_sources
                         SET status = ?, fail_count = CASE WHEN ? = 'CONNECTED' THEN 0 ELSE COALESCE(fail_count, 0) + 1 END, last_check_at = NOW()
                         WHERE id = ?`,
                        [nextStatus, result.status, source.id]
                    );

                    await executeQuery(
                        `INSERT INTO connection_logs (source_id, check_type, status, error_code, latency_ms, message)
                         VALUES (?, 'health_check', ?, ?, ?, ?)`,
                        [source.id, result.status, result.errorCode, result.latencyMs, result.errorMsg || 'monitor heartbeat']
                    );

                    this.log(logPath, timestamp, `[Monitor] ${String(source.name)} status ${currentStatus} -> ${nextStatus}`);
                } catch (err: unknown) {
                    const message = err instanceof Error ? err.message : 'Unknown error';
                    await executeQuery(
                        `INSERT INTO connection_logs (source_id, check_type, status, error_code, latency_ms, message)
                         VALUES (?, 'health_check', 'FAILED', 'UNKNOWN', 0, ?)`,
                        [source.id, message]
                    );
                    this.log(logPath, timestamp, `[Monitor] ${String(source.name)} failed: ${message}`);
                }
            }
        } catch (err: unknown) {
            this.log(logPath, timestamp, `Lifecycle Scan Failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
        }
    }

    private static log(filepath: string, timestamp: string, message: string) {
        try {
            const line = `[${timestamp}] | MONITOR | STATUS | ${message}\n`;
            fs.appendFileSync(filepath, line);
        } catch {
            // ignore
        }
    }
}
