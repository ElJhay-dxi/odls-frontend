import axiosInstance from '../axiosInstance';

export interface ShiftDefinition {
  id: string;
  plantType: 'hydro' | 'thermal';
  code: string;
  name: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  sortOrder: number;
  isActive: boolean;
  label: string;
  crossesMidnight: boolean;
  modifiedOn?: string;
  modifiedByName?: string;
}

export interface SaveShiftDefinition {
  plantType: string;
  name: string;
  startTime: string;
  endTime: string;
  sortOrder: number;
  isActive: boolean;
}

export const shiftsApi = {
  list: (includeInactive = false) => axiosInstance.get<ShiftDefinition[]>('/shifts', { params: { includeInactive } }),
  add: (d: SaveShiftDefinition) => axiosInstance.post<ShiftDefinition>('/shifts', d),
  update: (id: string, d: SaveShiftDefinition) => axiosInstance.put<ShiftDefinition>(`/shifts/${id}`, d),
  remove: (id: string) => axiosInstance.delete(`/shifts/${id}`),
};
