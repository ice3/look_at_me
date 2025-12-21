import { memo, useCallback } from 'react';
import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react';
import type { SourceNode as SourceNodeType } from './types';

const nodeStyle: React.CSSProperties = {
  background: '#1e1e2e',
  border: '2px solid #89b4fa',
  borderRadius: '8px',
  padding: '10px 14px',
  minWidth: '180px',
  fontSize: '12px',
};

const labelStyle: React.CSSProperties = {
  fontWeight: 600,
  color: '#89b4fa',
  marginBottom: '8px',
  display: 'block',
};

const textareaStyle: React.CSSProperties = {
  width: '100%',
  background: '#313244',
  border: '1px solid #45475a',
  borderRadius: '4px',
  padding: '8px',
  color: '#cdd6f4',
  fontSize: '11px',
  fontFamily: 'monospace',
  resize: 'vertical',
  minHeight: '60px',
};

function SourceNodeComponent({ id, data }: NodeProps<SourceNodeType>) {
  const { setNodes } = useReactFlow();

  const handleChange = useCallback(
    (value: string) => {
      setNodes((nodes) =>
        nodes.map((node) => {
          if (node.id === id) {
            let parsed: unknown = value;
            try {
              parsed = JSON.parse(value);
            } catch {
              // Keep as string if not valid JSON
            }
            return {
              ...node,
              data: {
                ...node.data,
                sampleData: parsed,
              },
            };
          }
          return node;
        })
      );
    },
    [id, setNodes]
  );

  const displayValue =
    typeof data.sampleData === 'string'
      ? data.sampleData
      : JSON.stringify(data.sampleData, null, 2);

  return (
    <div style={nodeStyle}>
      <span style={labelStyle}>Source Data</span>
      <textarea
        style={textareaStyle}
        value={displayValue}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Enter sample data..."
      />
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

export const SourceNode = memo(SourceNodeComponent);
