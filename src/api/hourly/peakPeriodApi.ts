import axiosInstance from '../axiosInstance';
import type { PeakPeriodReading, PeakPeriodExchange, PeakSlotUnit, PeakStation, PeakStationReading, PeakSlotTotals } from '../../types/peakPeriod';

const BASE = '/peakperiodreadings';

export const peakPeriodApi = {
  getAll: (params?: { plantCode?: string; unitCode?: string; date?: string }) =>
    axiosInstance.get<PeakPeriodReading[]>(BASE, { params }),

  getById: (id: string) =>
    axiosInstance.get<PeakPeriodReading>(`${BASE}/${id}`),

  // Create header record (auto-called before first interval if no record exists yet)
  create: (data: { plantCode: string; unitCode: string; logDate: string; remarks?: string }) =>
    axiosInstance.post<PeakPeriodReading>(BASE, data),

  // Add a single interval to an existing header
  addInterval: (id: string, data: { intervalTime: string; mW?: number; mVar?: number; voltage?: number; frequency?: number; powerFactor?: number }) =>
    axiosInstance.post<PeakPeriodReading>(`${BASE}/${id}/intervals`, data),

  // Update a single interval's values
  updateInterval: (id: string, intervalId: string, data: { intervalTime: string; mW?: number; mVar?: number; voltage?: number; frequency?: number; powerFactor?: number }) =>
    axiosInstance.put<PeakPeriodReading>(`${BASE}/${id}/intervals/${intervalId}`, data),

  // Update remarks on the header
  updateRemarks: (id: string, remarks: string | undefined) =>
    axiosInstance.put<PeakPeriodReading>(`${BASE}/${id}/remarks`, { remarks }),

  delete: (id: string) =>
    axiosInstance.delete(`${BASE}/${id}`),

  deleteInterval: (id: string, intervalId: string) =>
    axiosInstance.delete(`${BASE}/${id}/intervals/${intervalId}`),

  /** Saves one time slot for one unit (Save) or several (Save all). Returns the day's records for the plant. */
  saveSlot: (data: { plantCode: string; logDate: string; intervalTime: string; units: PeakSlotUnit[] }) =>
    axiosInstance.post<PeakPeriodReading[]>(`${BASE}/slot`, data),

  getExchange: (plantCode: string, date: string) =>
    axiosInstance.get<PeakPeriodExchange[]>(`${BASE}/exchange`, { params: { plantCode, date } }),

  saveExchange: (data: PeakPeriodExchange) =>
    axiosInstance.put<PeakPeriodExchange>(`${BASE}/exchange`, data),

  getStations: (includeInactive = false) => axiosInstance.get<PeakStation[]>(`${BASE}/stations`, { params: { includeInactive } }),
  addStation: (d: PeakStation) => axiosInstance.post<PeakStation>(`${BASE}/stations`, d),
  updateStation: (id: string, d: PeakStation) => axiosInstance.put<PeakStation>(`${BASE}/stations/${id}`, d),
  deleteStation: (id: string) => axiosInstance.delete(`${BASE}/stations/${id}`),

  getStationReadings: (date: string) => axiosInstance.get<PeakStationReading[]>(`${BASE}/station-readings`, { params: { date } }),
  saveStationReadings: (data: { logDate: string; intervalTime: string; readings: { stationId: string; mW: number | null; mVar: number | null }[] }) =>
    axiosInstance.put(`${BASE}/station-readings`, data),

  /** Total Hydro, Thermal and Grand Total per slot (VRA plants from their own readings + non-VRA plants AGS entered + CIE). */
  getSystemTotals: (date: string) => axiosInstance.get<PeakSlotTotals[]>(`${BASE}/system-totals`, { params: { date } }),
};