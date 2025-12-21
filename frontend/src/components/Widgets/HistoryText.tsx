import { useRef, useEffect } from 'react';
import { useTransformedHistory } from '../../hooks/useTransformedData';
import type { WidgetConfig } from '../../types';

interface HistoryTextProps {
  widget: WidgetConfig;
}

export function HistoryText({ widget }: HistoryTextProps) {
  const maxLines = (widget.options.maxLines as number) || 1000;
  const fontSize = (widget.options.fontSize as string) || '12px';
  const autoScroll = widget.options.autoScroll !== false;

  const history = useTransformedHistory(widget, maxLines);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new data arrives
  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [history.length, autoScroll]);

  const formatValue = (value: unknown): string => {
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  };

  const formatTimestamp = (ts: number): string => {
    const date = new Date(ts * 1000);
    return date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
    });
  };

  if (history.length === 0) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: '#6c7086',
        }}
      >
        Waiting for data...
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        height: '100%',
        overflow: 'auto',
        fontFamily: 'monospace',
        fontSize,
        backgroundColor: '#11111b',
        padding: '8px',
        borderRadius: '4px',
      }}
    >
      {history.map((item, index) => (
        <div
          key={index}
          style={{
            display: 'flex',
            gap: '12px',
            padding: '2px 0',
            borderBottom: '1px solid #1e1e2e',
          }}
        >
          <span style={{ color: '#6c7086', flexShrink: 0 }}>
            {formatTimestamp(item.timestamp)}
          </span>
          <span style={{ color: '#cdd6f4', wordBreak: 'break-all' }}>
            {formatValue(item.value)}
          </span>
        </div>
      ))}
    </div>
  );
}
