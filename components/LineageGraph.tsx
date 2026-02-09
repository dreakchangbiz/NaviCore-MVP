'use client';

import React, { useCallback } from 'react';
import ReactFlow, {
    Node,
    Edge,
    Background,
    Controls,
    MiniMap,
    useNodesState,
    useEdgesState,
    addEdge,
    Connection,
    EdgeTypes,
    NodeTypes,
    Handle,
    Position,
} from 'reactflow';
import 'reactflow/dist/style.css';

// Custom Table Node Component
const TableNode = ({ data }: { data: { label: string } }) => {
    return (
        <div className="px-4 py-2 shadow-md rounded-md bg-white border-2 border-slate-200 min-w-[150px]">
            <div className="flex items-center">
                <div className="ml-2">
                    <div className="text-sm font-bold text-slate-700">{data.label}</div>
                </div>
            </div>

            {/* Target Handle (Left) - for inputs coming into this table */}
            <Handle
                type="target"
                position={Position.Left}
                className="w-3 h-3 !bg-slate-400"
            />

            {/* Source Handle (Right) - for outputs going out from this table */}
            <Handle
                type="source"
                position={Position.Right}
                className="w-3 h-3 !bg-blue-500"
            />
        </div>
    );
};

const nodeTypes: NodeTypes = {
    default: TableNode,
    // Map 'input'/'output' types from API to TableNode as well for consistent styling
    input: TableNode,
    output: TableNode,
};

interface LineageGraphProps {
    initialNodes: Node[];
    initialEdges: Edge[];
}

export default function LineageGraph({ initialNodes, initialEdges }: LineageGraphProps) {
    const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

    const onConnect = useCallback(
        (params: Connection) => setEdges((eds) => addEdge(params, eds)),
        [setEdges]
    );

    // Update effect if props change (e.g. re-parse)
    React.useEffect(() => {
        setNodes(initialNodes);
        setEdges(initialEdges);
    }, [initialNodes, initialEdges, setNodes, setEdges]);

    return (
        <div style={{ width: '100%', height: '100%' }}>
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                nodeTypes={nodeTypes}
                fitView
                attributionPosition="bottom-right"
            >
                <Background gap={12} size={1} />
                <Controls />
                <MiniMap />
            </ReactFlow>
        </div>
    );
}
