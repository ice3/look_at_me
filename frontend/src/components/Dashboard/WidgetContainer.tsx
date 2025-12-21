import { useState } from 'react';
import { useDashboardStore } from '../../stores';
import { TextWidget, LineChart, XYScatter, Histogram, HistoryText } from '../Widgets';
import { WidgetConfigModal } from '../Modals';
import type { WidgetConfig } from '../../types';

interface WidgetContainerProps {
  widget: WidgetConfig;
}

export function WidgetContainer({ widget }: WidgetContainerProps) {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const removeWidget = useDashboardStore((state) => state.removeWidget);
  const updateWidget = useDashboardStore((state) => state.updateWidget);
  const currentDashboard = useDashboardStore((state) => state.currentDashboard);

  const handleDelete = () => {
    if (confirm(`Delete widget "${widget.name}"?`)) {
      removeWidget(widget.id);
    }
  };

  const renderWidget = () => {
    switch (widget.type) {
      case 'text':
        return <TextWidget widget={widget} />;
      case 'line_chart':
        return <LineChart widget={widget} />;
      case 'xy_scatter':
        return <XYScatter widget={widget} />;
      case 'histogram':
        return <Histogram widget={widget} />;
      case 'history_text':
        return <HistoryText widget={widget} />;
      default:
        return <div style={{ color: '#888' }}>Unknown widget type: {widget.type}</div>;
    }
  };

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#1e1e1e',
        borderRadius: '8px',
        border: '1px solid #333',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        className="widget-header"
        style={{
          padding: '8px 12px',
          backgroundColor: '#2a2a2a',
          borderBottom: '1px solid #333',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'move',
        }}
      >
        <span style={{ color: '#fff', fontWeight: 500, fontSize: '0.9em' }}>
          {widget.name}
        </span>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => setIsConfigOpen(true)}
            style={{
              background: 'none',
              border: 'none',
              color: '#888',
              cursor: 'pointer',
              padding: '2px 6px',
              fontSize: '0.8em',
            }}
            title="Configure widget"
          >
            ⚙
          </button>
          <button
            onClick={handleDelete}
            style={{
              background: 'none',
              border: 'none',
              color: '#888',
              cursor: 'pointer',
              padding: '2px 6px',
              fontSize: '0.8em',
            }}
            title="Delete widget"
          >
            ×
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        style={{
          flex: 1,
          padding: widget.type === 'text' ? '12px' : '4px',
          overflow: 'hidden',
        }}
      >
        {renderWidget()}
      </div>

      {/* Footer - source info */}
      <div
        style={{
          padding: '4px 12px',
          borderTop: '1px solid #333',
          fontSize: '0.75em',
          color: '#666',
        }}
      >
        Source: {widget.source_id}
      </div>

      {/* Config Modal */}
      {currentDashboard && (
        <WidgetConfigModal
          widget={widget}
          dashboardId={currentDashboard.id}
          isOpen={isConfigOpen}
          onClose={() => setIsConfigOpen(false)}
          onSave={(updates) => updateWidget(widget.id, updates)}
        />
      )}
    </div>
  );
}
