'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import { Plus, RefreshCw, Layers, AlertTriangle, X } from 'lucide-react';
import DataSourceCard from '@/components/datasource/DataSourceCard';
import DataSourceDrawer from '@/components/datasource/DataSourceDrawer';

interface DataSource {
    id: string;
    name: string;
    type: string;
    environment: 'PROD' | 'UAT' | 'DEV';
    security_level: 'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_CONFIDENTIAL' | 'L4_RESTRICTED';
    status: 'UNKNOWN' | 'DRAFT' | 'CONNECTED' | 'FAILED' | 'UNHEALTHY' | 'DELETED' | 'DISABLED';
    config: Record<string, unknown> | string;
    update_frequency?: string;
    last_check_at?: string | null;
    last_success_at?: string | null;
    fail_count?: number;
}

interface SourceDependency {
    type: string;
    id: string;
}

interface LifecycleLog {
    id: number;
    check_type: 'test' | 'health_check' | 'sync';
    status: string;
    error_code: string | null;
    latency_ms: number | null;
    message: string | null;
    created_at: string;
}

type SourceAction = 'test' | 'heartbeat' | 'sync_incremental' | 'sync_full';
type SourceActionResultType = 'success' | 'error';

interface SourceActionState {
    loading: SourceAction | null;
    message: string | null;
    type: SourceActionResultType;
    updatedAt: string | null;
}

interface ApiResult {
    success?: boolean;
    message?: string;
    error?: string;
    errorCode?: string;
    dependencies?: SourceDependency[];
    result?: {
        status?: string;
        errorCode?: string;
        latencyMs?: number;
    };
    data?: {
        status?: string;
        rowsProcessed?: number;
        durationMs?: number;
    };
    lifecycleStatus?: DataSource['status'];
}

