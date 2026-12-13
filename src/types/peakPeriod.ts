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

/** Exchange and load figures (MW) for one time slot. */
export interface PeakPeriodExchange {
  id?: string;
  plantCode: string;
  logDate: string;
  intervalTime: string;
  cieMW: number | null;
  sonabelMW: number | null;
  ttagMW: number | null;
  btagMW: number | null;
  cgtMW: number | null;
  caiMW: number | null;
  cebMW: number | null;
  valcoMW: number | null;
  updatedByName?: string;
}

export const EXCHANGE_FIELDS = [
  { key: 'cieMW', label: 'CIE', group: 'Exchange' },
  { key: 'sonabelMW', label: 'SONABEL', group: 'Exchange' },
  { key: 'ttagMW', label: 'TTAG', group: 'Load' },
  { key: 'btagMW', label: 'BTAG', group: 'Load' },
  { key: 'cgtMW', label: 'CGT', group: 'Load' },
  { key: 'caiMW', label: 'CAI', group: 'Load' },
  { key: 'cebMW', label: 'CEB', group: 'Load' },
  { key: 'valcoMW', label: 'VALCO', group: 'Load' },
] as const;
export type ExchangeKey = typeof EXCHANGE_FIELDS[number]['key'];
