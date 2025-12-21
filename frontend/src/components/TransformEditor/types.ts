import type { Node, Edge } from '@xyflow/react';

export interface TransformParam {
  name: string;
  type: string;
  description: string;
  required: boolean;
  default: unknown;
}

export interface TransformDefinition {
  name: string;
  description: string;
  params_schema: TransformParam[];
}

export interface TransformNodeData extends Record<string, unknown> {
  label: string;
  transformName: string;
  params: Record<string, unknown>;
  paramsSchema: TransformParam[];
  result?: unknown;
  error?: string;
}

export type TransformNode = Node<TransformNodeData, 'transform'>;

export interface SourceNodeData extends Record<string, unknown> {
  label: string;
  sampleData: unknown;
}

export type SourceNode = Node<SourceNodeData, 'source'>;

export interface OutputNodeData extends Record<string, unknown> {
  label: string;
  result?: unknown;
}

export type OutputNode = Node<OutputNodeData, 'output'>;

export type FlowNode = TransformNode | SourceNode | OutputNode;
export type FlowEdge = Edge;
