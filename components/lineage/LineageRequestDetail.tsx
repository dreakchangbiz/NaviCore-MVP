'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2, GitBranch, Sparkles, XCircle } from 'lucide-react';
import type { LineageRequest } from '@/components/lineage/LineageRequestList';

interface RequestEdge {
    id: number;
    source_table: string;
    source_column: string;
    target_table: string;
    target_column: string;
    relation_type: string;
    status: string;
    description: string | null;
    evidence_count: number;
    last_match_count: number | null;
    last_evidence_at: string | null;
}

interface LineageRequestDetailProps {
    request: LineageRequest | null;
    onAnalyze: (tableName: string) => void;
    onAccept: (request: LineageRequest, analyzeTable: string) => void;
}

export default function LineageRequestDetail({ request, onAnalyze, onAccept }: LineageRequestDetailProps) {
    const [edges, setEdges] = useState<RequestEdge[]>([]);
    const [loadingEdges, setLoadingEdges] = useState(false);
    const [accepting, setAccepting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [acceptHint, setAcceptHint] = useState<string | null>(null);

    useEffect(() => {
        const fetchEdges = async () => {
            if (!request) {
                setEdges([]);
                return;
            }

            try {
                setLoadingEdges(true);
                setError(null);
                const res = await fetch(`/api/lineage/edges?request_id=${request.id}`, { cache: 'no-store' });
                const json = await res.json();

                if (!res.ok || !json.success) {
                    throw new Error(json.error || 'Failed to fetch edges');
                }

                setEdges(json.data || []);
                setAcceptHint(null);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to fetch edges');
            } finally {
                setLoadingEdges(false);
            }
        };

        void fetchEdges();
    }, [request]);

    const analyzeTable = useMemo(() => {
        if (!edges.length) {
            return request?.title || '';
        }
        return edges[0]?.target_table || edges[0]?.source_table || request?.title || '';
    }, [edges, request]);

    const normalizedStatus = request?.status === 'PENDING_ACCEPTANCE' ? 'SUBMITTED' : request?.status;
    const canAccept = normalizedStatus === 'SUBMITTED';

    const decisionSignals = useMemo(() => {
        const edgeCount = edges.length;
        const evidenceTotal = edges.reduce((sum, edge) => sum + (edge.evidence_count || 0), 0);
        const hasTarget = Boolean(analyzeTable);
        const hasDirection = edgeCount > 0;
        const hasEvidence = evidenceTotal > 0;
        const readyToAccept = hasDirection && hasEvidence;

        return {
            edgeCount,
            evidenceTotal,
            hasTarget,
            hasDirection,
            hasEvidence,
            readyToAccept,
        };
    }, [analyzeTable, edges]);

    const handleAccept = async () => {
        if (!request || !canAccept) {
            return;
        }

        try {
            setAccepting(true);
            setError(null);
            const res = await fetch(`/api/lineage/requests/${request.id}/accept`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
            });
            const json = await res.json();

            if (!res.ok || !json.success) {
                throw new Error(json.error || json.message || 'Failed to accept request');
            }

            const acceptedRequest: LineageRequest = { ...request, status: 'ACCEPTED' };
            setAcceptHint('Request accepted. Switched to Impact so you can verify the new lineage path.');
            onAccept(acceptedRequest, analyzeTable);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to accept request');
        } finally {
            setAccepting(false);
        }
    };

    if (!request) {
        return (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500">
                Select a request to view details.
            </div>
        );
    }

    return (
        <div className="flex h-full flex-col rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 p-4">
                <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-800">{request.title}</h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {normalizedStatus}
                    </span>
                </div>
                <p className="text-sm text-slate-600">{request.description || 'No description provided.'}</p>
                <p className="mt-2 text-xs text-slate-400">
                    Request #{request.id} · Requested by {request.requested_by || 'Unknown'}
                </p>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-800">Acceptance signals</p>
                        <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${decisionSignals.readyToAccept
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-amber-100 text-amber-700'
                                }`}
                        >
                            {decisionSignals.readyToAccept ? 'Ready for acceptance' : 'Review required'}
                        </span>
                    </div>

                    <div className="grid gap-1 text-xs text-slate-700 sm:grid-cols-2">
                        <SignalRow label="Direction path exists" pass={decisionSignals.hasDirection} detail={`${decisionSignals.edgeCount} edge(s)`} />
                        <SignalRow label="Evidence attached" pass={decisionSignals.hasEvidence} detail={`${decisionSignals.evidenceTotal} evidence`} />
                        <SignalRow label="Impact starting table" pass={decisionSignals.hasTarget} detail={analyzeTable || 'Not detected'} />
                        <SignalRow label="Next action" pass={true} detail="Analyze Impact before final acceptance" />
                    </div>
                </div>

                <h3 className="text-sm font-semibold text-slate-700">Edge Preview & Evidence</h3>

                {loadingEdges && (
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading edges...
                    </div>
                )}

                {!loadingEdges && edges.length === 0 && (
                    <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-500">
                        No edges defined for this request yet.
                    </div>
                )}

                {!loadingEdges && edges.map((edge) => (
                    <div key={edge.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                        <p className="text-sm font-medium text-slate-800">
                            {edge.source_table}.{edge.source_column} → {edge.target_table}.{edge.target_column}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span>Type: {edge.relation_type}</span>
                            <span>Status: {edge.status}</span>
                            <span>Evidence: {edge.evidence_count || 0}</span>
                            <span>
                                Last Match: {edge.last_match_count === null || edge.last_match_count === undefined ? '-' : edge.last_match_count}
                            </span>
                        </div>
                        {edge.description && <p className="mt-2 text-xs text-slate-600">{edge.description}</p>}
                    </div>
                ))}

                {acceptHint && (
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4" />
                            {acceptHint}
                        </div>
                    </div>
                )}

                {error && (
                    <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        <div className="flex items-center gap-2">
                            <AlertCircle className="h-4 w-4" />
                            {error}
                        </div>
                    </div>
                )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-200 p-4">
                <button
                    type="button"
                    onClick={() => onAnalyze(analyzeTable)}
                    disabled={!analyzeTable}
                    className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                    <GitBranch className="h-4 w-4" />
                    Analyze Impact
                </button>

                <button
                    type="button"
                    onClick={() => void handleAccept()}
                    disabled={!canAccept || accepting}
                    className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                    {accepting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Accept Request
                </button>
            </div>
        </div>
    );
}

function SignalRow({ label, pass, detail }: { label: string; pass: boolean; detail: string }) {
    return (
        <div className="flex items-start gap-2 rounded border border-slate-200 bg-white p-2">
            {pass ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            )}
            <div>
                <p className="font-medium text-slate-800">{label}</p>
                <p className="text-[11px] text-slate-500">{detail}</p>
            </div>
        </div>
    );
}
