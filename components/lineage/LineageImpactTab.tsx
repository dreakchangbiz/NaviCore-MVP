'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDownRight, ArrowUpLeft, GitBranch, Loader2, AlertTriangle } from 'lucide-react';
import LineageGraph from '@/components/LineageGraph';
import LineageGraphErrorBoundary from '@/components/lineage/LineageGraphErrorBoundary';
import LineageClarityGuide from '@/components/lineage/LineageClarityGuide';
import LineageGraphLegend from '@/components/lineage/LineageGraphLegend';
import type { Node, Edge } from 'reactflow';

type Direction = 'UPSTREAM' | 'DOWNSTREAM' | 'BOTH';

interface ImpactResult {
    nodes: Node[];
    edges: Edge[];
    meta: {
        root: string;
        direction: string;
        depth: number;
        cols_scanned: number;
    };
}

interface LineageImpactTabProps {
    initialTable?: string;
    refreshSignal?: number;
}

export default function LineageImpactTab({ initialTable = '', refreshSignal = 0 }: LineageImpactTabProps) {
    const router = useRouter();
    const [table, setTable] = useState(initialTable);
    const [direction, setDirection] = useState<Direction>('BOTH');
    const [depth, setDepth] = useState(3);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<ImpactResult | null>(null);

    const analyze = useCallback(async () => {
        if (!table.trim()) {
            setError('Please enter a table name');
            return;
        }
        setLoading(true);
        setError(null);
        setResult(null);

        try {
            const params = new URLSearchParams({
                table: table.trim(),
                direction,
                depth: String(depth),
            });
            const res = await fetch(`/api/lineage/analysis/impact?${params}`);

            if (res.status === 504) {
                setError('Analysis timed out. Try reducing depth.');
                return;
            }
            if (res.status === 400) {
                const data = await res.json();
                setError(data.message || 'Invalid input');
                return;
            }
            if (!res.ok) {
                setError(`Server error (${res.status})`);
                return;
            }

            const data = await res.json();
            if (data.success) {
                setResult(data.data);
            } else {
                setError(data.message || 'Unknown error');
            }
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Network error');
        } finally {
            setLoading(false);
        }
    }, [table, direction, depth]);

    useEffect(() => {
        if (initialTable) {
            setTable(initialTable);
        }
    }, [initialTable]);

    useEffect(() => {
        if (table.trim()) {
            void analyze();
        }
    }, [refreshSignal, analyze, table]);

    const directionButtons: { value: Direction; icon: React.ReactNode; label: string }[] = [
        { value: 'UPSTREAM', icon: <ArrowUpLeft className="w-4 h-4" />, label: 'Upstream' },
        { value: 'DOWNSTREAM', icon: <ArrowDownRight className="w-4 h-4" />, label: 'Downstream' },
        { value: 'BOTH', icon: <GitBranch className="w-4 h-4" />, label: 'Both' },
    ];

    return (
        <div className="h-full flex flex-col">
            {/* Control Bar */}
            <div className="flex items-center gap-3 p-4 bg-white border-b">
                <input
                    type="text"
                    value={table}
                    onChange={(e) => setTable(e.target.value)}
                    placeholder="Table name (e.g. orders)"
                    className="px-3 py-2 border rounded-md text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />

                {/* Direction Buttons */}
                <div className="flex border rounded-md overflow-hidden">
                    {directionButtons.map((btn) => (
                        <button
                            key={btn.value}
                            onClick={() => setDirection(btn.value)}
                            className={`flex items-center gap-1 px-3 py-2 text-xs font-medium transition-colors ${direction === btn.value
                                ? 'bg-blue-500 text-white'
                                : 'bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                        >
                            {btn.icon}
                            {btn.label}
                        </button>
                    ))}
                </div>

                {/* Depth */}
                <div className="flex items-center gap-1">
                    <label className="text-xs text-slate-500">Depth:</label>
                    <input
                        type="number"
                        min={1}
                        max={10}
                        value={depth}
                        onChange={(e) => setDepth(Math.min(10, Math.max(1, parseInt(e.target.value) || 1)))}
                        className="w-14 px-2 py-2 border rounded-md text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                </div>

                <button
                    onClick={() => void analyze()}
                    disabled={loading}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
                    Analyze
                </button>

                {result && (
                    <span className="text-xs text-slate-400 ml-auto">
                        {result.meta.cols_scanned} tables · depth {result.meta.depth}
                    </span>
                )}
            </div>

            <div className="grid grid-cols-1 gap-3 px-4 pt-3 lg:grid-cols-2">
                <LineageClarityGuide mode="impact" />
                <LineageGraphLegend />
            </div>

            {/* Error */}
            {error && (
                <div className="mx-4 mt-3 p-3 bg-red-50 border border-red-200 rounded-md flex items-center gap-2 text-sm text-red-700">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    {error}
                </div>
            )}

            {/* Graph */}
            <div className="flex-1 min-h-0">
                {result ? (
                    <LineageGraphErrorBoundary>
                        <LineageGraph
                            initialNodes={result.nodes}
                            initialEdges={result.edges}
                            onNodeClick={(nodeId, _nodeType, nodeLabel) => {
                                const selectedTable = nodeLabel || nodeId;
                                router.push(`/assets/${encodeURIComponent(selectedTable)}`);
                            }}
                        />
                    </LineageGraphErrorBoundary>
                ) : !loading && !error ? (
                    <div className="h-full flex items-center justify-center text-slate-400">
                        <div className="text-center">
                            <GitBranch className="w-12 h-12 mx-auto mb-3 opacity-30" />
                            <p className="text-sm">Enter a table name and click Analyze</p>
                            <p className="text-xs mt-1">Traces upstream and downstream dependencies</p>
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    );
}
