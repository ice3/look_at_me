import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { DerivedSource, CreateDerivedSourceRequest, UpdateDerivedSourceRequest } from '../types';

interface DerivedSourceState {
  derivedSources: DerivedSource[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchDerivedSources: () => Promise<void>;
  createDerivedSource: (request: CreateDerivedSourceRequest) => Promise<DerivedSource | null>;
  updateDerivedSource: (sourceId: string, updates: UpdateDerivedSourceRequest) => Promise<DerivedSource | null>;
  deleteDerivedSource: (sourceId: string) => Promise<boolean>;
  setError: (error: string | null) => void;
}

export const useDerivedSourceStore = create<DerivedSourceState>()(
  devtools(
    (set) => ({
      derivedSources: [],
      isLoading: false,
      error: null,

      fetchDerivedSources: async () => {
        set({ isLoading: true, error: null });
        try {
          const response = await fetch('/api/derived-sources');
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }
          const derivedSources = await response.json();
          set({ derivedSources, isLoading: false });
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to fetch derived sources',
            isLoading: false,
          });
        }
      },

      createDerivedSource: async (request: CreateDerivedSourceRequest) => {
        set({ isLoading: true, error: null });
        try {
          const response = await fetch('/api/derived-sources', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(request),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || `HTTP ${response.status}: ${response.statusText}`);
          }

          const derivedSource: DerivedSource = await response.json();
          set((state) => ({
            derivedSources: [...state.derivedSources, derivedSource],
            isLoading: false,
          }));
          return derivedSource;
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to create derived source',
            isLoading: false,
          });
          return null;
        }
      },

      updateDerivedSource: async (sourceId: string, updates: UpdateDerivedSourceRequest) => {
        set({ isLoading: true, error: null });
        try {
          const response = await fetch(`/api/derived-sources/${sourceId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || `HTTP ${response.status}: ${response.statusText}`);
          }

          const updatedSource: DerivedSource = await response.json();
          set((state) => ({
            derivedSources: state.derivedSources.map((s) =>
              s.id === sourceId ? updatedSource : s
            ),
            isLoading: false,
          }));
          return updatedSource;
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to update derived source',
            isLoading: false,
          });
          return null;
        }
      },

      deleteDerivedSource: async (sourceId: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await fetch(`/api/derived-sources/${sourceId}`, {
            method: 'DELETE',
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || `HTTP ${response.status}: ${response.statusText}`);
          }

          set((state) => ({
            derivedSources: state.derivedSources.filter((s) => s.id !== sourceId),
            isLoading: false,
          }));
          return true;
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to delete derived source',
            isLoading: false,
          });
          return false;
        }
      },

      setError: (error: string | null) => {
        set({ error });
      },
    }),
    { name: 'derived-source-store' }
  )
);
