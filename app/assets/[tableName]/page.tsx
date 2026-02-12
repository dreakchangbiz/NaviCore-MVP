'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import {
    Table as TableIcon,
    Database,
    FileText,
    Code,
    Activity,
    Download,
    Loader2,
    ShieldCheck,
    GitBranch
} from 'lucide-react';
import ReleaseConsole from '@/components/ReleaseConsole';
import QualitySummary from '@/components/assets/QualitySummary';
import QualityCharts from '@/components/assets/QualityCharts';
import AssetLineageTab from '@/components/assets/AssetLineageTab';
import ApiCodeSnippets from '@/components/assets/ApiCodeSnippets';

// Interfaces
interface AssetData {
    tableName: string;
    description: string;
    tags: string[];
    columns: any[];
    status: string;
}

export default function AssetDetailsPage({ params }: { params: Promise<{ tableName: string }> }) {
    const { tableName } = use(params);

    const [activeTab, setActiveTab] = useState('overview');
    const [data, setData] = useState<AssetData | null>(null);
    const [loading, setLoading] = useState(true);

    // Quality Data State
    const [qualityData, setQualityData] = useState<any>(null);
    const [qualityLoading, setQualityLoading] = useState(false);

    // 1. Fetch Metadata (Overview)
    useEffect(() => {
        const fetchMetadata = async () => {
            try {
                const res = await fetch('/api/metadata/ingest');
                const result = await res.json();
                if (result.success) {
                    const decodedName = decodeURIComponent(tableName);
                    const tableCols = result.data.filter((c: any) => c.TABLE_NAME === decodedName);

                    if (tableCols.length > 0) {
                        setData({
                            tableName: decodedName,
                            description: tableCols[0].TABLE_COMMENT || 'No description available',
                            tags: ['Governed', 'MySQL'],
                            columns: tableCols,
                            status: tableCols[0].STATUS || 'ACTIVE'
                        });
                    }
                }
            } catch (error) {
                console.error('Failed to load metadata', error);
            } finally {
                setLoading(false);
            }
        };
        fetchMetadata();
    }, [tableName]);

    // 2. Fetch Quality Data
    useEffect(() => {
        if (activeTab === 'quality' && !qualityData && !qualityLoading) {
            const fetchQuality = async () => {
                setQualityLoading(true);
                try {
                    const res = await fetch(`/api/assets/${tableName}/quality`);
                    const result = await res.json();
                    if (result.success) {
                        setQualityData(result.data);
                    }
                } catch (error) {
                    console.error('Quality fetch failed', error);
                } finally {
                    setQualityLoading(false);
                }
            };
            fetchQuality();
        }
    }, [activeTab, tableName, qualityData, qualityLoading]);

    if (loading) return (
        <div className="flex h-screen items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            Loading Asset Details...
        </div>
    );
    if (!data) return <div className="p-8 text-center text-slate-500">Asset not found</div>;

    return (
        <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
            <Sidebar activeItem="catalog" />

            <div className="ml-64 flex-1 p-8">
                {/* Header */}
                <header className="mb-8 flex justify-between items-start">
                    <div>
                        <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
                            <Link href="/" className="hover:text-blue-600">Home</Link> / Assets / {data.tableName}
                        </div>
                        <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
                            <Database className="w-8 h-8 text-blue-600" />
                            {data.tableName}
                        </h1>
                        <div className="flex gap-2 mt-3">
                            {data.tags.map(tag => (
                                <span key={tag} className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 shadow-sm transition-all">
                            <Download className="w-4 h-4" /> Export CSV
                        </button>
                    </div>
                </header>

                {/* Tabs */}
                <div className="flex gap-6 border-b border-slate-200 mb-8 overflow-x-auto">
                    <TabButton id="overview" label="Overview" icon={FileText} active={activeTab} onClick={setActiveTab} />
                    <TabButton id="columns" label="Columns" icon={TableIcon} active={activeTab} onClick={setActiveTab} />
                    <TabButton id="lineage" label="Lineage" icon={GitBranch} active={activeTab} onClick={setActiveTab} />
                    <TabButton id="quality" label="Quality Report" icon={Activity} active={activeTab} onClick={setActiveTab} />
                    <TabButton id="api" label="API Access" icon={Code} active={activeTab} onClick={setActiveTab} />
                    <TabButton id="release" label="Release" icon={ShieldCheck} active={activeTab} onClick={setActiveTab} />
                </div>

                {/* Content */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 min-h-[500px]">

                    {/* OVERVIEW TAB */}
                    {activeTab === 'overview' && (
                        <div className="space-y-6">
                            <div className="bg-slate-50 p-6 rounded-lg border border-slate-100">
                                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Description</h3>
                                <p className="text-slate-700 leading-relaxed max-w-3xl">
                                    {data.description && data.description !== 'null' ? data.description : "No description provided."}
                                </p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="p-4 border rounded-lg">
                                    <div className="text-xs text-slate-500">Type</div>
                                    <div className="font-semibold">MySQL Table</div>
                                </div>
                                <div className="p-4 border rounded-lg">
                                    <div className="text-xs text-slate-500">Columns</div>
                                    <div className="font-semibold">{data.columns.length}</div>
                                </div>
                                <div className="p-4 border rounded-lg">
                                    <div className="text-xs text-slate-500">Status</div>
                                    <div className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${data.status === 'GOVERNED' ? 'bg-indigo-100 text-indigo-800' : 'bg-green-100 text-green-800'
                                        }`}>
                                        {data.status}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* COLUMNS TAB */}
                    {activeTab === 'columns' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b">
                                    <tr>
                                        <th className="px-4 py-3 font-medium text-slate-500">Name</th>
                                        <th className="px-4 py-3 font-medium text-slate-500">Type</th>
                                        <th className="px-4 py-3 font-medium text-slate-500">Nullable</th>
                                        <th className="px-4 py-3 font-medium text-slate-500">Comment</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {data.columns.map((col: any) => (
                                        <tr key={col.COLUMN_NAME} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-4 py-3 font-mono text-slate-700 font-medium">{col.COLUMN_NAME}</td>
                                            <td className="px-4 py-3 text-slate-600">{col.DATA_TYPE}</td>
                                            <td className="px-4 py-3 text-slate-600">{col.IS_NULLABLE}</td>
                                            <td className="px-4 py-3 text-slate-500 italic text-xs">{col.COLUMN_COMMENT || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* LINEAGE TAB */}
                    {activeTab === 'lineage' && (
                        <AssetLineageTab tableName={data.tableName} />
                    )}

                    {/* QUALITY TAB */}
                    {activeTab === 'quality' && (
                        <div className="space-y-8">
                            {qualityLoading ? (
                                <div className="flex flex-col items-center py-20 gap-4 text-slate-500">
                                    <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
                                    <p className="animate-pulse">Analyzing data quality with Gemini AI...</p>
                                </div>
                            ) : qualityData ? (
                                <>
                                    <QualitySummary score={qualityData.score} summary={qualityData.aiSummary} />

                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                        <div className="p-6 border rounded-xl shadow-sm">
                                            <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                                                <Activity className="w-5 h-5 text-blue-600" /> Null Rate Visualizer
                                            </h3>
                                            <QualityCharts data={qualityData.columnStats} />
                                        </div>

                                        <div className="space-y-4">
                                            <h3 className="text-lg font-bold text-slate-800 mb-4">Detailed Metrics</h3>
                                            <div className="grid grid-cols-1 gap-3 max-h-[450px] overflow-y-auto pr-2 custom-scrollbar">
                                                {qualityData.columnStats.map((stat: any) => (
                                                    <div key={stat.column} className="p-4 border rounded-lg bg-slate-50/50 hover:bg-white transition-all hover:shadow-md">
                                                        <div className="font-mono font-bold text-slate-700 mb-2">{stat.column}</div>
                                                        <div className="grid grid-cols-2 gap-4 text-xs">
                                                            <div>
                                                                <span className="text-slate-500 block mb-1">Null Rate</span>
                                                                <span className={`font-bold ${parseFloat(stat.nullPercentage) > 5 ? 'text-red-500' : 'text-slate-700'}`}>
                                                                    {stat.nullPercentage}
                                                                </span>
                                                            </div>
                                                            <div>
                                                                <span className="text-slate-500 block mb-1">Uniqueness</span>
                                                                <span className="font-bold text-slate-700">
                                                                    {(parseFloat(stat.uniqueness) * 100).toFixed(1)}%
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="text-center py-20 text-slate-400">
                                    No quality data available for this asset.
                                </div>
                            )}
                        </div>
                    )}

                    {/* API TAB */}
                    {activeTab === 'api' && (
                        <ApiCodeSnippets tableName={data.tableName} />
                    )}

                    {/* RELEASE TAB */}
                    {activeTab === 'release' && (
                        <ReleaseConsole tableName={data.tableName} />
                    )}

                </div>
            </div>
        </div>
    );
}

function TabButton({ id, label, icon: Icon, active, onClick }: any) {
    const isActive = active === id;
    return (
        <button
            onClick={() => onClick(id)}
            className={`flex items-center gap-2 pb-3 border-b-2 transition-all whitespace-nowrap ${isActive
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }`}
        >
            <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
            {label}
        </button>
    );
}
