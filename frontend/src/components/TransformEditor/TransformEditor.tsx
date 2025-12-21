import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Controls,
  useNodesState,
  useEdgesState,
  addEdge,
  type Connection,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './TransformEditor.css';

import { TransformNode } from './TransformNode';
import { SourceNode } from './SourceNode';
import { OutputNode } from './OutputNode';
import { NodePalette } from './NodePalette';
import type {
  TransformDefinition,
  TransformNodeData,
  SourceNodeData,
  OutputNodeData,
  FlowNode,
  FlowEdge,
} from './types';
import { applyTransform } from '../../hooks/useTransformedData';
import type { TransformPipeline, TransformStep, NodePosition } from '../../types';

interface TransformEditorProps {
  initialPipeline?: TransformPipeline;
  sampleData?: unknown;
  onChange?: (pipeline: TransformPipeline) => void;
}

const nodeTypes = {
  transform: TransformNode,
  source: SourceNode,
  output: OutputNode,
};

const containerStyle: React.CSSProperties = {
  display: 'flex',
  height: '100%',
  minHeight: '300px',
  background: '#11111b',
  borderRadius: '8px',
  overflow: 'hidden',
  border: '1px solid #45475a',
};

const flowContainerStyle: React.CSSProperties = {
  flex: 1,
  height: '100%',
};

// Initial nodes
const createInitialNodes = (sampleData: unknown): FlowNode[] => [
  {
    id: 'source',
    type: 'source',
    position: { x: 50, y: 150 },
    data: { label: 'Source', sampleData } as SourceNodeData,
    deletable: false,
  },
  {
    id: 'output',
    type: 'output',
    position: { x: 500, y: 150 },
    data: { label: 'Output' } as OutputNodeData,
    deletable: false,
  },
];

