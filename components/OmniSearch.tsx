'use client';

import React, { useState } from 'react';
import { Search, Loader2, Database, Table, Columns, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface SearchResult {
    id: number;
    table_name: string;
    column_name: string;
    business_name: string;
    description: string;
    tags: string[];
}

import { useDebounce } from '@/hooks/useDebounce';

export default function OmniSearch() {
    const [query, setQuery] = useState('');
    const debouncedQuery = useDebounce(query, 500); // 500ms delay
    const [results, setResults] = useState<SearchResult[]>([]);
    const [keywords, setKeywords] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const router = useRouter();

    // Manual Trigger (e.g. Enter or Button)
    const handleSearch = async () => {
        if (!query.trim()) return;

        setLoading(true);
        setIsOpen(true);
        setResults([]);
        setKeywords([]);

        try {
            const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
            const data = await res.json();

            if (data.success) {
                setResults(data.data);
                setKeywords(data.keywords || []);
            }
        } catch (error) {
            console.error('Search error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    };

    return (
        <div className="relative w-full max-w-2xl mx-auto z-50">
            <div className="relative">
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="我想找跟「客戶合約」相關的資料..."
                    className="w-full pl-12 pr-20 py-4 rounded-2xl border-2 border-slate-100 bg-white/80 backdrop-blur-md shadow-lg text-lg focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all placeholder:text-slate-400"
                />
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-6 h-6" />

                <button
                    onClick={handleSearch}
                    disabled={loading}
                    className="absolute right-2 top-2 bottom-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-4 rounded-xl font-medium text-sm hover:shadow-md transition-all disabled:opacity-70"
                >
                    {loading ? <Loader2 className="animate-spin w-5 h-5" /> : 'Search'}
                </button>
            </div>

            {/* Results Dropdown */}
            {isOpen && (results.length > 0 || keywords.length > 0 || loading) && (
                <div className="absolute top-full left-0 right-0 mt-4 bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden max-h-[60vh] overflow-y-auto animate-in fade-in slide-in-from-top-4">

                    {/* Keywords Section */}
                    {keywords.length > 0 && (
                        <div className="p-4 bg-slate-50 border-b border-slate-100">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">AI 擴展關鍵字</h4>
                            <div className="flex flex-wrap gap-2">
                                {keywords.map((k, i) => (
                                    <span key={i} className="px-2 py-1 bg-blue-100 text-blue-700 rounded-md text-xs font-medium">
                                        ✨ {k}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Results List */}
                    <div className="p-2">
                        {loading ? (
                            <div className="p-8 text-center text-slate-400">
                                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                                <p>AI 正在語義分析中...</p>
                            </div>
                        ) : results.length === 0 ? (
                            <div className="p-8 text-center text-slate-400">
                                找不到相關結果
                            </div>
                        ) : (
                            results.map((item) => (
                                <div
                                    key={item.id}
                                    className="group p-4 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer border border-transparent hover:border-slate-100"
                                    onClick={() => alert(`即將前往: ${item.table_name}.${item.column_name}`)}
                                >
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                                <Columns className="w-4 h-4 text-slate-400" />
                                                {item.business_name || item.column_name}
                                                <span className="text-xs font-normal text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                                                    {item.table_name}
                                                </span>
                                            </h3>
                                            <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                                                {item.description || "暫無描述"}
                                            </p>
                                        </div>
                                        <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-blue-500 transition-colors" />
                                    </div>
                                    {item.tags && Array.isArray(item.tags) && item.tags.length > 0 && (
                                        <div className="mt-2 flex gap-1">
                                            {item.tags.slice(0, 3).map((tag: string, i: number) => (
                                                <span key={i} className="text-[10px] px-2 py-0.5 bg-green-50 text-green-600 rounded-full border border-green-100">
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
