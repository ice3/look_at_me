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
  clearAll: () => void;
}

export const useDataStore = create<DataState>()(
  devtools(
    (set, get) => ({
  data: {},

  addDataPoint: (sourceId: string, point: DataPoint) => {
    set((state) => {
      const sourceData = state.data[sourceId];

      // Fast path: mutate in place if array exists and under limit
      // This is safe because we control all mutations through this store
      if (sourceData) {
        sourceData.push(point);
        // Trim from beginning if too long
        if (sourceData.length > MAX_POINTS_PER_SOURCE) {
          sourceData.shift();
        }
        // Return same reference to data object but new top-level object
        // to trigger re-render only for components watching this specific source
        return {
          data: {
            ...state.data,
            [sourceId]: sourceData,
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

  clearAll: () => {
    set({ data: {} });
  },
    }),
    { name: 'data-store' }
  )
);
