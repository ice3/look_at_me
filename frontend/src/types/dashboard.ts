/**
 * Types for dashboards and widgets
 */

export type WidgetType = 'text' | 'line_chart' | 'xy_scatter' | 'histogram' | 'history_text';

export interface WidgetPosition {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TransformStep {
  name: string;
  params: Record<string, unknown>;
}

export interface NodePosition {
  x: number;
  y: number;
}

export interface TransformPipeline {
  steps: TransformStep[];
  nodePositions?: Record<string, NodePosition>;
}

export interface WidgetConfig {
  id: string;
  type: WidgetType;
  name: string;
  source_id: string;
  position: WidgetPosition;
  transform_pipeline?: TransformPipeline; // Optional - use DerivedSource for transforms instead
  options: Record<string, unknown>;
}

export interface Dashboard {
  id: string;
  name: string;
  description: string;
  widgets: WidgetConfig[];
  created_at: number;
  updated_at: number;
}

export interface DashboardSummary {
  id: string;
  name: string;
  description: string;
  widget_count: number;
  updated_at: number;
}

// Request types for API
export interface CreateDashboardRequest {
  name: string;
  description?: string;
}

export interface UpdateDashboardRequest {
  name?: string;
  description?: string;
}

export interface CreateWidgetRequest {
  type: WidgetType;
  name: string;
  source_id: string;
  position: WidgetPosition;
  options?: Record<string, unknown>;
}

export interface UpdateWidgetRequest {
  name?: string;
  source_id?: string;
  position?: WidgetPosition;
  options?: Record<string, unknown>;
}

// Layout for react-grid-layout
export interface GridLayoutItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
}
