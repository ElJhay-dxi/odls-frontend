export const PEAK_INTERVALS = [
  '18:15', '18:30', '18:45',
  '19:00', '19:15', '19:30', '19:45',
  '20:00', '20:15',
];

export interface PeakPeriodInterval {
  id?: string;
  peakPeriodReadingId?: string;
  intervalTime: string; // "HH:mm"
  mW?: number | string;
  mVar?: number | string;
  voltage?: number | string;
  frequency?: number | string;
  powerFactor?: number | string;
}

export interface PeakPeriodReading {
  id: string;
  plantName: string;
  plantCode: string;
  unitName: string;
  unitCode: string;
  logDate: string;
  remarks?: string;
  createdOn: string;
  createdByName: string;
  createdByEmail: string;
  intervals: PeakPeriodInterval[];
}

export interface PeakSlotUnit {
  unitCode: string;
  mW: number | null;
  mVar: number | null;
  voltage: number | null;
  frequency: number | null;
  powerFactor: number | null;
}

/** Exchange figures (MW) for one time slot. Recorded by AGS only. */
export interface PeakPeriodExchange {
  id?: string;
  plantCode: string;
  logDate: string;
  intervalTime: string;
  valcoMW: number | null;
  cebMW: number | null;
  nanMW: number | null;
  cgtMW: number | null;
  ttagMW: number | null;
  btagMW: number | null;
  cieMW: number | null;
  caiMW: number | null;
  ceetMW: number | null;
  tdsMW: number | null;
  updatedByName?: string;
}

export const EXCHANGE_FIELDS = [
  { key: 'valcoMW', label: 'VALCO' },
  { key: 'cebMW', label: 'CEB' },
  { key: 'nanMW', label: 'NAN' },
  { key: 'cgtMW', label: 'CGT' },
  { key: 'ttagMW', label: 'T-TAG' },
  { key: 'btagMW', label: 'B-TAG' },
  { key: 'cieMW', label: 'CIE' },
  { key: 'caiMW', label: 'CAI' },
  { key: 'ceetMW', label: 'CEET' },
  { key: 'tdsMW', label: 'TDS' },
] as const;
export type ExchangeKey = typeof EXCHANGE_FIELDS[number]['key'];

/** A non-VRA plant whose peak readings AGS records. */
export interface PeakStation { id?: string; name: string; category: 'hydro' | 'thermal'; sortOrder: number; isActive: boolean }
export interface PeakStationReading { stationId: string; stationName?: string; category?: string; intervalTime: string; mW: number | null; mVar: number | null }
export interface PeakTotalPart { name: string; category: string; entered: boolean; mW: number; mVar: number }
export interface PeakSlotTotals {
  intervalTime: string;
  hydroMW: number; hydroMVar: number;
  thermalMW: number; thermalMVar: number;
  cieMW: number | null;
  grandTotalMW: number; grandTotalMVar: number;
  parts: PeakTotalPart[];
}
