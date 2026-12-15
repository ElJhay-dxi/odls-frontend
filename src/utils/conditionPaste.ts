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
    // the cell is itself a code (AT91, AX 95): match on the code, or on the code in brackets in the plant name
    const bare = name.replace(/\s+/g, '').toUpperCase();
    const byBare = plants.find((p) => p.plantCode.toUpperCase() === bare || p.plantName.toUpperCase().includes(`(${bare})`));
    if (byBare) return byBare;
    const lower = name.toLowerCase();
    return plants.find((p) => p.plantName.toLowerCase() === lower)
      ?? plants.find((p) => { const pn = p.plantName.toLowerCase(); return (lower.length >= 5 && pn.startsWith(lower)) || (pn.length >= 5 && lower.startsWith(pn)); });
  };

  const split = (line: string) => (line.includes('\t') ? line.split('\t') : line.split(/  +/)).map((c) => c.trim().replace(/^"|"$/g, '').trim());
  const toRow = (name: string, unitsRaw: string, loadRaw: string): PastedConditionRow | null => {
    const units = (unitsRaw ?? '').trim();
    let load = (loadRaw ?? '').replace(/,/g, '').trim();
    // "2/49" (e.g. BU54 / Solar): two loads in one cell, the station total is their sum
    if (/^\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(load)) load = String(load.split('/').reduce((a, b) => a + Number(b), 0));
    if (!isNum(load) || seen.has(name.toLowerCase())) return null;
    seen.add(name.toLowerCase());
    return {
      plantCode: matchPlant(name)?.plantCode ?? '',
      plantName: name,
      numberOfUnits: isNum(units) && !/^\d+$/.test(units) ? String(Math.round(Number(units) * 100) / 100) : units,
      totalLoadMw: load,
      sortOrder: rows.length,
    };
  };

  // Time and voltage can be anywhere in the paste
  for (const line of lines) {
    const cells = split(line);
    const t = cells.map((c) => c.match(TIME)).find(Boolean);
    if (t && !time) time = `${t[1].padStart(2, '0')}:${t[2]}`;
    const vIdx = cells.findIndex((c) => /system\s*voltage/i.test(c));
    if (vIdx >= 0) { const v = cells.slice(vIdx + 1).find((c) => isNum(c)); if (v) voltage = v; }
  }

  // Sideways layout (ATPS style): a "Station" row with the stations across, then "No. units" and "Load" rows under it.
  // A station cell written on two lines (AX / 95) breaks the copied row, so the pieces are joined back up.
  const startIdx = lines.findIndex((l) => { const c = split(l); return /^stations?$/i.test(c[0] ?? '') && c.length > 3; });
  const UNITS_ROW = /^n[o0]\.?\s*(of\s*)?units/i;
  const unitsIdx = startIdx >= 0 ? lines.findIndex((l, i) => i > startIdx && UNITS_ROW.test(split(l)[0] ?? '')) : -1;
  const loadIdx = unitsIdx >= 0 ? lines.findIndex((l, i) => i > unitsIdx && /^load/i.test(split(l)[0] ?? '')) : -1;
  if (startIdx >= 0 && unitsIdx > startIdx && loadIdx > unitsIdx) {
    let header: string[] = [];
    for (let i = startIdx; i < unitsIdx; i++) {
      const cells = split(lines[i]);
      if (header.length && cells.length) { const prev = header[header.length - 1]; header[header.length - 1] = /[A-Za-z]$/.test(prev) && /^\d/.test(cells[0]) ? `${prev}${cells[0]}` : `${prev} ${cells[0]}`.trim(); header = header.concat(cells.slice(1)); }
      else header = header.concat(cells);
    }
    const units = split(lines[unitsIdx]);
    const loads = split(lines[loadIdx]);
    for (let c = 1; c < header.length; c++) {
      const name = header[c].replace(/\s+/g, ' ').trim();
      if (!name || /^total/i.test(name)) continue;
      const row = toRow(name, units[c] ?? '', loads[c] ?? '');
      if (row) rows.push(row);
    }
    return { rows, time, voltage };
  }

  for (const line of lines) {
    const cells = split(line);

    // the station: the first text cell that isn't a time, a heading or a label; units and load beside it
    const nameIdx = cells.findIndex((c) => c && !isNum(c) && !TIME.test(c) && !NOT_A_STATION.test(c));
    if (nameIdx < 0) continue;
    // a station row has a load beside the units
    const row = toRow(cells[nameIdx], cells[nameIdx + 1] ?? '', cells[nameIdx + 2] ?? '');
    if (row) rows.push(row);
  }
  return { rows, time, voltage };
}

/** Units as typed → whole number for the count, or the text kept as written. */
export const unitsForApi = (raw: string) => {
  const u = (raw ?? '').trim();
  return { numberOfUnits: /^\d+$/.test(u) ? Number(u) : null, unitsText: u !== '' && !/^\d+$/.test(u) ? u : null };
};
