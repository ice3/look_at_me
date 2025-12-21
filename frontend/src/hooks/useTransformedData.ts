import { useMemo } from 'react';
import { useDataStore } from '../stores';
import type { TransformPipeline, WidgetConfig, DataPoint } from '../types';

/**
 * Apply a transformation pipeline to data.
 * This is a client-side implementation for previewing and displaying.
 */
export function applyTransform(data: unknown, pipeline: TransformPipeline): unknown {
  if (!pipeline.steps || pipeline.steps.length === 0) {
    return data;
  }

  let result = data;

  for (const step of pipeline.steps) {
    try {
      result = applyStep(result, step.name, step.params);
    } catch (e) {
      console.error(`Transform step '${step.name}' failed:`, e);
      return data; // Return original on error
    }
  }

  return result;
}

function applyStep(data: unknown, name: string, params: Record<string, unknown>): unknown {
  const transformers: Record<string, (d: unknown, p: Record<string, unknown>) => unknown> = {
    // String operations
    split: (d, p) => {
      if (typeof d !== 'string') throw new Error('Expected string');
      const sep = (p.separator as string) || ' ';
      const maxSplit = (p.max_split as number) ?? -1;
      if (maxSplit < 0) return d.split(sep);
      return d.split(sep, maxSplit + 1);
    },

    strip: (d, p) => {
      if (typeof d !== 'string') throw new Error('Expected string');
      const chars = (p.chars as string) || '';
      if (!chars) return d.trim();
      const regex = new RegExp(`^[${chars}]+|[${chars}]+$`, 'g');
      return d.replace(regex, '');
    },

    regex_extract: (d, p) => {
      if (typeof d !== 'string') throw new Error('Expected string');
      const pattern = p.pattern as string;
      const group = (p.group as number) ?? 0;
      const match = d.match(new RegExp(pattern));
      if (!match) throw new Error('Pattern did not match');
      if (group === 0) return match.slice(1).length > 0 ? match.slice(1) : match[0];
      return match[group];
    },

    replace: (d, p) => {
      if (typeof d !== 'string') throw new Error('Expected string');
      const old = p.old as string;
      const newStr = p.new as string;
      const useRegex = p.regex as boolean;
      if (useRegex) return d.replace(new RegExp(old, 'g'), newStr);
      return d.split(old).join(newStr);
    },

    substring: (d, p) => {
      if (typeof d !== 'string') throw new Error('Expected string');
      const start = (p.start as number) ?? 0;
      const end = p.end as number;
      if (end === -1 || end === undefined) return d.slice(start);
      return d.slice(start, end);
    },

    // Numeric operations
    parse_int: (d, p) => {
      const base = (p.base as number) ?? 10;
      if (typeof d === 'string') return parseInt(d.trim(), base);
      return parseInt(String(d), base);
    },

    parse_float: (d) => {
      if (typeof d === 'string') return parseFloat(d.trim());
      return parseFloat(String(d));
    },

    map_parse_int: (d, p) => {
      if (!Array.isArray(d)) throw new Error('Expected array');
      const base = (p.base as number) ?? 10;
      return d.map((item) => {
        if (typeof item === 'string') return parseInt(item.trim(), base);
        return parseInt(String(item), base);
      });
    },

    map_parse_float: (d) => {
      if (!Array.isArray(d)) throw new Error('Expected array');
      return d.map((item) => {
        if (typeof item === 'string') return parseFloat(item.trim());
        return parseFloat(String(item));
      });
    },

    scale: (d, p) => {
      const factor = p.factor as number;
      return (d as number) * factor;
    },

    offset: (d, p) => {
      const value = p.value as number;
      return (d as number) + value;
    },

    clamp: (d, p) => {
      let value = d as number;
      if (p.min !== undefined && p.min !== null) value = Math.max(value, p.min as number);
      if (p.max !== undefined && p.max !== null) value = Math.min(value, p.max as number);
      return value;
    },

    round: (d, p) => {
      const decimals = (p.decimals as number) ?? 0;
      const factor = Math.pow(10, decimals);
      return Math.round((d as number) * factor) / factor;
    },

    add_vector: (d, p) => {
      if (!Array.isArray(d)) throw new Error('Expected array');
      const offsets = p.offsets as number[];
      if (!offsets || offsets.length !== d.length) {
        throw new Error(`Offsets count mismatch: ${offsets?.length ?? 0} vs ${d.length}`);
      }
      return d.map((val, i) => Number(val) + Number(offsets[i]));
    },

    scale_vector: (d, p) => {
      if (!Array.isArray(d)) throw new Error('Expected array');
      const factors = p.factors as number[];
      if (!factors || factors.length !== d.length) {
        throw new Error(`Factors count mismatch: ${factors?.length ?? 0} vs ${d.length}`);
      }
      return d.map((val, i) => Number(val) * Number(factors[i]));
    },

    // Structure operations
    to_dict: (d, p) => {
      if (!Array.isArray(d)) throw new Error('Expected array');
      const keys = p.keys as string[] | undefined;
      if (!keys || keys.length === 0) throw new Error('Keys required');
      if (keys.length !== d.length) throw new Error(`Keys count mismatch: ${keys.length} keys vs ${d.length} values`);

      const offsets = p.offsets as number[] | undefined;
      const scales = p.scales as number[] | undefined;

      const result: Record<string, unknown> = {};
      keys.forEach((key, i) => {
        let value = d[i];
        try {
          let numVal = Number(value);
          if (scales && scales[i] !== undefined) numVal *= Number(scales[i]);
          if (offsets && offsets[i] !== undefined) numVal += Number(offsets[i]);
          value = numVal;
        } catch {
          // Keep original value if not numeric
        }
        result[key] = value;
      });
      return result;
    },

    pick: (d, p) => {
      if (typeof d !== 'object' || d === null) throw new Error('Expected object');
      const keys = p.keys as string[] | undefined;
      if (!keys || keys.length === 0) throw new Error('Keys required');
      const result: Record<string, unknown> = {};
      keys.forEach((key) => {
        if (key in (d as Record<string, unknown>)) {
          result[key] = (d as Record<string, unknown>)[key];
        }
      });
      return result;
    },

    get_field: (d, p) => {
      if (typeof d !== 'object' || d === null) throw new Error('Expected object');
      const key = p.key as string;
      const defaultVal = p.default;
      if (key in (d as Record<string, unknown>)) {
        return (d as Record<string, unknown>)[key];
      }
      if (defaultVal !== undefined) return defaultVal;
      throw new Error(`Key '${key}' not found`);
    },

    get_index: (d, p) => {
      if (!Array.isArray(d)) throw new Error('Expected array');
      const index = p.index as number;
      if (index < 0 || index >= d.length) throw new Error('Index out of range');
      return d[index];
    },

    // JSON operations
    parse_json: (d) => {
      // If already an object, return as-is
      if (typeof d === 'object' && d !== null) return d;
      if (typeof d !== 'string') throw new Error('Expected string or object');
      return JSON.parse(d);
    },

    to_json: (d) => {
      return JSON.stringify(d);
    },

    // Advanced
    expression: (d, p) => {
      const formula = p.formula as string;
      if (!formula) throw new Error('Formula required');

      // Create a safe evaluation context
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      const fn = new Function('x', 'Math', `"use strict"; return (${formula});`);
      try {
        return fn(d, Math);
      } catch (e) {
        throw new Error(`Expression error: ${e}`);
      }
    },
  };

  const transformer = transformers[name];
  if (!transformer) {
    throw new Error(`Unknown transformation: ${name}`);
  }

  return transformer(data, params);
}

