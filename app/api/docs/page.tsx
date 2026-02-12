'use client';

import dynamic from 'next/dynamic';
import 'swagger-ui-react/swagger-ui.css';
import Sidebar from '@/components/Sidebar';
import { BookOpen, ExternalLink } from 'lucide-react';

const SwaggerUI = dynamic(() => import('swagger-ui-react'), { ssr: false });

export default function ApiDocsPage() {
    return (
        <div className="flex min-h-screen bg-slate-50">
            <Sidebar activeItem="catalog" />

            <div className="ml-64 flex-1">
                <header className="p-8 bg-white border-b sticky top-0 z-10 flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
                            <BookOpen className="w-6 h-6 text-blue-600" />
                            API Documentation
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">
                            Interactive OpenAPI reference for Navicore Platform services.
                        </p>
                    </div>
                    <a
                        href="/api/swagger"
                        target="_blank"
                        className="flex items-center gap-2 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-3 py-2 rounded-lg transition-colors"
                    >
                        <ExternalLink className="w-4 h-4" /> JSON Spec
                    </a>
                </header>

                <div className="bg-white m-8 rounded-xl shadow-lg border border-slate-200 overflow-hidden">
                    {/* @ts-ignore */}
                    <SwaggerUI url="/api/swagger" />
                </div>
            </div>

            <style jsx global>{`
                .swagger-ui .topbar { display: none !important; }
                .swagger-ui .info { margin: 30px 0 !important; }
                .swagger-ui .scheme-container { padding: 20px 0 !important; border: none !important; background: transparent !important; box-shadow: none !important; }
            `}</style>
        </div>
    );
}
