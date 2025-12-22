import { useState, useEffect, useCallback } from 'react';
import type { Control } from '../../types/control';

interface SliderControlProps {
  control: Control;
  onValueChange: (value: number) => void;
}

export function SliderControl({ control, onValueChange }: SliderControlProps) {
  const min = control.options.min ?? 0;
  const max = control.options.max ?? 100;
  const step = control.options.step ?? 1;
  const currentValue = typeof control.value === 'number' ? control.value : min;

  const [localValue, setLocalValue] = useState(currentValue);

  // Sync with external value
  useEffect(() => {
    setLocalValue(currentValue);
  }, [currentValue]);

  // Debounce updates to avoid flooding the server
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = parseFloat(e.target.value);
      setLocalValue(newValue);
      onValueChange(newValue);
    },
    [onValueChange]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={{ color: '#cdd6f4', fontSize: '13px' }}>{control.id}</span>
        <span style={{ color: '#a6adc8', fontSize: '12px', fontFamily: 'monospace' }}>
          {localValue.toFixed(step < 1 ? 2 : 0)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={localValue}
        onChange={handleChange}
        style={{
          width: '100%',
          accentColor: '#89b4fa',
          cursor: 'pointer',
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#6c7086' }}>
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}
