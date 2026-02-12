'use client';

import React from 'react';
import { Sparkles, CheckCircle, AlertTriangle, XCircle } from 'lucide-react';

interface QualitySummaryProps {
    score: number;
    summary: string;
}

export default function QualitySummary({ score, summary }: QualitySummaryProps) {
    // Graceful degradation: If no score/summary or score is 0, show a simplified banner
    if (!score || score === 0) {
        return (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3 text-slate-500 italic text-sm">
                <Sparkles className="w-5 h-5 opacity-40 text-blue-500" />
                AI Health Assessment is currently unavailable. Displaying architectural statistical metrics only.
            </div>
        );
    }

    const getScoreColor = (s: number) => {
        if (s >= 80) return 'text-green-600 bg-green-50 border-green-100';
        if (s >= 50) return 'text-amber-600 bg-amber-50 border-amber-100';
        return 'text-red-600 bg-red-50 border-red-100';
    };

    const StatusIcon = score >= 80 ? CheckCircle : score >= 50 ? AlertTriangle : XCircle;

    return (
        <div className={`p-6 rounded-xl border shadow-sm relative overflow-hidden ${getScoreColor(score)}`}>
            <div className="absolute top-0 right-0 p-4 opacity-5">
                <Sparkles className="w-24 h-24" />
            </div>

            <div className="flex items-center justify-between mb-4 relative z-10">
                <div className="flex items-center gap-2 font-bold text-lg">
                    <Sparkles className="w-5 h-5" /> AI Health Assessment
                </div>
                <div className="flex items-center gap-2 px-3 py-1 rounded-full font-bold text-xl border bg-white shadow-sm">
                    <StatusIcon className="w-6 h-6" />
                    {score}/100
                </div>
            </div>

            <div className="leading-relaxed whitespace-pre-line text-sm md:text-base font-medium opacity-90 relative z-10 bg-white/40 p-3 rounded-lg border border-white/20">
                {summary || "Statistical profiling completed. AI narrative generation skipped."}
            </div>
        </div>
    );
}
