import { useEffect, useCallback } from 'react';
import { useControlStore } from '../../stores';
import type { Control } from '../../types/control';
import { SliderControl } from './SliderControl';
import { ToggleControl } from './ToggleControl';
import { ChoiceControl } from './ChoiceControl';
import { NumberControl } from './NumberControl';

interface ControlItemProps {
  control: Control;
  onValueChange: (value: unknown) => void;
}

function ControlItem({ control, onValueChange }: ControlItemProps) {
  switch (control.widget) {
    case 'slider':
      return <SliderControl control={control} onValueChange={onValueChange} />;
    case 'toggle':
      return <ToggleControl control={control} onValueChange={onValueChange} />;
    case 'choice':
      return <ChoiceControl control={control} onValueChange={onValueChange} />;
    case 'number':
      return <NumberControl control={control} onValueChange={onValueChange} />;
    default:
      return (
        <div style={{ color: '#6c7086', fontSize: '12px' }}>
          Unknown widget type: {control.widget}
        </div>
      );
  }
}

export function ControlPanel() {
  const controls = useControlStore((s) => s.controls);
  const fetchControls = useControlStore((s) => s.fetchControls);
  const updateValue = useControlStore((s) => s.updateValue);
  const error = useControlStore((s) => s.error);

  // Fetch controls on mount and poll periodically for new controls
  useEffect(() => {
    fetchControls();
    const interval = setInterval(fetchControls, 5000);
    return () => clearInterval(interval);
  }, [fetchControls]);

  const handleValueChange = useCallback(
    (controlId: string) => (value: unknown) => {
      updateValue(controlId, value);
    },
    [updateValue]
  );

  return (
    <div
      style={{
        backgroundColor: '#1e1e2e',
        borderRadius: '8px',
        padding: '12px',
        marginBottom: '12px',
        border: '1px solid #313244',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: controls.length > 0 ? '12px' : '0',
        }}
      >
        <h3
          style={{
            margin: 0,
            color: '#cdd6f4',
            fontSize: '14px',
            fontWeight: 500,
          }}
        >
          Control Me
        </h3>
        {controls.length > 0 && (
          <span style={{ color: '#6c7086', fontSize: '11px' }}>
            {controls.length} control{controls.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {controls.length === 0 && (
        <div style={{ color: '#6c7086', fontSize: '12px', fontStyle: 'italic', marginTop: '8px' }}>
          No controls registered. Use control() in Python.
        </div>
      )}

      {error && (
        <div
          style={{
            color: '#f38ba8',
            fontSize: '12px',
            marginBottom: '8px',
            padding: '4px 8px',
            backgroundColor: 'rgba(243, 139, 168, 0.1)',
            borderRadius: '4px',
          }}
        >
          {error}
        </div>
      )}

      {controls.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {controls.map((control) => (
            <div
              key={control.id}
              style={{
                padding: '8px',
                backgroundColor: '#181825',
                borderRadius: '6px',
              }}
            >
              <ControlItem
                control={control}
                onValueChange={handleValueChange(control.id)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
