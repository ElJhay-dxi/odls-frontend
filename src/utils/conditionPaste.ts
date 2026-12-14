/** A station row read from a pasted SCC condition sheet. */
export interface PastedConditionRow {
  plantCode: string;
  plantName: string;
  /** As written: 3, G4, ***, 25.71 */
  numberOfUnits: string;
  totalLoadMw: string;
  sortOrder: number;
}

const isNum = (v: string) => /^-?\d+(\.\d+)?$/.test(v.replace(/,/g, ''));
const TIME = /^(\d{1,2}):?(\d{2})\s*HRS?$/i;
const NOT_A_STATION = /^(station|plant|number|units|total load|on duty|sent by|system|condition|\*\*\*)/i;

/**
 * Reads the SCC condition sheet as pasted (hydro and thermal station logs): every station row (name, number of units,
 * total load MW), kept as named on the sheet, including stations not in master data; plus the snapshot time ("07:00HRS")
 * and the system voltage when they're in the paste.
 */
export function parseConditionPaste(text: string, plants: { plantCode: string; plantName: string }[]) {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const rows: PastedConditionRow[] = [];
  let time = ''; let voltage = '';
  const seen = new Set<string>();

  // Link to a plant in master data by the code in brackets or the name; otherwise keep the name as written
  const matchPlant = (name: string) => {
    const code = name.match(/\(([A-Z]{1,3}\d{2,})\)/i)?.[1]?.toUpperCase();
    if (code) { const byCode = plants.find((p) => p.plantCode.toUpperCase() === code); if (byCode) return byCode; }
    const lower = name.toLowerCase();
    return plants.find((p) => p.plantName.toLowerCase() === lower)
      ?? plants.find((p) => { const pn = p.plantName.toLowerCase(); return (lower.length >= 5 && pn.startsWith(lower)) || (pn.length >= 5 && lower.startsWith(pn)); });
  };

  for (const line of lines) {
    const cells = (line.includes('\t') ? line.split('\t') : line.split(/  +/)).map((c) => c.trim());
    const t = cells.map((c) => c.match(TIME)).find(Boolean);
    if (t && !time) time = `${t[1].padStart(2, '0')}:${t[2]}`;
    const vIdx = cells.findIndex((c) => /system\s*voltage/i.test(c));
    if (vIdx >= 0) { const v = cells.slice(vIdx + 1).find((c) => isNum(c)); if (v) voltage = v; }

    // the station: the first text cell that isn't a time, a heading or a label; units and load beside it
    const nameIdx = cells.findIndex((c) => c && !isNum(c) && !TIME.test(c) && !NOT_A_STATION.test(c));
    if (nameIdx < 0) continue;
    const units = (cells[nameIdx + 1] ?? '').trim();
    const load = (cells[nameIdx + 2] ?? '').replace(/,/g, '');
    if (!isNum(load)) continue;   // a station row has a load beside the units
    const name = cells[nameIdx];
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    rows.push({
      plantCode: matchPlant(name)?.plantCode ?? '',
      plantName: name,
      numberOfUnits: isNum(units) && !/^\d+$/.test(units) ? String(Math.round(Number(units) * 100) / 100) : units,
      totalLoadMw: load,
      sortOrder: rows.length,
    });
  }
  return { rows, time, voltage };
}

/** Units as typed → whole number for the count, or the text kept as written. */
export const unitsForApi = (raw: string) => {
  const u = (raw ?? '').trim();
  return { numberOfUnits: /^\d+$/.test(u) ? Number(u) : null, unitsText: u !== '' && !/^\d+$/.test(u) ? u : null };
};
