import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { OutputNode as OutputNodeType } from './types';

const nodeStyle: React.CSSProperties = {
  background: '#1e1e2e',
  border: '2px solid #a6e3a1',
  borderRadius: '8px',
  padding: '10px 14px',
  minWidth: '180px',
  fontSize: '12px',
};

const labelStyle: React.CSSProperties = {
  fontWeight: 600,
  color: '#a6e3a1',
  marginBottom: '8px',
  display: 'block',
};

const resultStyle: React.CSSProperties = {
  background: '#313244',
  border: '1px solid #45475a',
  borderRadius: '4px',
  padding: '8px',
  color: '#cdd6f4',
  fontSize: '11px',
  fontFamily: 'monospace',
  minHeight: '60px',
  maxHeight: '120px',
  overflow: 'auto',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
};

const emptyStyle: React.CSSProperties = {
  ...resultStyle,
  color: '#6c7086',
  fontStyle: 'italic',
};

function OutputNodeComponent({ data }: NodeProps<OutputNodeType>) {
  const hasResult = data.result !== undefined;

  const formatResult = (value: unknown): string => {
    if (value === undefined) return '';
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  };

  return (
    <div style={nodeStyle}>
      <Handle type="target" position={Position.Left} />
      <span style={labelStyle}>Output</span>
      <div style={hasResult ? resultStyle : emptyStyle}>
        {hasResult ? formatResult(data.result) : 'Connect nodes to see result...'}
      </div>
    </div>
  );
}

export const OutputNode = memo(OutputNodeComponent);
