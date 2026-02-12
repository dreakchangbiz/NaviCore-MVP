'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, GitBranch, Loader2, X } from 'lucide-react';

interface Edge {
    id: number;
    source_table: string;
    target_table: string;
    relation_type: string;
    status: string;
}

interface Request {
    id: number;
    title: string;
    description?: string;
    reject_reason?: string;
    status: string;
    created_at: string;
}

interface LineageRequestDetailProps {
    request: Request;
    onClose: () => void;
    onAnalyze: (table: string) => void;
    onStatusChange: () => void; // Trigger refresh
}

export default function LineageRequestDetail({ request, onClose, onAnalyze, onStatusChange }: LineageRequestDetailProps) {
    const [edges, setEdges] = useState<Edge[]>([]);
    const [requestDetail, setRequestDetail] = useState<Request | null>(null);
    const [loading, setLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    // Fetch edges for this request
    useEffect(() => {
        setLoading(true);
        fetch(`/api/lineage/requests/${request.id}`)
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    setRequestDetail(data.data);
                    if (data.data.edges) {
                        setEdges(data.data.edges);
                    }
                }
            })
            .catch(() => { })
            .finally(() => setLoading(false));
    }, [request.id]);

    const handleAccept = async () => {
        if (!confirm('確定批准此申請中的所有血緣關係？這將發布到全域血緣圖。')) return;

        setActionLoading(true);
        setMessage(null);
        try {
            const res = await fetch(`/api/lineage/requests/${request.id}/accept`, { method: 'POST' });
            if (res.ok) {
                setMessage({ type: 'success', text: '申請已批准' });
                onStatusChange(); // Signal parent to refresh list

                // Auto-analyze impact of the first involved table
                if (edges.length > 0) {
                    // Pick source of first edge to analyze
                    setTimeout(() => onAnalyze(edges[0].source_table), 1000); // Small delay for UX
                } else {
                    // Fallback if no edges loaded but request accepted
                    setTimeout(onClose, 1000);
                }
            } else {
                setMessage({ type: 'error', text: '批准失敗' });
            }
        } catch (e) {
            setMessage({ type: 'error', text: 'Network error' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleReject = async () => {
        const reason = prompt('請輸入駁回理由 (例如: SQL 語法錯誤或欠缺來源表):');
        if (reason === null) return; // Cancelled

        setActionLoading(true);
        setMessage(null);
        try {
            const res = await fetch(`/api/lineage/requests/${request.id}/reject`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reject_reason: reason || 'Business rejected' })
            });
            if (res.ok) {
                setMessage({ type: 'success', text: '申請已駁回' });
                onStatusChange(); // Signal parent to refresh list
                setTimeout(onClose, 1000);
            } else {
                const data = await res.json();
                setMessage({ type: 'error', text: '駁回失敗: ' + (data.message || '未知錯誤') });
            }
        } catch (e) {
            setMessage({ type: 'error', text: 'Network error' });
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) return <div className="p-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-slate-300" /></div>;

    const currentRequest = requestDetail || request;
    const distinctTables = Array.from(new Set(edges.flatMap(e => [e.source_table, e.target_table])));

    return (
        <div className="h-full flex flex-col bg-white">
            {/* Header */}
            <div className="p-4 border-b flex items-start gap-4">
                <button onClick={onClose} className="mt-1 p-1 hover:bg-slate-100 rounded-full md:hidden">
                    <ArrowLeft className="w-5 h-5 text-slate-500" />
                </button>
                <div className="flex-1">
                    <h2 className="text-lg font-bold text-slate-800">{currentRequest.title}</h2>
                    <p className="text-sm text-slate-500 mb-1">{currentRequest.description || '無描述'}</p>

                    {currentRequest.status === 'REJECTED' && (
                        <div className="mt-2 p-3 bg-red-50 border border-red-100 rounded-lg">
                            <h4 className="text-xs font-bold text-red-700 uppercase mb-1">駁回理由 (Reject Reason)</h4>
                            <p className="text-sm text-red-600 font-medium italic">
                                "{currentRequest.reject_reason || '無註明理由'}"
                            </p>
                        </div>
                    )}
                </div>

                {currentRequest.status !== 'ACCEPTED' && currentRequest.status !== 'REJECTED' && (
                    <div className="flex gap-2">
                        <button
                            onClick={handleReject}
                            disabled={actionLoading}
                            className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 rounded-md text-sm font-medium hover:bg-red-50 disabled:opacity-50"
                        >
                            {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                            Reject (駁回)
                        </button>
                        <button
                            onClick={handleAccept}
                            disabled={actionLoading}
                            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                        >
                            {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            Accept (批准)
                        </button>
                    </div>
                )}
            </div>

            {/* Message Alert */}
            {message && (
                <div className={`mx-4 mt-4 p-3 rounded text-sm ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    {message.text}
                </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">

                {/* Tables Involved */}
                {distinctTables.length > 0 && (
                    <div className="mb-8">
                        <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-3">相關資料表</h3>
                        <div className="flex flex-wrap gap-2">
                            {distinctTables.map(table => (
                                <div key={table} className="flex items-center gap-2 bg-slate-50 border px-3 py-1.5 rounded-full text-sm">
                                    <span className="font-mono text-slate-700">{table}</span>
                                    <button
                                        onClick={() => onAnalyze(table)}
                                        className="p-1 hover:bg-blue-100 rounded-full text-blue-600 transition-colors"
                                        title="分析影響"
                                    >
                                        <GitBranch className="w-3 h-3" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Edges Table */}
                <div>
                    <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-3">血緣關係 ({edges.length})</h3>
                    <div className="border rounded-lg overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-slate-500 font-medium border-b">
                                <tr>
                                    <th className="px-4 py-3">來源表 (Source)</th>
                                    <th className="px-4 py-3">關係類型</th>
                                    <th className="px-4 py-3">目標表 (Target)</th>
                                    <th className="px-4 py-3">狀態</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {edges.map(edge => (
                                    <tr key={edge.id} className="hover:bg-slate-50">
                                        <td className="px-4 py-3 font-mono text-slate-700">{edge.source_table}</td>
                                        <td className="px-4 py-3 text-slate-500 font-medium text-xs">{edge.relation_type}</td>
                                        <td className="px-4 py-3 font-mono text-slate-700">{edge.target_table}</td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex px-2 py-0.5 rounded textxs font-medium 
                                                ${edge.status === 'ACCEPTED' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
                                                {edge.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {edges.length === 0 && (
                            <div className="p-8 text-center text-slate-400 italic">暫無血緣數據</div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
}
