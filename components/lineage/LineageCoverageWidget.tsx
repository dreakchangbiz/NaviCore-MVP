'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

interface CoverageStats {
    total: number;
    covered: number;
    percentage: number;
}

interface LineageCoverageWidgetProps {
    refreshSignal?: number;
}

export default function LineageCoverageWidget({ refreshSignal = 0 }: LineageCoverageWidgetProps) {
    const [stats, setStats] = useState<CoverageStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchCoverage = async () => {
            try {
                setLoading(true);
                setError(null);
                const res = await fetch('/api/lineage/stats/coverage', { cache: 'no-store' });
                const json = await res.json();

                if (!res.ok || !json.success) {
                    throw new Error(json.message || 'Failed to fetch coverage');
                }

                setStats(json.data);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to fetch coverage');
            } finally {
                setLoading(false);
            }
        };

        void fetchCoverage();
    }, [refreshSignal]);

    const progress = useMemo(() => {
        if (!stats) return 0;
        return Math.max(0, Math.min(100, stats.percentage));
    }, [stats]);

    return (
        <div className="w-[320px] rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Lineage Coverage</h2>
                {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                ) : error ? (
                    <AlertCircle className="h-4 w-4 text-red-500" />
                ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                )}
            </div>

            {loading && <p className="text-xs text-slate-500">Loading coverage stats...</p>}

            {error && !loading && (
                <p className="rounded-md bg-red-50 p-2 text-xs text-red-600">{error}</p>
            )}

            {!loading && !error && stats && (
                <>
                    <div className="grid grid-cols-3 gap-2 text-center">
                        <Metric label="Total Tables" value={stats.total} />
                        <Metric label="Covered" value={stats.covered} />
                        <Metric label="Coverage" value={`${stats.percentage}%`} />
                    </div>

                    {stats.total === 0 ? (
                        <div className="mt-4 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                            No metadata tables found yet. Ingest metadata to see lineage coverage.
                        </div>
                    ) : (
                        <div className="mt-4">
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                            <p className="mt-2 text-xs text-slate-500">
                                {stats.covered} / {stats.total} tables have accepted lineage.
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                                Coverage formula: covered tables ÷ total tables.
                            </p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

function Metric({ label, value }: { label: string; value: number | string }) {
    return (
        <div className="rounded-lg bg-slate-50 p-2">
            <p className="text-[11px] text-slate-500">{label}</p>
            <p className="text-base font-semibold text-slate-800">{value}</p>
        </div>
    );
}
