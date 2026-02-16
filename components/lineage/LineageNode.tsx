import React, { memo } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Database, FileText, Table } from 'lucide-react';

interface Column {
    name: string;
    type: string;
}

interface LineageNodeData {
    label: string;
    type: 'TABLE' | 'VIEW' | 'REPORT';
    columns?: Column[];
    onHeaderClick?: (label: string) => void;
}

const LineageNode = ({ data, selected }: NodeProps<LineageNodeData>) => {
    const { label, type, columns = [], onHeaderClick } = data;

    const Icon = type === 'REPORT' ? FileText : type === 'VIEW' ? Table : Database;

    return (
        <div className={`min-w-[200px] bg-white rounded-md border-2 shadow-sm transition-colors ${selected ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'}`}>
            {/* Header */}
            <button
                type="button"
                onClick={() => onHeaderClick?.(label)}
                className={`w-full px-3 py-2 border-b flex items-center gap-2 ${type === 'REPORT' ? 'bg-purple-50' : 'bg-slate-50'} rounded-t-sm text-left hover:bg-blue-50 transition-colors`}
            >
                <Icon className="w-4 h-4 text-slate-500" />
                <span className="font-semibold text-sm text-slate-700">{label}</span>
                {/* Global Handles for Table-level connection (optional) */}
                <Handle type="target" position={Position.Left} id={`${label}-target`} className="!bg-slate-300 !w-3 !h-3" style={{ top: 20, left: -6 }} />
                <Handle type="source" position={Position.Right} id={`${label}-source`} className="!bg-slate-300 !w-3 !h-3" style={{ top: 20, right: -6 }} />
            </button>

            {/* Columns Body */}
            <div className="max-h-[300px] overflow-y-auto py-1">
                {columns.length > 0 ? (
                    columns.map((col) => (
                        <div key={col.name} className="relative group px-3 py-1 hover:bg-slate-50 flex justify-between items-center h-7">
                            <span className="text-xs text-slate-600 font-mono" title={col.type}>{col.name}</span>

                            {/* Column Handles - Visible on Hover or Connected */}
                            <Handle
                                type="target"
                                position={Position.Left}
                                id={`${col.name}-target`}
                                className="!w-2 !h-2 !bg-slate-400 opacity-0 group-hover:opacity-100 transition-opacity"
                                style={{ left: -5 }}
                            />
                            <Handle
                                type="source"
                                position={Position.Right}
                                id={`${col.name}-source`}
                                className="!w-2 !h-2 !bg-slate-400 opacity-0 group-hover:opacity-100 transition-opacity"
                                style={{ right: -5 }}
                            />
                        </div>
                    ))
                ) : (
                    <div className="px-3 py-2 text-xs text-slate-400 italic">No columns loaded</div>
                )}
            </div>

            <div className="px-3 py-1 border-t bg-slate-50 rounded-b-sm text-[10px] text-slate-400 flex justify-between">
                <span>{type}</span>
                <span>{columns.length} cols</span>
            </div>
        </div>
    );
};

export default memo(LineageNode);
