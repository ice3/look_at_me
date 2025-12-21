import { useEffect, useState, useMemo, useCallback } from 'react';
import { useSourceStore, useDataStore } from '../stores';
import { useSSE } from '../hooks';
import type { DataPoint } from '../types';

interface SourceCardProps {
  sourceId: string;
  name: string;
  type: string;
  lastSeen: number;
}

function SourceCard({ sourceId, name, type, lastSeen }: SourceCardProps) {
  // Use a selector that returns the specific array or undefined
  const dataPoints = useDataStore(
    useCallback((state) => state.data[sourceId], [sourceId])
  );
  const pointCount = dataPoints?.length ?? 0;
  const latestPoint: DataPoint | undefined = dataPoints?.[dataPoints.length - 1];

  const timeSinceLastSeen = Date.now() / 1000 - lastSeen;
  const isActive = timeSinceLastSeen < 10;

  return (
    <div
      style={{
        border: `2px solid ${isActive ? '#4caf50' : '#f44336'}`,
        borderRadius: '8px',
        padding: '16px',
        marginBottom: '12px',
        backgroundColor: '#1e1e1e',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, color: '#fff' }}>{name}</h3>
        <span
          style={{
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            backgroundColor: isActive ? '#4caf50' : '#f44336',
            display: 'inline-block',
            boxShadow: `0 0 8px ${isActive ? '#4caf50' : '#f44336'}`,
          }}
          title={isActive ? 'Active' : 'Inactive'}
        />
      </div>
      <p style={{ margin: '8px 0 4px', color: '#aaa', fontSize: '0.9em' }}>
        Type: <span style={{ color: '#6bb3f8' }}>{type}</span> | ID: <code style={{ color: '#f8c555' }}>{sourceId}</code>
      </p>
      <div style={{ marginTop: '12px' }}>
        <strong style={{ color: '#ccc' }}>Latest value:</strong>
        <pre
          style={{
            backgroundColor: '#2d2d2d',
            padding: '8px',
            borderRadius: '4px',
            overflow: 'auto',
            maxHeight: '100px',
            fontSize: '0.85em',
            color: '#7ec87e',
            border: '1px solid #444',
          }}
        >
          {latestPoint ? JSON.stringify(latestPoint.raw_data, null, 2) : 'No data yet'}
        </pre>
      </div>
      <div style={{ fontSize: '0.85em', color: '#888' }}>
        Updates received: <span style={{ color: '#6bb3f8', fontWeight: 'bold' }}>{pointCount}</span>
      </div>
    </div>
  );
}

export function SourceDebug() {
  const sources = useSourceStore((state) => state.sources);
  const isLoading = useSourceStore((state) => state.isLoading);
  const storeError = useSourceStore((state) => state.error);

  const [subscribeAll, setSubscribeAll] = useState(true);

  // Subscribe to all sources or none
  const sourceIds = useMemo(() => {
    if (!subscribeAll) return [];
    return sources.map((s) => s.id);
  }, [sources, subscribeAll]);

  const { isConnected, isConnecting, error: sseError, reconnect } = useSSE({
    sourceIds,
    enabled: subscribeAll && sources.length > 0,
  });

  useEffect(() => {
    // Fetch sources immediately
    useSourceStore.getState().fetchSources();

    // Refresh sources every 5 seconds
    const interval = setInterval(() => {
      useSourceStore.getState().fetchSources();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto', color: '#fff' }}>
      <h1 style={{ color: '#fff', marginBottom: '24px' }}>Source Debug</h1>

      {/* Connection status */}
      <div
        style={{
          padding: '12px 16px',
          marginBottom: '20px',
          borderRadius: '8px',
          backgroundColor: isConnected ? '#1b4332' : isConnecting ? '#3d2c0a' : '#4a1515',
          border: `1px solid ${isConnected ? '#4caf50' : isConnecting ? '#f9a825' : '#f44336'}`,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span
          style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: isConnected ? '#4caf50' : isConnecting ? '#f9a825' : '#f44336',
            boxShadow: `0 0 6px ${isConnected ? '#4caf50' : isConnecting ? '#f9a825' : '#f44336'}`,
          }}
        />
        <strong style={{ color: '#fff' }}>SSE:</strong>{' '}
        <span style={{ color: isConnected ? '#81c784' : isConnecting ? '#ffcc80' : '#ef9a9a' }}>
          {isConnected ? 'Connected' : isConnecting ? 'Connecting...' : 'Disconnected'}
        </span>
        {sseError && <span style={{ color: '#ef9a9a', marginLeft: '8px' }}>{sseError}</span>}
        {!isConnected && !isConnecting && (
          <button
            onClick={reconnect}
            style={{
              marginLeft: 'auto',
              padding: '6px 12px',
              backgroundColor: '#333',
              color: '#fff',
              border: '1px solid #555',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Reconnect
          </button>
        )}
      </div>

      {/* Toggle subscription */}
      <div style={{ marginBottom: '20px', color: '#ccc' }}>
        <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="checkbox"
            checked={subscribeAll}
            onChange={(e) => setSubscribeAll(e.target.checked)}
            style={{ width: '16px', height: '16px', accentColor: '#4caf50' }}
          />
          Subscribe to all sources (SSE)
        </label>
      </div>

      {/* Error display */}
      {storeError && (
        <div
          style={{
            padding: '12px 16px',
            marginBottom: '20px',
            backgroundColor: '#4a1515',
            borderRadius: '8px',
            color: '#ef9a9a',
            border: '1px solid #f44336',
          }}
        >
          Error: {storeError}
        </div>
      )}

      {/* Loading state */}
      {isLoading && <p style={{ color: '#aaa' }}>Loading sources...</p>}

      {/* Sources list */}
      {sources.length === 0 && !isLoading ? (
        <p style={{ color: '#888' }}>
          No sources registered yet. Start a producer script to see data.
        </p>
      ) : (
        sources.map((source) => (
          <SourceCard
            key={source.id}
            sourceId={source.id}
            name={source.name}
            type={source.type}
            lastSeen={source.last_seen}
          />
        ))
      )}
    </div>
  );
}
