import axiosInstance from './axiosInstance';

export interface DashboardStats {
  totalPlants: number;
  thermalPlants: number;
  hydroPlants: number;
  solarPlants: number;
  windPlants: number;
  totalUnits: number;
}

export interface RecentActivityItem {
  id: string;
  action: string;       // e.g. "Created", "Updated", "Deleted"
  entity: string;       // e.g. "Power Plant", "Plant Unit"
  entityName: string;   // e.g. "Akosombo Hydro Plant"
  performedBy: string;
  performedAt: string;  // ISO datetime string
}

export const dashboardApi = {
  getStats: () =>
    axiosInstance.get<DashboardStats>('/dashboard/stats'),

  getRecentActivity: (limit = 20) =>
    axiosInstance.get<RecentActivityItem[]>(`/dashboard/recent-activity?limit=${limit}`),
};
// ── Customisable dashboard ──
export interface DashboardCardPlacement { id: string; x: number; y: number; w: number; h: number; settings?: Record<string, unknown> }
export interface DashboardLayout { version: 1; cards: DashboardCardPlacement[] }
export interface MyDashboardLayout {
  source: 'user' | 'role' | 'default' | 'none'; roleName?: string | null; layoutJson?: string | null;
  fallbackJson?: string | null; fallbackSource: 'role' | 'default'; canManage: boolean;
}
export interface ManagedLayouts {
  default: { layoutJson?: string | null; modifiedOn?: string | null; modifiedByName?: string | null };
  roles: { roleId: string; roleName: string; users: number; customised: boolean; layoutJson?: string | null; modifiedOn?: string | null; modifiedByName?: string | null }[];
}

export const parseLayout = (json?: string | null): DashboardLayout => {
  try {
    const v = JSON.parse(json ?? '') as Partial<DashboardLayout>;
    if (v && Array.isArray(v.cards)) return { version: 1, cards: v.cards.filter((c) => c && typeof c.id === 'string') };
  } catch { /* fall through */ }
  return { version: 1, cards: [] };
};

export const dashboardLayoutApi = {
  mine: () => axiosInstance.get<MyDashboardLayout>('/dashboard/layout'),
  saveMine: (layout: DashboardLayout) => axiosInstance.put('/dashboard/layout', { layoutJson: JSON.stringify(layout) }),
  resetMine: () => axiosInstance.delete('/dashboard/layout'),
  all: () => axiosInstance.get<ManagedLayouts>('/dashboard/layouts'),
  saveDefault: (layout: DashboardLayout) => axiosInstance.put('/dashboard/layouts/default', { layoutJson: JSON.stringify(layout) }),
  saveRole: (roleId: string, layout: DashboardLayout) => axiosInstance.put(`/dashboard/layouts/roles/${roleId}`, { layoutJson: JSON.stringify(layout) }),
  resetRole: (roleId: string) => axiosInstance.delete(`/dashboard/layouts/roles/${roleId}`),
};

export const dashboardCardApi = {
  get: <T,>(card: string, params?: Record<string, unknown>) => axiosInstance.get<T>(`/dashboard/cards/${card}`, { params }),
};