function TransformEditorInner({
  initialPipeline,
  sampleData = '"123 456"',
  onChange,
}: TransformEditorProps) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();
  const [transforms, setTransforms] = useState<TransformDefinition[]>([]);

  // Store computation results separately to avoid infinite loops
  const [nodeResults, setNodeResults] = useState<Record<string, unknown>>({});
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(createInitialNodes(sampleData));
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowEdge>([]);
  const [initialized, setInitialized] = useState(false);

  // Restore graph from pipeline once transforms are loaded
  useEffect(() => {
    console.log('[TransformEditor] Restoration check:', {
      initialized,
      transformsCount: transforms.length,
      pipelineSteps: initialPipeline?.steps?.length ?? 0,
    });

    if (initialized || transforms.length === 0) return;
    if (!initialPipeline?.steps?.length) {
      console.log('[TransformEditor] No pipeline steps, marking as initialized');
      setInitialized(true);
      return;
    }

    console.log('[TransformEditor] Restoring graph from pipeline:', initialPipeline.steps, 'positions:', initialPipeline.nodePositions);

    // Get saved positions or use defaults
    const savedPositions = initialPipeline.nodePositions || {};

    // Create nodes from pipeline steps
    const newNodes: FlowNode[] = createInitialNodes(sampleData);
    const newEdges: FlowEdge[] = [];
    let xPos = 220;
    let prevNodeId = 'source';

    // Update source position if saved
    const sourceNode = newNodes.find(n => n.id === 'source');
    if (sourceNode && savedPositions['source']) {
      sourceNode.position = savedPositions['source'];
    }

    initialPipeline.steps.forEach((step, index) => {
      const transform = transforms.find((t) => t.name === step.name);
      const nodeId = `transform-${index}`;

      // Use saved position or default
      const position = savedPositions[nodeId] || { x: xPos, y: 150 };

      newNodes.push({
        id: nodeId,
        type: 'transform',
        position,
        data: {
          label: step.name,
          transformName: step.name,
          params: step.params || {},
          paramsSchema: transform?.params_schema || [],
        } as TransformNodeData,
      });

      // Connect to previous node
      newEdges.push({
        id: `edge-${prevNodeId}-${nodeId}`,
        source: prevNodeId,
        target: nodeId,
        type: 'default',
      });

      prevNodeId = nodeId;
      xPos += 200;
    });

    // Connect last node to output
    newEdges.push({
      id: `edge-${prevNodeId}-output`,
      source: prevNodeId,
      target: 'output',
      type: 'default',
    });

    // Update output node position
    const outputNode = newNodes.find(n => n.id === 'output');
    if (outputNode) {
      outputNode.position = savedPositions['output'] || { x: xPos, y: 150 };
    }

    console.log('[TransformEditor] Setting restored nodes:', newNodes.length, 'edges:', newEdges.length);
    setNodes(newNodes);
    setEdges(newEdges);
    setInitialized(true);
  }, [transforms, initialPipeline, sampleData, initialized, setNodes, setEdges]);

  // Fetch available transformations
  useEffect(() => {
    fetch('/api/transformations')
      .then((res) => res.json())
      .then(setTransforms)
      .catch(console.error);
  }, []);

  // Handle connections
  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge(connection, eds));
    },
    [setEdges]
  );

  // Handle drag from palette
  const onDragStart = useCallback(
    (event: React.DragEvent, transform: TransformDefinition) => {
      event.dataTransfer.setData('application/reactflow', JSON.stringify(transform));
      event.dataTransfer.effectAllowed = 'move';
    },
    []
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const data = event.dataTransfer.getData('application/reactflow');
      if (!data) return;

      const transform: TransformDefinition = JSON.parse(data);
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode: FlowNode = {
        id: `transform-${Date.now()}`,
        type: 'transform',
        position,
        data: {
          label: transform.name,
          transformName: transform.name,
          params: {},
          paramsSchema: transform.params_schema,
        } as TransformNodeData,
      };

      setNodes((nds) => [...nds, newNode]);
    },
    [screenToFlowPosition, setNodes]
  );

  // Compute pipeline results when nodes/edges change
  // Use a stable serialization to detect real changes
  const nodesDataKey = useMemo(() => {
    return nodes.map(n => ({
      id: n.id,
      type: n.type,
      data: n.type === 'source'
        ? (n.data as SourceNodeData).sampleData
        : n.type === 'transform'
        ? (n.data as TransformNodeData).params
        : null
    }));
  }, [nodes]);

  const edgesKey = useMemo(() => {
    return edges.map(e => `${e.source}->${e.target}`).join(',');
  }, [edges]);

  // Track node positions for saving
  const positionsKey = useMemo(() => {
    return nodes.map(n => `${n.id}:${Math.round(n.position.x)},${Math.round(n.position.y)}`).join('|');
  }, [nodes]);

  // Don't compute until graph is initialized (to avoid clearing pipeline during restore)
  useEffect(() => {
    if (!initialized) return;

    console.log('[TransformEditor] Computing pipeline. Nodes:', nodes.length, 'Edges:', edges.length);

    // Find the path from source to output
    const sourceNode = nodes.find((n) => n.id === 'source');
    const outputNode = nodes.find((n) => n.id === 'output');

    if (!sourceNode || !outputNode) return;

    // Build adjacency list from edges
    const adjacency: Record<string, string> = {};
    edges.forEach((edge) => {
      adjacency[edge.source] = edge.target;
    });

    // Traverse from source to output
    const orderedSteps: TransformStep[] = [];
    const results: Record<string, unknown> = {};
    let current = 'source';
    let currentData = (sourceNode.data as SourceNodeData).sampleData;
    results['source'] = currentData;

    while (adjacency[current] && adjacency[current] !== 'output') {
      const nextId = adjacency[current];
      const nextNode = nodes.find((n) => n.id === nextId);

      if (nextNode && nextNode.type === 'transform') {
        const data = nextNode.data as TransformNodeData;
        orderedSteps.push({
          name: data.transformName,
          params: data.params,
        });

        try {
          currentData = applyTransform(currentData, {
            steps: [{ name: data.transformName, params: data.params }],
          });
          results[nextId] = currentData;
        } catch (e) {
          results[nextId] = { __error: String(e) };
          break;
        }
      }

      current = nextId;
    }

    // Check if we reached the output
    if (adjacency[current] === 'output') {
      results['output'] = currentData;
    }

    setNodeResults(results);

    // Build node positions map
    const nodePositions: Record<string, NodePosition> = {};
    nodes.forEach((node) => {
      nodePositions[node.id] = { x: node.position.x, y: node.position.y };
    });

    // Notify parent of pipeline change
    if (onChangeRef.current) {
      onChangeRef.current({ steps: orderedSteps, nodePositions });
    }
  }, [initialized, nodesDataKey, edgesKey, positionsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Merge results into nodes for display
  const nodesWithResults = useMemo(() => {
    return nodes.map((node) => {
      if (node.id === 'output') {
        return {
          ...node,
          data: {
            ...node.data,
            result: nodeResults['output'],
          },
        };
      }
      if (node.type === 'transform' && nodeResults[node.id] !== undefined) {
        const result = nodeResults[node.id];
        const isError = typeof result === 'object' && result !== null && '__error' in result;
        return {
          ...node,
          data: {
            ...node.data,
            result: isError ? undefined : result,
            error: isError ? (result as { __error: string }).__error : undefined,
          },
        };
      }
      return node;
    });
  }, [nodes, nodeResults]);

  return (
    <div style={containerStyle}>
      <NodePalette transforms={transforms} onDragStart={onDragStart} />
      <div style={flowContainerStyle} ref={reactFlowWrapper}>
        <ReactFlow<FlowNode, FlowEdge>
          nodes={nodesWithResults as FlowNode[]}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onDragOver={onDragOver}
          onDrop={onDrop}
          nodeTypes={nodeTypes}
          proOptions={{ hideAttribution: true }}
          style={{ background: '#11111b' }}
          minZoom={0.5}
          maxZoom={2}
          defaultViewport={{ x: 0, y: 0, zoom: 1 }}
        >
          <Controls />
        </ReactFlow>
      </div>
    </div>
  );
}

export function TransformEditor(props: TransformEditorProps) {
  return (
    <ReactFlowProvider>
      <TransformEditorInner {...props} />
    </ReactFlowProvider>
  );
}
