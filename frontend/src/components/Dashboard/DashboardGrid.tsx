// @ts-nocheck - react-grid-layout types incompatible with v2.x
import { useMemo, useCallback, useRef, useState, useEffect } from 'react';
import GridLayout from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { useDashboardStore } from '../../stores';
import { WidgetContainer } from './WidgetContainer';

const COLS = 12;
const ROW_HEIGHT = 100;

export function DashboardGrid() {
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(1200);

  const currentDashboard = useDashboardStore((state) => state.currentDashboard);
  const updateLayout = useDashboardStore((state) => state.updateLayout);
  const saveDashboard = useDashboardStore((state) => state.saveDashboard);

  // Measure container width
  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.offsetWidth);
      }
    };

    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const layout = useMemo(() => {
    if (!currentDashboard) return [];
    return currentDashboard.widgets.map((widget) => ({
      i: widget.id,
      x: widget.position.x,
      y: widget.position.y,
      w: widget.position.w,
      h: widget.position.h,
      minW: 2,
      minH: 2,
    }));
  }, [currentDashboard]);

  // Track previous layout to avoid unnecessary updates
  const prevLayoutRef = useRef<string>('');

  // Compute layout key from current dashboard positions
  const currentLayoutKey = useMemo(() => {
    if (!currentDashboard) return '';
    return JSON.stringify(
      currentDashboard.widgets.map((w) => ({
        i: w.id,
        x: w.position.x,
        y: w.position.y,
        w: w.position.w,
        h: w.position.h,
      }))
    );
  }, [currentDashboard]);

  // Sync ref with current layout - prevents false positives when layout changes from external updates
  useEffect(() => {
    prevLayoutRef.current = currentLayoutKey;
  }, [currentLayoutKey]);

  const handleLayoutChange = useCallback(
    (newLayout) => {
      // Serialize for comparison
      const layoutKey = JSON.stringify(
        newLayout.map((l) => ({ i: l.i, x: l.x, y: l.y, w: l.w, h: l.h }))
      );

      // Skip if layout hasn't actually changed
      if (layoutKey === prevLayoutRef.current) {
        return;
      }
      prevLayoutRef.current = layoutKey;

      const layouts = newLayout.map((l) => ({
        i: l.i,
        x: l.x,
        y: l.y,
        w: l.w,
        h: l.h,
      }));
      updateLayout(layouts);
    },
    [updateLayout]
  );

  const handleDragStop = useCallback(() => {
    saveDashboard();
  }, [saveDashboard]);

  const handleResizeStop = useCallback(() => {
    saveDashboard();
  }, [saveDashboard]);

  if (!currentDashboard) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#888' }}>
        No dashboard loaded. Select or create a dashboard.
      </div>
    );
  }

  if (currentDashboard.widgets.length === 0) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#888' }}>
        <p>This dashboard is empty.</p>
        <p>Add widgets from the sidebar to get started.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} style={{ width: '100%' }}>
      <GridLayout
        className="dashboard-grid"
        layout={layout}
        cols={COLS}
        rowHeight={ROW_HEIGHT}
        width={containerWidth}
        onLayoutChange={handleLayoutChange}
        onDragStop={handleDragStop}
        onResizeStop={handleResizeStop}
        draggableHandle=".widget-header"
        compactType="vertical"
        preventCollision={false}
        isResizable={true}
        isDraggable={true}
        margin={[12, 12]}
      >
        {currentDashboard.widgets.map((widget) => (
          <div key={widget.id} style={{ height: '100%', overflow: 'hidden' }}>
            <WidgetContainer widget={widget} />
          </div>
        ))}
      </GridLayout>
    </div>
  );
}
