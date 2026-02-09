'use client';

import { Database, CheckCircle, XCircle, AlertCircle, AlertTriangle, MoreHorizontal, Settings, Power, Trash2, Loader2 } from 'lucide-react';

export default function DataSourceCard({ source, onEdit, onDelete, onToggle, isDeleting, isConfirmingDelete }: any) {
    const statusColors: any = {
        'CONNECTED': 'bg-green-100 text-green-700',
        'FAILED': 'bg-red-100 text-red-700',
        'TIMEOUT': 'bg-amber-100 text-amber-700',
        'AUTH_ERROR': 'bg-rose-100 text-rose-700',
        'UNKNOWN': 'bg-slate-100 text-slate-700',
        'DISABLED': 'bg-gray-200 text-gray-500' // Added Disabled Color
    };

    const envColors: any = {
        'PROD': 'border-red-500 text-red-600',
        'UAT': 'border-amber-500 text-amber-600',
        'DEV': 'border-green-500 text-green-600'
    };

    const isDisabled = source.status === 'DISABLED';
    const cardStyle = isDisabled ? 'bg-slate-50 border-slate-200 opacity-60 grayscale' : 'bg-white border-slate-200 hover:shadow-md';

    return (
        <div
            onClick={onEdit}
            className={`rounded-xl shadow-sm border p-5 transition-all cursor-pointer group relative overflow-hidden ${cardStyle}`}
        >
            {/* Environment Stripe */}
            <div className={`absolute top-0 left-0 w-1 h-full ${envColors[source.environment] ? envColors[source.environment].replace('text', 'bg').replace('border', 'bg') : 'bg-slate-300'}`}></div>

            <div className="flex justify-between items-start mb-4 pl-3">
                <div className={`p-3 rounded-lg transition-colors ${isDisabled ? 'bg-gray-100 text-gray-400' : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'}`}>
                    <Database className="w-6 h-6" />
                </div>
                <div className={`px-2 py-1 rounded text-xs font-bold ${statusColors[source.status] || statusColors['UNKNOWN']}`}>
                    {source.status}
                </div>
            </div>

            <div className="pl-3">
                <h3 className="font-bold text-slate-800 truncate mb-1">{source.name}</h3>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
                    <span className="font-mono bg-slate-100 px-1 py-0.5 rounded">{source.type}</span>
                    <span>•</span>
                    <span className={`border px-1 py-0.5 rounded font-medium ${envColors[source.environment] || 'border-slate-300 text-slate-500'}`}>
                        {source.environment}
                    </span>
                    {source.update_frequency && (
                        <>
                            <span>•</span>
                            <span className="bg-blue-50 text-blue-600 px-1 py-0.5 rounded font-medium">{source.update_frequency}</span>
                        </>
                    )}
                </div>

                <div className="flex items-center justify-between mt-4 border-t pt-3">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <Settings className="w-3 h-3" />
                        Configured
                    </div>

                    <div className="flex gap-2 text-xs">
                        <button
                            onClick={(e) => { e.stopPropagation(); onToggle(source); }}
                            className={`p-1.5 rounded-md transition-colors ${isDisabled ? 'bg-green-50 text-green-600 hover:bg-green-100' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                            title={isDisabled ? "Enable" : "Disable"}
                        >
                            <Power className="w-4 h-4" />
                        </button>
                        <button
                            onClick={(e) => { e.stopPropagation(); onDelete(source); }}
                            disabled={isDeleting}
                            className={`p-1.5 rounded-md transition-colors disabled:opacity-50 ${isDeleting ? 'bg-red-50 text-red-500' : (isDeleting || source.isConfirming /* Note: prop is passed as isConfirmingDelete */ ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-red-50 text-red-500 hover:bg-red-100')}`}
                            style={isConfirmingDelete ? { backgroundColor: '#dc2626', color: 'white' } : {}}
                            title={isConfirmingDelete ? "Click again to Confirm" : "Delete"}
                        >
                            {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : (isConfirmingDelete ? <span className="font-bold text-[10px] px-1">CONFIRM</span> : <Trash2 className="w-4 h-4" />)}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
