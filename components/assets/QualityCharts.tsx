'use client';

import React from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell
} from 'recharts';

interface QualityChartsProps {
    data: any[];
}

export default function QualityCharts({ data }: QualityChartsProps) {
    // Process data for Recharts (limit to first 10 for bar chart)
    const chartData = data.slice(0, 10).map(item => ({
        name: item.column,
        nullRate: parseFloat(item.nullPercentage.replace('%', '')),
        uniqueness: parseFloat(item.uniqueness) * 100
    }));

    return (
        <div className="space-y-8 mt-6">
            <div className="h-[300px] w-full bg-slate-50 p-4 rounded-xl border border-slate-100 shadow-inner">
                <h4 className="text-sm font-bold text-slate-400 uppercase tracking-tight mb-4 text-center">Null Rate Distribution (%)</h4>
                <ResponsiveContainer width="100%" height="80%">
                    <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis
                            dataKey="name"
                            fontSize={10}
                            tick={{ fill: '#64748b' }}
                            axisLine={{ stroke: '#cbd5e1' }}
                        />
                        <YAxis
                            fontSize={10}
                            tick={{ fill: '#64748b' }}
                            axisLine={{ stroke: '#cbd5e1' }}
                            unit="%"
                        />
                        <Tooltip
                            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                            cursor={{ fill: '#f1f5f9' }}
                        />
                        <Bar dataKey="nullRate" radius={[4, 4, 0, 0]}>
                            {chartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.nullRate > 10 ? '#ef4444' : '#3b82f6'} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
