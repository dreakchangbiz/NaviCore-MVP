'use client';

import { Database, Settings, Power, Trash2, Loader2, Activity, ShieldCheck, RotateCw } from 'lucide-react';

interface DataSource {
    id: string;
    name: string;
    type: string;
    environment: 'PROD' | 'UAT' | 'DEV';
    status: 'UNKNOWN' | 'DRAFT' | 'CONNECTED' | 'FAILED' | 'UNHEALTHY' | 'DELETED' | 'DISABLED';
    update_frequency?: string;
    last_check_at?: string | null;
    last_success_at?: string | null;
    fail_count?: number;
}

interface DataSourceCardProps {
    source: DataSource;
    onEdit: () => void;
    onDelete: () => void;
    onToggle: () => void;
    onTest: () => void;
    onHeartbeat: () => void;
    onSync: (mode: 'incremental' | 'full') => void;
    isDeleting: boolean;
    isConfirmingDelete: boolean;
    actionLoading?: 'test' | 'heartbeat' | 'sync_incremental' | 'sync_full' | null;
    actionMessage?: string | null;
    actionMessageType?: 'success' | 'error';
    actionUpdatedAt?: string | null;
}

export default function DataSourceCard({
    source,
    onEdit,
    onDelete,
    onToggle,
    onTest,
    onHeartbeat,
    onSync,
    isDeleting,
    isConfirmingDelete,
    actionLoading,
    actionMessage,
    actionMessageType = 'success',
    actionUpdatedAt,
}: DataSourceCardProps) {
    const statusColors: Record<string, string> = {
        CONNECTED: 'bg-green-100 text-green-700',
        FAILED: 'bg-red-100 text-red-700',
        UNHEALTHY: 'bg-amber-100 text-amber-700',
        DRAFT: 'bg-blue-100 text-blue-700',
        UNKNOWN: 'bg-slate-100 text-slate-700',
        DISABLED: 'bg-gray-200 text-gray-500',
        DELETED: 'bg-zinc-200 text-zinc-600',
    };

    const envColors: Record<string, string> = {
        PROD: 'border-red-500 text-red-600',
        UAT: 'border-amber-500 text-amber-600',
        DEV: 'border-green-500 text-green-600',
    };

    const isDisabled = source.status === 'DISABLED' || source.status === 'DELETED';
    const cardStyle = isDisabled
        ? 'bg-slate-50 border-slate-200 opacity-60 grayscale'
        : 'bg-white border-slate-200 hover:shadow-md';

    const isBusy = Boolean(actionLoading) || isDeleting;

    const actionUpdatedLabel = actionUpdatedAt
        ? new Date(actionUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : null;

    return (
        <div
            onClick={onEdit}
            className={`group relative cursor-pointer overflow-hidden rounded-xl border p-5 shadow-sm transition-all ${cardStyle}`}
        >
            <div
                className={`absolute left-0 top-0 h-full w-1 ${
                    envColors[source.environment]
                        ? envColors[source.environment].replace('text', 'bg').replace('border', 'bg')
                        : 'bg-slate-300'
                }`}
            />

            <div className="mb-4 flex items-start justify-between pl-3">
                <div
                    className={`rounded-lg p-3 transition-colors ${
                        isDisabled ? 'bg-gray-100 text-gray-400' : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
                    }`}
                >
                    <Database className="h-6 w-6" />
                </div>
                <div className={`rounded px-2 py-1 text-xs font-bold ${statusColors[source.status] || statusColors.UNKNOWN}`}>{source.status}</div>
            </div>

            <div className="pl-3">
                <h3 className="mb-1 truncate font-bold text-slate-800">{source.name}</h3>
                <div className="mb-4 flex items-center gap-2 text-xs text-slate-500">
                    <span className="rounded bg-slate-100 px-1 py-0.5 font-mono">{source.type}</span>
                    <span>•</span>
                    <span className={`rounded border px-1 py-0.5 font-medium ${envColors[source.environment] || 'border-slate-300 text-slate-500'}`}>
                        {source.environment}
                    </span>
                    {source.update_frequency && (
                        <>
                            <span>•</span>
                            <span className="rounded bg-blue-50 px-1 py-0.5 font-medium text-blue-600">{source.update_frequency}</span>
                        </>
                    )}
                </div>

                {actionMessage && (
                    <div
                        className={`mb-3 rounded-md border px-2 py-1 text-[11px] ${
                            actionMessageType === 'error'
                                ? 'border-red-200 bg-red-50 text-red-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                    >
                        <div>{actionMessage}</div>
                        {actionUpdatedLabel && <div className="mt-0.5 text-[10px] opacity-75">Updated {actionUpdatedLabel}</div>}
                    </div>
                )}

                <div className="mb-3 rounded-md border border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-600">
                    <div className="flex items-center justify-between">
                        <span>Fail count</span>
                        <b>{source.fail_count ?? 0}</b>
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                        <span>Last check</span>
                        <span>{source.last_check_at ? new Date(source.last_check_at).toLocaleString() : '-'}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                        <span>Last success</span>
                        <span>{source.last_success_at ? new Date(source.last_success_at).toLocaleString() : '-'}</span>
                    </div>
                </div>

                <div className="mb-3 grid grid-cols-2 gap-2">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onTest();
                        }}
                        disabled={isBusy || source.status === 'DELETED'}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        title="Run test connection"
                    >
                        {actionLoading === 'test' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Activity className="h-3 w-3" />}
                        Test
                    </button>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onHeartbeat();
                        }}
                        disabled={isBusy || source.status === 'DELETED'}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        title="Run heartbeat check"
                    >
                        {actionLoading === 'heartbeat' ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
                        Heartbeat
                    </button>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onSync('incremental');
                        }}
                        disabled={isBusy || source.status === 'DELETED'}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        title="Run incremental sync"
                    >
                        {actionLoading === 'sync_incremental' ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCw className="h-3 w-3" />}
                        Sync Δ
                    </button>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onSync('full');
                        }}
                        disabled={isBusy || source.status === 'DELETED'}
                        className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        title="Run full sync"
                    >
                        {actionLoading === 'sync_full' ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCw className="h-3 w-3" />}
                        Sync Full
                    </button>
                </div>

                <div className="mt-4 flex items-center justify-between border-t pt-3">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <Settings className="h-3 w-3" />
                        Configured
                    </div>

                    <div className="flex gap-2 text-xs">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onToggle();
                            }}
                            disabled={source.status === 'DELETED' || isBusy}
                            className={`rounded-md p-1.5 transition-colors disabled:opacity-50 ${
                                source.status === 'DISABLED'
                                    ? 'bg-green-50 text-green-600 hover:bg-green-100'
                                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                            }`}
                            title={source.status === 'DISABLED' ? 'Enable' : 'Disable'}
                        >
                            <Power className="h-4 w-4" />
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete();
                            }}
                            disabled={isDeleting || source.status === 'DELETED' || Boolean(actionLoading)}
                            className={`rounded-md p-1.5 transition-colors disabled:opacity-50 ${
                                isConfirmingDelete
                                    ? 'bg-red-600 text-white hover:bg-red-700'
                                    : 'bg-red-50 text-red-500 hover:bg-red-100'
                            }`}
                            title={isConfirmingDelete ? 'Click again to Confirm' : 'Delete'}
                        >
                            {isDeleting ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : isConfirmingDelete ? (
                                <span className="px-1 text-[10px] font-bold">CONFIRM</span>
                            ) : (
                                <Trash2 className="h-4 w-4" />
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
