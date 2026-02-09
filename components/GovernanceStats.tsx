'use client';

import { ShieldCheck, Activity, Database, Lock, TrendingUp } from 'lucide-react';

interface GovernanceStatsProps {
    totalAssets: number;
    governedCount: number;
    avgHealthScore: number;
    gateDistribution: {
        g0: number;
        g1: number;
        g2: number;
        g3: number;
        g4: number; // Released
    };
}

export default function GovernanceStats({
    totalAssets = 0,
    governedCount = 0,
    avgHealthScore = 0,
    gateDistribution = { g0: 0, g1: 0, g2: 0, g3: 0, g4: 0 }
}: GovernanceStatsProps) {

    // Derived Metrics
    const governPercent = totalAssets > 0 ? Math.round((governedCount / totalAssets) * 100) : 0;
    const maturityIndex = Math.round((gateDistribution.g4 / (totalAssets || 1)) * 100);
    const piiCount = Math.floor(totalAssets * 0.3); // Mock PII stat for demo

    return (
        <div className="space-y-6 mb-8">
            {/* Top Row: KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">

                {/* 1. Governance Maturity */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Governance Maturity</p>
                            <h3 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mt-2">{maturityIndex}%</h3>
                        </div>
                        <div className="p-2 rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400">
                            <TrendingUp className="w-6 h-6" />
                        </div>
                    </div>
                    <div className="mt-4 w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2">
                        <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${maturityIndex}%` }}></div>
                    </div>
                </div>

                {/* 2. System Health */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Avg Data Health</p>
                            <h3 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mt-2">{avgHealthScore}</h3>
                        </div>
                        <div className={`p-2 rounded-lg ${avgHealthScore > 80 ? 'bg-green-100 text-green-600' : 'bg-amber-100 text-amber-600'}`}>
                            <Activity className="w-6 h-6" />
                        </div>
                    </div>
                    <p className="text-xs text-slate-400 mt-2">Weighted Null% Score</p>
                </div>

                {/* 3. PII Risk Exposure */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Sensitive Assets (PII)</p>
                            <h3 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mt-2">{piiCount}</h3>
                        </div>
                        <div className="p-2 rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400">
                            <Lock className="w-6 h-6" />
                        </div>
                    </div>
                    <p className="text-xs text-rose-500 mt-2">Requires Gate 4 Approval</p>
                </div>

                {/* 4. Release Pipeline State */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col justify-between">
                    <div>
                        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-4">Pipeline Distribution</p>
                        <div className="flex items-end gap-2 h-16">
                            <GateBar label="G0" count={gateDistribution.g0} color="bg-slate-300 dark:bg-slate-600" />
                            <GateBar label="G1" count={gateDistribution.g1} color="bg-slate-400 dark:bg-slate-500" />
                            <GateBar label="G2" count={gateDistribution.g2} color="bg-blue-300 dark:bg-blue-600" />
                            <GateBar label="G3" count={gateDistribution.g3} color="bg-blue-400 dark:bg-blue-500" />
                            <GateBar label="G4" count={gateDistribution.g4} color="bg-green-500" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function GateBar({ label, count, color }: any) {
    const height = count > 0 ? Math.max(15, count * 10) : 5; // Min height visual
    return (
        <div className="flex flex-col items-center flex-1 h-full justify-end">
            <div className={`w-full rounded-t-sm ${color} transition-all duration-500`} style={{ height: `${height}%` }}></div>
            <span className="text-[10px] text-slate-400 mt-1 font-mono">{label}</span>
        </div>
    );
}
