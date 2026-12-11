import { useEffect, useState } from 'react';
import type { ShiftOption } from '../types/shiftLog';
import { shiftsApi, type ShiftDefinition } from '../api/admin/shiftsApi';

/** Used until the shift settings have loaded (and if they can't be loaded). */
const FALLBACK: ShiftDefinition[] = [
  { id: 'h-a', plantType: 'hydro', code: 'A', name: 'Morning', startTime: '06:00', endTime: '14:00', sortOrder: 0, isActive: true, label: 'Morning 06:00–14:00', crossesMidnight: false },
  { id: 'h-b', plantType: 'hydro', code: 'B', name: 'Afternoon', startTime: '14:00', endTime: '22:00', sortOrder: 1, isActive: true, label: 'Afternoon 14:00–22:00', crossesMidnight: false },
  { id: 'h-c', plantType: 'hydro', code: 'C', name: 'Night', startTime: '22:00', endTime: '06:00', sortOrder: 2, isActive: true, label: 'Night 22:00–06:00', crossesMidnight: true },
  { id: 't-a', plantType: 'thermal', code: 'A', name: 'Day', startTime: '07:00', endTime: '19:00', sortOrder: 3, isActive: true, label: 'Day 07:00–19:00', crossesMidnight: false },
  { id: 't-b', plantType: 'thermal', code: 'B', name: 'Night', startTime: '19:00', endTime: '07:00', sortOrder: 4, isActive: true, label: 'Night 19:00–07:00', crossesMidnight: true },
];

let cache: ShiftDefinition[] = FALLBACK;
let loading: Promise<ShiftDefinition[]> | null = null;
const listeners = new Set<() => void>();

const typeOf = (classification?: string) => ((classification ?? '').toLowerCase() === 'hydro' ? 'hydro' : 'thermal');

/** Loads the shift settings once per session (call again with force after an admin changes them). */
export function loadShifts(force = false): Promise<ShiftDefinition[]> {
  if (!loading || force) {
    loading = shiftsApi.list().then((r) => {
      if (r.data.length > 0) cache = r.data;
      listeners.forEach((l) => l());
      return cache;
    }).catch(() => cache);
  }
  return loading;
}

function shiftsFor(classification?: string) {
  const t = typeOf(classification);
  return cache.filter((s) => s.plantType === t && s.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** The shifts that run past midnight, so the next day's log opens with them. */
export function isOvernightShift(classification: string | undefined, code: string) {
  return shiftsFor(classification).some((s) => s.code === code && s.crossesMidnight);
}

/** Keeps a component in step with the shift settings. */
export function useShiftSettings() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((n) => n + 1);
    listeners.add(l);
    loadShifts();
    return () => { listeners.delete(l); };
  }, []);
  return cache;
}

export function getShiftOptions(classificationType?: string): ShiftOption[] {
  if (!classificationType) return [];
  return shiftsFor(classificationType).map((s) => ({ code: s.code, label: s.label }));
}
