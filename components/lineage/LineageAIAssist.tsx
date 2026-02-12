'use client';

import React, { useState } from 'react';
import {
    Sparkles,
    Loader2,
    AlertTriangle,
    Check,
    X,
    Pencil,
    Plus,
} from 'lucide-react';

interface ParsedEdge {
    id: string;
    source: string;
    target: string;
    data?: {
        sourceColumn?: string;
        targetColumn?: string;
        relationType?: string;
        description?: string;
    };
}

interface ParseResult {
    nodes: any[];
    edges: ParsedEdge[];
    fallback_used?: boolean;
    warnings?: string[];
}

interface LineageAIAssistProps {
    requestId: number;
    onEdgesAdded: () => void;
}

export default function LineageAIAssist({ requestId, onEdgesAdded }: LineageAIAssistProps) {
    const [reportName, setReportName] = useState('');
    const [sql, setSql] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<ParseResult | null>(null);
    const [selectedEdges, setSelectedEdges] = useState<Set<string>>(new Set());
    const [editingEdge, setEditingEdge] = useState<string | null>(null);
    const [editValues, setEditValues] = useState<Record<string, Partial<ParsedEdge['data']>>>({});

    const handleParse = async () => {
        if (!sql.trim()) return;
        setLoading(true);
        setError(null);
        setResult(null);
        setSelectedEdges(new Set());

        try {
            const res = await fetch('/api/lineage/parse', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sql }),
            });
            const data = await res.json();

            if (!res.ok) throw new Error(data.message || 'Parse failed');

            if (data.success && data.data) {
                const parsed: ParseResult = data.data;
                setResult(parsed);
                // Auto-select all edges by default
                const allIds = new Set(parsed.edges.map((e) => e.id));
                setSelectedEdges(allIds);
            } else {
                setError('無法解析 SQL，請檢查輸入格式');
            }
        } catch (err: any) {
            setError(err.message || '發生未知錯誤');
        } finally {
            setLoading(false);
        }
    };

    const toggleEdge = (edgeId: string) => {
        const next = new Set(selectedEdges);
        if (next.has(edgeId)) {
            next.delete(edgeId);
        } else {
            next.add(edgeId);
        }
        setSelectedEdges(next);
    };

    const discardEdge = (edgeId: string) => {
        if (!result) return;
        const next = new Set(selectedEdges);
        next.delete(edgeId);
        setSelectedEdges(next);
        setResult({
            ...result,
            edges: result.edges.filter((e) => e.id !== edgeId),
        });
    };

    const handleAdopt = async () => {
        if (!result || selectedEdges.size === 0) return;
        setSaving(true);
        setError(null);

        const edgesToAdopt = result.edges.filter((e) => selectedEdges.has(e.id));
        let successCount = 0;

        for (const edge of edgesToAdopt) {
            const overrides = editValues[edge.id] || {};
            try {
                const res = await fetch('/api/lineage/edges', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        request_id: requestId,
                        source_table: edge.source,
                        source_column: overrides.sourceColumn || edge.data?.sourceColumn || '*',
                        target_table: edge.target,
                        target_column: overrides.targetColumn || edge.data?.targetColumn || '*',
                        relation_type: 'AI_INFERRED',
                        description: overrides.description || edge.data?.description || `AI: ${edge.source} → ${edge.target}`,
                        created_method: result.fallback_used ? 'HYBRID' : 'AI_SCAN',
                    }),
                });
                if (res.ok) successCount++;
            } catch {
                // continue with remaining edges
            }
        }

        setSaving(false);
        if (successCount > 0) {
            setResult(null);
            setSelectedEdges(new Set());
            onEdgesAdded();
        } else {
            setError('無法儲存任何邊，請確認是否有重複');
        }
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-violet-50 to-indigo-50">
                <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-violet-600" />
                    <h3 className="text-base font-semibold text-slate-800">AI 輔助建立血緣</h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                    貼上 SQL → AI 解析 → 預覽邊 → 選擇採用
                </p>
            </div>

            {/* Input Area */}
            <div className="p-5 space-y-3">
                <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">報表 / View 名稱</label>
                    <input
                        type="text"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none"
                        placeholder="例如: monthly_sales_report"
                        value={reportName}
                        onChange={(e) => setReportName(e.target.value)}
                    />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">SQL 語句</label>
                    <textarea
                        className="w-full h-32 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none resize-none bg-slate-50"
                        placeholder="CREATE VIEW ... AS SELECT ..."
                        value={sql}
                        onChange={(e) => setSql(e.target.value)}
                    />
                </div>

                <button
                    onClick={handleParse}
                    disabled={loading || !sql.trim()}
                    className={`flex items-center justify-center gap-2 w-full py-2.5 rounded-lg text-white font-medium text-sm transition-all
                        ${loading || !sql.trim()
                            ? 'bg-slate-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:shadow-lg hover:scale-[1.01] active:scale-[0.99]'
                        }`}
                >
                    {loading ? (
                        <><Loader2 className="w-4 h-4 animate-spin" /> 解析中...</>
                    ) : (
                        <><Sparkles className="w-4 h-4" /> AI 解析</>
                    )}
                </button>
            </div>

            {/* Error */}
            {error && (
                <div className="mx-5 mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-sm text-red-700">
                    <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Results */}
            {result && (
                <div className="border-t border-slate-100">
                    {/* Fallback Badge */}
                    {result.fallback_used && (
                        <div className="mx-5 mt-4 p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs text-amber-700">
                            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                            <span>⚠️ AI 解析失敗，使用基礎解析器（準確度較低）。<code className="bg-amber-100 px-1 rounded">fallback_used=true</code></span>
                        </div>
                    )}

                    {/* Edge Preview Table */}
                    <div className="p-5">
                        <div className="flex items-center justify-between mb-3">
                            <h4 className="text-sm font-semibold text-slate-700">
                                解析結果 ({result.edges.length} 條邊)
                            </h4>
                            <span className="text-xs text-slate-500">
                                已選擇 {selectedEdges.size} / {result.edges.length}
                            </span>
                        </div>

                        {result.edges.length === 0 ? (
                            <p className="text-sm text-slate-500 text-center py-6">未偵測到有效的血緣邊</p>
                        ) : (
                            <div className="space-y-2 max-h-[300px] overflow-y-auto">
                                {result.edges.map((edge) => (
                                    <div
                                        key={edge.id}
                                        className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${selectedEdges.has(edge.id)
                                            ? 'border-violet-300 bg-violet-50/50'
                                            : 'border-slate-200 bg-slate-50 opacity-60'
                                            }`}
                                    >
                                        {/* Checkbox */}
                                        <button
                                            onClick={() => toggleEdge(edge.id)}
                                            className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selectedEdges.has(edge.id)
                                                ? 'bg-violet-600 border-violet-600'
                                                : 'border-slate-300 hover:border-violet-400'
                                                }`}
                                        >
                                            {selectedEdges.has(edge.id) && (
                                                <Check className="w-3 h-3 text-white" />
                                            )}
                                        </button>

                                        {/* Edge Info */}
                                        <div className="flex-1 min-w-0">
                                            {editingEdge === edge.id ? (
                                                <div className="space-y-2">
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <input
                                                            className="text-xs px-2 py-1 border rounded"
                                                            placeholder="來源欄位 (Source Column)"
                                                            defaultValue={edge.data?.sourceColumn || '*'}
                                                            onChange={(e) => setEditValues({
                                                                ...editValues,
                                                                [edge.id]: { ...editValues[edge.id], sourceColumn: e.target.value }
                                                            })}
                                                        />
                                                        <input
                                                            className="text-xs px-2 py-1 border rounded"
                                                            placeholder="目標欄位 (Target Column)"
                                                            defaultValue={edge.data?.targetColumn || '*'}
                                                            onChange={(e) => setEditValues({
                                                                ...editValues,
                                                                [edge.id]: { ...editValues[edge.id], targetColumn: e.target.value }
                                                            })}
                                                        />
                                                    </div>
                                                    <input
                                                        className="w-full text-xs px-2 py-1 border rounded"
                                                        placeholder="關係描述 (例如: 業務公式計算)"
                                                        defaultValue={edge.data?.description || ''}
                                                        onChange={(e) => setEditValues({
                                                            ...editValues,
                                                            [edge.id]: { ...editValues[edge.id], description: e.target.value }
                                                        })}
                                                    />
                                                </div>
                                            ) : (
                                                <div className="text-sm">
                                                    <span className="font-medium text-blue-700">{edge.source}</span>
                                                    {edge.data?.sourceColumn && (
                                                        <span className="text-slate-400">.{edge.data.sourceColumn}</span>
                                                    )}
                                                    <span className="text-slate-400 mx-2">→</span>
                                                    <span className="font-medium text-green-700">{edge.target}</span>
                                                    {edge.data?.targetColumn && (
                                                        <span className="text-slate-400">.{edge.data.targetColumn}</span>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Actions */}
                                        <div className="flex items-center gap-1 flex-shrink-0">
                                            <button
                                                onClick={() => setEditingEdge(editingEdge === edge.id ? null : edge.id)}
                                                className="p-1.5 hover:bg-slate-200 rounded transition-colors"
                                                title="編輯"
                                            >
                                                <Pencil className="w-3.5 h-3.5 text-slate-500" />
                                            </button>
                                            <button
                                                onClick={() => discardEdge(edge.id)}
                                                className="p-1.5 hover:bg-red-100 rounded transition-colors"
                                                title="捨棄"
                                            >
                                                <X className="w-3.5 h-3.5 text-red-500" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Adopt Button */}
                        {result.edges.length > 0 && (
                            <button
                                onClick={handleAdopt}
                                disabled={saving || selectedEdges.size === 0}
                                className={`mt-4 flex items-center justify-center gap-2 w-full py-2.5 rounded-lg text-white font-medium text-sm transition-all
                                    ${saving || selectedEdges.size === 0
                                        ? 'bg-slate-400 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:shadow-lg'
                                    }`}
                            >
                                {saving ? (
                                    <><Loader2 className="w-4 h-4 animate-spin" /> 儲存中...</>
                                ) : (
                                    <><Plus className="w-4 h-4" /> 採用選中的 {selectedEdges.size} 條邊</>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
