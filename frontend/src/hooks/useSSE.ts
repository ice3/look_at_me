import { useEffect, useRef, useState, useMemo } from 'react';
import { useDataStore, useSourceStore } from '../stores';
import type { DataPoint, Source } from '../types';

interface UseSSEOptions {
  sourceIds: string[];
  enabled?: boolean;
  onError?: (error: Event) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
}

interface UseSSEReturn {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  reconnect: () => void;
}

const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 16000, 30000];

export function useSSE({
  sourceIds,
  enabled = true,
  onError,
  onConnect,
  onDisconnect,
}: UseSSEOptions): UseSSEReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stabilize sourceIds to prevent unnecessary reconnections
  const sourceIdsKey = useMemo(() => sourceIds.sort().join(','), [sourceIds]);

  // Get store actions once (they're stable)
  const addDataPoint = useDataStore.getState().addDataPoint;
  const addSource = useSourceStore.getState().addSource;
  const removeSource = useSourceStore.getState().removeSource;

  // Store callbacks in refs to avoid recreating connect
  const callbacksRef = useRef({ onError, onConnect, onDisconnect });
  callbacksRef.current = { onError, onConnect, onDisconnect };

  const reconnect = () => {
    reconnectAttemptRef.current = 0;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    connect();
  };

  const connect = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    if (!sourceIdsKey) {
      return;
    }

    setIsConnecting(true);
    setError(null);

    const url = `/api/stream?sources=${sourceIdsKey}`;
    const eventSource = new EventSource(url);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      setIsConnected(true);
      setIsConnecting(false);
      setError(null);
      reconnectAttemptRef.current = 0;
      callbacksRef.current.onConnect?.();
    };

    eventSource.onerror = (event) => {
      setIsConnected(false);
      setIsConnecting(false);

      if (eventSource.readyState === EventSource.CLOSED) {
        const delay = RECONNECT_DELAYS[
          Math.min(reconnectAttemptRef.current, RECONNECT_DELAYS.length - 1)
        ];
        setError(`Connection lost. Reconnecting in ${delay / 1000}s...`);

        reconnectTimeoutRef.current = setTimeout(() => {
          reconnectAttemptRef.current++;
          connect();
        }, delay);

        callbacksRef.current.onDisconnect?.();
      }

      callbacksRef.current.onError?.(event);
    };

    // Data event
    eventSource.addEventListener('data', (event) => {
      try {
        const payload = JSON.parse(event.data);
        const dataPoint: DataPoint = {
          timestamp: payload.timestamp,
          source_id: payload.source_id,
          raw_data: payload.raw_data,
          received_at: payload.received_at ?? payload.timestamp,
          processed_at: payload.processed_at,
          transformed_data: payload.transformed_data,
        };
        addDataPoint(payload.source_id, dataPoint);
      } catch (e) {
        console.error('Failed to parse SSE data event:', e);
      }
    });

    // Error event (for derived source transformation errors)
    eventSource.addEventListener('error_event', (event) => {
      try {
        const payload = JSON.parse(event.data);
        console.warn(`Derived source ${payload.derived_source_id} error:`, payload.error);
        // Could dispatch to a store for UI display
      } catch (e) {
        console.error('Failed to parse error event:', e);
      }
    });

    // Source connected event
    eventSource.addEventListener('source_connected', (event) => {
      try {
        const payload = JSON.parse(event.data);
        const source: Source = payload.source;
        addSource(source);
      } catch (e) {
        console.error('Failed to parse source_connected event:', e);
      }
    });

    // Source disconnected event
    eventSource.addEventListener('source_disconnected', (event) => {
      try {
        const payload = JSON.parse(event.data);
        removeSource(payload.source_id);
      } catch (e) {
        console.error('Failed to parse source_disconnected event:', e);
      }
    });

    // Ping event (keep-alive)
    eventSource.addEventListener('ping', () => {
      // Just a keep-alive, no action needed
    });
  };

  useEffect(() => {
    if (enabled && sourceIdsKey) {
      connect();
    }

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [enabled, sourceIdsKey]);

  return {
    isConnected,
    isConnecting,
    error,
    reconnect,
  };
}
