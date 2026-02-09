'use client';

import { useState, useMemo } from 'react';
import { AIAnalysisResult } from './MetadataTable';
import { Check, X, Loader2, ArrowRight } from 'lucide-react';

interface BatchVerifyModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (selectedColumns: string[]) => void;
    tableName: string;
    pendingItems: Map<string, AIAnalysisResult>;
}

export default function BatchVerifyModal({
    isOpen,
    onClose,
    onSave,
    tableName,
    pendingItems
}: BatchVerifyModalProps) {
    const itemsArray = useMemo(() => Array.from(pendingItems.entries()), [pendingItems]);
    const [selected, setSelected] = useState<Set<string>>(new Set(itemsArray.map(([col]) => col)));
    const [saving, setSaving] = useState(false);

    if (!isOpen) return null;

    const toggleSelect = (colName: string) => {
        const newSelected = new Set(selected);
        if (newSelected.has(colName)) {
            newSelected.delete(colName);
        } else {
            newSelected.add(colName);
        }
        setSelected(newSelected);
    };

    const toggleSelectAll = () => {
        if (selected.size === itemsArray.length) {
            setSelected(new Set());
        } else {
            setSelected(new Set(itemsArray.map(([col]) => col)));
        }
    };

    const handleSave = async () => {
        setSaving(true);
        await onSave(Array.from(selected));
        setSaving(false);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in duration-200">

                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 rounded-t-xl">
                    <div>
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            ✨ 批量審核 AI 建議 (Spreadsheet View)
                            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-mono">
                                {tableName}
                            </span>
                        </h2>
                        <p className="text-slate-500 text-sm mt-1">
                            請勾選您要確認的欄位分析結果 ({selected.size}/{itemsArray.length})
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                        <X className="w-5 h-5 text-slate-500" />
                    </button>
                </div>

                {/* Content - Spreadsheet Table */}
                <div className="flex-1 overflow-auto bg-slate-50">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-100 sticky top-0 z-10 shadow-sm">
                            <tr>
                                <th className="p-4 border-b border-slate-200 w-[50px]">
                                    <input
                                        type="checkbox"
                                        checked={selected.size === itemsArray.length && itemsArray.length > 0}
                                        onChange={toggleSelectAll}
                                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                    />
                                </th>
                                <th className="p-4 border-b border-slate-200 font-semibold text-slate-600 text-sm">原始欄位</th>
                                <th className="p-4 border-b border-slate-200 font-semibold text-slate-600 text-sm w-4"></th>
                                <th className="p-4 border-b border-slate-200 font-semibold text-slate-600 text-sm">業務名稱 (AI)</th>
                                <th className="p-4 border-b border-slate-200 font-semibold text-slate-600 text-sm">描述 (AI)</th>
                                <th className="p-4 border-b border-slate-200 font-semibold text-slate-600 text-sm w-[200px]">標籤</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                            {itemsArray.map(([colName, result]) => {
                                const isSelected = selected.has(colName);
                                return (
                                    <tr
                                        key={colName}
                                        onClick={() => toggleSelect(colName)}
                                        className={`
                                            group transition-colors hover:bg-slate-50 cursor-pointer
                                            ${isSelected ? 'bg-blue-50/30' : 'opacity-80'}
                                        `}
                                    >
                                        <td className="p-4 text-center">
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => { }} // Handled by row click
                                                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                            />
                                        </td>
                                        <td className="p-4 font-mono text-slate-500 text-sm">{colName}</td>
                                        <td className="p-4 text-slate-300"><ArrowRight className="w-4 h-4" /></td>
                                        <td className="p-4">
                                            <span className={`font-bold text-sm ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>
                                                {result.businessName}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <span className="text-sm text-slate-600 line-clamp-2" title={result.description}>
                                                {result.description}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex flex-wrap gap-1">
                                                {result.tags.map((tag, idx) => (
                                                    <span key={idx} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100 whitespace-nowrap">
                                                        {tag}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-slate-100 bg-white rounded-b-xl flex justify-between items-center">
                    <div className="text-sm text-slate-500">
                        已選擇 <strong className="text-slate-900">{selected.size}</strong> 個項目
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm font-medium transition-colors"
                            disabled={saving}
                        >
                            取消
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving || selected.size === 0}
                            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium shadow-md transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {saving ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    儲存中...
                                </>
                            ) : (
                                <>
                                    <Check className="w-4 h-4" />
                                    確認並儲存
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
