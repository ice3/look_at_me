/**
 * Control type definitions for the Control Me feature.
 */

export type ControlWidgetType = 'slider' | 'toggle' | 'choice' | 'number';

export interface ControlOptions {
  min?: number;
  max?: number;
  step?: number;
  options?: string[]; // For 'choice' widget
}

export interface Control {
  id: string;
  source_id: string;
  widget: ControlWidgetType;
  default: unknown;
  value: unknown;
  options: ControlOptions;
}
