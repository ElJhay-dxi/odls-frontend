import { useState } from 'react';
import {
  FormControl, InputLabel, MenuItem, Select, Stack, TextField, ToggleButton, ToggleButtonGroup,
} from '@mui/material';
import dayjs from 'dayjs';
import { AG12_FIELDS, type VgifSpec } from '../../../api/vgif/vgifApi';

export const COLORS = ['#1565c0', '#e65100', '#2e7d32', '#6a1b9a', '#c62828', '#00838f', '#8d6e63', '#ad1457'];
export const SPEC_COLOR = '#f39c12';
export const LIMIT_COLOR = '#c62828';

export const fieldDef = (key: string) => AG12_FIELDS.find((f) => f.key === key);
export const fieldTitle = (key: string) => {
  const f = fieldDef(key);
  return f ? `${f.label}${f.unit ? ` (${f.unit})` : ''}` : key;
};
export const digitsFor = (key: string) => (fieldDef(key)?.group === 'Composition' ? 3 : 4);
export const specItem = (spec: VgifSpec | null | undefined, key: string) => spec?.items.find((i) => i.field === key);

/** Mean, median, quartiles of a list of numbers. */
export const describe = (xs: number[]) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const q = (p: number) => {
    const i = (s.length - 1) * p; const lo = Math.floor(i); const hi = Math.ceil(i);
    return s[lo] + (s[hi] - s[lo]) * (i - lo);
  };
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  const sd = s.length > 1 ? Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / (s.length - 1)) : null;
  return { n: s.length, mean, sd, min: s[0], q1: q(0.25), median: q(0.5), q3: q(0.75), max: s[s.length - 1] };
};

// ── Period picker ──────────────────────────────────────────────────────────────
export type PeriodMode = 'last' | 'month' | 'year' | 'years' | 'custom';
export interface Period { mode: PeriodMode; from: string; to: string; label: string }

const STORE = 'odls.vgif.analysis.period';
const LAST = [
  { key: '7', label: 'Last 7 days', from: () => dayjs().subtract(6, 'day') },
  { key: '30', label: 'Last 30 days', from: () => dayjs().subtract(29, 'day') },
  { key: '90', label: 'Last 90 days', from: () => dayjs().subtract(89, 'day') },
  { key: '365', label: 'Last 12 months', from: () => dayjs().subtract(1, 'year').add(1, 'day') },
];
const D = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD');

export function makePeriod(mode: PeriodMode, a: string, b?: string): Period {
  switch (mode) {
    case 'last': {
      const p = LAST.find((x) => x.key === a) ?? LAST[1];
      return { mode, from: D(p.from()), to: D(dayjs()), label: p.label };
    }
    case 'month': {
      const m = dayjs(`${a}-01`);
      return { mode, from: D(m.startOf('month')), to: D(m.endOf('month')), label: m.format('MMMM YYYY') };
    }
    case 'year':
      return { mode, from: `${a}-01-01`, to: `${a}-12-31`, label: a };
    case 'years': {
      const [y1, y2] = [a, b ?? a].sort();
      return { mode, from: `${y1}-01-01`, to: `${y2}-12-31`, label: y1 === y2 ? y1 : `${y1} to ${y2}` };
    }
    default: {
      const [f, t] = [a, b ?? a].sort();
      return { mode: 'custom', from: f, to: t, label: `${dayjs(f).format('DD MMM YYYY')} to ${dayjs(t).format('DD MMM YYYY')}` };
    }
  }
}

/** The same length of time just before, or the same dates a year earlier. */
export function shiftPeriod(p: Period, how: 'previous' | 'lastYear'): Period {
  if (how === 'lastYear') {
    const f = dayjs(p.from).subtract(1, 'year'); const t = dayjs(p.to).subtract(1, 'year');
    return { ...p, mode: 'custom', from: D(f), to: D(t), label: `${f.format('DD MMM YYYY')} to ${t.format('DD MMM YYYY')}` };
  }
  const days = dayjs(p.to).diff(dayjs(p.from), 'day') + 1;
  const t = dayjs(p.from).subtract(1, 'day'); const f = t.subtract(days - 1, 'day');
  return { ...p, mode: 'custom', from: D(f), to: D(t), label: `${f.format('DD MMM YYYY')} to ${t.format('DD MMM YYYY')}` };
}

