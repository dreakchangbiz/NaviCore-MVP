'use client';

import Link from 'next/link';
import { useState, useMemo } from 'react';
import { ColumnMetadata } from '@/app/api/metadata/ingest/route';
import { Loader2, Sparkles, Check, Edit3, AlertCircle, Database, Search, Filter } from 'lucide-react';

export interface AIAnalysisResult {
    businessName: string;
    description: string;
    tags: string[];
    sampleCount?: number;
}

export interface AnalysisState {
    status: 'idle' | 'analyzing' | 'completed' | 'error';
    result?: AIAnalysisResult;
    error?: string;
}

interface MetadataTableProps {
    data: ColumnMetadata[];
    loading?: boolean;
    onAnalyze: (tableName: string, columnName: string, dataType: string, source?: string) => void;
    onVerify: (
        tableName: string,
        columnName: string,
        result: AIAnalysisResult,
        status: 'VERIFIED' | 'EDITED'
    ) => void;
    onEdit: (tableName: string, columnName: string, result: AIAnalysisResult) => void;
    onAnalyzeTable?: (tableName: string) => void;
    onBatchReview?: (tableName: string) => void;
    analysisStates: Map<string, AnalysisState>;
}

export default function MetadataTable({
    data,
    loading,
    onAnalyze,
    onVerify,
    onEdit,

    onAnalyzeTable,
    onBatchReview,
    analysisStates,
}: MetadataTableProps) {
    // Filter States
    // Active Filters (Applied on Search)
    const [activeFilters, setActiveFilters] = useState({
        source: '',
        tableName: '',
        columnName: '',
        comment: '',
        metadata: ''
    });

    // Filter Logic
    const filteredData = useMemo(() => {
        return data.filter(row => {
            const matchTable = row.TABLE_NAME.toLowerCase().includes(activeFilters.tableName.toLowerCase());
            const matchCol = row.COLUMN_NAME.toLowerCase().includes(activeFilters.columnName.toLowerCase());
            const matchComment = (row.COLUMN_COMMENT || '').toLowerCase().includes(activeFilters.comment.toLowerCase());

            const enrichedText = `${row.business_name || ''} ${row.description || ''}`.toLowerCase();
            const matchMetadata = enrichedText.includes(activeFilters.metadata.toLowerCase());

            const matchSource = (row.source || '').toLowerCase().includes(activeFilters.source.toLowerCase());

            return matchTable && matchCol && matchComment && matchMetadata && matchSource;
        });
    }, [data, activeFilters]);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
                    <p className="text-slate-600 text-sm">正在載入元數據...</p>
                </div>
            </div>
        );
    }

    const getAnalysisState = (tableName: string, columnName: string): AnalysisState => {
        const key = `${tableName}.${columnName}`;
        return analysisStates.get(key) || { status: 'idle' };
    };

    const renderAIColumn = (row: ColumnMetadata) => {
        const state = getAnalysisState(row.TABLE_NAME, row.COLUMN_NAME);

        // Idle
        if (state.status === 'idle') {
            return (
                <button
                    onClick={() => onAnalyze(row.TABLE_NAME, row.COLUMN_NAME, row.DATA_TYPE, row.source)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-md hover:shadow-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 text-sm font-medium"
                >
                    <Sparkles className="w-4 h-4" />
                    智能分析
                </button>
            );
        }
        // Analyzing
        if (state.status === 'analyzing') {
            return (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-md">
                    <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
                    <span className="text-sm text-blue-600 font-medium">AI 分析中...</span>
                </div>
            );
        }
        // Error
        if (state.status === 'error') {
            return (
                <div className="space-y-2">
                    <div className="flex items-start gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-md">
                        <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <p className="text-sm text-red-700">{state.error || '分析失敗'}</p>
                            <button
                                onClick={() => onAnalyze(row.TABLE_NAME, row.COLUMN_NAME, row.DATA_TYPE, row.source)}
                                className="text-xs text-red-600 hover:text-red-800 underline mt-1"
                            >
                                重試
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        // Completed
        if (state.status === 'completed' && state.result) {
            return (
                <ResultCard result={state.result} row={row} onVerify={onVerify} onEdit={onEdit} />
            );
        }
        return null;
    };

    return (
        <div className="space-y-4">
            {/* Filter Bar */}
            <FilterPanel onSearch={setActiveFilters} />

            {/* Table */}
            <div className="overflow-x-auto bg-white rounded-lg shadow-md border border-slate-200">
                <table className="w-full">
                    <thead className="bg-gradient-to-r from-slate-800 to-slate-700 text-white sticky top-0 z-10">
                        <tr>
                            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">數據源 (Source)</th>
                            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">資料表 / 欄位</th>
                            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">型別 / Nullable</th>
                            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">註解 (Comment)</th>
                            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider min-w-[280px]">NaviCore Metadata</th>
                            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider min-w-[200px]">AI Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {filteredData.length > 0 ? filteredData.map((row, index) => (
                            <tr key={`${row.TABLE_NAME}-${row.COLUMN_NAME}-${index}`} className="group hover:bg-blue-50 transition-colors">
                                <td className="px-6 py-4">
                                    <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                                        {row.source || 'Local'}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center gap-2">
                                            <Link href={`/assets/${encodeURIComponent(row.TABLE_NAME)}`} className="text-blue-600 font-medium hover:underline flex items-center gap-1">
                                                <Database className="w-3 h-3" /> {row.TABLE_NAME}
                                            </Link>
                                            <button
                                                onClick={() => onAnalyzeTable?.(row.TABLE_NAME)}
                                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 bg-purple-100 hover:bg-purple-200 rounded text-purple-700"
                                                title="AI 批量分析"
                                            >
                                                <Sparkles className="w-3 h-3" />
                                            </button>
                                            {/* Batch Review Button */}
                                            {(() => {
                                                const pendingCount = Array.from(analysisStates.entries()).filter(([key, state]) =>
                                                    key.startsWith(`${row.TABLE_NAME}.`) && state.status === 'completed'
                                                ).length;

                                                if (pendingCount > 0) {
                                                    return (
                                                        <button
                                                            onClick={() => onBatchReview?.(row.TABLE_NAME)}
                                                            className="flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-bold hover:bg-green-200 transition-colors animate-in fade-in zoom-in"
                                                        >
                                                            <Check className="w-3 h-3" />
                                                            審核 ({pendingCount})
                                                        </button>
                                                    );
                                                }
                                                return null;
                                            })()}
                                        </div>
                                        <span className="font-mono text-slate-700 text-sm">{row.COLUMN_NAME}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col gap-1">
                                        <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-600 w-fit">{row.DATA_TYPE}</span>
                                        <span className={`text-[10px] px-2 py-0.5 rounded w-fit ${row.IS_NULLABLE === 'YES' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                                            {row.IS_NULLABLE === 'YES' ? 'NULLABLE' : 'NOT NULL'}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-sm text-slate-600 max-w-xs">{row.COLUMN_COMMENT || '-'}</td>
                                <td className="px-6 py-4">
                                    {(row.business_name || row.description) ? (
                                        <div className="space-y-1">
                                            {row.business_name && <div className="font-bold text-indigo-700">{row.business_name}</div>}
                                            {row.description && <div className="text-sm text-slate-600 leading-snug">{row.description}</div>}
                                        </div>
                                    ) : (
                                        <span className="text-slate-400 italic text-sm">No Metadata</span>
                                    )}
                                </td>
                                <td className="px-6 py-4">{renderAIColumn(row)}</td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={6} className="py-8 text-center text-slate-500">
                                    無符合搜尋條件的資料
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
                <div className="bg-slate-50 px-6 py-3 border-t border-slate-200">
                    <p className="text-sm text-slate-600">共 <span className="font-semibold text-slate-900">{filteredData.length}</span> 個欄位 (總數: {data.length})</p>
                </div>
            </div>
        </div>
    );
}

// Subcomponents
interface FilterPanelProps {
    onSearch: (filters: any) => void;
}

function FilterPanel({ onSearch }: FilterPanelProps) {
    const [filters, setFilters] = useState({
        source: '',
        tableName: '',
        columnName: '',
        comment: '',
        metadata: ''
    });

    const handleSearch = () => {
        onSearch(filters);
    };

    const handleClear = () => {
        const empty = { source: '', tableName: '', columnName: '', comment: '', metadata: '' };
        setFilters(empty);
        onSearch(empty);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    };

    return (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-6 gap-4" onKeyDown={handleKeyDown}>
            <FilterInput
                placeholder="來源名稱..."
                label="數據源"
                value={filters.source}
                onChange={(v: string) => setFilters(prev => ({ ...prev, source: v }))}
                icon={Database}
            />
            <FilterInput
                placeholder="此欄位名稱..."
                label="資料表名稱"
                value={filters.tableName}
                onChange={(v: string) => setFilters(prev => ({ ...prev, tableName: v }))}
            />
            <FilterInput
                placeholder="搜尋欄位..."
                label="欄位名稱"
                value={filters.columnName}
                onChange={(v: string) => setFilters(prev => ({ ...prev, columnName: v }))}
            />
            <FilterInput
                placeholder="搜尋註解..."
                label="欄位註解"
                value={filters.comment}
                onChange={(v: string) => setFilters(prev => ({ ...prev, comment: v }))}
            />
            <FilterInput
                placeholder="搜尋元數據 (名稱/描述)..."
                label="Metadata 數據"
                value={filters.metadata}
                onChange={(v: string) => setFilters(prev => ({ ...prev, metadata: v }))}
                icon={Database}
            />

            {/* Search Actions */}
            <div className="flex items-end gap-2">
                <button
                    onClick={handleSearch}
                    className="flex-1 bg-blue-600 text-white py-2 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-1"
                >
                    <Search className="w-4 h-4" /> 查詢
                </button>
                <button
                    onClick={handleClear}
                    className="px-3 py-2 bg-slate-100 text-slate-600 rounded-md text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                    清除
                </button>
            </div>
        </div>
    );
}

function FilterInput({ label, value, onChange, placeholder, icon: Icon = Search }: any) {
    return (
        <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500">{label}</label>
            <div className="relative">
                <Icon className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                    type="text"
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
            </div>
        </div>
    );
}

function ResultCard({ result, row, onVerify, onEdit }: any) {
    return (
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-3 space-y-2 shadow-sm min-w-[240px]">
            <div className="font-bold text-blue-900 text-sm">{result.businessName}</div>
            <div className="text-xs text-blue-700 leading-relaxed">{result.description}</div>
            <div className="flex flex-wrap gap-1">
                {result.tags.map((tag: string, idx: number) => (
                    <span key={idx} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-800 border border-blue-200">{tag}</span>
                ))}
            </div>
            <div className="flex gap-2 mt-2 pt-2 border-t border-blue-200/50">
                <button
                    onClick={() => onVerify(row.TABLE_NAME, row.COLUMN_NAME, result, 'VERIFIED')}
                    className="flex items-center gap-1 px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700 text-xs"
                >
                    <Check className="w-3 h-3" /> 確認
                </button>
                <button
                    onClick={() => onEdit(row.TABLE_NAME, row.COLUMN_NAME, result)}
                    className="flex items-center gap-1 px-2 py-1 bg-slate-600 text-white rounded hover:bg-slate-700 text-xs"
                >
                    <Edit3 className="w-3 h-3" /> 修改
                </button>
            </div>
        </div>
    );
}
