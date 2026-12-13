import axiosInstance from '../axiosInstance';

export type AvailabilityKind = 'service' | 'running' | 'unavailable';

export interface UnitAvailabilityEvent {
  id?: string;
  kind: AvailabilityKind;
  /** HH:mm. An end of 00:00 is the end of the day. */
  start: string;
  end: string;
  category?: string | null;
  activity?: string | null;
  hours?: number;
}

export interface UnitAvailabilityDay {
  unitCode: string;
  unitName: string;
  saved: boolean;
  serviceHours: number;
  runHours: number;
  unavailableHours: number;
  availableHours: number;
  availabilityPct: number;
  successfulStarts?: number | null;
  unsuccessfulStarts?: number | null;
  remarks?: string | null;
  categoryHours: Record<string, number>;
  events: UnitAvailabilityEvent[];
  monthServiceHours: number;
  monthRunHours: number;
  monthUnavailableHours: number;
  monthSuccessfulStarts: number;
  monthUnsuccessfulStarts: number;
  monthFailures: number;
  monthMtbf?: number | null;
}

const BASE = '/dailyunitavailability';

export const unitAvailabilityEventsApi = {
  /** Stop using events for a unit's day: the periods go, the hours stay and can be typed again. */
  clear: (plantCode: string, unitCode: string, date: string) => axiosInstance.delete(`${BASE}/events`, { params: { plantCode, unitCode, date } }),
  getDays: (plantCode: string, date: string) => axiosInstance.get<UnitAvailabilityDay[]>(`${BASE}/events`, { params: { plantCode, date } }),
  save: (data: { plantCode: string; unitCode: string; logDate: string; successfulStarts: number | null; unsuccessfulStarts: number | null; remarks: string | null; events: UnitAvailabilityEvent[] }) =>
    axiosInstance.put(`${BASE}/events`, data),
};

export const AVAILABILITY_CATEGORIES = [
  { code: 'SH', label: 'SH: Service hours (available)' },
  { code: 'RSH', label: 'RSH: Reserve shutdown (available)' },
  { code: 'PO', label: 'PO: Planned outage' },
  { code: 'PE', label: 'PE: Planned outage extension' },
  { code: 'MO', label: 'MO: Maintenance outage' },
  { code: 'ME', label: 'ME: Maintenance outage extension' },
  { code: 'SF', label: 'SF: Starting failure' },
  { code: 'U1', label: 'U1: Forced outage, immediate' },
  { code: 'U2', label: 'U2: Forced outage, delayed' },
  { code: 'U3', label: 'U3: Forced outage, postponed' },
  { code: 'OMC', label: 'OMC: Outside management control' },
];
