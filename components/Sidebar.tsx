'use client';

import { Database, Settings, Workflow, LayoutDashboard, Sun, Moon, Layers } from 'lucide-react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { useState, useEffect } from 'react';

interface SidebarProps {
    activeItem?: string;
    onItemClick?: (item: string) => void;
}

export default function Sidebar({ activeItem = 'catalog', onItemClick }: SidebarProps) {
    const menuItems = [
        {
            id: 'catalog',
            label: '數據資產目錄',
            icon: Database,
            description: 'Data Asset Catalog',
            href: '/',
        },
        {
            id: 'datasources',
            label: '數據源管理',
            icon: Layers,
            description: 'Data Sources',
            href: '/datasources',
        },
        {
            id: 'lineage',
            label: '血緣關係圖',
            icon: Workflow,
            description: 'Data Lineage',
            href: '/lineage',
        },
        {
            id: 'settings',
            label: '連線設定',
            icon: Settings,
            description: 'Connection Settings',
        },
    ];

    return (
        <aside className="fixed left-0 top-0 h-screen w-64 bg-gradient-to-b from-slate-900 to-slate-800 border-r border-slate-700 shadow-xl z-50">
            {/* Logo/Header */}
            <div className="p-6 border-b border-slate-700">
                <h1 className="text-2xl font-bold text-white mb-1">NaviCore</h1>
                <p className="text-sm text-slate-400">數據治理平台</p>
            </div>

            {/* Navigation Menu */}
            <nav className="p-4">
                <ul className="space-y-2">
                    {menuItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeItem === item.id;

                        const ButtonContent = (
                            <>
                                <Icon className="w-5 h-5 flex-shrink-0" />
                                <div className="text-left flex-1 min-w-0">
                                    <div className="font-medium text-sm truncate">{item.label}</div>
                                    {item.id === 'settings' && (
                                        <div className="text-xs opacity-60 mt-0.5">即將推出</div>
                                    )}
                                </div>
                            </>
                        );

                        const className = `
                            w-full flex items-center gap-3 px-4 py-3 rounded-lg
                            transition-all duration-200 ease-in-out
                            ${isActive
                                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                                : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
                            }
                        `;

                        if (item.href) {
                            return (
                                <li key={item.id}>
                                    <Link href={item.href} className={className}>
                                        {ButtonContent}
                                    </Link>
                                </li>
                            )
                        }

                        return (
                            <li key={item.id}>
                                <button
                                    onClick={() => onItemClick?.(item.id)}
                                    className={className}
                                    disabled={item.id === 'settings'}
                                >
                                    {ButtonContent}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            {/* Footer */}
            <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-700">
                <div className="text-xs text-slate-500 text-center">
                    MVP Phase 1 · v0.1.0
                </div>
            </div>
            {/* Theme Toggle */}
            <div className="absolute bottom-6 left-6 right-6">
                <ThemeToggle />
            </div>
        </aside>
    );
}

function ThemeToggle() {
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    useEffect(() => setMounted(true), []);

    if (!mounted) return null;

    return (
        <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex items-center justify-center w-full gap-2 px-4 py-3 bg-slate-800 dark:bg-slate-700 text-slate-300 dark:text-slate-100 rounded-lg hover:bg-slate-700 dark:hover:bg-slate-600 transition-colors border border-slate-700"
        >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="text-sm font-medium">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
    );
}
