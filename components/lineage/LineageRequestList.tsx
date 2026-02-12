'use client';

import React, { useEffect, useState } from 'react';
import { FileText, Clock, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

interface Request {
    id: number;
    title: string;
    status: 'OPEN' | 'IN_PROGRESS' | 'SUBMITTED' | 'ACCEPTED' | 'REJECTED';
    created_at: string;
    requested_by?: string;
}

interface LineageRequestListProps {
    onSelect: (req: Request) => void;
    selectedId?: number;
    refreshSignal?: number; // Trigger re-fetech
}

export default function LineageRequestList({ onSelect, selectedId, refreshSignal }: LineageRequestListProps) {
    const [requests, setRequests] = useState<Request[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        fetch('/api/lineage/requests')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    setRequests(data.data);
                }
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [refreshSignal]);

    if (loading) return <div className="p-8 text-center text-slate-400"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>;

    if (requests.length === 0) return <div className="p-8 text-center text-slate-400 italic">暫無血緣變更申請</div>;

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'ACCEPTED': return <CheckCircle className="w-4 h-4 text-green-500" />;
            case 'REJECTED': return <AlertCircle className="w-4 h-4 text-red-500" />;
            case 'SUBMITTED': return <Clock className="w-4 h-4 text-amber-500" />;
            default: return <FileText className="w-4 h-4 text-slate-400" />;
        }
    };

    return (
        <div className="overflow-y-auto h-full border-r border-slate-200 bg-white">
            {requests.map((req) => (
                <div
                    key={req.id}
                    onClick={() => onSelect(req)}
                    className={`p-4 border-b cursor-pointer transition-colors hover:bg-slate-50 ${selectedId === req.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : 'border-l-4 border-l-transparent'}`}
                >
                    <div className="flex items-start justify-between mb-1">
                        <span className="font-medium text-slate-800 truncate pr-2">{req.title}</span>
                        {getStatusIcon(req.status)}
                    </div>
                    <div className="flex justify-between items-center text-xs text-slate-500">
                        <span>#{req.id} · {req.status}</span>
                        <span>{new Date(req.created_at).toLocaleDateString('zh-TW')}</span>
                    </div>
                </div>
            ))}
        </div>
    );
}
