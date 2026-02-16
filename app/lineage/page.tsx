'use client';

import React, { useState, useEffect, useCallback } from 'react';
import LineageGraph from '@/components/LineageGraph';
import LineageImpactTab from '@/components/lineage/LineageImpactTab';
import LineageCoverageWidget from '@/components/lineage/LineageCoverageWidget';
import LineageGraphErrorBoundary from '@/components/lineage/LineageGraphErrorBoundary';
import LineageClarityGuide from '@/components/lineage/LineageClarityGuide';
import LineageGraphLegend from '@/components/lineage/LineageGraphLegend';
import LineageRequestList, { type LineageRequest } from '@/components/lineage/LineageRequestList';
import LineageRequestDetail from '@/components/lineage/LineageRequestDetail';
import { Node, Edge } from 'reactflow';
import { Play, Loader2, AlertCircle, ArrowLeft, GitBranch, Code, ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

type Tab = 'parser' | 'requests' | 'impact';

export default function LineagePage() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [activeTab, setActiveTab] = useState<Tab>('parser');
    const [sql, setSql] = useState<string>('SELECT * FROM orders o JOIN customers c ON o.customer_id = c.id');
    const [nodes, setNodes] = useState<Node[]>([]);
    const [edges, setEdges] = useState<Edge[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [impactTable, setImpactTable] = useState<string>('');
    const [refreshSignal, setRefreshSignal] = useState<number>(0);
    const [selectedRequest, setSelectedRequest] = useState<LineageRequest | null>(null);
    const [requestRefreshSignal, setRequestRefreshSignal] = useState<number>(0);
    const [coverageRefreshSignal, setCoverageRefreshSignal] = useState<number>(0);

    useEffect(() => {
        const tab = searchParams.get('tab');
        const table = searchParams.get('table');
        const refresh = searchParams.get('refresh');

        if (tab === 'impact' || tab === 'parser' || tab === 'requests') {
            setActiveTab(tab);
        }

        if (table) {
            setImpactTable(table);
            setActiveTab('impact');
        }

        if (refresh) {
            setRefreshSignal((prev) => prev + 1);
        }
    }, [searchParams]);

    const openAssetDetails = useCallback((nodeId: string, _nodeType: string, nodeLabel?: string) => {
        const selectedTable = nodeLabel || nodeId;
        router.push(`/assets/${encodeURIComponent(selectedTable)}`);
    }, [router]);

    const handleAnalyze = useCallback((tableName: string) => {
        if (!tableName) {
            return;
        }
        setImpactTable(tableName);
        setActiveTab('impact');
        setRefreshSignal((prev) => prev + 1);
    }, []);

    const handleAccept = useCallback((request: LineageRequest, analyzeTable: string) => {
        setSelectedRequest(request);
        setRequestRefreshSignal((prev) => prev + 1);
        setCoverageRefreshSignal((prev) => prev + 1);
        handleAnalyze(analyzeTable);
    }, [handleAnalyze]);

    const handleParse = async () => {
        if (!sql.trim()) return;
        setLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/lineage/parse', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sql }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Error parsing SQL');
            }

            if (result.success && result.data) {
                setNodes(result.data.nodes);
                setEdges(result.data.edges);
            } else {
                setError('無法解析 SQL，請檢查輸入');
            }
        } catch (err) {
            console.error('Lineage Parse Error:', err);
            setError(err instanceof Error ? err.message : '發生未知錯誤');
        } finally {
            setLoading(false);
        }
    };

    const tabs = [
        { id: 'parser' as Tab, label: 'SQL 解析', icon: <Code className="w-4 h-4" /> },
        { id: 'requests' as Tab, label: 'Requests', icon: <ClipboardList className="w-4 h-4" /> },
        { id: 'impact' as Tab, label: 'Impact Analysis', icon: <GitBranch className="w-4 h-4" /> },
    ];

    return (
        <div className="flex flex-col h-screen bg-slate-50">
            <div className="flex items-center gap-3 px-4 py-3 bg-white border-b border-slate-200 shadow-sm z-20">
                <Link href="/" className="p-2 hover:bg-slate-100 rounded-full transition-colors" title="返回首頁">
                    <ArrowLeft className="w-5 h-5 text-slate-500" />
                </Link>
                <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600">
                    Data Lineage
                </h1>

                <div className="flex ml-8 border rounded-lg overflow-hidden">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-4 py-1.5 text-sm font-medium transition-colors ${activeTab === tab.id
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-500 hover:bg-slate-50'
                                }`}
                        >
                            {tab.icon}
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="ml-auto">
                    <LineageCoverageWidget refreshSignal={coverageRefreshSignal} />
                </div>
            </div>

            <div className="flex-1 min-h-0">
                {activeTab === 'parser' && (
                    <div className="flex h-full">
                        <div className="w-1/3 min-w-[350px] flex flex-col border-r border-slate-200 bg-white shadow-sm z-10">
                            <div className="flex-1 p-4 flex flex-col gap-4 overflow-y-auto">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">
                                        輸入 SQL (View / Procedure)
                                    </label>
                                    <textarea
                                        className="w-full h-[300px] p-4 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none bg-slate-50"
                                        placeholder="例如: CREATE VIEW sales_report AS SELECT..."
                                        value={sql}
                                        onChange={(e) => setSql(e.target.value)}
                                    />
                                    <p className="text-xs text-slate-500 mt-2">
                                        支援標準 SQL 語法，AI 將自動識別 Source 與 Target 表格關係。
                                    </p>
                                </div>

                                <LineageClarityGuide mode="parser" />
                                <LineageGraphLegend />

                                {error && (
                                    <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2 text-sm text-red-700">
                                        <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <button
                                    onClick={handleParse}
                                    disabled={loading || !sql.trim()}
                                    className={`mt-2 flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg text-white font-medium transition-all shadow-md
                                        ${loading || !sql.trim()
                                            ? 'bg-slate-400 cursor-not-allowed'
                                            : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]'
                                        }`}
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            分析中...
                                        </>
                                    ) : (
                                        <>
                                            <Play className="w-4 h-4 fill-current" />
                                            解析血緣關係
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 relative bg-slate-50/50">
                            <div className="absolute inset-0">
                                <LineageGraphErrorBoundary>
                                    <LineageGraph initialNodes={nodes} initialEdges={edges} onNodeClick={openAssetDetails} />
                                </LineageGraphErrorBoundary>
                            </div>
                            {nodes.length === 0 && !loading && (
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                    <div className="text-center text-slate-400">
                                        <div className="mb-2 text-4xl">🕸️</div>
                                        <p>請在左側輸入 SQL 並點擊解析</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'requests' && (
                    <div className="grid h-full min-h-0 grid-cols-[360px_1fr] gap-4 p-4">
                        <div className="min-h-0 rounded-lg border border-slate-200 bg-white">
                            <div className="border-b border-slate-200 px-4 py-3">
                                <h2 className="text-sm font-semibold text-slate-800">Lineage Requests</h2>
                                <p className="text-xs text-slate-500">OPEN / SUBMITTED / ACCEPTED</p>
                            </div>
                            <LineageRequestList
                                selectedRequestId={selectedRequest?.id}
                                refreshSignal={requestRefreshSignal}
                                onSelect={(request) => setSelectedRequest(request)}
                            />
                        </div>

                        <div className="min-h-0 space-y-3">
                            <div className="rounded-lg border border-slate-200 bg-white p-3">
                                <h3 className="text-sm font-semibold text-slate-800">Request decision flow</h3>
                                <div className="mt-2 grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
                                    <div className="rounded border border-slate-200 bg-slate-50 p-2"><b>1. Select request</b><p>Pick pending request from left list.</p></div>
                                    <div className="rounded border border-slate-200 bg-slate-50 p-2"><b>2. Verify lineage</b><p>Check edge direction and evidence count.</p></div>
                                    <div className="rounded border border-slate-200 bg-slate-50 p-2"><b>3. Analyze impact</b><p>Open Impact before final acceptance.</p></div>
                                </div>
                            </div>
                            <LineageClarityGuide mode="requests" />
                            <LineageRequestDetail
                                request={selectedRequest}
                                onAnalyze={handleAnalyze}
                                onAccept={handleAccept}
                            />
                        </div>
                    </div>
                )}

                {activeTab === 'impact' && (
                    <LineageImpactTab initialTable={impactTable} refreshSignal={refreshSignal} />
                )}
            </div>
        </div>
    );
}
