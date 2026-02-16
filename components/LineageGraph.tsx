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
    NodeTypes,
} from 'reactflow';
import 'reactflow/dist/style.css';

import LineageNode from '@/components/lineage/LineageNode';

const nodeTypes: NodeTypes = {
    default: LineageNode,
    input: LineageNode,
    output: LineageNode,
    tableNode: LineageNode,
};

interface LineageGraphProps {
    initialNodes: Node[];
    initialEdges: Edge[];
    onNodeClick?: (nodeId: string, nodeType: string, nodeLabel?: string) => void;
}

export default function LineageGraph({ initialNodes, initialEdges, onNodeClick }: LineageGraphProps) {
    // Inject click handler into node data
    const nodesWithHandler = React.useMemo(() => {
        return initialNodes.map(node => ({
            ...node,
            data: {
                ...node.data,
                // Only inject if not already present (to avoid overwrite loops if logic changes)
                onNodeClick: (id: string) => onNodeClick?.(id, node.type || 'TABLE', String(node.data?.label || id)),
                onHeaderClick: (label: string) => onNodeClick?.(node.id, node.type || 'TABLE', label),
            }
        }));
    }, [initialNodes, onNodeClick]);

    const [nodes, setNodes, onNodesChange] = useNodesState(nodesWithHandler);
    const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

    const onConnect = useCallback(
        (params: Connection) => setEdges((eds) => addEdge(params, eds)),
        [setEdges]
    );

    // Update effect if props change (e.g. re-parse)
    React.useEffect(() => {
        setNodes(nodesWithHandler);
        setEdges(initialEdges);
    }, [nodesWithHandler, initialEdges, setNodes, setEdges]);

    // React Flow-level node click handler (alternative/augmentative)
    const onReactFlowNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
        if (onNodeClick) {
            onNodeClick(node.id, node.type || 'TABLE', String(node.data?.label || node.id));
        }
    }, [onNodeClick]);

    return (
        <div style={{ width: '100%', height: '100%' }}>
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeClick={onReactFlowNodeClick}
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
