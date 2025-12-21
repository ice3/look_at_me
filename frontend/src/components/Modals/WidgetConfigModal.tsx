import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { TransformEditor } from '../TransformEditor';
import type { WidgetConfig, TransformPipeline } from '../../types';
import { useDataStore } from '../../stores';

interface WidgetConfigModalProps {
  widget: WidgetConfig;
  dashboardId: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updates: Partial<WidgetConfig>) => void;
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.7)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
};

const modalStyle: React.CSSProperties = {
  background: '#1e1e2e',
  borderRadius: '12px',
  width: 'calc(100% - 80px)',
  height: 'calc(100% - 80px)',
  maxWidth: '1400px',
  maxHeight: '900px',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '16px 20px',
  borderBottom: '1px solid #45475a',
};

const titleStyle: React.CSSProperties = {
  color: '#cdd6f4',
  fontSize: '18px',
  fontWeight: 600,
  margin: 0,
};

const closeButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: '#a6adc8',
  fontSize: '24px',
  cursor: 'pointer',
  padding: '4px 8px',
};

const bodyStyle: React.CSSProperties = {
  padding: '20px',
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
};

const tabsStyle: React.CSSProperties = {
  display: 'flex',
  gap: '8px',
  marginBottom: '20px',
};

const tabStyle: React.CSSProperties = {
  padding: '8px 16px',
  background: '#313244',
  border: 'none',
  borderRadius: '6px',
  color: '#a6adc8',
  cursor: 'pointer',
  fontSize: '14px',
};

const activeTabStyle: React.CSSProperties = {
  ...tabStyle,
  background: '#89b4fa',
  color: '#1e1e2e',
};

const fieldStyle: React.CSSProperties = {
  marginBottom: '16px',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  color: '#a6adc8',
  fontSize: '13px',
  marginBottom: '6px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  background: '#313244',
  border: '1px solid #45475a',
  borderRadius: '6px',
  color: '#cdd6f4',
  fontSize: '14px',
};

const footerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '12px',
  padding: '16px 20px',
  borderTop: '1px solid #45475a',
};

const buttonStyle: React.CSSProperties = {
  padding: '10px 20px',
  borderRadius: '6px',
  border: 'none',
  fontSize: '14px',
  fontWeight: 500,
  cursor: 'pointer',
};

const cancelButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  background: '#313244',
  color: '#cdd6f4',
};

const saveButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  background: '#a6e3a1',
  color: '#1e1e2e',
};

type Tab = 'general' | 'transform' | 'options';

export function WidgetConfigModal({
  widget,
  isOpen,
  onClose,
  onSave,
}: WidgetConfigModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('transform');
  const [name, setName] = useState(widget.name);
  const [pipeline, setPipeline] = useState<TransformPipeline>(
    widget.transform_pipeline || { steps: [] }
  );

  // Get sample data from the data store
  const latestPoint = useDataStore((state) => {
    const points = state.data[widget.source_id];
    return points?.[points.length - 1];
  });

  const sampleData = latestPoint?.raw_data ?? '"sample data"';

  useEffect(() => {
    console.log('[WidgetConfigModal] Widget changed, pipeline:', widget.transform_pipeline);
    setName(widget.name);
    setPipeline(widget.transform_pipeline || { steps: [] });
  }, [widget]);

  const handlePipelineChange = useCallback((newPipeline: TransformPipeline) => {
    setPipeline(newPipeline);
  }, []);

  const handleSave = () => {
    console.log('[WidgetConfigModal] Saving pipeline:', pipeline);
    onSave({
      name,
      transform_pipeline: pipeline,
    });
    onClose();
  };

  if (!isOpen) return null;

  const modalContent = (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h2 style={titleStyle}>Configure Widget: {widget.name}</h2>
          <button style={closeButtonStyle} onClick={onClose}>
            ×
          </button>
        </div>

        <div style={bodyStyle}>
          <div style={tabsStyle}>
            <button
              style={activeTab === 'general' ? activeTabStyle : tabStyle}
              onClick={() => setActiveTab('general')}
            >
              General
            </button>
            <button
              style={activeTab === 'transform' ? activeTabStyle : tabStyle}
              onClick={() => setActiveTab('transform')}
            >
              Transform
            </button>
            <button
              style={activeTab === 'options' ? activeTabStyle : tabStyle}
              onClick={() => setActiveTab('options')}
            >
              Options
            </button>
          </div>

          {activeTab === 'general' && (
            <div style={{ overflowY: 'auto' }}>
              <div style={fieldStyle}>
                <label style={labelStyle}>Widget Name</label>
                <input
                  style={inputStyle}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter widget name"
                />
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Source</label>
                <input
                  style={{ ...inputStyle, background: '#45475a' }}
                  value={widget.source_id}
                  disabled
                />
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Type</label>
                <input
                  style={{ ...inputStyle, background: '#45475a' }}
                  value={widget.type}
                  disabled
                />
              </div>
            </div>
          )}

          {activeTab === 'transform' && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <p style={{ color: '#a6adc8', fontSize: '13px', marginBottom: '16px', flexShrink: 0 }}>
                Drag transformations from the palette and connect them to build your pipeline.
                The result is previewed in real-time.
              </p>
              <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <TransformEditor
                  key={`editor-${widget.id}-${pipeline.steps?.length ?? 0}`}
                  initialPipeline={pipeline}
                  sampleData={sampleData}
                  onChange={handlePipelineChange}
                />
              </div>
            </div>
          )}

          {activeTab === 'options' && (
            <div style={{ overflowY: 'auto' }}>
              <p style={{ color: '#6c7086', fontStyle: 'italic' }}>
                Widget-specific options coming soon...
              </p>
            </div>
          )}
        </div>

        <div style={footerStyle}>
          <button style={cancelButtonStyle} onClick={onClose}>
            Cancel
          </button>
          <button style={saveButtonStyle} onClick={handleSave}>
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
