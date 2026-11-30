import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Card, CardContent, Chip, FormControl, Grid, InputLabel, LinearProgress, MenuItem, Select, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import dayjs from 'dayjs';
import { vgifAnalysisApi, apiError, fmt, type VgifSpecCompare } from '../../../api/vgif/vgifApi';
import { COLORS, LIMIT_COLOR, SPEC_COLOR, fieldTitle, type Period } from './shared';

export default function SpecTab({ pointIds, period }: { pointIds: string[]; period: Period }) {
  const [data, setData] = useState<VgifSpecCompare | null>(null);
  const [pointId, setPointId] = useState('');
  const [component, setComponent] = useState('CarbonDioxide');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pointIds.length === 0) { setData(null); return; }
    let live = true;
    setLoading(true); setError(null);
    vgifAnalysisApi.specCompare(pointIds, period.from, period.to)
      .then((r) => { if (live) { setData(r.data); setPointId((cur) => (r.data.points.some((p) => p.pointId === cur) ? cur : r.data.points[0]?.pointId ?? '')); } })
      .catch((e) => { if (live) setError(apiError(e, 'Could not compare with the specification.')); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointIds.join(','), period.from, period.to]);

  const pt = data?.points.find((p) => p.pointId === pointId);
  const comp = pt?.components.filter((c) => c.isComposition) ?? [];
  const props = pt?.components.filter((c) => !c.isComposition) ?? [];
  const minor = comp.filter((c) => c.field !== 'Methane' && ((c.actual ?? 0) > 0.0005 || (c.target ?? 0) > 0.0005));
  const methane = comp.find((c) => c.field === 'Methane');
  const sel = pt?.components.find((c) => c.field === component);
  const trend = useMemo(() => (pt?.daily ?? []).map((d) => ({ date: dayjs(d.date).format('DD MMM YY'), value: d.v[component] ?? null })), [pt, component]);
  const outOfLimits = pt?.components.reduce((a, c) => a + c.daysAbove + c.daysBelow, 0) ?? 0;
  const hasLimits = !!data?.spec?.items.some((i) => i.min != null || i.max != null);

  if (!loading && data && !data.spec) return <Alert severity="info">No gas specification is set up yet. Add one in VGIF Settings.</Alert>;

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {data?.spec && (
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { md: 'center' } }}>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Point</InputLabel>
            <Select label="Point" value={pt ? pointId : ''} onChange={(e) => setPointId(String(e.target.value))}>
              {data.points.map((p) => <MenuItem key={p.pointId} value={p.pointId}>{p.code}</MenuItem>)}
            </Select>
          </FormControl>
          <Typography variant="body2" color="text.secondary">
            Against <b>{data.spec.name}</b> (from {dayjs(data.spec.effectiveFrom).format('DD MMM YYYY')}).
            {data.specChanged ? ' The specification changed during this period; daily limit checks use the one in force each day.' : ''}
          </Typography>
        </Stack>
      )}

      {pt && pt.days === 0 && <Alert severity="info">No AG12 readings for {pt.code} in {period.label}.</Alert>}
      {pt && pt.days > 0 && (
        <>
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            {[
              { l: 'Days with data', v: `${pt.days}` },
              { l: 'Methane (actual / spec)', v: `${fmt(methane?.actual, 3)} / ${fmt(methane?.target, 3)} %` },
              { l: 'Largest deviation', v: (() => { const c = [...comp].filter((x) => x.deviation != null).sort((a, b) => Math.abs(b.deviation!) - Math.abs(a.deviation!))[0]; return c ? `${c.label} ${c.deviation! > 0 ? '+' : ''}${fmt(c.deviation, 3)}` : ''; })() },
              { l: 'Day-values outside limits', v: hasLimits ? `${outOfLimits}` : 'No limits set' },
            ].map((s) => (
              <Grid key={s.l} size={{ xs: 6, md: 3 }}>
                <Card variant="outlined"><CardContent sx={{ py: 1, '&:last-child': { pb: 1 } }}>
                  <Typography variant="caption" color="text.secondary">{s.l}</Typography>
                  <Typography variant="h6">{s.v}</Typography>
                </CardContent></Card>
              </Grid>
            ))}
          </Grid>

          <Typography variant="subtitle2">Average composition against the specification (other than methane, mol %)</Typography>
          <Box sx={{ height: 280, mb: 3 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={minor.map((c) => ({ name: c.label, Actual: c.actual, Specification: c.target }))} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => fmt(v as number, 4)} />
                <Legend />
                <Bar dataKey="Actual" fill={COLORS[0]} />
                <Bar dataKey="Specification" fill={SPEC_COLOR} />
              </BarChart>
            </ResponsiveContainer>
          </Box>

          <Typography variant="subtitle2" sx={{ mb: 1 }}>Every value (click a row to chart it day by day)</Typography>
          <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1, mb: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['Value', 'Actual (avg)', 'Min', 'Max', 'Std dev', 'Specification', 'Limits', 'Deviation', 'Deviation %', 'Days outside'].map((h, i) =>
                    <TableCell key={h} align={i === 0 ? 'left' : 'right'}>{h}</TableCell>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {[...comp, ...props].map((c) => {
                  const big = c.deviationPct != null && Math.abs(c.deviationPct) >= 10;
                  return (
                    <TableRow key={c.field} hover selected={c.field === component} onClick={() => setComponent(c.field)} sx={{ cursor: 'pointer' }}>
                      <TableCell>{c.label}{c.unit && c.unit !== 'mol%' ? ` (${c.unit})` : ''}</TableCell>
                      <TableCell align="right">{fmt(c.actual, 4)}</TableCell>
                      <TableCell align="right">{fmt(c.min, 4)}</TableCell>
                      <TableCell align="right">{fmt(c.max, 4)}</TableCell>
                      <TableCell align="right">{fmt(c.std, 4)}</TableCell>
                      <TableCell align="right">{fmt(c.target, 4)}</TableCell>
                      <TableCell align="right">{c.specMin != null || c.specMax != null ? `${fmt(c.specMin, 3) || '…'} to ${fmt(c.specMax, 3) || '…'}` : ''}</TableCell>
                      <TableCell align="right" sx={{ color: big ? 'warning.dark' : undefined }}>{c.deviation == null ? '' : `${c.deviation > 0 ? '+' : ''}${fmt(c.deviation, 4)}`}</TableCell>
                      <TableCell align="right" sx={{ color: big ? 'warning.dark' : undefined }}>{c.deviationPct == null ? '' : `${c.deviationPct > 0 ? '+' : ''}${fmt(c.deviationPct, 1)}%`}</TableCell>
                      <TableCell align="right">
                        {c.daysAbove + c.daysBelow > 0
                          ? <Chip size="small" color="error" variant="outlined" label={`${c.daysAbove ? `${c.daysAbove} above` : ''}${c.daysAbove && c.daysBelow ? ', ' : ''}${c.daysBelow ? `${c.daysBelow} below` : ''}`} />
                          : ''}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {sel && (
            <>
              <Typography variant="subtitle2">{fieldTitle(component)}, daily average against the specification</Typography>
              <Box sx={{ height: 260, mb: 3 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 8, right: 40, bottom: 8, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={24} />
                    <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} width={72} tickFormatter={(v: number) => fmt(v, 3)} />
                    <Tooltip formatter={(v) => fmt(v as number, 4)} />
                    {sel.specMin != null && sel.specMax != null && <ReferenceArea y1={sel.specMin} y2={sel.specMax} fill="#2e7d32" fillOpacity={0.06} />}
                    <Line type="monotone" dataKey="value" name={pt.code} stroke={COLORS[0]} strokeWidth={2} dot={trend.length < 40} connectNulls />
                    {sel.target != null && <ReferenceLine y={sel.target} stroke={SPEC_COLOR} strokeDasharray="6 4" label={{ value: 'Spec', fontSize: 10, fill: SPEC_COLOR, position: 'right' }} />}
                    {sel.specMin != null && <ReferenceLine y={sel.specMin} stroke={LIMIT_COLOR} strokeDasharray="2 3" label={{ value: 'Min', fontSize: 10, fill: LIMIT_COLOR, position: 'right' }} />}
                    {sel.specMax != null && <ReferenceLine y={sel.specMax} stroke={LIMIT_COLOR} strokeDasharray="2 3" label={{ value: 'Max', fontSize: 10, fill: LIMIT_COLOR, position: 'right' }} />}
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </>
          )}

          {pt.worstDays.length > 0 && (
            <>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Days furthest from the specification</Typography>
              <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow><TableCell>Date</TableCell><TableCell align="right">Total deviation (mol %)</TableCell><TableCell>Biggest differences</TableCell></TableRow>
                  </TableHead>
                  <TableBody>
                    {pt.worstDays.map((w) => (
                      <TableRow key={w.date} hover>
                        <TableCell>{dayjs(w.date).format('ddd DD MMM YYYY')}</TableCell>
                        <TableCell align="right">{fmt(w.score, 3)}</TableCell>
                        <TableCell>{w.top.map((t) => `${t.label} ${t.deviation > 0 ? '+' : ''}${fmt(t.deviation, 3)}`).join(' · ')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}
        </>
      )}
    </Box>
  );
}
