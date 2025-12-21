import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { DataPoint } from '../types';

const MAX_POINTS_PER_SOURCE = 500; // Reduced for performance

interface DataState {
  // Data indexed by source_id
  data: Record<string, DataPoint[]>;

  // Actions
  addDataPoint: (sourceId: string, point: DataPoint) => void;
  getLatest: (sourceId: string, n?: number) => DataPoint[];
  clearSource: (sourceId: string) => void;
  clearAll: () => void;
}

export const useDataStore = create<DataState>()(
  devtools(
    (set, get) => ({
  data: {},

  addDataPoint: (sourceId: string, point: DataPoint) => {
    set((state) => {
      const sourceData = state.data[sourceId];

      if (sourceData) {
        // Create a NEW array reference so React detects the change
        // Trim from beginning if over limit
        const newData = sourceData.length >= MAX_POINTS_PER_SOURCE
          ? [...sourceData.slice(1), point]
          : [...sourceData, point];

        return {
          data: {
            ...state.data,
            [sourceId]: newData,
          },
        };
      }

      // First point for this source
      return {
        data: {
          ...state.data,
          [sourceId]: [point],
        },
      };
    });
  },

  getLatest: (sourceId: string, n: number = 1) => {
    const sourceData = get().data[sourceId] || [];
    return sourceData.slice(-n);
  },

  clearSource: (sourceId: string) => {
    set((state) => ({
      data: {
        ...state.data,
        [sourceId]: [],
      },
    }));
  },

  clearAll: () => {
    set({ data: {} });
  },
    }),
    { name: 'data-store' }
  )
);
