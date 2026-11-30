import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, FormControl, Grid, InputLabel, LinearProgress, MenuItem, Select, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip as MuiTooltip, Typography,
} from '@mui/material';
import { FileDownload, PictureAsPdf } from '@mui/icons-material';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import dayjs from 'dayjs';
import { vgifAnalysisApi, apiError, btuPerScf, fmt, saveBlob, type VgifPoint, type VgifReport } from '../../../api/vgif/vgifApi';
import { COLORS, SPEC_COLOR, type Period } from './shared';

type Group = 'day' | 'week' | 'month' | 'year';
const autoGroup = (p: Period): Group => {
  const days = dayjs(p.to).diff(dayjs(p.from), 'day') + 1;
  return days <= 62 ? 'day' : days <= 800 ? 'month' : 'year';
};

export default function ReportTab({ points, pointIds, period, canExport }: { points: VgifPoint[]; pointIds: string[]; period: Period; canExport: boolean }) {
  const [pointId, setPointId] = useState('');
  const [group, setGroup] = useState<Group | 'auto'>('auto');
  const [data, setData] = useState<VgifReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = points.filter((p) => pointIds.includes(p.id));
  const g = group === 'auto' ? autoGroup(period) : group;

  useEffect(() => {
    if (!chosen.some((p) => p.id === pointId)) setPointId(chosen[0]?.id ?? '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointIds.join(',')]);

  useEffect(() => {
    if (!pointId) { setData(null); return; }
    let live = true;
    setLoading(true); setError(null);
    vgifAnalysisApi.report(pointId, period.from, period.to, g)
      .then((r) => { if (live) setData(r.data); })
      .catch((e) => { if (live) { setError(apiError(e, 'Could not build the report.')); setData(null); } })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [pointId, period.from, period.to, g]);

  const download = async (kind: 'excel' | 'pdf') => {
    setBusy(true);
    try {
      const r = await vgifAnalysisApi.reportExport(kind, pointId, period.from, period.to, g);
      saveBlob(r.data, `${data?.pointCode ?? 'AG12'}_Gas_Composition_${period.from}_${period.to}.${kind === 'excel' ? 'xlsx' : 'pdf'}`);
    } catch (e) { setError(apiError(e, 'Could not export the report.')); }
    finally { setBusy(false); }
  };

  const head = (c: VgifReport['columns'][number]) => (c.unit && c.unit !== '%' ? `${c.label} (${c.unit})` : c.label);
  const rowLabel = (r: VgifReport['rows'][number]) => (g === 'day' ? dayjs(r.start).format('ddd DD MMM YYYY') : r.label);
  const chart = (data?.rows ?? []).map((r) => ({ label: g === 'day' ? dayjs(r.start).format('DD MMM') : r.label, cv: r.v.CvBtu, c1: r.v.Methane, co2: r.v.CarbonDioxide, n2: r.v.Nitrogen, c2: r.v.Ethane }));
  const minorKeys = ['Ethane', 'Propane', 'CarbonDioxide', 'Nitrogen', 'IButane', 'NButane', 'IPentane', 'NPentane', 'Hexane'];
  const label = (k: string) => data?.columns.find((c) => c.key === k)?.label ?? k;
  const summary: [string, Record<string, number | null>][] = data
    ? [['Average', data.average], ['Minimum', data.min], ['Maximum', data.max], ['Std deviation', data.std], ['Specification', data.target]]
    : [];

  return (
    <Box>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { md: 'center' } }}>
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Point</InputLabel>
          <Select label="Point" value={chosen.some((p) => p.id === pointId) ? pointId : ''} onChange={(e) => setPointId(String(e.target.value))}>
            {chosen.map((p) => <MenuItem key={p.id} value={p.id}>{p.code}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 170 }}>
          <InputLabel>One row per</InputLabel>
          <Select label="One row per" value={group} onChange={(e) => setGroup(e.target.value as Group | 'auto')}>
            <MenuItem value="auto">Automatic ({autoGroup(period)})</MenuItem>
            <MenuItem value="day">Day</MenuItem><MenuItem value="week">Week</MenuItem>
            <MenuItem value="month">Month</MenuItem><MenuItem value="year">Year</MenuItem>
          </Select>
        </FormControl>
        <Box sx={{ flex: 1 }} />
        {canExport && data && (
          <>
            <Button startIcon={<FileDownload />} disabled={busy} onClick={() => download('excel')}>Excel</Button>
            <Button startIcon={<PictureAsPdf />} disabled={busy} onClick={() => download('pdf')}>PDF</Button>
          </>
        )}
      </Stack>
      {(loading || busy) && <LinearProgress sx={{ mb: 1 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {data && (
        <>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{data.pointCode} Gas Composition Report, {period.label}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            {data.daysWithData} of {data.daysInRange} days have data ({data.readings.toLocaleString()} readings). Each day is the average of that day's readings
            {g !== 'day' ? `; each ${g} is the average of its readings` : ''}. Shaded cells are outside the specification limits.
          </Typography>

          {data.rows.length > 1 && (
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="subtitle2">Calorific value (Btu/SCF)</Typography>
                <Box sx={{ height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chart} margin={{ top: 6, right: 30, bottom: 4, left: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={20} />
                      <YAxis tick={{ fontSize: 10 }} domain={['auto', 'auto']} width={56} tickFormatter={(v: number) => fmt(v, 0)} />
                      <Tooltip formatter={(v) => fmt(v as number, 2)} />
                      <Line type="monotone" dataKey="cv" name="Btu/SCF" stroke={COLORS[0]} strokeWidth={2} dot={chart.length < 40} connectNulls />
                      {data.target.CalorificValue != null && <ReferenceLine y={btuPerScf(data.target.CalorificValue) ?? undefined} stroke={SPEC_COLOR} strokeDasharray="6 4" />}
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="subtitle2">Methane, ethane, CO₂ and N₂ (%)</Typography>
                <Box sx={{ height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chart} margin={{ top: 6, right: 16, bottom: 4, left: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={20} />
                      <YAxis yAxisId="c1" tick={{ fontSize: 10 }} domain={['auto', 'auto']} width={48} />
                      <YAxis yAxisId="minor" orientation="right" tick={{ fontSize: 10 }} domain={['auto', 'auto']} width={40} />
                      <Tooltip formatter={(v) => fmt(v as number, 3)} />
                      <Legend />
                      <Line yAxisId="c1" type="monotone" dataKey="c1" name="Methane (left)" stroke={COLORS[2]} strokeWidth={2} dot={false} connectNulls />
                      <Line yAxisId="minor" type="monotone" dataKey="c2" name="Ethane" stroke={COLORS[1]} dot={false} connectNulls />
                      <Line yAxisId="minor" type="monotone" dataKey="co2" name="CO₂" stroke={COLORS[4]} dot={false} connectNulls />
                      <Line yAxisId="minor" type="monotone" dataKey="n2" name="N₂" stroke={COLORS[3]} dot={false} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </Grid>
            </Grid>
          )}
          {data.rows.length > 0 && (
            <>
              <Typography variant="subtitle2">Average composition against {data.specName ?? 'the specification'} (%)</Typography>
              <Box sx={{ height: 220, mb: 2 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={minorKeys.map((k) => ({ name: label(k), Actual: data.average[k], Specification: data.target[k] }))} margin={{ top: 6, right: 16, bottom: 4, left: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} />
                    <YAxis tick={{ fontSize: 10 }} width={40} />
                    <Tooltip formatter={(v) => fmt(v as number, 3)} />
                    <Legend />
                    <Bar dataKey="Actual" fill={COLORS[0]} />
                    <Bar dataKey="Specification" fill={SPEC_COLOR} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </>
          )}

          <TableContainer sx={{ maxHeight: 620, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Table size="small" stickyHeader sx={{ '& td, & th': { px: 1, whiteSpace: 'nowrap' } }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ position: 'sticky', left: 0, zIndex: 3, bgcolor: 'background.paper' }}>{g === 'day' ? 'Date' : g[0].toUpperCase() + g.slice(1)}</TableCell>
                  {data.columns.map((c) => <TableCell key={c.key} align="right">{head(c)}</TableCell>)}
                  <TableCell align="right">Readings</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.rows.map((r) => (
                  <TableRow key={r.start} hover>
                    <TableCell sx={{ position: 'sticky', left: 0, bgcolor: 'background.paper' }}>{rowLabel(r)}</TableCell>
                    {data.columns.map((c) => {
                      const b = r.breach[c.key];
                      const cell = <TableCell key={c.key} align="right" sx={{ bgcolor: b ? '#FDE2E1' : undefined }}>{fmt(r.v[c.key], c.digits)}</TableCell>;
                      return b ? <MuiTooltip key={c.key} title={`${b === 'above' ? 'Above the maximum' : 'Below the minimum'} in the specification`}>{cell}</MuiTooltip> : cell;
                    })}
                    <TableCell align="right" sx={{ color: 'text.secondary' }}>{r.readings.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
                {summary.map(([name, vals], i) => (
                  <TableRow key={name} sx={{ '& td': { fontWeight: 700, bgcolor: '#F1F4F8', borderTop: i === 0 ? 2 : undefined, borderColor: 'divider' } }}>
                    <TableCell sx={{ position: 'sticky', left: 0 }}>{name}</TableCell>
                    {data.columns.map((c) => <TableCell key={c.key} align="right">{fmt(vals[c.key], c.digits)}</TableCell>)}
                    <TableCell />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Box>
  );
}
