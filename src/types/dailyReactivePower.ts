export interface DailyReactivePower {
  id: string;
  plantName: string;
  plantCode: string;
  unitCode: string;
  unitName: string;
  classificationType: string;
  logDate: string;
  previousReading: number;
  currentReading: number;
  /** Meter difference in varh. */
  difference: number;
  multiplier: number;
  /** Difference × multiplier. */
  energyKvarh: number;
  /** Month-to-date kVarh. */
  progressiveTotal: number;
  createdOn: string;
  createdByName: string;
  createdByEmail: string;
}

export interface DailyReactivePowerForm {
  plantCode: string;
  unitCode: string;
  unitName: string;
  logDate: string;
  currentReading: number | string;
}
