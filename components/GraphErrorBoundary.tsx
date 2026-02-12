'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
    children?: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
    error?: Error;
}

class GraphErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('Uncaught error in Graph:', error, errorInfo);
    }

    public render() {
        if (this.state.hasError) {
            if (this.props.fallback) return this.props.fallback;

            return (
                <div className="flex flex-col items-center justify-center h-full bg-slate-50 p-6 text-center">
                    <div className="bg-white p-6 rounded shadow-sm border border-red-200">
                        <h2 className="text-red-600 font-bold mb-2">Graph Rendering Error</h2>
                        <p className="text-slate-600 text-sm mb-4">Something went wrong while displaying the lineage graph.</p>
                        <button
                            onClick={() => this.setState({ hasError: false })}
                            className="px-4 py-2 bg-slate-800 text-white rounded text-sm hover:bg-slate-700"
                        >
                            Try Again
                        </button>
                        {this.state.error && (
                            <pre className="mt-4 p-2 bg-slate-100 rounded text-xs text-left overflow-auto max-w-sm max-h-32 text-red-800">
                                {this.state.error.message}
                            </pre>
                        )}
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default GraphErrorBoundary;
