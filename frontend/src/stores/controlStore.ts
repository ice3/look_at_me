import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { Control } from '../types/control';

interface ControlState {
  controls: Control[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchControls: () => Promise<void>;
  updateValue: (controlId: string, value: unknown) => Promise<void>;
  setControls: (controls: Control[]) => void;
  setError: (error: string | null) => void;
}

export const useControlStore = create<ControlState>()(
  devtools(
    (set, get) => ({
      controls: [],
      isLoading: false,
      error: null,

      fetchControls: async () => {
        set({ isLoading: true, error: null });
        try {
          const response = await fetch('/api/controls');
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }
          const controls = await response.json();
          set({ controls, isLoading: false });
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to fetch controls',
            isLoading: false,
          });
        }
      },

      updateValue: async (controlId: string, value: unknown) => {
        // Optimistic update
        set((state) => ({
          controls: state.controls.map((c) =>
            c.id === controlId ? { ...c, value } : c
          ),
        }));

        try {
          const response = await fetch(`/api/controls/${controlId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ value }),
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }

          // Update with server response
          const updated = await response.json();
          set((state) => ({
            controls: state.controls.map((c) =>
              c.id === controlId ? updated : c
            ),
          }));
        } catch (error) {
          // Revert on error - refetch to get correct state
          get().fetchControls();
          set({
            error: error instanceof Error ? error.message : 'Failed to update control',
          });
        }
      },

      setControls: (controls: Control[]) => {
        set({ controls });
      },

      setError: (error: string | null) => {
        set({ error });
      },
    }),
    { name: 'control-store' }
  )
);