export function loadPeriod(): Period {
  try { const v = localStorage.getItem(STORE); if (v) return JSON.parse(v) as Period; } catch { /* storage unavailable */ }
  return makePeriod('last', '30');
}

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const years = Array.from({ length: 15 }, (_, i) => String(dayjs().year() - i));
  const [lastKey, setLastKey] = useState('30');
  const set = (p: Period) => { onChange(p); try { localStorage.setItem(STORE, JSON.stringify(p)); } catch { /* storage unavailable */ } };
  const setMode = (m: PeriodMode) => {
    if (m === 'last') set(makePeriod('last', lastKey));
    else if (m === 'month') set(makePeriod('month', dayjs(value.to).format('YYYY-MM')));
    else if (m === 'year') set(makePeriod('year', dayjs(value.to).format('YYYY')));
    else if (m === 'years') set(makePeriod('years', String(dayjs(value.to).year() - 1), dayjs(value.to).format('YYYY')));
    else set(makePeriod('custom', value.from, value.to));
  };
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ alignItems: { md: 'center' } }}>
      <ToggleButtonGroup size="small" exclusive value={value.mode} onChange={(_, m) => m && setMode(m)}>
        <ToggleButton value="last">Recent</ToggleButton>
        <ToggleButton value="month">Month</ToggleButton>
        <ToggleButton value="year">Year</ToggleButton>
        <ToggleButton value="years">Years</ToggleButton>
        <ToggleButton value="custom">Custom</ToggleButton>
      </ToggleButtonGroup>
      {value.mode === 'last' && (
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <Select value={lastKey} onChange={(e) => { setLastKey(String(e.target.value)); set(makePeriod('last', String(e.target.value))); }}>
            {LAST.map((x) => <MenuItem key={x.key} value={x.key}>{x.label}</MenuItem>)}
          </Select>
        </FormControl>
      )}
      {value.mode === 'month' && (
        <TextField size="small" type="month" value={dayjs(value.from).format('YYYY-MM')}
          onChange={(e) => e.target.value && set(makePeriod('month', e.target.value))} />
      )}
      {value.mode === 'year' && (
        <FormControl size="small" sx={{ minWidth: 110 }}>
          <Select value={dayjs(value.from).format('YYYY')} onChange={(e) => set(makePeriod('year', String(e.target.value)))}>
            {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
          </Select>
        </FormControl>
      )}
      {value.mode === 'years' && (
        <Stack direction="row" spacing={1}>
          {(['from', 'to'] as const).map((k) => (
            <FormControl key={k} size="small" sx={{ minWidth: 110 }}>
              <InputLabel>{k === 'from' ? 'From' : 'To'}</InputLabel>
              <Select label={k === 'from' ? 'From' : 'To'} value={dayjs(value[k]).format('YYYY')}
                onChange={(e) => set(k === 'from'
                  ? makePeriod('years', String(e.target.value), dayjs(value.to).format('YYYY'))
                  : makePeriod('years', dayjs(value.from).format('YYYY'), String(e.target.value)))}>
                {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
              </Select>
            </FormControl>
          ))}
        </Stack>
      )}
      {value.mode === 'custom' && (
        <Stack direction="row" spacing={1}>
          <TextField size="small" type="date" label="From" value={value.from} slotProps={{ inputLabel: { shrink: true } }}
            onChange={(e) => e.target.value && set(makePeriod('custom', e.target.value, value.to))} />
          <TextField size="small" type="date" label="To" value={value.to} slotProps={{ inputLabel: { shrink: true } }}
            onChange={(e) => e.target.value && set(makePeriod('custom', value.from, e.target.value))} />
        </Stack>
      )}
    </Stack>
  );
}
