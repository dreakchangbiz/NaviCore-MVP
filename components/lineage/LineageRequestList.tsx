'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';

export interface LineageRequest {
    id: number;
    title: string;
    description: string | null;
    status: string;
    requested_by: string | null;
    created_at: string;
    updated_at: string;
}

interface LineageRequestListProps {
    selectedRequestId?: number;
    onSelect: (request: LineageRequest) => void;
    refreshSignal?: number;
}

const STATUS_ORDER = ['OPEN', 'IN_PROGRESS', 'PENDING_ACCEPTANCE', 'ACCEPTED', 'REJECTED'];

export default function LineageRequestList({ selectedRequestId, onSelect, refreshSignal = 0 }: LineageRequestListProps) {
    const [requests, setRequests] = useState<LineageRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchRequests = async () => {
            try {
                setLoading(true);
                setError(null);
                const res = await fetch('/api/lineage/requests', { cache: 'no-store' });
                const json = await res.json();

                if (!res.ok || !json.success) {
                    throw new Error(json.error || json.message || 'Failed to fetch requests');
                }

                setRequests(json.data || []);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to fetch requests');
            } finally {
                setLoading(false);
            }
        };

        void fetchRequests();
    }, [refreshSignal]);

    const sortedRequests = useMemo(
        () =>
            [...requests].sort((a, b) => {
                const statusDelta = STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
                if (statusDelta !== 0) {
                    return statusDelta;
                }
                return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
            }),
        [requests]
    );

    if (loading) {
        return (
            <div className="flex h-full items-center justify-center gap-2 text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading requests...
            </div>
        );
    }

    if (error) {
        return (
            <div className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    <span>{error}</span>
                </div>
            </div>
        );
    }

    if (sortedRequests.length === 0) {
        return (
            <div className="m-4 rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No lineage requests found.
            </div>
        );
    }

    return (
        <div className="overflow-y-auto">
            <div className="grid gap-2 p-3">
                {sortedRequests.map((request) => {
                    const isActive = selectedRequestId === request.id;
                    return (
                        <button
                            key={request.id}
                            type="button"
                            onClick={() => onSelect(request)}
                            className={`w-full rounded-lg border p-3 text-left transition-colors ${
                                isActive
                                    ? 'border-blue-500 bg-blue-50'
                                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <p className="line-clamp-1 text-sm font-semibold text-slate-800">{request.title}</p>
                                <StatusBadge status={request.status} />
                            </div>
                            <p className="line-clamp-2 text-xs text-slate-600">{request.description || 'No description'}</p>
                            <p className="mt-2 text-[11px] text-slate-400">
                                #{request.id} · {request.requested_by || 'Unknown'} ·{' '}
                                {new Date(request.updated_at).toLocaleString()}
                            </p>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function StatusBadge({ status }: { status: string }) {
    const normalized = status === 'PENDING_ACCEPTANCE' ? 'SUBMITTED' : status;

    const className =
        normalized === 'OPEN'
            ? 'bg-slate-100 text-slate-700'
            : normalized === 'SUBMITTED'
              ? 'bg-amber-100 text-amber-700'
              : normalized === 'ACCEPTED'
                ? 'bg-emerald-100 text-emerald-700'
                : normalized === 'REJECTED'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-blue-100 text-blue-700';

    return (
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${className}`}>
            {normalized}
        </span>
    );
}
