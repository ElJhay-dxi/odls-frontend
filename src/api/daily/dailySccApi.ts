import axiosInstance from '../axiosInstance';

export type SccCategory = 'hydro' | 'thermal' | 'solar';
export interface SccStation { id?: string; code: string; name: string; category: SccCategory; isVra: boolean; aliases?: string | null; sortOrder: number; isActive: boolean }
export interface SccTotal { total: number; stationService: number; net: number }
export interface SccTotals {
  vraHydro: SccTotal; vraThermal: SccTotal; vraSolar: SccTotal;
  hydroTotal: SccTotal; thermalTotal: SccTotal; solarTotal: SccTotal;
  vraTotal: SccTotal; systemTotal: SccTotal;
}
export interface SccDay {
  date: string;
  readings: { stationId: string; code: string; name: string; category: SccCategory; isVra: boolean; totalGenerationKwh: number; stationServiceKwh: number; netGenerationKwh: number; updatedBy: string }[];
  totals: SccTotals;
}
export interface SccMonth { days: { date: string; stations: number; totals: SccTotals }[]; month: SccTotals }

const BASE = '/dailyscc';

export const dailySccApi = {
  stations: (includeInactive = false) => axiosInstance.get<SccStation[]>(`${BASE}/stations`, { params: { includeInactive } }),
  addStation: (d: SccStation) => axiosInstance.post<SccStation>(`${BASE}/stations`, d),
  updateStation: (id: string, d: SccStation) => axiosInstance.put<SccStation>(`${BASE}/stations/${id}`, d),
  deleteStation: (id: string) => axiosInstance.delete(`${BASE}/stations/${id}`),
  day: (date: string) => axiosInstance.get<SccDay>(`${BASE}/day`, { params: { date } }),
  month: (date: string) => axiosInstance.get<SccMonth>(`${BASE}/month`, { params: { date } }),
  saveDay: (logDate: string, readings: { stationId: string; totalGenerationKwh: number; stationServiceKwh: number }[]) =>
    axiosInstance.put(`${BASE}/day`, { logDate, readings }),
  deleteDay: (date: string) => axiosInstance.delete(`${BASE}/day`, { params: { date } }),
};

export const TOTAL_ROWS: { key: keyof SccTotals; label: string }[] = [
  { key: 'vraHydro', label: 'VRA Hydro' }, { key: 'vraThermal', label: 'VRA Thermal' }, { key: 'vraSolar', label: 'VRA Solar' },
  { key: 'hydroTotal', label: 'Hydro Total' }, { key: 'thermalTotal', label: 'Thermal Total' }, { key: 'solarTotal', label: 'Solar Total' },
  { key: 'vraTotal', label: 'VRA Total' }, { key: 'systemTotal', label: 'System Total' },
];

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const num = (s: string | undefined) => {
  const t = (s ?? '').replace(/,/g, '').trim();
  return t !== '' && !isNaN(Number(t)) ? Number(t) : null;
};

export interface ParsedScc { stationId: string; code: string; name: string; total: number; stationService: number }

/**
 * Reads the SCC block copied from the daily sheet: a row of station codes (TAPCO, TICO, …), then "Total Gen / Satn Serv." and
 * "Kwhr" rows, then the values. Each station's Total Gen sits under its code and Station Service in the next column.
 */
export function parseSccPaste(text: string, stations: SccStation[]): { rows: ParsedScc[]; unknown: string[]; error?: string } {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim() !== '');
  const grid = lines.map((l) => l.split('\t'));
  const lookup = new Map<string, SccStation>();
  for (const s of stations) {
    lookup.set(norm(s.code), s);
    for (const a of (s.aliases ?? '').split(',').map((x) => x.trim()).filter(Boolean)) lookup.set(norm(a), s);
  }
  // the header row: the row with the most station codes
  let headerIdx = -1; let best = 0;
  grid.forEach((cells, i) => {
    const n = cells.filter((c) => c.trim() && lookup.has(norm(c))).length;
    if (n > best) { best = n; headerIdx = i; }
  });
  if (headerIdx < 0) return { rows: [], unknown: [], error: "Couldn't find the row of station codes (TAPCO, TICO, …). Copy the block including its header rows." };
  const header = grid[headerIdx];
  const unknown: string[] = [];
  const rows: ParsedScc[] = [];
  header.forEach((cell, c) => {
    const name = cell.trim();
    if (!name) return;
    const st = lookup.get(norm(name));
    if (!st) { if (!/^(total|satn|stn|kwh)/i.test(name)) unknown.push(name); return; }
    // first row below the header with a number under this station
    for (let r = headerIdx + 1; r < grid.length; r++) {
      const total = num(grid[r][c]);
      if (total == null) continue;
      rows.push({ stationId: st.id!, code: st.code, name: st.name, total, stationService: num(grid[r][c + 1]) ?? 0 });
      return;
    }
  });
  return { rows, unknown };
}
