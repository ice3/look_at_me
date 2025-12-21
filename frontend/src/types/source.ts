/**
 * Types for data sources
 */

export type SourceType = 'python_var' | 'cli_wrapper' | 'pipe' | 'control';

export interface Source {
  id: string;
  name: string;
  type: SourceType;
  zmq_topic: string;
  metadata: Record<string, unknown>;
  created_at: number;
  last_seen: number;
}

export interface SourceStats {
  total: number;
  active: number;
  by_type: Record<SourceType, number>;
}
