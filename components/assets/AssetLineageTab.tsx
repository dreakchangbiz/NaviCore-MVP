'use client';

import React from 'react';
import LineageImpactTab from '@/components/lineage/LineageImpactTab';

interface AssetLineageTabProps {
    tableName: string;
}

export default function AssetLineageTab({ tableName }: AssetLineageTabProps) {
    return (
        <div className="h-[600px] border rounded-xl overflow-hidden bg-slate-50">
            <LineageImpactTab initialTable={tableName} refreshSignal={1} />
        </div>
    );
}
