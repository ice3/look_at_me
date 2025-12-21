import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type {
  Dashboard,
  DashboardSummary,
  WidgetConfig,
  CreateDashboardRequest,
  CreateWidgetRequest,
  GridLayoutItem,
} from '../types';

const API_BASE = '/api';

interface DashboardState {
  // State
  dashboards: DashboardSummary[];
  currentDashboard: Dashboard | null;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;

  // Dashboard actions
  fetchDashboards: () => Promise<void>;
  loadDashboard: (id: string) => Promise<void>;
  createDashboard: (req: CreateDashboardRequest) => Promise<Dashboard | null>;
  saveDashboard: () => Promise<void>;
  deleteDashboard: (id: string) => Promise<boolean>;

  // Widget actions
  addWidget: (req: CreateWidgetRequest) => Promise<WidgetConfig | null>;
  updateWidget: (widgetId: string, updates: Partial<WidgetConfig>) => Promise<void>;
  removeWidget: (widgetId: string) => Promise<boolean>;
  updateLayout: (layouts: GridLayoutItem[]) => void;

  // Local state
  setError: (error: string | null) => void;
  clearCurrentDashboard: () => void;
}

export const useDashboardStore = create<DashboardState>()(
  devtools(
    (set, get) => ({
  dashboards: [],
  currentDashboard: null,
  isLoading: false,
  isSaving: false,
  error: null,

  fetchDashboards: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`${API_BASE}/dashboards`);
      if (!response.ok) throw new Error('Failed to fetch dashboards');
      const dashboards = await response.json();
      set({ dashboards, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Unknown error',
        isLoading: false,
      });
    }
  },

  loadDashboard: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`${API_BASE}/dashboards/${id}`);
      if (!response.ok) throw new Error('Dashboard not found');
      const dashboard = await response.json();
      set({ currentDashboard: dashboard, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Unknown error',
        isLoading: false,
      });
    }
  },

  createDashboard: async (req: CreateDashboardRequest) => {
    set({ isSaving: true, error: null });
    try {
      const response = await fetch(`${API_BASE}/dashboards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!response.ok) throw new Error('Failed to create dashboard');
      const dashboard = await response.json();
      set((state) => ({
        dashboards: [
          {
            id: dashboard.id,
            name: dashboard.name,
            description: dashboard.description,
            widget_count: 0,
            updated_at: dashboard.updated_at,
          },
          ...state.dashboards,
        ],
        currentDashboard: dashboard,
        isSaving: false,
      }));
      return dashboard;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Unknown error',
        isSaving: false,
      });
      return null;
    }
  },

  saveDashboard: async () => {
    const { currentDashboard } = get();
    if (!currentDashboard) return;

    set({ isSaving: true, error: null });
    try {
      // Update dashboard metadata
      await fetch(`${API_BASE}/dashboards/${currentDashboard.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: currentDashboard.name,
          description: currentDashboard.description,
        }),
      });

      // Update layout
      const layouts = currentDashboard.widgets.map((w) => ({
        id: w.id,
        x: w.position.x,
        y: w.position.y,
        w: w.position.w,
        h: w.position.h,
      }));
      await fetch(`${API_BASE}/dashboards/${currentDashboard.id}/layout`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ layouts }),
      });

      set({ isSaving: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Unknown error',
        isSaving: false,
      });
    }
  },

  deleteDashboard: async (id: string) => {
    try {
      const response = await fetch(`${API_BASE}/dashboards/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) return false;
      set((state) => ({
        dashboards: state.dashboards.filter((d) => d.id !== id),
        currentDashboard:
          state.currentDashboard?.id === id ? null : state.currentDashboard,
      }));
      return true;
    } catch {
      return false;
    }
  },

  addWidget: async (req: CreateWidgetRequest) => {
    const { currentDashboard } = get();
    if (!currentDashboard) return null;

    set({ isSaving: true, error: null });
    try {
      const response = await fetch(
        `${API_BASE}/dashboards/${currentDashboard.id}/widgets`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req),
        }
      );
      if (!response.ok) throw new Error('Failed to add widget');
      const widget = await response.json();

      set((state) => ({
        currentDashboard: state.currentDashboard
          ? {
              ...state.currentDashboard,
              widgets: [...state.currentDashboard.widgets, widget],
            }
          : null,
        isSaving: false,
      }));
      return widget;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Unknown error',
        isSaving: false,
      });
      return null;
    }
  },

  updateWidget: async (widgetId: string, updates: Partial<WidgetConfig>) => {
    const { currentDashboard } = get();
    if (!currentDashboard) return;

    // Optimistic local update
    set((state) => {
      if (!state.currentDashboard) return state;
      return {
        currentDashboard: {
          ...state.currentDashboard,
          widgets: state.currentDashboard.widgets.map((w) =>
            w.id === widgetId ? { ...w, ...updates } : w
          ),
        },
      };
    });

    // Persist to backend
    try {
      await fetch(
        `${API_BASE}/dashboards/${currentDashboard.id}/widgets/${widgetId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates),
        }
      );
    } catch (error) {
      console.error('Failed to update widget:', error);
    }
  },

  removeWidget: async (widgetId: string) => {
    const { currentDashboard } = get();
    if (!currentDashboard) return false;

    try {
      const response = await fetch(
        `${API_BASE}/dashboards/${currentDashboard.id}/widgets/${widgetId}`,
        { method: 'DELETE' }
      );
      if (!response.ok) return false;

      set((state) => ({
        currentDashboard: state.currentDashboard
          ? {
              ...state.currentDashboard,
              widgets: state.currentDashboard.widgets.filter(
                (w) => w.id !== widgetId
              ),
            }
          : null,
      }));
      return true;
    } catch {
      return false;
    }
  },

  updateLayout: (layouts: GridLayoutItem[]) => {
    set((state) => {
      if (!state.currentDashboard) return state;
      return {
        currentDashboard: {
          ...state.currentDashboard,
          widgets: state.currentDashboard.widgets.map((widget) => {
            const layout = layouts.find((l) => l.i === widget.id);
            if (layout) {
              return {
                ...widget,
                position: {
                  x: layout.x,
                  y: layout.y,
                  w: layout.w,
                  h: layout.h,
                },
              };
            }
            return widget;
          }),
        },
      };
    });
  },

  setError: (error: string | null) => set({ error }),
  clearCurrentDashboard: () => set({ currentDashboard: null }),
    }),
    { name: 'dashboard-store' }
  )
);
