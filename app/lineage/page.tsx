'use client';

import React, { useState, useEffect } from 'react';
import LineageGraph from '@/components/LineageGraph';
import LineageImpactTab from '@/components/lineage/LineageImpactTab';
import LineageRequestList from '@/components/lineage/LineageRequestList';
import LineageRequestDetail from '@/components/lineage/LineageRequestDetail';
import LineageCoverageWidget from '@/components/lineage/LineageCoverageWidget';
import GraphErrorBoundary from '@/components/GraphErrorBoundary';
import { Node, Edge } from 'reactflow';
import { Play, Loader2, AlertCircle, ArrowLeft, GitBranch, Code, FileInput } from 'lucide-react';
import Link from 'next/link';

type Tab = 'requests' | 'impact' | 'parser';

export default function LineagePage() {
    const [activeTab, setActiveTab] = useState<Tab>('requests'); // Default to Requests for Sprint 4 focus

    // Parser State
    const [sql, setSql] = useState<string>('SELECT * FROM orders o JOIN customers c ON o.customer_id = c.id');
    const [nodes, setNodes] = useState<Node[]>([]);
    const [edges, setEdges] = useState<Edge[]>([]);
    const [parserLoading, setParserLoading] = useState(false);
    const [parserError, setParserError] = useState<string | null>(null);

    // Requests State
    const [selectedRequest, setSelectedRequest] = useState<any>(null);
    const [requestRefreshSignal, setRequestRefreshSignal] = useState(0);

    // Impact State
    const [impactTable, setImpactTable] = useState<string>('');
    const [impactRefreshSignal, setImpactRefreshSignal] = useState(0);

    // Metadata Integration (FR-31)
    const handleNodeClick = (nodeId: string) => {
        // Navigate to Asset Detail Page
        window.location.href = `/assets/${nodeId}`;
    };

    // Analyze Impact Action (FR-32)
    const handleAnalyze = (tableName: string) => {
        setImpactTable(tableName);
        setImpactRefreshSignal(prev => prev + 1);
        setActiveTab('impact');
    };

    const handleParse = async () => {
        if (!sql.trim()) return;
        setParserLoading(true);
        setParserError(null);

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
                setParserError('無法解析 SQL，請檢查輸入');
            }
        } catch (err: any) {
            console.error('Lineage Parse Error:', err);
            setParserError(err.message || '發生未知錯誤');
        } finally {
            setParserLoading(false);
        }
    };

    const tabs = [
        { id: 'requests' as Tab, label: 'Governance Requests', icon: <FileInput className="w-4 h-4" /> },
        { id: 'impact' as Tab, label: 'Impact Analysis', icon: <GitBranch className="w-4 h-4" /> },
        { id: 'parser' as Tab, label: 'SQL Parser', icon: <Code className="w-4 h-4" /> },
    ];

    return (
        <div className="flex flex-col h-screen bg-slate-50">
            {/* Header */}
            <div className="flex items-center gap-3 px-4 py-3 bg-white border-b border-slate-200 shadow-sm z-20">
                <Link href="/" className="p-2 hover:bg-slate-100 rounded-full transition-colors" title="返回首頁">
                    <ArrowLeft className="w-5 h-5 text-slate-500" />
                </Link>
                <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 mr-8">
                    Data Lineage
                </h1>

                {/* Tab Navigation */}
                <div className="flex flex-1 gap-1">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === tab.id
                                ? 'bg-blue-50 text-blue-700 shadow-sm ring-1 ring-blue-200'
                                : 'text-slate-500 hover:bg-slate-100'
                                }`}
                        >
                            {tab.icon}
                            {tab.label === 'Governance Requests' ? '血緣變更申請' :
                                tab.label === 'Impact Analysis' ? '影響分析' :
                                    'SQL 解析器'}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tab Content */}
            <div className="flex-1 min-h-0 relative">
                <GraphErrorBoundary>

                    {/* REQUESTS TAB */}
                    {activeTab === 'requests' && (
                        <div className="flex h-full">
                            {/* List Sidebar */}
                            <div className="w-1/3 min-w-[350px] max-w-md flex flex-col border-r border-slate-200 bg-slate-50">
                                <div className="p-4 border-b bg-white">
                                    <LineageCoverageWidget />
                                </div>
                                <div className="flex-1 overflow-hidden relative">
                                    <LineageRequestList
                                        onSelect={setSelectedRequest}
                                        selectedId={selectedRequest?.id}
                                        refreshSignal={requestRefreshSignal}
                                    />
                                </div>
                            </div>

                            {/* Detail View */}
                            <div className="flex-1 bg-white">
                                {selectedRequest ? (
                                    <LineageRequestDetail
                                        request={selectedRequest}
                                        onClose={() => setSelectedRequest(null)}
                                        onAnalyze={handleAnalyze}
                                        onStatusChange={() => setRequestRefreshSignal(prev => prev + 1)}
                                    />
                                ) : (
                                    <div className="h-full flex items-center justify-center text-slate-400">
                                        <div className="text-center">
                                            <FileInput className="w-12 h-12 mx-auto mb-3 opacity-20" />
                                            <p>請選擇一個申請以查看詳情</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* IMPACT TAB */}
                    {activeTab === 'impact' && (
                        <LineageImpactTab
                            initialTable={impactTable}
                            refreshSignal={impactRefreshSignal}
                            onNodeSelect={handleNodeClick}
                        />
                    )}

                    {/* PARSER TAB */}
                    {activeTab === 'parser' && (
                        <div className="flex h-full">
                            {/* Sidebar / Input Area */}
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

                                    {parserError && (
                                        <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2 text-sm text-red-700">
                                            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                                            <span>{parserError}</span>
                                        </div>
                                    )}

                                    <button
                                        onClick={handleParse}
                                        disabled={parserLoading || !sql.trim()}
                                        className={`mt-2 flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg text-white font-medium transition-all shadow-md
                                            ${parserLoading || !sql.trim()
                                                ? 'bg-slate-400 cursor-not-allowed'
                                                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]'
                                            }`}
                                    >
                                        {parserLoading ? (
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

                                    {/* Submit for Approval Button (New) */}
                                    {nodes.length > 0 && !parserLoading && (
                                        <button
                                            onClick={async () => {
                                                const title = prompt('請輸入此變更的名稱 (例如: 2024銷售報表上線):');
                                                if (!title) return;
                                                const description = prompt('請輸入變更內容說明 (例如: 從訂單與產品表進行匯總):');

                                                try {
                                                    const res = await fetch('/api/lineage/requests', {
                                                        method: 'POST',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({
                                                            title,
                                                            description: description || '',
                                                            sql
                                                        })
                                                    });
                                                    const data = await res.json();
                                                    if (data.success) {
                                                        alert('申請已提交！請前往「血緣變更申請」分頁查看。');
                                                        setRequestRefreshSignal(prev => prev + 1);
                                                        setActiveTab('requests');
                                                    } else {
                                                        alert('提交失敗: ' + data.message);
                                                    }
                                                } catch (e) {
                                                    alert('網路錯誤');
                                                }
                                            }}
                                            className="flex items-center justify-center gap-2 w-full py-2 px-4 rounded-lg bg-green-50 text-green-700 border border-green-200 font-medium hover:bg-green-100 transition-all"
                                        >
                                            <FileInput className="w-4 h-4" />
                                            提交為正式變更申請 (Governance)
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Graph Area */}
                            <div className="flex-1 relative bg-slate-50/50">
                                <div className="absolute inset-0">
                                    <LineageGraph
                                        initialNodes={nodes}
                                        initialEdges={edges}
                                        onNodeClick={handleNodeClick}
                                    />
                                </div>
                                {nodes.length === 0 && !parserLoading && (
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

                </GraphErrorBoundary>
            </div>
        </div>
    );
}
