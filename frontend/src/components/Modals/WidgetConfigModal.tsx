import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { WidgetConfig } from '../../types';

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
  width: '500px',
  maxWidth: '90%',
  maxHeight: '90vh',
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
  overflowY: 'auto',
};

const sectionStyle: React.CSSProperties = {
  marginBottom: '24px',
};

const sectionTitleStyle: React.CSSProperties = {
  color: '#89b4fa',
  fontSize: '14px',
  fontWeight: 600,
  marginBottom: '12px',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const fieldStyle: React.CSSProperties = {
  marginBottom: '12px',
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
  boxSizing: 'border-box',
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  gap: '12px',
};

const halfFieldStyle: React.CSSProperties = {
  flex: 1,
  marginBottom: '12px',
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

const checkboxRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  marginBottom: '12px',
};

export function WidgetConfigModal({
  widget,
  isOpen,
  onClose,
  onSave,
}: WidgetConfigModalProps) {
  const [name, setName] = useState(widget.name);
  const [options, setOptions] = useState<Record<string, unknown>>(widget.options || {});

  useEffect(() => {
    setName(widget.name);
    setOptions(widget.options || {});
  }, [widget]);

  const updateOption = (key: string, value: unknown) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const getNumberOption = (key: string): string => {
    const val = options[key];
    if (val === undefined || val === null || val === '') return '';
    return String(val);
  };

  const setNumberOption = (key: string, value: string) => {
    if (value === '') {
      const newOptions = { ...options };
      delete newOptions[key];
      setOptions(newOptions);
    } else {
      updateOption(key, parseFloat(value));
    }
  };

  const handleSave = () => {
    onSave({ name, options });
    onClose();
  };

  if (!isOpen) return null;

  const renderXYScatterOptions = () => (
    <>
      <div style={sectionStyle}>
        <div style={sectionTitleStyle}>Axes Limits</div>
        <div style={rowStyle}>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>X Min</label>
            <input
              style={inputStyle}
              type="number"
              value={getNumberOption('xMin')}
              onChange={(e) => setNumberOption('xMin', e.target.value)}
              placeholder="Auto"
            />
          </div>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>X Max</label>
            <input
              style={inputStyle}
              type="number"
              value={getNumberOption('xMax')}
              onChange={(e) => setNumberOption('xMax', e.target.value)}
              placeholder="Auto"
            />
          </div>
        </div>
        <div style={rowStyle}>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>Y Min</label>
            <input
              style={inputStyle}
              type="number"
              value={getNumberOption('yMin')}
              onChange={(e) => setNumberOption('yMin', e.target.value)}
              placeholder="Auto"
            />
          </div>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>Y Max</label>
            <input
              style={inputStyle}
              type="number"
              value={getNumberOption('yMax')}
              onChange={(e) => setNumberOption('yMax', e.target.value)}
              placeholder="Auto"
            />
          </div>
        </div>
      </div>

      <div style={sectionStyle}>
        <div style={sectionTitleStyle}>Display</div>
        <div style={rowStyle}>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>Trail Length</label>
            <input
              style={inputStyle}
              type="number"
              min="1"
              value={getNumberOption('trailLength') || '1'}
              onChange={(e) => setNumberOption('trailLength', e.target.value)}
            />
          </div>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>Point Size</label>
            <input
              style={inputStyle}
              type="number"
              min="1"
              value={getNumberOption('pointSize') || '8'}
              onChange={(e) => setNumberOption('pointSize', e.target.value)}
            />
          </div>
        </div>
        <div style={checkboxRowStyle}>
          <input
            type="checkbox"
            id="showTrail"
            checked={options.showTrail !== false && (options.trailLength as number || 1) > 1}
            onChange={(e) => updateOption('showTrail', e.target.checked)}
          />
          <label htmlFor="showTrail" style={{ color: '#cdd6f4', fontSize: '14px' }}>
            Show trail line
          </label>
        </div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Color</label>
          <input
            style={{ ...inputStyle, width: '100px' }}
            type="color"
            value={(options.color as string) || '#a6e3a1'}
            onChange={(e) => updateOption('color', e.target.value)}
          />
        </div>
      </div>

      <div style={sectionStyle}>
        <div style={sectionTitleStyle}>Data Fields</div>
        <div style={rowStyle}>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>X Field</label>
            <input
              style={inputStyle}
              value={(options.xField as string) || 'x'}
              onChange={(e) => updateOption('xField', e.target.value)}
            />
          </div>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>Y Field</label>
            <input
              style={inputStyle}
              value={(options.yField as string) || 'y'}
              onChange={(e) => updateOption('yField', e.target.value)}
            />
          </div>
        </div>
      </div>
    </>
  );

  const renderLineChartOptions = () => (
    <>
      <div style={sectionStyle}>
        <div style={sectionTitleStyle}>Display</div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Window Size (points)</label>
          <input
            style={inputStyle}
            type="number"
            min="10"
            value={getNumberOption('windowSize') || '100'}
            onChange={(e) => setNumberOption('windowSize', e.target.value)}
          />
        </div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Color</label>
          <input
            style={{ ...inputStyle, width: '100px' }}
            type="color"
            value={(options.color as string) || '#89b4fa'}
            onChange={(e) => updateOption('color', e.target.value)}
          />
        </div>
        <div style={checkboxRowStyle}>
          <input
            type="checkbox"
            id="showGrid"
            checked={options.showGrid !== false}
            onChange={(e) => updateOption('showGrid', e.target.checked)}
          />
          <label htmlFor="showGrid" style={{ color: '#cdd6f4', fontSize: '14px' }}>
            Show grid
          </label>
        </div>
      </div>
    </>
  );

  const renderHistogramOptions = () => (
    <>
      <div style={sectionStyle}>
        <div style={sectionTitleStyle}>Display</div>
        <div style={rowStyle}>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>Window Size</label>
            <input
              style={inputStyle}
              type="number"
              min="10"
              value={getNumberOption('windowSize') || '100'}
              onChange={(e) => setNumberOption('windowSize', e.target.value)}
            />
          </div>
          <div style={halfFieldStyle}>
            <label style={labelStyle}>Bins</label>
            <input
              style={inputStyle}
              type="number"
              min="5"
              value={getNumberOption('bins') || '20'}
              onChange={(e) => setNumberOption('bins', e.target.value)}
            />
          </div>
        </div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Color</label>
          <input
            style={{ ...inputStyle, width: '100px' }}
            type="color"
            value={(options.color as string) || '#f9e2af'}
            onChange={(e) => updateOption('color', e.target.value)}
          />
        </div>
      </div>
    </>
  );

  const renderHistoryTextOptions = () => (
    <>
      <div style={sectionStyle}>
        <div style={sectionTitleStyle}>Display</div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Max Lines</label>
          <input
            style={inputStyle}
            type="number"
            min="10"
            value={getNumberOption('maxLines') || '100'}
            onChange={(e) => setNumberOption('maxLines', e.target.value)}
          />
        </div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Font Size</label>
          <input
            style={inputStyle}
            value={(options.fontSize as string) || '12px'}
            onChange={(e) => updateOption('fontSize', e.target.value)}
            placeholder="12px"
          />
        </div>
        <div style={checkboxRowStyle}>
          <input
            type="checkbox"
            id="autoScroll"
            checked={options.autoScroll !== false}
            onChange={(e) => updateOption('autoScroll', e.target.checked)}
          />
          <label htmlFor="autoScroll" style={{ color: '#cdd6f4', fontSize: '14px' }}>
            Auto-scroll to bottom
          </label>
        </div>
      </div>
    </>
  );

  const renderTextOptions = () => (
    <>
      <div style={sectionStyle}>
        <div style={sectionTitleStyle}>Display</div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Font Size</label>
          <input
            style={inputStyle}
            value={(options.fontSize as string) || '24px'}
            onChange={(e) => updateOption('fontSize', e.target.value)}
            placeholder="24px"
          />
        </div>
      </div>
    </>
  );

  const renderOptionsForType = () => {
    switch (widget.type) {
      case 'xy_scatter':
        return renderXYScatterOptions();
      case 'line_chart':
        return renderLineChartOptions();
      case 'histogram':
        return renderHistogramOptions();
      case 'history_text':
        return renderHistoryTextOptions();
      case 'text':
        return renderTextOptions();
      default:
        return (
          <p style={{ color: '#6c7086', fontStyle: 'italic' }}>
            No options available for this widget type.
          </p>
        );
    }
  };

  const modalContent = (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h2 style={titleStyle}>Widget Settings</h2>
          <button style={closeButtonStyle} onClick={onClose}>
            ×
          </button>
        </div>

        <div style={bodyStyle}>
          <div style={sectionStyle}>
            <div style={sectionTitleStyle}>General</div>
            <div style={fieldStyle}>
              <label style={labelStyle}>Name</label>
              <input
                style={inputStyle}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Widget name"
              />
            </div>
            <div style={rowStyle}>
              <div style={halfFieldStyle}>
                <label style={labelStyle}>Source</label>
                <input
                  style={{ ...inputStyle, background: '#45475a' }}
                  value={widget.source_id}
                  disabled
                />
              </div>
              <div style={halfFieldStyle}>
                <label style={labelStyle}>Type</label>
                <input
                  style={{ ...inputStyle, background: '#45475a' }}
                  value={widget.type}
                  disabled
                />
              </div>
            </div>
          </div>

          {renderOptionsForType()}
        </div>

        <div style={footerStyle}>
          <button style={cancelButtonStyle} onClick={onClose}>
            Cancel
          </button>
          <button style={saveButtonStyle} onClick={handleSave}>
            Save
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
