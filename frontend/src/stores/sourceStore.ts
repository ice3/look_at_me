import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { Source } from '../types';

interface SourceState {
  sources: Source[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchSources: () => Promise<void>;
  addSource: (source: Source) => void;
  updateSource: (sourceId: string, updates: Partial<Source>) => void;
  removeSource: (sourceId: string) => void;
  setError: (error: string | null) => void;
}

export const useSourceStore = create<SourceState>()(
  devtools(
    (set) => ({
  sources: [],
  isLoading: false,
  error: null,

  fetchSources: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch('/api/sources');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const sources = await response.json();
      set({ sources, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch sources',
        isLoading: false
      });
    }
  },

  addSource: (source: Source) => {
    set((state) => {
      // Avoid duplicates
      if (state.sources.find(s => s.id === source.id)) {
        return state;
      }
      return { sources: [...state.sources, source] };
    });
  },

  updateSource: (sourceId: string, updates: Partial<Source>) => {
    set((state) => ({
      sources: state.sources.map(s =>
        s.id === sourceId ? { ...s, ...updates } : s
      ),
    }));
  },

  removeSource: (sourceId: string) => {
    set((state) => ({
      sources: state.sources.filter(s => s.id !== sourceId),
    }));
  },

  setError: (error: string | null) => {
    set({ error });
  },
    }),
    { name: 'source-store' }
  )
);
