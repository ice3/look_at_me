import { useEffect, useState } from 'react';
import { useDashboardStore, useSourceStore, useDerivedSourceStore } from '../../stores';
import { useSSE } from '../../hooks';
import { DashboardGrid } from './DashboardGrid';
import { DerivedSourceEditor } from '../DerivedSourceEditor';
import { ControlPanel } from '../Controls';
import type { WidgetType, DerivedSource } from '../../types';

export function Dashboard() {
  const dashboards = useDashboardStore((state) => state.dashboards);
  const currentDashboard = useDashboardStore((state) => state.currentDashboard);
  const isLoading = useDashboardStore((state) => state.isLoading);
  const isSaving = useDashboardStore((state) => state.isSaving);
  const error = useDashboardStore((state) => state.error);
  const fetchDashboards = useDashboardStore((state) => state.fetchDashboards);
  const loadDashboard = useDashboardStore((state) => state.loadDashboard);
  const createDashboard = useDashboardStore((state) => state.createDashboard);
  const addWidget = useDashboardStore((state) => state.addWidget);

  const sources = useSourceStore((state) => state.sources);
  const sourcesError = useSourceStore((state) => state.error);
  const derivedSources = useDerivedSourceStore((state) => state.derivedSources);
  const fetchDerivedSources = useDerivedSourceStore((state) => state.fetchDerivedSources);

  const [newDashboardName, setNewDashboardName] = useState('');
  const [selectedSource, setSelectedSource] = useState('');
  const [selectedWidgetType, setSelectedWidgetType] = useState<WidgetType>('text');
  const [showDerivedEditor, setShowDerivedEditor] = useState(false);
  const [editingDerivedSource, setEditingDerivedSource] = useState<DerivedSource | undefined>();

  // SSE subscription to all sources used by widgets
  const widgetSourceIds = currentDashboard?.widgets.map((w) => w.source_id) || [];
  const uniqueSourceIds = [...new Set(widgetSourceIds)];

  const { isConnected } = useSSE({
    sourceIds: uniqueSourceIds,
    enabled: uniqueSourceIds.length > 0,
  });

  useEffect(() => {
    fetchDashboards();
    useSourceStore.getState().fetchSources();
    fetchDerivedSources();
  }, [fetchDashboards, fetchDerivedSources]);

  const handleCreateDashboard = async () => {
    if (!newDashboardName.trim()) return;
    await createDashboard({ name: newDashboardName.trim() });
    setNewDashboardName('');
  };

  const handleAddWidget = async () => {
    if (!selectedSource) return;

    // Look in both original sources and derived sources
    const source = sources.find((s) => s.id === selectedSource);
    const derivedSource = derivedSources.find((s) => s.id === selectedSource);
    const sourceName = source?.name || derivedSource?.name || selectedSource;

    // Adjust default size based on widget type
    const sizes: Record<WidgetType, { w: number; h: number }> = {
      text: { w: 3, h: 2 },
      line_chart: { w: 6, h: 4 },
      xy_scatter: { w: 6, h: 5 },
      histogram: { w: 5, h: 4 },
      history_text: { w: 4, h: 5 },
    };
    const size = sizes[selectedWidgetType] || { w: 4, h: 3 };

    await addWidget({
      type: selectedWidgetType,
      name: `${sourceName} (${selectedWidgetType})`,
      source_id: selectedSource,
      position: { x: 0, y: 0, ...size },
    });
    setSelectedSource('');
  };

  const handleOpenDerivedEditor = (derivedSource?: DerivedSource) => {
    setEditingDerivedSource(derivedSource);
    setShowDerivedEditor(true);
  };

  const handleCloseDerivedEditor = () => {
    setShowDerivedEditor(false);
    setEditingDerivedSource(undefined);
  };

  return (
    <div style={{ display: 'flex', height: '100vh', color: '#fff' }}>
      {/* Sidebar */}
      <div
        style={{
          width: '280px',
          backgroundColor: '#1a1a1a',
          borderRight: '1px solid #333',
          padding: '16px',
          overflowY: 'auto',
        }}
      >
        <h2 style={{ margin: '0 0 16px', fontSize: '1.2em' }}>Dashboards</h2>

        {/* Dashboard list */}
        <div style={{ marginBottom: '24px' }}>
          {dashboards.map((d) => (
            <div
              key={d.id}
              onClick={() => loadDashboard(d.id)}
              style={{
                padding: '10px 12px',
                marginBottom: '4px',
                backgroundColor:
                  currentDashboard?.id === d.id ? '#2a4a2a' : '#252525',
                borderRadius: '4px',
                cursor: 'pointer',
                border:
                  currentDashboard?.id === d.id
                    ? '1px solid #4caf50'
                    : '1px solid transparent',
              }}
            >
              <div style={{ fontWeight: 500 }}>{d.name}</div>
              <div style={{ fontSize: '0.8em', color: '#888' }}>
                {d.widget_count} widget{d.widget_count !== 1 ? 's' : ''}
              </div>
            </div>
          ))}
        </div>

        {/* Create dashboard */}
        <div style={{ marginBottom: '24px' }}>
          <input
            type="text"
            value={newDashboardName}
            onChange={(e) => setNewDashboardName(e.target.value)}
            placeholder="New dashboard name"
            style={{
              width: '100%',
              padding: '8px',
              backgroundColor: '#2a2a2a',
              border: '1px solid #444',
              borderRadius: '4px',
              color: '#fff',
              marginBottom: '8px',
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleCreateDashboard()}
          />
          <button
            onClick={handleCreateDashboard}
            disabled={!newDashboardName.trim()}
            style={{
              width: '100%',
              padding: '8px',
              backgroundColor: '#4caf50',
              border: 'none',
              borderRadius: '4px',
              color: '#fff',
              cursor: newDashboardName.trim() ? 'pointer' : 'not-allowed',
              opacity: newDashboardName.trim() ? 1 : 0.5,
            }}
          >
            Create Dashboard
          </button>
        </div>

        {/* Add widget */}
        {currentDashboard && (
          <div>
            <h3 style={{ margin: '0 0 12px', fontSize: '1em' }}>Add Widget</h3>

            {/* Widget type selector */}
            <select
              value={selectedWidgetType}
              onChange={(e) => setSelectedWidgetType(e.target.value as WidgetType)}
              style={{
                width: '100%',
                padding: '8px',
                backgroundColor: '#2a2a2a',
                border: '1px solid #444',
                borderRadius: '4px',
                color: '#fff',
                marginBottom: '8px',
              }}
            >
              <option value="text">Text (dernière valeur)</option>
              <option value="line_chart">Line Chart (série temporelle)</option>
              <option value="xy_scatter">XY Scatter (coordonnées 2D)</option>
              <option value="histogram">Histogram (distribution)</option>
              <option value="history_text">History Text (historique)</option>
            </select>

            {/* Source selector */}
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              style={{
                width: '100%',
                padding: '8px',
                backgroundColor: '#2a2a2a',
                border: '1px solid #444',
                borderRadius: '4px',
                color: '#fff',
                marginBottom: '8px',
              }}
            >
              <option value="">Select source...</option>
              <optgroup label="Original Sources">
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.type})
                  </option>
                ))}
              </optgroup>
              {derivedSources.length > 0 && (
                <optgroup label="Derived Sources">
                  {derivedSources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.last_error ? '⚠️' : ''}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
              <button
                onClick={handleAddWidget}
                disabled={!selectedSource}
                style={{
                  flex: 1,
                  padding: '8px',
                  backgroundColor: '#2196f3',
                  border: 'none',
                  borderRadius: '4px',
                  color: '#fff',
                  cursor: selectedSource ? 'pointer' : 'not-allowed',
                  opacity: selectedSource ? 1 : 0.5,
                }}
              >
                Add Widget
              </button>
            </div>

            {/* Derived sources section */}
            <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #333' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.9em', color: '#888' }}>Derived Sources</span>
                <button
                  onClick={() => handleOpenDerivedEditor()}
                  style={{
                    padding: '4px 8px',
                    backgroundColor: '#9c27b0',
                    border: 'none',
                    borderRadius: '4px',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                >
                  + New
                </button>
              </div>
              {derivedSources.map((ds) => (
                <div
                  key={ds.id}
                  onClick={() => handleOpenDerivedEditor(ds)}
                  style={{
                    padding: '8px',
                    marginBottom: '4px',
                    backgroundColor: ds.last_error ? '#4a2020' : '#2a2a3a',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    border: ds.last_error ? '1px solid #f44336' : '1px solid #45475a',
                    fontSize: '0.85em',
                  }}
                >
                  <div style={{ fontWeight: 500 }}>{ds.name}</div>
                  <div style={{ fontSize: '0.8em', color: '#888' }}>
                    from: {sources.find(s => s.id === ds.parent_source_id)?.name || ds.parent_source_id}
                  </div>
                  {ds.last_error && (
                    <div style={{ fontSize: '0.75em', color: '#f44336', marginTop: '4px' }}>
                      Error: {ds.last_error.slice(0, 50)}...
                    </div>
                  )}
                </div>
              ))}
              {derivedSources.length === 0 && (
                <div style={{ fontSize: '0.8em', color: '#666', fontStyle: 'italic' }}>
                  No derived sources yet
                </div>
              )}
            </div>
          </div>
        )}

        {/* Control Panel */}
        <div style={{ marginTop: '24px' }}>
          <ControlPanel />
        </div>

        {/* Status */}
        <div style={{ marginTop: '24px', fontSize: '0.8em', color: '#666' }}>
          {isLoading && <div>Loading...</div>}
          {isSaving && <div>Saving...</div>}
          {error && <div style={{ color: '#f44336' }}>{error}</div>}
          <div style={{ marginTop: '8px' }}>
            Backend:{' '}
            <span style={{ color: sourcesError ? '#f44336' : '#4caf50' }}>
              {sourcesError ? 'Disconnected' : 'Connected'}
            </span>
          </div>
          <div style={{ marginTop: '4px' }}>
            Stream:{' '}
            <span style={{
              color: uniqueSourceIds.length === 0
                ? '#888'
                : isConnected
                  ? '#4caf50'
                  : '#f44336'
            }}>
              {uniqueSourceIds.length === 0
                ? 'No sources'
                : isConnected
                  ? 'Connected'
                  : 'Disconnected'}
            </span>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div style={{ flex: 1, padding: '16px', overflowY: 'auto' }}>
        {currentDashboard && (
          <h1 style={{ margin: '0 0 16px', fontSize: '1.5em' }}>
            {currentDashboard.name}
          </h1>
        )}
        <DashboardGrid />
      </div>

      {/* Derived Source Editor Modal */}
      {showDerivedEditor && (
        <DerivedSourceEditor
          derivedSource={editingDerivedSource}
          onClose={handleCloseDerivedEditor}
        />
      )}
    </div>
  );
}
