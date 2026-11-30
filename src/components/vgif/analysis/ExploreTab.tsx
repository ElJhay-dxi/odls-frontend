import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, FormControl, Grid, InputLabel, LinearProgress, MenuItem, Select, Stack,
  Table, TableBody, TableCell, TableRow, Typography,
} from '@mui/material';
import {
  Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts';
import dayjs from 'dayjs';
import { vgifAnalysisApi, apiError, fmt, AG12_FIELDS, type VgifPoint, type VgifSeries } from '../../../api/vgif/vgifApi';
import { COLORS, describe, fieldTitle, type Period } from './shared';

type Bucket = 'hour' | 'day' | 'week';
const DEFAULT_BUCKET = (p: Period): Bucket => (dayjs(p.to).diff(dayjs(p.from), 'day') <= 31 ? 'hour' : dayjs(p.to).diff(dayjs(p.from), 'day') <= 730 ? 'day' : 'week');

export default function ExploreTab({ points, pointIds, period }: { points: VgifPoint[]; pointIds: string[]; period: Period }) {
  const chosen = points.filter((p) => pointIds.includes(p.id));
  const [pointId, setPointId] = useState('');
  const [x, setX] = useState('Methane');
  const [y, setY] = useState('CalorificValue');
  const [bucket, setBucket] = useState<Bucket>(DEFAULT_BUCKET(period));
  const [data, setData] = useState<VgifSeries | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (!chosen.some((p) => p.id === pointId)) setPointId(chosen[0]?.id ?? ''); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointIds.join(',')]);
  useEffect(() => { setBucket(DEFAULT_BUCKET(period)); }, [period]);

  useEffect(() => {
    if (!pointId) { setData(null); return; }
    let live = true;
    setLoading(true); setError(null);
    vgifAnalysisApi.series([pointId], [...new Set([x, y])], period.from, period.to, bucket)
      .then((r) => { if (live) setData(r.data); })
      .catch((e) => { if (live) { setError(apiError(e, 'Could not load the values.')); setData(null); } })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [pointId, x, y, bucket, period.from, period.to]);

  const pts = data?.series[0]?.points ?? [];
  const pairs = useMemo(() => pts
    .map((p) => ({ x: p.v[x]?.mean, y: p.v[y]?.mean, label: p.label }))
    .filter((p): p is { x: number; y: number; label: string } => p.x != null && p.y != null), [pts, x, y]);

  // Least-squares line and Pearson correlation
  const fit = useMemo(() => {
    const n = pairs.length;
    if (n < 3) return null;
    const mx = pairs.reduce((a, p) => a + p.x, 0) / n; const my = pairs.reduce((a, p) => a + p.y, 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (const p of pairs) { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; }
    if (sxx === 0 || syy === 0) return null;
    const slope = sxy / sxx; const r = sxy / Math.sqrt(sxx * syy);
    const xs = pairs.map((p) => p.x); const lo = Math.min(...xs); const hi = Math.max(...xs);
    return { slope, intercept: my - slope * mx, r, line: [{ x: lo, y: my + slope * (lo - mx) }, { x: hi, y: my + slope * (hi - mx) }] };
  }, [pairs]);

  // Distribution of the Y value
  const ys = pairs.map((p) => p.y);
  const stats = describe(pts.map((p) => p.v[y]?.mean).filter((v): v is number => v != null));
  const hist = useMemo(() => {
    const vals = pts.map((p) => p.v[y]?.mean).filter((v): v is number => v != null);
    if (vals.length < 2) return [];
    const lo = Math.min(...vals); const hi = Math.max(...vals); const bins = Math.min(24, Math.max(6, Math.round(Math.sqrt(vals.length))));
    const w = (hi - lo) / bins || 1;
    const counts = Array.from({ length: bins }, (_, i) => ({ bin: fmt(lo + w * (i + 0.5), 3), from: lo + w * i, count: 0 }));
    for (const v of vals) counts[Math.min(bins - 1, Math.floor((v - lo) / w))].count++;
    return counts;
  }, [pts, y]);

  // Month by month spread of the Y value (from the bucket means)
  const monthly = useMemo(() => {
    const by = new Map<string, number[]>();
    for (const p of pts) { const v = p.v[y]?.mean; if (v == null) continue; const k = dayjs(p.start).format('YYYY-MM'); by.set(k, [...(by.get(k) ?? []), v]); }
    return [...by.entries()].sort().map(([k, vals]) => {
      const d = describe(vals)!;
      return { month: dayjs(`${k}-01`).format('MMM YY'), mean: d.mean, minmax: [d.min, d.max], iqr: [d.q1, d.q3] };
    });
  }, [pts, y]);

  const sel = (label: string, value: string, set: (v: string) => void) => (
    <FormControl size="small" sx={{ minWidth: 220 }}>
      <InputLabel>{label}</InputLabel>
      <Select label={label} value={value} onChange={(e) => set(String(e.target.value))}>
        {AG12_FIELDS.map((f) => <MenuItem key={f.key} value={f.key}>{fieldTitle(f.key)}</MenuItem>)}
      </Select>
    </FormControl>
  );

  return (
    <Box>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { md: 'center' }, flexWrap: 'wrap' }} useFlexGap>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Point</InputLabel>
          <Select label="Point" value={chosen.some((p) => p.id === pointId) ? pointId : ''} onChange={(e) => setPointId(String(e.target.value))}>
            {chosen.map((p) => <MenuItem key={p.id} value={p.id}>{p.code}</MenuItem>)}
          </Select>
        </FormControl>
        {sel('Across (X)', x, setX)}
        {sel('Up (Y)', y, setY)}
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Each dot is</InputLabel>
          <Select label="Each dot is" value={bucket} onChange={(e) => setBucket(e.target.value as Bucket)}>
            <MenuItem value="hour">An hour</MenuItem><MenuItem value="day">A day</MenuItem><MenuItem value="week">A week</MenuItem>
          </Select>
        </FormControl>
      </Stack>
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {data && pairs.length === 0 && <Alert severity="info">No readings with both values in {period.label}.</Alert>}

      {pairs.length > 0 && (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, lg: 7 }}>
            <Typography variant="subtitle2">{fieldTitle(y)} against {fieldTitle(x)}</Typography>
            <Typography variant="caption" color="text.secondary">
              {pairs.length} {bucket === 'hour' ? 'hours' : bucket === 'day' ? 'days' : 'weeks'}.
              {fit ? ` Correlation r = ${fmt(fit.r, 3)} (${Math.abs(fit.r) >= 0.7 ? 'strong' : Math.abs(fit.r) >= 0.4 ? 'moderate' : 'weak'}). Each +1 in X moves Y by ${fmt(fit.slope, 4)} on average.` : ''}
            </Typography>
            <Box sx={{ height: 340 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 16, bottom: 20, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis type="number" dataKey="x" name={fieldTitle(x)} domain={['auto', 'auto']} tick={{ fontSize: 11 }} tickFormatter={(v: number) => fmt(v, 3)}
                    label={{ value: fieldTitle(x), position: 'insideBottom', offset: -10, fontSize: 11 }} />
                  <YAxis type="number" dataKey="y" name={fieldTitle(y)} domain={['auto', 'auto']} tick={{ fontSize: 11 }} width={72} tickFormatter={(v: number) => fmt(v, 3)} />
                  <Tooltip formatter={(v) => fmt(v as number, 4)} />
                  <Scatter data={pairs} fill={COLORS[0]} fillOpacity={0.6} />
                  {fit && <Scatter data={fit.line} line={{ stroke: COLORS[4], strokeWidth: 2 }} shape={() => <g />} legendType="none" />}
                </ScatterChart>
              </ResponsiveContainer>
            </Box>
          </Grid>
          <Grid size={{ xs: 12, lg: 5 }}>
            <Typography variant="subtitle2">How {fieldTitle(y)} is spread</Typography>
            <Box sx={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hist} margin={{ top: 6, right: 8, bottom: 4, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="bin" tick={{ fontSize: 10 }} minTickGap={16} />
                  <YAxis tick={{ fontSize: 10 }} width={36} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Count" fill={COLORS[0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
            {stats && (
              <Table size="small">
                <TableBody>
                  {[['Mean', stats.mean], ['Median', stats.median], ['Std dev', stats.sd], ['Lowest', stats.min], ['25th percentile', stats.q1],
                    ['75th percentile', stats.q3], ['Highest', stats.max]].map(([k, v]) => (
                    <TableRow key={k as string}><TableCell>{k as string}</TableCell><TableCell align="right">{fmt(v as number | null, 4)}</TableCell></TableRow>
                  ))}
                  <TableRow><TableCell>Values</TableCell><TableCell align="right">{ys.length}</TableCell></TableRow>
                </TableBody>
              </Table>
            )}
          </Grid>
          {monthly.length > 1 && (
            <Grid size={12}>
              <Typography variant="subtitle2">{fieldTitle(y)} month by month (line: mean, dark band: middle half, light band: lowest to highest)</Typography>
              <Box sx={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={monthly} margin={{ top: 6, right: 16, bottom: 4, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} width={72} tickFormatter={(v: number) => fmt(v, 3)} />
                    <Tooltip formatter={(v) => (Array.isArray(v) ? `${fmt(v[0] as number, 4)} to ${fmt(v[1] as number, 4)}` : fmt(v as number, 4))} />
                    <Area dataKey="minmax" name="Lowest to highest" stroke="none" fill={COLORS[0]} fillOpacity={0.1} />
                    <Area dataKey="iqr" name="Middle half" stroke="none" fill={COLORS[0]} fillOpacity={0.25} />
                    <Line dataKey="mean" name="Mean" stroke={COLORS[0]} strokeWidth={2} />
                  </ComposedChart>
                </ResponsiveContainer>
              </Box>
            </Grid>
          )}
        </Grid>
      )}
    </Box>
  );
}
