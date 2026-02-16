'use client';

import { Database, Table, FileText, ArrowRight } from 'lucide-react';

export default function LineageGraphLegend() {
    return (
        <div className="rounded-lg border border-slate-200 bg-white p-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Graph legend</h3>

            <div className="mt-2 space-y-2 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                    <Database className="h-3.5 w-3.5 text-slate-500" />
                    <span>Table node</span>
                </div>
                <div className="flex items-center gap-2">
                    <Table className="h-3.5 w-3.5 text-slate-500" />
                    <span>View node</span>
                </div>
                <div className="flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5 text-slate-500" />
                    <span>Report node</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                        source <ArrowRight className="h-3 w-3" /> target
                    </span>
                    <span>Data dependency direction</span>
                </div>
            </div>
        </div>
    );
}
