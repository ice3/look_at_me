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

/**
 * Types for derived sources (virtual sources created by transformations)
 */
import type { TransformPipeline } from './dashboard';

export interface DerivedSource {
  id: string;
  name: string;
  parent_source_id: string;  // Must reference an original source, not another derived source
  transform_pipeline: TransformPipeline;
  created_at: number;
  last_error: string | null;  // Last transformation error message
}

export interface CreateDerivedSourceRequest {
  name: string;
  parent_source_id: string;
  transform_pipeline: TransformPipeline;
}

export interface UpdateDerivedSourceRequest {
  name?: string;
  transform_pipeline?: TransformPipeline;
}
