import type { Control } from '../../types/control';

interface ChoiceControlProps {
  control: Control;
  onValueChange: (value: string) => void;
}

export function ChoiceControl({ control, onValueChange }: ChoiceControlProps) {
  const options = control.options.options ?? [];
  const currentValue = String(control.value ?? '');

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onValueChange(e.target.value);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span style={{ color: '#cdd6f4', fontSize: '13px' }}>{control.id}</span>
      <select
        value={currentValue}
        onChange={handleChange}
        style={{
          width: '100%',
          padding: '6px 8px',
          backgroundColor: '#1e1e2e',
          border: '1px solid #45475a',
          borderRadius: '4px',
          color: '#cdd6f4',
          fontSize: '13px',
          cursor: 'pointer',
        }}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}