export default function DataSourcesPage() {
    const [sources, setSources] = useState<DataSource[]>([]);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [selectedSource, setSelectedSource] = useState<DataSource | null>(null);
    const [refreshTrigger, setRefreshTrigger] = useState(0);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [blockedDependencies, setBlockedDependencies] = useState<SourceDependency[] | null>(null);
    const [actionStateById, setActionStateById] = useState<Record<string, SourceActionState>>({});
    const [lifecycleLogs, setLifecycleLogs] = useState<LifecycleLog[]>([]);
    const [logsLoading, setLogsLoading] = useState(false);

    useEffect(() => {
        fetch('/api/datasources')
            .then((res) => res.json())
            .then((res) => {
                if (res.success) {
                    setSources(res.data);
                } else {
                    setErrorMessage(res.message || 'Failed to fetch data sources');
                }
            })
            .catch((error) => {
                setErrorMessage(error instanceof Error ? error.message : 'Failed to fetch data sources');
            });
    }, [refreshTrigger]);

    const setActionState = (sourceId: string, next: Partial<SourceActionState>) => {
        setActionStateById((prev) => {
            const current = prev[sourceId] ?? { loading: null, message: null, type: 'success' as SourceActionResultType, updatedAt: null };
            return {
                ...prev,
                [sourceId]: {
                    ...current,
                    ...next,
                },
            };
        });
    };

    const parseResultSafe = async (res: Response): Promise<ApiResult> => {
        try {
            return (await res.json()) as ApiResult;
        } catch {
            return { success: false, message: `Unexpected non-JSON response (${res.status})` };
        }
    };


    useEffect(() => {
        const fetchLogs = async () => {
            if (!isDrawerOpen || !selectedSource?.id) {
                setLifecycleLogs([]);
                return;
            }

            try {
                setLogsLoading(true);
                const res = await fetch(`/api/datasources/${selectedSource.id}/logs?limit=10`, { cache: 'no-store' });
                const result = await parseResultSafe(res);
                if (!res.ok || !result.success || !Array.isArray(result.data)) {
                    setLifecycleLogs([]);
                    return;
                }
                setLifecycleLogs(result.data as unknown as LifecycleLog[]);
            } finally {
                setLogsLoading(false);
            }
        };

        void fetchLogs();
    }, [isDrawerOpen, selectedSource?.id, refreshTrigger]);

    const handleSourceAction = async (source: DataSource, action: SourceAction) => {
        const endpoint =
            action === 'test'
                ? `/api/datasources/${source.id}/test`
                : action === 'heartbeat'
                  ? `/api/datasources/${source.id}/heartbeat`
                  : `/api/datasources/${source.id}/sync?mode=${action === 'sync_full' ? 'full' : 'incremental'}`;

        setActionState(source.id, { loading: action });

        try {
            const res = await fetch(endpoint, { method: 'POST' });
            const result = await parseResultSafe(res);

            if (!res.ok || !result.success) {
                const message = result?.message || result?.error || 'Action failed';
                setActionState(source.id, {
                    loading: null,
                    type: 'error',
                    message: `${action}: failed - ${message}`,
                    updatedAt: new Date().toISOString(),
                });
                return;
            }

            if (result.lifecycleStatus) {
                setSources((prev) => prev.map((item) => (item.id === source.id ? { ...item, status: result.lifecycleStatus } : item)));
            }

            if (action === 'sync_incremental' || action === 'sync_full') {
                const data = result.data;
                const summary = `${action === 'sync_full' ? 'full' : 'incremental'} sync: ${data?.status || 'SUCCESS'}, rows=${data?.rowsProcessed ?? 0}, ${data?.durationMs ?? 0}ms`;
                setActionState(source.id, { loading: null, type: 'success', message: summary, updatedAt: new Date().toISOString() });
            } else {
                const conn = result.result;
                const summary = `${action}: ${conn?.status || 'UNKNOWN'}${conn?.errorCode ? ` (${conn.errorCode})` : ''}${typeof conn?.latencyMs === 'number' ? ` ${conn.latencyMs}ms` : ''}`;
                setActionState(source.id, { loading: null, type: 'success', message: summary, updatedAt: new Date().toISOString() });
            }

            setErrorMessage(null);
            setRefreshTrigger((prev) => prev + 1);
        } catch (e) {
            setActionState(source.id, {
                loading: null,
                type: 'error',
                message: `${action}: failed - ${e instanceof Error ? e.message : 'Unknown error'}`,
                updatedAt: new Date().toISOString(),
            });
        }
    };

    const handleEdit = (source: DataSource) => {
        setSelectedSource(source);
        setIsDrawerOpen(true);
    };

    const handleCreate = () => {
        setSelectedSource(null);
        setIsDrawerOpen(true);
    };

    const handleClose = () => {
        setIsDrawerOpen(false);
        setRefreshTrigger((prev) => prev + 1);
    };

    const handleDelete = async (source: DataSource) => {
        if (confirmDeleteId !== source.id) {
            setConfirmDeleteId(source.id);
            setTimeout(() => setConfirmDeleteId(null), 3000);
            return;
        }

        setConfirmDeleteId(null);
        setDeletingId(source.id);

        try {
            const res = await fetch(`/api/datasources/${source.id}`, { method: 'DELETE' });
            const result = await parseResultSafe(res);
            if (result.success) {
                setRefreshTrigger((prev) => prev + 1);
                setErrorMessage(null);
                return;
            }

            if (res.status === 409 && result.errorCode === 'SOURCE_IN_USE') {
                setBlockedDependencies(result.dependencies || []);
                return;
            }

            setErrorMessage(result.message || 'Delete failed');
        } catch (e) {
            setErrorMessage(e instanceof Error ? e.message : 'Delete failed');
        } finally {
            setDeletingId(null);
        }
    };

    const handleToggle = async (source: DataSource) => {
        const newStatus = source.status === 'DISABLED' ? 'DRAFT' : 'DISABLED';

        try {
            const res = await fetch(`/api/datasources/${source.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: source.id,
                    name: source.name,
                    type: source.type,
                    environment: source.environment,
                    security_level: source.security_level,
                    status: newStatus,
                    config: typeof source.config === 'string' ? JSON.parse(source.config) : source.config,
                }),
            });
            const result = await parseResultSafe(res);
            if (result.success) {
                setRefreshTrigger((prev) => prev + 1);
                setErrorMessage(null);
            } else {
                setErrorMessage(result.message || 'Update failed');
            }
        } catch (e) {
            setErrorMessage(e instanceof Error ? e.message : 'Update failed');
        }
    };

    return (
        <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
            <Sidebar activeItem="datasources" />

            <div className="ml-64 flex-1 p-8">
                <header className="mb-8 flex items-center justify-between">
                    <div>
                        <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-800">
                            <Layers className="h-8 w-8 text-blue-600" />
                            Data Sources
                        </h1>
                        <p className="mt-1 text-slate-500">Lifecycle Management & Connectivity</p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setRefreshTrigger((prev) => prev + 1)}
                            className="p-2 text-slate-500 transition-colors hover:text-blue-600"
                        >
                            <RefreshCw className="h-5 w-5" />
                        </button>
                        <button
                            onClick={handleCreate}
                            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white shadow-sm transition-all hover:bg-blue-700"
                        >
                            <Plus className="h-5 w-5" /> New Data Source
                        </button>
                    </div>
                </header>

                {errorMessage && (
                    <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                        <AlertTriangle className="h-4 w-4" />
                        <span>{errorMessage}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {sources.map((source) => (
                        <DataSourceCard
                            key={source.id}
                            source={source}
                            isDeleting={deletingId === source.id}
                            isConfirmingDelete={confirmDeleteId === source.id}
                            actionLoading={actionStateById[source.id]?.loading || null}
                            actionMessage={actionStateById[source.id]?.message || null}
                            actionMessageType={actionStateById[source.id]?.type || 'success'}
                            actionUpdatedAt={actionStateById[source.id]?.updatedAt || null}
                            onEdit={() => handleEdit(source)}
                            onDelete={() => void handleDelete(source)}
                            onToggle={() => void handleToggle(source)}
                            onTest={() => void handleSourceAction(source, 'test')}
                            onHeartbeat={() => void handleSourceAction(source, 'heartbeat')}
                            onSync={(mode) => void handleSourceAction(source, mode === 'full' ? 'sync_full' : 'sync_incremental')}
                        />
                    ))}

                    <button
                        onClick={handleCreate}
                        className="group flex min-h-[200px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-8 transition-all hover:border-blue-400 hover:bg-blue-50"
                    >
                        <div className="mb-4 rounded-full bg-slate-100 p-4 transition-colors group-hover:bg-blue-100">
                            <Plus className="h-8 w-8 text-slate-400 group-hover:text-blue-500" />
                        </div>
                        <span className="font-medium text-slate-500 group-hover:text-blue-600">Add New Source</span>
                    </button>
                </div>
            </div>

            {isDrawerOpen && (
                <DataSourceDrawer
                    isOpen={isDrawerOpen}
                    onClose={handleClose}
                    initialData={selectedSource}
                    lifecycleLogs={lifecycleLogs}
                    logsLoading={logsLoading}
                />
            )}

            {blockedDependencies && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-slate-800">Source is in use</h3>
                            <button onClick={() => setBlockedDependencies(null)} className="rounded p-1 hover:bg-slate-100">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <p className="mb-3 text-sm text-slate-600">Cannot delete this source because dependencies exist.</p>
                        <ul className="max-h-60 space-y-1 overflow-auto rounded border border-slate-200 p-3 text-sm">
                            {blockedDependencies.map((dependency) => (
                                <li key={`${dependency.type}-${dependency.id}`} className="text-slate-700">
                                    <span className="font-mono text-xs text-slate-500">{dependency.type}</span> · {dependency.id}
                                </li>
                            ))}
                        </ul>
                        <div className="mt-4 text-right">
                            <button
                                onClick={() => setBlockedDependencies(null)}
                                className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                            >
                                OK
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
