import { useState, useCallback, useEffect } from 'react';
import { TransformEditor } from '../TransformEditor/TransformEditor';
import { useSourceStore, useDerivedSourceStore } from '../../stores';
import type { DerivedSource, TransformPipeline } from '../../types';

interface DerivedSourceEditorProps {
  derivedSource?: DerivedSource;  // If provided, we're editing; otherwise creating
  onClose: () => void;
  onSave?: (derivedSource: DerivedSource) => void;
}

const modalOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0, 0, 0, 0.7)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
};

const modalContentStyle: React.CSSProperties = {
  backgroundColor: '#1e1e2e',
  borderRadius: '8px',
  padding: '20px',
  width: '90%',
  maxWidth: '900px',
  maxHeight: '90vh',
  overflow: 'auto',
  color: '#cdd6f4',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '20px',
  paddingBottom: '12px',
  borderBottom: '1px solid #45475a',
};

const formGroupStyle: React.CSSProperties = {
  marginBottom: '16px',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  marginBottom: '6px',
  color: '#a6adc8',
  fontSize: '14px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  backgroundColor: '#313244',
  border: '1px solid #45475a',
  borderRadius: '6px',
  color: '#cdd6f4',
  fontSize: '14px',
};

const selectStyle: React.CSSProperties = {
  ...inputStyle,
  cursor: 'pointer',
};

const buttonRowStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '12px',
  marginTop: '20px',
  paddingTop: '16px',
  borderTop: '1px solid #45475a',
};

const buttonStyle: React.CSSProperties = {
  padding: '10px 20px',
  borderRadius: '6px',
  border: 'none',
  cursor: 'pointer',
  fontSize: '14px',
  fontWeight: 500,
};

const cancelButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  backgroundColor: '#45475a',
  color: '#cdd6f4',
};

const saveButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  backgroundColor: '#89b4fa',
  color: '#1e1e2e',
};

const deleteButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  backgroundColor: '#f38ba8',
  color: '#1e1e2e',
};

const errorStyle: React.CSSProperties = {
  backgroundColor: '#f38ba820',
  border: '1px solid #f38ba8',
  borderRadius: '6px',
  padding: '12px',
  color: '#f38ba8',
  marginBottom: '16px',
};

const transformEditorContainerStyle: React.CSSProperties = {
  marginTop: '16px',
  height: '400px',
};

export function DerivedSourceEditor({
  derivedSource,
  onClose,
  onSave,
}: DerivedSourceEditorProps) {
  const sources = useSourceStore((state) => state.sources);
  const { createDerivedSource, updateDerivedSource, deleteDerivedSource, error } =
    useDerivedSourceStore();

  const [name, setName] = useState(derivedSource?.name || '');
  const [parentSourceId, setParentSourceId] = useState(derivedSource?.parent_source_id || '');
  const [pipeline, setPipeline] = useState<TransformPipeline>(
    derivedSource?.transform_pipeline || { steps: [] }
  );
  const [isSaving, setIsSaving] = useState(false);

  // Get sample data from the selected parent source
  const [sampleData, setSampleData] = useState<unknown>('"123 456"');

  useEffect(() => {
    if (parentSourceId) {
      // Fetch the latest data point for the parent source to use as sample
      fetch(`/api/sources/${parentSourceId}/data?limit=1`)
        .then((res) => res.json())
        .then((data) => {
          if (data.length > 0) {
            setSampleData(data[0].raw_data);
          }
        })
        .catch(console.error);
    }
  }, [parentSourceId]);

  const handlePipelineChange = useCallback((newPipeline: TransformPipeline) => {
    setPipeline(newPipeline);
  }, []);

  const handleSave = async () => {
    if (!name.trim() || !parentSourceId) return;

    setIsSaving(true);

    try {
      let result: DerivedSource | null;

      if (derivedSource) {
        // Update existing
        result = await updateDerivedSource(derivedSource.id, {
          name: name.trim(),
          transform_pipeline: pipeline,
        });
      } else {
        // Create new
        result = await createDerivedSource({
          name: name.trim(),
          parent_source_id: parentSourceId,
          transform_pipeline: pipeline,
        });
      }

      if (result) {
        onSave?.(result);
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!derivedSource) return;

    if (!window.confirm(`Delete derived source "${derivedSource.name}"?`)) {
      return;
    }

    setIsSaving(true);
    try {
      const success = await deleteDerivedSource(derivedSource.id);
      if (success) {
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const isValid = name.trim() && parentSourceId && pipeline.steps.length > 0;

  return (
    <div style={modalOverlayStyle} onClick={onClose}>
      <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h2 style={{ margin: 0, fontSize: '1.3em' }}>
            {derivedSource ? 'Edit Derived Source' : 'Create Derived Source'}
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#cdd6f4',
              fontSize: '24px',
              cursor: 'pointer',
            }}
          >
            &times;
          </button>
        </div>

        {error && <div style={errorStyle}>{error}</div>}

        {derivedSource?.last_error && (
          <div style={errorStyle}>
            <strong>Last transformation error:</strong> {derivedSource.last_error}
          </div>
        )}

        <div style={formGroupStyle}>
          <label style={labelStyle}>Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Touchpad XY"
            style={inputStyle}
          />
        </div>

        <div style={formGroupStyle}>
          <label style={labelStyle}>Parent Source</label>
          <select
            value={parentSourceId}
            onChange={(e) => setParentSourceId(e.target.value)}
            style={selectStyle}
            disabled={!!derivedSource}  // Can't change parent after creation
          >
            <option value="">Select a source...</option>
            {sources
              .filter((s) => !s.id.startsWith('derived_'))  // Only original sources
              .map((source) => (
                <option key={source.id} value={source.id}>
                  {source.name} ({source.type})
                </option>
              ))}
          </select>
          {derivedSource && (
            <small style={{ color: '#6c7086', fontSize: '12px', marginTop: '4px', display: 'block' }}>
              Parent source cannot be changed after creation
            </small>
          )}
        </div>

        <div style={formGroupStyle}>
          <label style={labelStyle}>Transformation Pipeline</label>
          <div style={transformEditorContainerStyle}>
            <TransformEditor
              initialPipeline={pipeline}
              sampleData={sampleData}
              onChange={handlePipelineChange}
            />
          </div>
          {pipeline.steps.length === 0 && (
            <small style={{ color: '#fab387', fontSize: '12px', marginTop: '4px', display: 'block' }}>
              Drag transformations from the palette and connect them
            </small>
          )}
        </div>

        <div style={buttonRowStyle}>
          {derivedSource && (
            <button
              onClick={handleDelete}
              disabled={isSaving}
              style={deleteButtonStyle}
            >
              Delete
            </button>
          )}
          <div style={{ flex: 1 }} />
          <button onClick={onClose} style={cancelButtonStyle} disabled={isSaving}>
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!isValid || isSaving}
            style={{
              ...saveButtonStyle,
              opacity: !isValid || isSaving ? 0.5 : 1,
              cursor: !isValid || isSaving ? 'not-allowed' : 'pointer',
            }}
          >
            {isSaving ? 'Saving...' : derivedSource ? 'Update' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
}
