/**
 * Types for data points and streaming
 */

export interface DataPoint {
  timestamp: number;
  source_id: string;
  raw_data: unknown;
  transformed_data?: unknown;
}

export interface StreamEvent {
  type: 'data' | 'source_connected' | 'source_disconnected' | 'ping';
  source_id?: string;
  data?: DataPoint;
  timestamp: number;
}

export interface DataBuffer {
  points: DataPoint[];
  maxSize: number;
}
