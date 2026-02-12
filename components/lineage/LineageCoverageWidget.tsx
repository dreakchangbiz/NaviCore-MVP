'use client';

import React, { useEffect, useState } from 'react';
import { PieChart, Loader2, AlertCircle } from 'lucide-react';

interface CoverageData {
    total: number;
    covered: number;
    percentage: number;
}

export default function LineageCoverageWidget() {
    const [data, setData] = useState<CoverageData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetch('/api/lineage/stats/coverage')
            .then(async (res) => {
                const json = await res.json();
                if (json.success) {
                    setData(json.data);
                } else {
                    setError('無法載入統計');
                }
            })
            .catch(() => setError('Network error'))
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return <div className="p-4 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>;
    }

    if (error) {
        return (
            <div className="p-3 text-xs text-red-500 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {error}
            </div>
        );
    }

    if (!data) return null;

    return (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 flex items-center gap-6">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 rounded-full">
                    <PieChart className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                    <h3 className="text-sm font-medium text-slate-500">血緣覆蓋率</h3>
                    <div className="text-2xl font-bold text-slate-800">{data.percentage}%</div>
                </div>
            </div>

            <div className="flex-1 max-w-xs">
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span>{data.covered} 已覆蓋</span>
                    <span>{data.total} 總表數</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-blue-500 rounded-full transition-all duration-1000"
                        style={{ width: `${data.percentage}%` }}
                    />
                </div>
            </div>
        </div>
    );
}
