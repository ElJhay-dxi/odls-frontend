export interface DailyEnergyGenerationHydro {
  id: string;
  plantName: string;
  plantCode: string;
  unitCode: string;
  unitName: string;
  logDate: string;
  previousReading: number;
  currentReading: number;
  averagePowerFactor?: number;
  akosomboPeakLoadMW?: number;
  akosomboPeakLoadTime?: string; // "HH:mm:ss"
  /** Meter difference in Wh. */
  difference: number;
  multiplier: number;
  /** Difference × multiplier. */
  energyKwh: number;
  /** Month-to-date kWh. */
  progressiveTotal: number;
  /** MW */
  averageLoad?: number;
  powerFactorFromHourly?: boolean;
  createdOn: string;
  createdByName: string;
  createdByEmail: string;
}

export interface DailyEnergyGenHydroForm {
  plantCode: string;
  unitCode: string;
  unitName: string;
  logDate: string;
  currentReading: number | string;
  averagePowerFactor: number | string;
  akosomboPeakLoadMW: number | string;
  akosomboPeakLoadTime: string;
}
