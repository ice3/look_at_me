import { memo } from 'react';
import type { TransformDefinition } from './types';

interface NodePaletteProps {
  transforms: TransformDefinition[];
  onDragStart: (event: React.DragEvent, transform: TransformDefinition) => void;
}

const paletteStyle: React.CSSProperties = {
  width: '200px',
  background: '#181825',
  borderRight: '1px solid #45475a',
  padding: '12px',
  overflowY: 'auto',
  height: '100%',
};

const titleStyle: React.CSSProperties = {
  color: '#cdd6f4',
  fontSize: '14px',
  fontWeight: 600,
  marginBottom: '12px',
  paddingBottom: '8px',
  borderBottom: '1px solid #45475a',
};

const categoryStyle: React.CSSProperties = {
  marginBottom: '16px',
};

const categoryTitleStyle: React.CSSProperties = {
  color: '#a6adc8',
  fontSize: '11px',
  fontWeight: 600,
  textTransform: 'uppercase',
  marginBottom: '8px',
};

const nodeItemStyle: React.CSSProperties = {
  background: '#1e1e2e',
  border: '1px solid #45475a',
  borderRadius: '6px',
  padding: '8px 10px',
  marginBottom: '6px',
  cursor: 'grab',
  transition: 'all 0.15s ease',
};

const nodeItemHoverStyle: React.CSSProperties = {
  borderColor: '#89b4fa',
  background: '#313244',
};

const nodeNameStyle: React.CSSProperties = {
  color: '#cdd6f4',
  fontSize: '12px',
  fontWeight: 500,
};

const nodeDescStyle: React.CSSProperties = {
  color: '#6c7086',
  fontSize: '10px',
  marginTop: '2px',
};

// Categorize transformations
const categories: Record<string, string[]> = {
  String: ['split', 'strip', 'regex_extract', 'replace', 'substring'],
  Numeric: ['parse_int', 'parse_float', 'map_parse_int', 'map_parse_float', 'scale', 'offset', 'clamp', 'round'],
  Structure: ['to_dict', 'pick', 'get_field', 'get_index'],
};

function NodePaletteComponent({ transforms, onDragStart }: NodePaletteProps) {
  const getCategoryForTransform = (name: string): string => {
    for (const [category, names] of Object.entries(categories)) {
      if (names.includes(name)) return category;
    }
    return 'Other';
  };

  const groupedTransforms = transforms.reduce(
    (acc, t) => {
      const category = getCategoryForTransform(t.name);
      if (!acc[category]) acc[category] = [];
      acc[category].push(t);
      return acc;
    },
    {} as Record<string, TransformDefinition[]>
  );

  return (
    <div style={paletteStyle}>
      <div style={titleStyle}>Transformations</div>

      {Object.entries(groupedTransforms).map(([category, transforms]) => (
        <div key={category} style={categoryStyle}>
          <div style={categoryTitleStyle}>{category}</div>
          {transforms.map((transform) => (
            <div
              key={transform.name}
              style={nodeItemStyle}
              draggable
              onDragStart={(e) => onDragStart(e, transform)}
              onMouseEnter={(e) => {
                Object.assign(e.currentTarget.style, nodeItemHoverStyle);
              }}
              onMouseLeave={(e) => {
                Object.assign(e.currentTarget.style, nodeItemStyle);
              }}
            >
              <div style={nodeNameStyle}>{transform.name}</div>
              <div style={nodeDescStyle}>{transform.description}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export const NodePalette = memo(NodePaletteComponent);
