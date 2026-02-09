'use client';

import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import MetadataTable, { AIAnalysisResult, AnalysisState } from '@/components/MetadataTable';
import EditModal from '@/components/EditModal';
import BatchVerifyModal from '@/components/BatchVerifyModal';
import Toast from '@/components/Toast';
import OmniSearch from '@/components/OmniSearch';
import GovernanceStats from '@/components/GovernanceStats';
import { ColumnMetadata } from '@/app/api/metadata/ingest/route';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ApiResponse {
    success: boolean;
    data?: ColumnMetadata[];
    count?: number;
    database?: string;
    error?: string;
    message?: string;
}

interface AnalyzeResponse {
    success: boolean;
    analysis?: AIAnalysisResult;
    error?: string;
    message?: string;
    hint?: string;
}

interface VerifyResponse {
    success: boolean;
    message?: string;
    error?: string;
    details?: string;
}

interface EditModalState {
    isOpen: boolean;
    tableName: string;
    columnName: string;
    data: AIAnalysisResult;
}

interface ToastState {
    isVisible: boolean;
    message: string;
    type: 'success' | 'error';
}

export default function Home() {
    const [metadata, setMetadata] = useState<ColumnMetadata[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeMenuItem, setActiveMenuItem] = useState('catalog');
    const [analysisStates, setAnalysisStates] = useState<Map<string, AnalysisState>>(new Map());
    const [editModal, setEditModal] = useState<EditModalState>({
        isOpen: false,
        tableName: '',
        columnName: '',
        data: { businessName: '', description: '', tags: [] },
    });
    const [batchVerifyModal, setBatchVerifyModal] = useState<{
        isOpen: boolean;
        tableName: string;
    }>({ isOpen: false, tableName: '' });

    const [toast, setToast] = useState<ToastState>({
        isVisible: false,
        message: '',
        type: 'success',
    });
    const [needsMigration, setNeedsMigration] = useState(false);

    const fetchMetadata = async () => {
        setLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/metadata/ingest');
            const result: ApiResponse = await response.json();

            if (result.success && result.data) {
                setMetadata(result.data);
            } else {
                setError(result.message || '元數據載入失敗');
            }
        } catch (err) {
            console.error('Failed to fetch metadata:', err);
            setError('網路連線失敗，請檢查您的網路連線或稍後重試');
        } finally {
            setLoading(false);
        }
    };

    // Run migration on first load
    useEffect(() => {
        const runMigration = async () => {
            try {
                const response = await fetch('/api/migrate');
                const result = await response.json();
                if (result.success) {
                    console.log('✅ metadata_assets 表已建立');
                }
            } catch (error) {
                console.error('Migration failed:', error);
                setNeedsMigration(true);
            }
        };

        runMigration();
        fetchMetadata();
    }, []);

    const handleAnalyzeTable = async (tableName: string) => {
        // 1. Mark all columns of this table as analyzing
        const tableColumns = metadata.filter(m => m.TABLE_NAME === tableName);

        setAnalysisStates((prev) => {
            const newMap = new Map(prev);
            tableColumns.forEach(col => {
                newMap.set(`${tableName}.${col.COLUMN_NAME}`, { status: 'analyzing' });
            });
            return newMap;
        });

        try {
            const source = tableColumns.length > 0 ? tableColumns[0].source : undefined;
            const columns = tableColumns.map(c => ({ name: c.COLUMN_NAME, type: c.DATA_TYPE }));

            // Context: Get all unique table names to help AI understand relationships
            const allTableNames = Array.from(new Set(metadata.map(m => m.TABLE_NAME)));

            const response = await fetch('/api/analyze-table', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tableName,
                    source,
                    columns,
                    allTableNames
                })
            });
            const result = await response.json();

            if (result.success && result.results) {
                setAnalysisStates((prev) => {
                    const newMap = new Map(prev);
                    Object.entries(result.results).forEach(([colName, analysis]: [string, any]) => {
                        newMap.set(`${tableName}.${colName}`, {
                            status: 'completed',
                            result: analysis
                        });
                    });
                    return newMap;
                });
                showToast(`✅ 資料表 ${tableName} 分析完成`, 'success');
            } else {
                showToast('部分分析失敗，請查看日誌', 'error');
            }

        } catch (e) {
            console.error(e);
            showToast('批量分析失敗', 'error');
            // Revert states to idle/error? For now leave as analyzing or set to error
        }
    };

    const handleBatchReview = (tableName: string) => {
        setBatchVerifyModal({ isOpen: true, tableName });
    };

    const handleBatchSave = async (selectedColumns: string[]) => {
        const tableName = batchVerifyModal.tableName;
        const pendingItems: any[] = [];

        // Collect data for selected columns
        selectedColumns.forEach(colName => {
            const key = `${tableName}.${colName}`;
            const state = analysisStates.get(key);
            if (state?.result) {
                pendingItems.push({
                    tableName,
                    columnName: colName,
                    businessName: state.result.businessName,
                    description: state.result.description,
                    tags: state.result.tags,
                    status: 'VERIFIED'
                });
            }
        });

        try {
            const response = await fetch('/api/metadata/batch-verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: pendingItems })
            });
            const result = await response.json();

            if (result.success) {
                showToast(`✅ 成功批量儲存 ${result.count} 個欄位`, 'success');

                // Update Local State
                setMetadata(prev => prev.map(item => {
                    if (item.TABLE_NAME === tableName && selectedColumns.includes(item.COLUMN_NAME)) {
                        const aiData = analysisStates.get(`${tableName}.${item.COLUMN_NAME}`)?.result;
                        if (aiData) {
                            return {
                                ...item,
                                business_name: aiData.businessName,
                                description: aiData.description,
                                tags: aiData.tags,
                                status: 'VERIFIED'
                            };
                        }
                    }
                    return item;
                }));

                // Clear Analysis States for saved items
                setAnalysisStates(prev => {
                    const newMap = new Map(prev);
                    selectedColumns.forEach(col => newMap.delete(`${tableName}.${col}`));
                    return newMap;
                });
            } else {
                showToast(result.message || '批量儲存失敗', 'error');
            }
        } catch (e) {
            console.error(e);
            showToast('批量儲存發生錯誤', 'error');
        }
    };

    // Existing handleAnalyze...
    const handleAnalyze = async (tableName: string, columnName: string, dataType: string, source?: string) => {
        const key = `${tableName}.${columnName}`;

        // Set analyzing state
        setAnalysisStates((prev) => {
            const newMap = new Map(prev);
            newMap.set(key, { status: 'analyzing' });
            return newMap;
        });

        try {
            const response = await fetch('/api/analyze-column', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    tableName,
                    columnName,
                    dataType,
                    source,
                }),
            });

            const result: AnalyzeResponse = await response.json();

            if (result.success && result.analysis) {
                // Set completed state
                setAnalysisStates((prev) => {
                    const newMap = new Map(prev);
                    newMap.set(key, {
                        status: 'completed',
                        result: result.analysis,
                    });
                    return newMap;
                });
            } else {
                // Set error state
                setAnalysisStates((prev) => {
                    const newMap = new Map(prev);
                    newMap.set(key, {
                        status: 'error',
                        error: result.message || result.hint || 'AI 分析失敗',
                    });
                    return newMap;
                });

                // Show hint toast if API key not configured
                if (result.hint) {
                    showToast(result.hint, 'error');
                }
            }
        } catch (error) {
            console.error('Analysis failed:', error);

            setAnalysisStates((prev) => {
                const newMap = new Map(prev);
                newMap.set(key, {
                    status: 'error',
                    error: '網路錯誤，請重試',
                });
                return newMap;
            });
        }
    };

    const handleVerify = async (
        tableName: string,
        columnName: string,
        result: AIAnalysisResult,
        status: 'VERIFIED' | 'EDITED'
    ) => {
        try {
            const response = await fetch('/api/metadata/verify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    tableName,
                    columnName,
                    businessName: result.businessName,
                    description: result.description,
                    tags: result.tags,
                    status,
                }),
            });

            const verifyResult: VerifyResponse = await response.json();

            if (verifyResult.success) {
                showToast('✅ 標籤已確認並儲存', 'success');

                // Remove from analysis states (or mark as verified)
                const key = `${tableName}.${columnName}`;
                setAnalysisStates((prev) => {
                    const newMap = new Map(prev);
                    newMap.delete(key);
                    return newMap;
                });

                // Update local metadata state so the UI reflects changes immediately
                setMetadata((prev) =>
                    prev.map((item) => {
                        if (item.TABLE_NAME === tableName && item.COLUMN_NAME === columnName) {
                            return {
                                ...item,
                                business_name: result.businessName,
                                description: result.description,
                                tags: result.tags,
                                status: status
                            };
                        }
                        return item;
                    })
                );
            } else {
                const msg = verifyResult.details ? `${verifyResult.message}: ${verifyResult.details}` : verifyResult.message || '儲存失敗，請重試';
                showToast(msg, 'error');
            }
        } catch (error) {
            console.error('Verify failed:', error);
            showToast('❌ 儲存失敗，請重試', 'error');
        }
    };

    const handleEdit = (tableName: string, columnName: string, result: AIAnalysisResult) => {
        setEditModal({
            isOpen: true,
            tableName,
            columnName,
            data: result,
        });
    };

    const handleEditSave = (updatedResult: AIAnalysisResult) => {
        // Verify with EDITED status
        handleVerify(editModal.tableName, editModal.columnName, updatedResult, 'EDITED');
    };

    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({
            isVisible: true,
            message,
            type,
        });
    };

    const closeToast = () => {
        setToast((prev) => ({ ...prev, isVisible: false }));
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            {/* Sidebar */}
            <Sidebar activeItem={activeMenuItem} onItemClick={setActiveMenuItem} />

            {/* Main Content */}
            <div className="ml-64 p-8">
                {/* Header */}
                <header className="mb-8 flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 mb-1">
                            🚀 Mission Control
                        </h1>
                        <p className="text-slate-500">
                            Data Governance Platform / Master Dashboard
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={fetchMetadata}
                            disabled={loading}
                            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </button>
                    </div>
                </header>

                {/* Master Dashboard Stats */}
                <GovernanceStats
                    totalAssets={metadata.length}
                    governedCount={Array.from(analysisStates.values()).filter(s => s.status === 'completed').length}
                    avgHealthScore={85} // Mock for MVP
                    gateDistribution={{ g0: 5, g1: 3, g2: 2, g3: 1, g4: metadata.length }} // Mock
                />

                {/* OmniSearch */}
                <div className="mb-8">
                    <OmniSearch />
                </div>

                {/* Header */}
                <header className="mb-8">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-3xl font-bold text-slate-900 mb-2">
                                📊 數據資產目錄
                            </h1>
                            <p className="text-slate-600">
                                掃描並管理資料庫的元數據信息，使用 AI 智能分析欄位語意
                            </p>
                        </div>
                        <button
                            onClick={fetchMetadata}
                            disabled={loading}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            重新整理
                        </button>
                    </div>
                </header>

                {/* Migration Warning */}
                {needsMigration && (
                    <div className="mb-6 bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <h3 className="font-semibold text-amber-900 mb-1">需要資料庫遷移</h3>
                            <p className="text-amber-700 text-sm">
                                請訪問 <code className="bg-amber-100 px-1 rounded">/api/migrate</code> 以建立
                                metadata_assets 資料表
                            </p>
                        </div>
                    </div>
                )}

                {/* Error Alert */}
                {error && (
                    <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <h3 className="font-semibold text-red-900 mb-1">錯誤</h3>
                            <p className="text-red-700 text-sm">{error}</p>
                            <button
                                onClick={fetchMetadata}
                                className="mt-3 text-sm text-red-600 hover:text-red-800 font-medium underline"
                            >
                                重試
                            </button>
                        </div>
                    </div>
                )}

                {/* Metadata Table */}
                <div className="bg-white rounded-xl shadow-lg p-6">
                    <MetadataTable
                        data={metadata}
                        loading={loading}
                        onAnalyze={handleAnalyze}
                        onAnalyzeTable={handleAnalyzeTable}
                        onBatchReview={handleBatchReview}
                        onVerify={handleVerify}
                        onEdit={handleEdit}
                        analysisStates={analysisStates}
                    />
                </div>

                {/* Info Cards */}
                {!loading && !error && metadata.length > 0 && (
                    <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-white rounded-lg p-4 shadow border border-slate-200">
                            <div className="text-sm text-slate-600 mb-1">總欄位數</div>
                            <div className="text-2xl font-bold text-slate-900">{metadata.length}</div>
                        </div>
                        <div className="bg-white rounded-lg p-4 shadow border border-slate-200">
                            <div className="text-sm text-slate-600 mb-1">資料表數量</div>
                            <div className="text-2xl font-bold text-slate-900">
                                {new Set(metadata.map((m) => m.TABLE_NAME)).size}
                            </div>
                        </div>
                        <div className="bg-white rounded-lg p-4 shadow border border-slate-200">
                            <div className="text-sm text-slate-600 mb-1">已分析欄位</div>
                            <div className="text-2xl font-bold text-slate-900">
                                {Array.from(analysisStates.values()).filter((s) => s.status === 'completed')
                                    .length}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Edit Modal */}
            <EditModal
                isOpen={editModal.isOpen}
                onClose={() => setEditModal((prev) => ({ ...prev, isOpen: false }))}
                onSave={handleEditSave}
                initialData={editModal.data}
                tableName={editModal.tableName}
                columnName={editModal.columnName}
            />

            {/* Batch Verify Modal */}
            <BatchVerifyModal
                isOpen={batchVerifyModal.isOpen}
                onClose={() => setBatchVerifyModal({ isOpen: false, tableName: '' })}
                onSave={handleBatchSave}
                tableName={batchVerifyModal.tableName}
                pendingItems={new Map(
                    Array.from(analysisStates.entries())
                        .filter(([key, state]) => key.startsWith(`${batchVerifyModal.tableName}.`) && state.status === 'completed' && state.result)
                        .map(([key, state]) => [key.split('.')[1], state.result!])
                )}
            />

            {/* Toast Notification */}
            <Toast
                message={toast.message}
                type={toast.type}
                isVisible={toast.isVisible}
                onClose={closeToast}
            />
        </div>
    );
}
