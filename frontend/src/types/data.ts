/**
 * Types for data points and streaming
 */

export interface DataPoint {
  timestamp: number;         // Original timestamp from producer
  source_id: string;
  raw_data: unknown;
  received_at?: number;      // When backend received the data (optional for backwards compat)
  processed_at?: number;     // When transformation was applied (for derived sources)
  transformed_data?: unknown; // Legacy field, kept for compatibility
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
