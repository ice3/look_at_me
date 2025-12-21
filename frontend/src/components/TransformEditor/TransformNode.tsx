import { memo, useCallback } from 'react';
import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react';
import type { TransformNode as TransformNodeType } from './types';

const nodeStyle: React.CSSProperties = {
  background: '#1e1e2e',
  border: '1px solid #45475a',
  borderRadius: '8px',
  padding: '8px 12px',
  minWidth: '180px',
  fontSize: '12px',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '8px',
  paddingBottom: '6px',
  borderBottom: '1px solid #45475a',
};

const labelStyle: React.CSSProperties = {
  fontWeight: 600,
  color: '#cdd6f4',
};

const deleteButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: '#f38ba8',
  cursor: 'pointer',
  fontSize: '14px',
  padding: '0 4px',
};

const paramRowStyle: React.CSSProperties = {
  marginBottom: '8px',
};

const paramLabelStyle: React.CSSProperties = {
  color: '#a6adc8',
  fontSize: '11px',
  marginBottom: '4px',
  display: 'block',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: '#313244',
  border: '1px solid #45475a',
  borderRadius: '4px',
  padding: '4px 6px',
  color: '#cdd6f4',
  fontSize: '11px',
  boxSizing: 'border-box',
};

const arrayContainerStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
};

const arrayItemStyle: React.CSSProperties = {
  display: 'flex',
  gap: '4px',
  alignItems: 'center',
};

const arrayInputStyle: React.CSSProperties = {
  ...inputStyle,
  flex: 1,
  width: 'auto',
};

const smallButtonStyle: React.CSSProperties = {
  background: '#313244',
  border: '1px solid #45475a',
  borderRadius: '4px',
  color: '#cdd6f4',
  cursor: 'pointer',
  fontSize: '12px',
  padding: '2px 8px',
  lineHeight: 1,
};

const addButtonStyle: React.CSSProperties = {
  ...smallButtonStyle,
  color: '#a6e3a1',
  marginTop: '4px',
};

const removeButtonStyle: React.CSSProperties = {
  ...smallButtonStyle,
  color: '#f38ba8',
  padding: '2px 6px',
};

const resultStyle: React.CSSProperties = {
  marginTop: '8px',
  padding: '6px',
  background: '#313244',
  borderRadius: '4px',
  fontSize: '10px',
  color: '#a6e3a1',
  maxHeight: '60px',
  overflow: 'auto',
  wordBreak: 'break-all',
};

const errorStyle: React.CSSProperties = {
  ...resultStyle,
  color: '#f38ba8',
};

function TransformNodeComponent({ id, data }: NodeProps<TransformNodeType>) {
  const { setNodes } = useReactFlow();

  const handleDelete = useCallback(() => {
    setNodes((nodes) => nodes.filter((n) => n.id !== id));
  }, [id, setNodes]);

  const updateParams = useCallback(
    (paramName: string, value: unknown) => {
      setNodes((nodes) =>
        nodes.map((node) => {
          if (node.id === id && node.type === 'transform') {
            const nodeData = node.data as TransformNodeType['data'];
            return {
              ...node,
              data: {
                ...nodeData,
                params: {
                  ...nodeData.params,
                  [paramName]: value,
                },
              },
            };
          }
          return node;
        })
      );
    },
    [id, setNodes]
  );

  const handleParamChange = useCallback(
    (paramName: string, value: string) => {
      const schema = data.paramsSchema.find((p) => p.name === paramName);
      let parsedValue: unknown = value;

      if (schema?.type === 'number') {
        parsedValue = value === '' ? undefined : Number(value);
      } else if (schema?.type === 'boolean') {
        parsedValue = value === 'true';
      }

      updateParams(paramName, parsedValue);
    },
    [data.paramsSchema, updateParams]
  );

  // Array handlers
  const handleArrayItemChange = useCallback(
    (paramName: string, index: number, value: string) => {
      const currentArray = (data.params[paramName] as string[]) || [];
      const newArray = [...currentArray];
      newArray[index] = value;
      updateParams(paramName, newArray);
    },
    [data.params, updateParams]
  );

  const handleArrayItemAdd = useCallback(
    (paramName: string) => {
      const currentArray = (data.params[paramName] as string[]) || [];
      updateParams(paramName, [...currentArray, '']);
    },
    [data.params, updateParams]
  );

  const handleArrayItemRemove = useCallback(
    (paramName: string, index: number) => {
      const currentArray = (data.params[paramName] as string[]) || [];
      const newArray = currentArray.filter((_, i) => i !== index);
      updateParams(paramName, newArray);
    },
    [data.params, updateParams]
  );

  const formatValue = (value: unknown): string => {
    if (value === undefined || value === null) return '';
    return String(value);
  };

  const renderArrayParam = (paramName: string, required: boolean) => {
    const currentArray = (data.params[paramName] as string[]) || [];

    return (
      <div style={arrayContainerStyle}>
        {currentArray.map((item, index) => (
          <div key={index} style={arrayItemStyle}>
            <span style={{ color: '#6c7086', fontSize: '10px', width: '16px' }}>
              {index + 1}.
            </span>
            <input
              style={arrayInputStyle}
              type="text"
              value={item}
              placeholder={`key ${index + 1}`}
              onChange={(e) => handleArrayItemChange(paramName, index, e.target.value)}
            />
            <button
              style={removeButtonStyle}
              onClick={() => handleArrayItemRemove(paramName, index)}
              title="Remove"
            >
              −
            </button>
          </div>
        ))}
        <button
          style={addButtonStyle}
          onClick={() => handleArrayItemAdd(paramName)}
        >
          + Add key
        </button>
        {required && currentArray.length === 0 && (
          <span style={{ color: '#f38ba8', fontSize: '10px' }}>
            At least one key required
          </span>
        )}
      </div>
    );
  };

  return (
    <div style={nodeStyle}>
      <Handle type="target" position={Position.Left} />

      <div style={headerStyle}>
        <span style={labelStyle}>{data.label}</span>
        <button style={deleteButtonStyle} onClick={handleDelete} title="Delete">
          ×
        </button>
      </div>

      {data.paramsSchema.map((param) => (
        <div key={param.name} style={paramRowStyle}>
          <label style={paramLabelStyle} title={param.description}>
            {param.name}
            {param.required && <span style={{ color: '#f38ba8' }}>*</span>}
          </label>

          {param.type === 'array' ? (
            renderArrayParam(param.name, param.required)
          ) : param.type === 'boolean' ? (
            <select
              style={inputStyle}
              value={String(data.params[param.name] ?? param.default ?? false)}
              onChange={(e) => handleParamChange(param.name, e.target.value)}
            >
              <option value="false">false</option>
              <option value="true">true</option>
            </select>
          ) : (
            <input
              style={inputStyle}
              type={param.type === 'number' ? 'number' : 'text'}
              placeholder={formatValue(param.default)}
              value={formatValue(data.params[param.name])}
              onChange={(e) => handleParamChange(param.name, e.target.value)}
            />
          )}
        </div>
      ))}

      {data.error && <div style={errorStyle}>{data.error}</div>}
      {data.result !== undefined && !data.error && (
        <div style={resultStyle}>
          {typeof data.result === 'object'
            ? JSON.stringify(data.result)
            : String(data.result)}
        </div>
      )}

      <Handle type="source" position={Position.Right} />
    </div>
  );
}

export const TransformNode = memo(TransformNodeComponent);
