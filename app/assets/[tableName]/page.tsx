'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import {
    LayoutDashboard,
    Table as TableIcon,
    Database,
    FileText,
    Code,
    Activity,
    Sparkles,
    CheckCircle,
    AlertTriangle,
    Download,
    Loader2,
    ShieldCheck
} from 'lucide-react';
import ReleaseConsole from '@/components/ReleaseConsole';

// Interfaces
interface AssetData {
    tableName: string;
    description: string;
    tags: string[];
    columns: any[];
}

interface QualityStats {
    column: string;
    nullPercentage: string;
    distinctCount: number;
    healthScore: number;
}

export default function AssetDetailsPage({ params }: { params: Promise<{ tableName: string }> }) {
    // Unwrap params in Next.js 15
    const { tableName } = use(params);

    const [activeTab, setActiveTab] = useState('overview'); // overview, quality, api
    const [data, setData] = useState<AssetData | null>(null);
    const [loading, setLoading] = useState(true);

    // Quality Data State
    const [qualityData, setQualityData] = useState<any>(null);
    const [qualityLoading, setQualityLoading] = useState(false);
    const [aiHealthSummary, setAiHealthSummary] = useState<string>('');


    // 1. Fetch Overview Data (Metadata)
    useEffect(() => {
        const fetchMetadata = async () => {
            try {
                const res = await fetch('/api/metadata/ingest');
                const result = await res.json();
                if (result.success) {
                    // Filter for current table (MVP approach)
                    const decodedName = decodeURIComponent(tableName);
                    const tableCols = result.data.filter((c: any) => c.TABLE_NAME === decodedName);

                    if (tableCols.length > 0) {
                        // Infer description/tags from first column if available, or just mock them
                        setData({
                            tableName: decodedName,
                            description: tableCols[0].TABLE_COMMENT || 'No description available',
                            tags: ['Governed', 'MySQL'],
                            columns: tableCols
                        });
                    } else {
                        setData(null);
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

    // 2. Fetch Quality Data on Tab Change
    useEffect(() => {
        if (activeTab === 'quality' && !qualityData && !qualityLoading) {
            const fetchQuality = async () => {
                setQualityLoading(true);
                try {
                    const res = await fetch(`/api/assets/${tableName}/quality`);
                    const result = await res.json();
                    if (result.success) {
                        setQualityData(result.data);
                        setAiHealthSummary(result.data.aiSummary);
                    }
                } catch (error) {
                    console.error('Quality fetch failed', error);
                    setAiHealthSummary('Failed to load quality report.');
                } finally {
                    setQualityLoading(false);
                }
            };
            fetchQuality();
        }
    }, [activeTab, tableName, qualityData, qualityLoading]);


    // Render Logic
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
                        <a
                            href={`/api/export?format=csv`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 shadow-sm transition-all"
                        >
                            <Download className="w-4 h-4" /> Export CSV
                        </a>
                    </div>
                </header>

                {/* Tabs */}
                <div className="flex gap-6 border-b border-slate-200 mb-8">
                    <TabButton id="overview" label="Overview" icon={FileText} active={activeTab} onClick={setActiveTab} />
                    <TabButton id="columns" label="Columns" icon={TableIcon} active={activeTab} onClick={setActiveTab} />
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
                            <div className="grid grid-cols-3 gap-4">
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
                                    <div className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">Active</div>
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
                                        <tr key={col.COLUMN_NAME}>
                                            <td className="px-4 py-3 font-mono text-slate-700">{col.COLUMN_NAME}</td>
                                            <td className="px-4 py-3 text-slate-600">{col.DATA_TYPE}</td>
                                            <td className="px-4 py-3 text-slate-600">{col.IS_NULLABLE}</td>
                                            <td className="px-4 py-3 text-slate-500 italic">{col.COLUMN_COMMENT || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* QUALITY TAB */}
                    {activeTab === 'quality' && (
                        <div className="space-y-8">
                            {qualityLoading ? (
                                <div className="flex flex-col items-center py-12 gap-4 text-slate-500">
                                    <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                                    <p>Analyzing data quality with AI...</p>
                                </div>
                            ) : (
                                <>
                                    {/* AI Summary Card */}
                                    <div className="p-6 bg-gradient-to-r from-indigo-50 to-blue-50 rounded-xl border border-blue-100 shadow-sm relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-4 opacity-10">
                                            <Sparkles className="w-24 h-24 text-blue-600" />
                                        </div>
                                        <h3 className="flex items-center gap-2 font-bold text-indigo-900 mb-4 relative z-10">
                                            <Sparkles className="w-5 h-5 text-indigo-600" /> AI Health Assessment
                                        </h3>
                                        <div className="text-indigo-900 leading-relaxed whitespace-pre-line relative z-10">
                                            {aiHealthSummary || "No analysis available."}
                                        </div>
                                    </div>

                                    {/* Stats Grid */}
                                    <h3 className="text-lg font-bold text-slate-800">Column Profiles (First 10)</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {qualityData?.columnStats?.map((stat: any) => (
                                            <div key={stat.column} className="p-4 border rounded-lg hover:shadow-md transition-shadow">
                                                <div className="font-mono font-bold text-slate-700 mb-2 border-b pb-2">{stat.column}</div>
                                                <div className="space-y-1 text-sm">
                                                    <div className="flex justify-between">
                                                        <span className="text-slate-500">Nulls:</span>
                                                        <span className={parseInt(stat.nullPercentage) > 0 ? 'text-amber-600 font-medium' : 'text-green-600'}>
                                                            {stat.nullPercentage} ({stat.nullCount})
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between">
                                                        <span className="text-slate-500">Distinct:</span>
                                                        <span>{stat.distinctCount}</span>
                                                    </div>
                                                    <div className="flex justify-between text-xs text-slate-400 mt-2 pt-1 border-t border-slate-50">
                                                        <span>Total Rows: {stat.totalRows}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {/* API TAB */}
                    {activeTab === 'api' && (
                        <div className="space-y-6 max-w-4xl">
                            <h2 className="text-xl font-bold">Auto-API Integration</h2>
                            <p className="text-slate-600">Use this endpoint to consume data programmatically.</p>

                            <div className="bg-slate-900 text-slate-50 p-4 rounded-lg font-mono text-sm relative group">
                                <div className="absolute top-2 right-2 text-xs text-slate-400">GET</div>
                                <div className="text-green-400 mb-2">/api/data/{data.tableName}</div>
                                <div className="text-slate-400">
                                    Headers:<br />
                                    x-api-key: {process.env.NEXT_PUBLIC_DEMO_KEY || 'YOUR_API_KEY'}
                                </div>
                            </div>

                            <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg text-sm text-amber-800">
                                <strong>Note:</strong> Pagination is supported via <code>?limit=100&offset=0</code> query parameters.
                            </div>
                        </div>
                    )}

                    {/* RELEASE TAB (NEW) */}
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
            className={`flex items-center gap-2 pb-3 border-b-2 transition-colors ${isActive
                ? 'border-blue-600 text-blue-600 font-medium'
                : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
        >
            <Icon className="w-4 h-4" />
            {label}
        </button>
    );
}
