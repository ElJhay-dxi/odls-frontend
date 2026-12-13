import axiosInstance from '../axiosInstance';

export type PerformancePeriod = 'day' | 'month' | 'quarter' | 'year' | 'custom';

export interface PerformanceMetrics {
  code: string; name: string; capacityMW: number;
  daysLogged: number; daysInPeriod: number; periodHours: number;
  serviceHours: number; runHours: number; reserveShutdownHours: number;
  availableHours: number; unavailableHours: number;
  forcedOutageHours: number; plannedOutageHours: number; maintenanceOutageHours: number;
  energyMWh: number; successfulStarts: number; unsuccessfulStarts: number; failures: number;
  availabilityFactor: number | null; serviceFactor: number | null; capacityFactor: number | null; utilisationFactor: number | null;
  forcedOutageRate: number | null; forcedOutageFactor: number | null; plannedOutageFactor: number | null; maintenanceOutageFactor: number | null;
  startingReliability: number | null; mtbf: number | null;
}

export interface PerformanceDay {
  date: string; energyMWh: number;
  availabilityFactor: number | null; serviceFactor: number | null; capacityFactor: number | null;
  forcedOutageRate: number | null; utilisationFactor: number | null;
}

export interface ReliabilityResult {
  from: string; to: string; hydro: boolean;
  plant: PerformanceMetrics; units: PerformanceMetrics[]; trend: PerformanceDay[]; notes: string[];
}

export interface LoadFactorResult {
  from: string; to: string; hours: number; energyMWh: number;
  peakMW: number | null; peakDate: string | null; peakTime: string | null; loadFactorPct: number | null;
  days: { date: string; energyMWh: number; peakMW: number | null; peakTime: string | null; loadFactorPct: number | null }[];
  notes: string[];
}

type Params = { plantCode: string; period: PerformancePeriod; date?: string; from?: string; to?: string };

export const performanceApi = {
  reliability: (p: Params) => axiosInstance.get<ReliabilityResult>('/performance/reliability', { params: p }),
  loadFactor: (p: Params) => axiosInstance.get<LoadFactorResult>('/performance/load-factor', { params: p }),
};
