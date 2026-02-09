'use client';

import { useState } from 'react';
import { ShieldCheck, ShieldAlert, CheckCircle, XCircle, Loader2, Play } from 'lucide-react';

export default function ReleaseConsole({ tableName }: { tableName: string }) {
    const [status, setStatus] = useState<any>(null); // { approved: boolean, results: [] }
    const [loading, setLoading] = useState(false);

    const runVerification = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/governance/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tableName })
            });
            const result = await res.json();

            if (result.success) {
                setStatus(result.data);
            } else {
                console.error('Pipeline failed:', result.message);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-xl font-bold text-slate-800">Master Release Protocol</h2>
                    <p className="text-slate-500">Run mandatory Gate 0-4 checks to certify this asset for production.</p>
                </div>
                <button
                    onClick={runVerification}
                    disabled={loading}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-all font-medium"
                >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                    {loading ? 'Verifying...' : 'Run Pipeline'}
                </button>
            </div>

            {/* Pipeline Visualizer */}
            {status && (
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-4">
                        <span className="font-bold text-slate-700">Pipeline Verdict</span>
                        <span className={`px-4 py-1.5 rounded-full text-sm font-bold flex items-center gap-2 ${status.approved ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                            {status.approved ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                            {status.approved ? 'APPROVED' : 'REJECTED'}
                        </span>
                    </div>

                    <div className="space-y-3">
                        {status.results.map((gate: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-between p-4 bg-white rounded-lg border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-4">
                                    <div className={`p-2 rounded-full ${gate.status === 'PASS' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                        {gate.status === 'PASS' ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
                                    </div>
                                    <div>
                                        <div className="font-bold text-slate-800">{gate.gate}</div>
                                        <div className="text-sm text-slate-500">{gate.evidence}</div>
                                    </div>
                                </div>
                                <div className="text-xs font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded">
                                    {gate.status}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
