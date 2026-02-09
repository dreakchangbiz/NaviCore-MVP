'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import { Plus, Server, RefreshCw, Layers } from 'lucide-react';
import DataSourceCard from '@/components/datasource/DataSourceCard';
import DataSourceDrawer from '@/components/datasource/DataSourceDrawer';

export default function DataSourcesPage() {
    const [sources, setSources] = useState([]);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [selectedSource, setSelectedSource] = useState(null);
    const [refreshTrigger, setRefreshTrigger] = useState(0);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

    useEffect(() => {
        fetch('/api/datasources')
            .then(res => res.json())
            .then(res => {
                if (res.success) setSources(res.data);
            });
    }, [refreshTrigger]);

    const handleEdit = (source: any) => {
        setSelectedSource(source);
        setIsDrawerOpen(true);
    };

    const handleCreate = () => {
        setSelectedSource(null);
        setIsDrawerOpen(true);
    };

    const handleClose = () => {
        setIsDrawerOpen(false);
        setRefreshTrigger(prev => prev + 1);
    };

    const handleDelete = async (source: any) => {
        // Step 1: Confirm Request
        if (confirmDeleteId !== source.id) {
            setConfirmDeleteId(source.id);
            // Auto-reset confirmation after 3 seconds if not clicked
            setTimeout(() => setConfirmDeleteId(null), 3000);
            return;
        }

        // Step 2: Execute Delete
        setConfirmDeleteId(null);
        setDeletingId(source.id);

        try {
            const res = await fetch(`/api/datasources/${source.id}`, { method: 'DELETE' });
            const result = await res.json();
            if (result.success) {
                setRefreshTrigger(prev => prev + 1);
            } else {
                console.error(result.message);
                alert('Delete failed: ' + result.message);
            }
        } catch (e: any) {
            console.error(e);
            alert('Delete failed: ' + e.message);
        } finally {
            setDeletingId(null);
        }
    };

    const handleToggle = async (source: any) => {
        const newStatus = source.status === 'DISABLED' ? 'UNKNOWN' : 'DISABLED';

        try {
            const res = await fetch(`/api/datasources/${source.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: source.id,
                    name: source.name,
                    type: source.type,
                    environment: source.environment,
                    security_level: source.security_level,
                    status: newStatus,
                    config: typeof source.config === 'string' ? JSON.parse(source.config) : source.config
                })
            });
            const result = await res.json();
            if (result.success) {
                setRefreshTrigger(prev => prev + 1);
            } else {
                console.error(result.message);
                alert('Update failed: ' + result.message);
            }
        } catch (e) {
            console.error(e);
            alert('Update failed');
        }
    };

    return (
        <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
            <Sidebar activeItem="datasources" />

            <div className="ml-64 flex-1 p-8">
                <header className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
                            <Layers className="w-8 h-8 text-blue-600" />
                            Data Sources
                        </h1>
                        <p className="text-slate-500 mt-1">Lifecycle Management & Connectivity</p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setRefreshTrigger(prev => prev + 1)}
                            className="p-2 text-slate-500 hover:text-blue-600 transition-colors"
                        >
                            <RefreshCw className="w-5 h-5" />
                        </button>
                        <button
                            onClick={handleCreate}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-sm transition-all"
                        >
                            <Plus className="w-5 h-5" /> New Data Source
                        </button>
                    </div>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {sources.map((source: any) => (
                        <DataSourceCard
                            key={source.id}
                            source={source}
                            isDeleting={deletingId === source.id}
                            isConfirmingDelete={confirmDeleteId === source.id}
                            onEdit={() => handleEdit(source)}
                            onDelete={() => handleDelete(source)}
                            onToggle={() => handleToggle(source)}
                        />
                    ))}

                    {/* Empty State / Add New Card */}
                    <button
                        onClick={handleCreate}
                        className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-400 hover:bg-blue-50 transition-all group min-h-[200px]"
                    >
                        <div className="p-4 rounded-full bg-slate-100 group-hover:bg-blue-100 mb-4 transition-colors">
                            <Plus className="w-8 h-8 text-slate-400 group-hover:text-blue-500" />
                        </div>
                        <span className="font-medium text-slate-500 group-hover:text-blue-600">Add New Source</span>
                    </button>
                </div>
            </div>

            {isDrawerOpen && (
                <DataSourceDrawer
                    isOpen={isDrawerOpen}
                    onClose={handleClose}
                    initialData={selectedSource}
                />
            )}
        </div>
    );
}
