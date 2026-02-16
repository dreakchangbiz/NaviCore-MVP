'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
    children: React.ReactNode;
}

interface State {
    hasError: boolean;
}

export default class LineageGraphErrorBoundary extends React.Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    componentDidCatch(error: Error) {
        console.error('LineageGraph crashed:', error);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex h-full items-center justify-center bg-slate-50 p-6">
                    <div className="max-w-sm rounded-lg border border-amber-200 bg-amber-50 p-4 text-center text-amber-800">
                        <AlertTriangle className="mx-auto mb-2 h-5 w-5" />
                        <p className="text-sm font-semibold">Unable to render lineage graph</p>
                        <p className="mt-1 text-xs">
                            Please refresh or retry your analysis. The rest of the page is still available.
                        </p>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