/**
 * Hook to get transformed data for a widget.
 * Returns the latest data point with transformation applied.
 */
export function useTransformedData(widget: WidgetConfig) {
  const latestPoint = useDataStore((state) => {
    const points = state.data[widget.source_id];
    return points?.[points.length - 1];
  });

  // Serialize pipeline for stable dependency comparison
  const pipelineKey = JSON.stringify(widget.transform_pipeline?.steps || []);

  const transformedValue = useMemo(() => {
    if (!latestPoint) return null;

    const rawValue = latestPoint.raw_data;
    const pipeline = widget.transform_pipeline;

    if (!pipeline?.steps?.length) {
      return rawValue;
    }

    try {
      return applyTransform(rawValue, pipeline);
    } catch (e) {
      console.error('Transform error:', e);
      return rawValue;
    }
  }, [latestPoint, pipelineKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    latestPoint,
    rawValue: latestPoint?.raw_data ?? null,
    transformedValue,
    timestamp: latestPoint?.timestamp ?? null,
  };
}

/**
 * Hook to get transformed data history for a widget.
 * Returns the last N data points with transformation applied.
 */
const EMPTY_ARRAY: DataPoint[] = [];

export function useTransformedHistory(widget: WidgetConfig, maxPoints: number = 100) {
  // Get the full array reference (stable) instead of slicing in selector
  const allPoints = useDataStore((state) => state.data[widget.source_id] ?? EMPTY_ARRAY);

  // Serialize pipeline for stable dependency comparison
  const pipelineKey = JSON.stringify(widget.transform_pipeline?.steps || []);

  const transformedPoints = useMemo(() => {
    const pipeline = widget.transform_pipeline;
    // Slice here inside useMemo, not in selector
    const dataPoints = allPoints.slice(-maxPoints);

    return dataPoints.map((point) => {
      let value = point.raw_data;

      if (pipeline?.steps?.length) {
        try {
          value = applyTransform(value, pipeline);
        } catch {
          // Keep raw value on error
        }
      }

      return {
        timestamp: point.timestamp,
        value,
      };
    });
  }, [allPoints, maxPoints, pipelineKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return transformedPoints;
}
