import type { Control } from '../../types/control';

interface ToggleControlProps {
  control: Control;
  onValueChange: (value: boolean) => void;
}

export function ToggleControl({ control, onValueChange }: ToggleControlProps) {
  const isOn = Boolean(control.value);

  const handleClick = () => {
    onValueChange(!isOn);
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
      }}
    >
      <span style={{ color: '#cdd6f4', fontSize: '13px' }}>{control.id}</span>
      <button
        onClick={handleClick}
        style={{
          position: 'relative',
          width: '44px',
          height: '24px',
          borderRadius: '12px',
          border: 'none',
          backgroundColor: isOn ? '#89b4fa' : '#45475a',
          cursor: 'pointer',
          transition: 'background-color 0.2s ease',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: '2px',
            left: isOn ? '22px' : '2px',
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            backgroundColor: '#cdd6f4',
            transition: 'left 0.2s ease',
          }}
        />
      </button>
    </div>
  );
}
