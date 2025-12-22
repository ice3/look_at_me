import { useState, useEffect, useCallback } from 'react';
import type { Control } from '../../types/control';

interface NumberControlProps {
  control: Control;
  onValueChange: (value: number) => void;
}

export function NumberControl({ control, onValueChange }: NumberControlProps) {
  const min = control.options.min;
  const max = control.options.max;
  const step = control.options.step ?? 1;
  const currentValue = typeof control.value === 'number' ? control.value : 0;

  const [localValue, setLocalValue] = useState(String(currentValue));

  // Sync with external value
  useEffect(() => {
    setLocalValue(String(currentValue));
  }, [currentValue]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setLocalValue(e.target.value);
    },
    []
  );

  const handleBlur = useCallback(() => {
    let newValue = parseFloat(localValue);
    if (isNaN(newValue)) {
      newValue = currentValue;
    }
    if (min !== undefined && newValue < min) newValue = min;
    if (max !== undefined && newValue > max) newValue = max;
    setLocalValue(String(newValue));
    onValueChange(newValue);
  }, [localValue, currentValue, min, max, onValueChange]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleBlur();
      }
    },
    [handleBlur]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span style={{ color: '#cdd6f4', fontSize: '13px' }}>{control.id}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={localValue}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        style={{
          width: '100%',
          padding: '6px 8px',
          backgroundColor: '#1e1e2e',
          border: '1px solid #45475a',
          borderRadius: '4px',
          color: '#cdd6f4',
          fontSize: '13px',
          fontFamily: 'monospace',
        }}
      />
      {(min !== undefined || max !== undefined) && (
        <div style={{ fontSize: '10px', color: '#6c7086' }}>
          {min !== undefined && `min: ${min}`}
          {min !== undefined && max !== undefined && ' | '}
          {max !== undefined && `max: ${max}`}
        </div>
      )}
    </div>
  );
}
