'use client';

import { Info, CheckCircle2, MousePointerClick, GitBranch, ListChecks } from 'lucide-react';

interface LineageClarityGuideProps {
    mode: 'parser' | 'impact' | 'requests';
}

export default function LineageClarityGuide({ mode }: LineageClarityGuideProps) {
    const isParser = mode === 'parser';
    const isRequests = mode === 'requests';

    const title = isRequests ? 'How to review a request' : 'How to read this graph';

    return (
        <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3">
            <div className="mb-2 flex items-center gap-2 text-blue-800">
                <Info className="h-4 w-4" />
                <h3 className="text-sm font-semibold">{title}</h3>
            </div>

            <ul className="space-y-1.5 text-xs text-blue-900">
                <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                        <b>Coverage</b> = <b>Tables with accepted lineage / Total tables</b>.
                    </span>
                </li>
                <li className="flex items-start gap-2">
                    <GitBranch className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                        {isRequests
                            ? <><b>Confirm direction</b>: every edge should read <b>source → target</b> and match business logic.</>
                            : <><b>{isParser ? 'Parser graph' : 'Impact graph'}</b> follows dependency direction (<b>source → target</b>).</>}
                    </span>
                </li>
                <li className="flex items-start gap-2">
                    <MousePointerClick className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                        Click a node header to open asset details and verify columns, owners, and tags.
                    </span>
                </li>
            </ul>

            <div className="mt-3 rounded-md border border-blue-200/70 bg-white/60 p-2">
                <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-blue-700">
                    <ListChecks className="h-3.5 w-3.5" />
                    {isRequests ? 'Decision flow' : 'Quick checklist'}
                </p>
                <ol className="list-decimal space-y-1 pl-4 text-[11px] text-blue-900">
                    <li>{isRequests ? 'Check edge preview and ensure the flow direction is correct.' : 'Confirm edge direction matches business logic.'}</li>
                    <li>Open node details and validate ownership + key columns.</li>
                    <li>{isRequests ? 'Run Analyze Impact before Accept to verify downstream scope.' : 'Use Impact tab to validate downstream blast radius.'}</li>
                </ol>
            </div>
        </div>
    );
}
