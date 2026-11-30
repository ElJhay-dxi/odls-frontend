import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Autocomplete, Box, Chip, FormControl, FormControlLabel, InputLabel, LinearProgress, MenuItem, Select, Stack, Switch,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import {
  Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { vgifAnalysisApi, apiError, fmt, AG12_FIELDS, type VgifBucketKind, type VgifSeries } from '../../../api/vgif/vgifApi';
import { COLORS, LIMIT_COLOR, SPEC_COLOR, digitsFor, fieldTitle, shiftPeriod, specItem, type Period } from './shared';

const BUCKETS: { key: VgifBucketKind; label: string }[] = [
  { key: 'auto', label: 'Automatic' }, { key: 'raw', label: '5-minute readings' }, { key: 'hour', label: 'Hourly' },
  { key: 'day', label: 'Daily' }, { key: 'week', label: 'Weekly' }, { key: 'month', label: 'Monthly' }, { key: 'year', label: 'Yearly' },
];
const BUCKET_NAME: Record<string, string> = { raw: '5-minute', hour: 'hourly', day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly' };

export default function TrendsTab({ pointIds, period }: { pointIds: string[]; period: Period }) {
  const [fields, setFields] = useState<string[]>(['CalorificValue', 'Methane']);
  const [bucket, setBucket] = useState<VgifBucketKind>('auto');
  const [band, setBand] = useState(false);
  const [showSpec, setShowSpec] = useState(true);
  const [compare, setCompare] = useState<'none' | 'previous' | 'lastYear'>('none');
  const [data, setData] = useState<VgifSeries | null>(null);
  const [other, setOther] = useState<VgifSeries | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const comparePeriod = compare === 'none' ? null : shiftPeriod(period, compare);

  useEffect(() => {
    if (pointIds.length === 0 || fields.length === 0) { setData(null); setOther(null); return; }
    let live = true;
    setLoading(true); setError(null);
    (async () => {
      try {
        const r = await vgifAnalysisApi.series(pointIds, fields, period.from, period.to, bucket);
        if (!live) return;
        setData(r.data);
        if (comparePeriod) {
          const c = await vgifAnalysisApi.series(pointIds, fields, comparePeriod.from, comparePeriod.to, r.data.bucket);
          if (live) setOther(c.data);
        } else setOther(null);
      } catch (e) { if (live) { setError(apiError(e, 'Could not load the trend.')); setData(null); } }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointIds.join(','), fields.join(','), period.from, period.to, bucket, compare]);

  /** One row per bucket index, so the comparison period lines up position by position. */
  const rows = useMemo(() => {
    if (!data) return [];
    const len = Math.max(0, ...data.series.map((s) => s.points.length));
    const longest = data.series.find((s) => s.points.length === len);
    return Array.from({ length: len }, (_, i) => {
      const row: Record<string, unknown> = { label: longest?.points[i]?.label ?? String(i + 1) };
      for (const s of data.series) {
        const p = s.points[i];
        for (const f of fields) {
          const st = p?.v[f];
          row[`${s.code}|${f}`] = st?.mean ?? null;
          row[`${s.code}|${f}|range`] = st && st.min != null && st.max != null ? [st.min, st.max] : null;
        }
      }
      for (const s of other?.series ?? []) {
        const p = s.points[i];
        for (const f of fields) row[`${s.code}|${f}|cmp`] = p?.v[f]?.mean ?? null;
      }
      return row;
    });
  }, [data, other, fields]);

  return (
    <Box>
      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { lg: 'center' }, flexWrap: 'wrap' }} useFlexGap>
        <Autocomplete multiple size="small" sx={{ minWidth: 320, flex: 1 }} options={AG12_FIELDS.map((f) => f.key)} value={fields}
          onChange={(_, v) => setFields(v.slice(0, 6))} getOptionLabel={fieldTitle} disableCloseOnSelect
          renderInput={(p) => <TextField {...p} label="Values (up to 6)" />}
          renderValue={(v, getItemProps) => v.map((k, i) => <Chip size="small" label={fieldTitle(k)} {...getItemProps({ index: i })} key={k} />)} />
        <FormControl size="small" sx={{ minWidth: 170 }}>
          <InputLabel>Interval</InputLabel>
          <Select label="Interval" value={bucket} onChange={(e) => setBucket(e.target.value as VgifBucketKind)}>
            {BUCKETS.map((b) => <MenuItem key={b.key} value={b.key}>{b.label}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 190 }}>
          <InputLabel>Compare with</InputLabel>
          <Select label="Compare with" value={compare} onChange={(e) => setCompare(e.target.value as typeof compare)}>
            <MenuItem value="none">Nothing</MenuItem>
            <MenuItem value="previous">The period before</MenuItem>
            <MenuItem value="lastYear">Same dates last year</MenuItem>
          </Select>
        </FormControl>
        <FormControlLabel control={<Switch checked={band} onChange={(e) => setBand(e.target.checked)} />} label="Min and max" />
        <FormControlLabel control={<Switch checked={showSpec} onChange={(e) => setShowSpec(e.target.checked)} />} label="Specification" />
      </Stack>
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {data && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
          {period.label}, {BUCKET_NAME[data.bucket]} values{comparePeriod ? `, compared with ${comparePeriod.label} (dashed)` : ''}.
          {data.spec && showSpec ? ` Specification: ${data.spec.name}.` : ''}
        </Typography>
      )}

      {data && fields.map((f) => {
        const it = showSpec ? specItem(data.spec, f) : undefined;
        const hasData = data.series.some((s) => s.points.some((p) => p.v[f]?.mean != null));
        return (
          <Box key={f} sx={{ mb: 3 }}>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{fieldTitle(f)}</Typography>
            {!hasData ? <Typography variant="body2" color="text.secondary">No readings for this value in the period.</Typography> : (
              <Box sx={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={rows} margin={{ top: 6, right: 16, bottom: 6, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                    <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} width={72} tickFormatter={(v: number) => fmt(v, digitsFor(f))} />
                    <Tooltip formatter={(v) => (Array.isArray(v) ? `${fmt(v[0] as number, 4)} to ${fmt(v[1] as number, 4)}` : fmt(v as number, 4))} />
                    <Legend />
                    {data.series.map((s, i) => [
                      band && <Area key={`${s.code}a`} type="monotone" dataKey={`${s.code}|${f}|range`} name={`${s.code} min to max`}
                        stroke="none" fill={COLORS[i % COLORS.length]} fillOpacity={0.12} connectNulls legendType="none" />,
                      <Line key={`${s.code}l`} type="monotone" dataKey={`${s.code}|${f}`} name={s.code}
                        stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={rows.length < 40} connectNulls />,
                      other && <Line key={`${s.code}c`} type="monotone" dataKey={`${s.code}|${f}|cmp`} name={`${s.code} (compare)`}
                        stroke={COLORS[i % COLORS.length]} strokeDasharray="5 4" strokeWidth={1.5} dot={false} connectNulls />,
                    ])}
                    {it?.target != null && <ReferenceLine y={it.target} stroke={SPEC_COLOR} strokeDasharray="6 4" label={{ value: 'Spec', fontSize: 10, fill: SPEC_COLOR, position: 'right' }} />}
                    {it?.min != null && <ReferenceLine y={it.min} stroke={LIMIT_COLOR} strokeDasharray="2 3" label={{ value: 'Min', fontSize: 10, fill: LIMIT_COLOR, position: 'right' }} />}
                    {it?.max != null && <ReferenceLine y={it.max} stroke={LIMIT_COLOR} strokeDasharray="2 3" label={{ value: 'Max', fontSize: 10, fill: LIMIT_COLOR, position: 'right' }} />}
                  </ComposedChart>
                </ResponsiveContainer>
              </Box>
            )}
          </Box>
        );
      })}

      {data && (
        <>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Statistics for {period.label}</Typography>
          <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Value</TableCell><TableCell>Point</TableCell>
                  {['Mean', 'Min', 'Max', 'Std dev', 'Readings', 'Specification'].map((h) => <TableCell key={h} align="right">{h}</TableCell>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {fields.flatMap((f) => data.series.map((s) => {
                  const st = s.overall[f]; const it = specItem(data.spec, f);
                  return (
                    <TableRow key={f + s.code} hover>
                      <TableCell>{fieldTitle(f)}</TableCell><TableCell>{s.code}</TableCell>
                      <TableCell align="right">{fmt(st?.mean, 4)}</TableCell>
                      <TableCell align="right">{fmt(st?.min, 4)}</TableCell>
                      <TableCell align="right">{fmt(st?.max, 4)}</TableCell>
                      <TableCell align="right">{fmt(st?.std, 4)}</TableCell>
                      <TableCell align="right">{(st?.n ?? 0).toLocaleString()}</TableCell>
                      <TableCell align="right">{it?.target != null ? fmt(it.target, 4) : ''}{it?.min != null || it?.max != null ? ` (${fmt(it?.min, 3) || '…'} to ${fmt(it?.max, 3) || '…'})` : ''}</TableCell>
                    </TableRow>
                  );
                }))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Box>
  );
}
