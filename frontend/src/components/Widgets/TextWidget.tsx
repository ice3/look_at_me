import { useTransformedData } from '../../hooks/useTransformedData';
import type { WidgetConfig } from '../../types';

interface TextWidgetProps {
  widget: WidgetConfig;
}

export function TextWidget({ widget }: TextWidgetProps) {
  const { transformedValue, latestPoint } = useTransformedData(widget);

  const formatValue = (value: unknown): string => {
    if (value === null || value === undefined) {
      return 'null';
    }
    if (typeof value === 'number') {
      // Format numbers nicely
      if (Number.isInteger(value)) {
        return value.toString();
      }
      return value.toFixed(4);
    }
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  };

  const fontSize = (widget.options.fontSize as string) || '2em';
  const fontFamily = (widget.options.fontFamily as string) || 'monospace';

  if (!latestPoint) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: '#666',
        }}
      >
        Waiting for data...
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: '#7ec87e',
        fontSize,
        fontFamily,
        wordBreak: 'break-all',
        textAlign: 'center',
      }}
    >
      {formatValue(transformedValue)}
    </div>
  );
}
