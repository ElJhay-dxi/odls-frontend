import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Card, CardContent, CircularProgress, FormControl, Grid, InputLabel, MenuItem, Select, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer } from 'recharts';
import PageHeader from '../../components/shared/PageHeader';
import { powerPlantApi } from '../../api/masterData/powerPlantApi';
import { performanceApi, type PerformanceDay, type PerformanceMetrics, type PerformancePeriod, type ReliabilityResult } from '../../api/daily/performanceApi';
import type { PowerPlant } from '../../types/masterData';
import { usePlantFilter } from '../../hooks/usePermission';
import { useSearchDeepLink } from '../../hooks/useSearchDeepLink';

const today = () => new Date().toISOString().split('T')[0];
const f = (n: number | null | undefined, d = 1) => (n == null ? '–' : n.toLocaleString('en-GB', { maximumFractionDigits: d }));
const pct = (n: number | null | undefined) => (n == null ? '–' : `${f(n, 1)}%`);
const ddmm = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

type MetricKey = keyof PerformanceMetrics;
const METRICS: { key: MetricKey; label: string; help: string; hydroOnly?: boolean; kind: 'pct' | 'hours' }[] = [
  { key: 'availabilityFactor', label: 'Availability Factor', help: 'Available hours ÷ period hours', kind: 'pct' },
  { key: 'serviceFactor', label: 'Service Factor', help: 'Service hours ÷ period hours', kind: 'pct' },
  { key: 'capacityFactor', label: 'Capacity Factor', help: 'Energy ÷ (installed capacity × hours in the period)', kind: 'pct' },
  { key: 'utilisationFactor', label: 'Utilisation', help: 'Service hours ÷ available hours', hydroOnly: true, kind: 'pct' },
  { key: 'forcedOutageRate', label: 'Forced Outage Rate', help: 'Forced outage hours ÷ (forced outage hours + SH for hydro, RH for thermal)', kind: 'pct' },
  { key: 'forcedOutageFactor', label: 'Forced Outage Factor', help: 'Forced outage hours ÷ period hours', kind: 'pct' },
  { key: 'plannedOutageFactor', label: 'Planned Outage Factor', help: '(PO + PE) ÷ period hours', kind: 'pct' },
  { key: 'maintenanceOutageFactor', label: 'Maintenance Outage Factor', help: '(MO + ME) ÷ period hours', kind: 'pct' },
  { key: 'startingReliability', label: 'Starting Reliability', help: 'Successful starts ÷ all start attempts', kind: 'pct' },
  { key: 'mtbf', label: 'MTBF', help: 'SH (hydro) or RH (thermal) ÷ MO and forced outages (U1, U2, U3, SF); PO, PE and OMC left out', kind: 'hours' },
];

const TREND: { key: keyof PerformanceDay; label: string; hydroOnly?: boolean }[] = [
  { key: 'availabilityFactor', label: 'Availability Factor' },
  { key: 'serviceFactor', label: 'Service Factor' },
  { key: 'capacityFactor', label: 'Capacity Factor' },
  { key: 'utilisationFactor', label: 'Utilisation', hydroOnly: true },
  { key: 'forcedOutageRate', label: 'Forced Outage Rate' },
  { key: 'energyMWh', label: 'Energy (MWh)' },
];

const show = (m: PerformanceMetrics, k: MetricKey, kind: 'pct' | 'hours') => {
  const v = m[k] as number | null;
  if (kind === 'hours') return v == null ? (m.failures === 0 ? 'No failures' : '–') : `${f(v)} h`;
  return pct(v);
};

/** Reliability metrics worked out from the logged availability, starts, events and energy. Read-only. */
export default function DailyPlantReliabilityPage() {
  const deepLink = useSearchDeepLink();
  const [plants, setPlants] = useState<PowerPlant[]>([]);
  const { availablePlants, plantLocked, autoPlantCode } = usePlantFilter(plants);
  const [plantCode, setPlantCode] = useState(deepLink.plant ?? '');
  const [period, setPeriod] = useState<PerformancePeriod>('month');
  const [date, setDate] = useState(deepLink.date ?? today());
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [data, setData] = useState<ReliabilityResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trendKey, setTrendKey] = useState<keyof PerformanceDay>('availabilityFactor');

  useEffect(() => { powerPlantApi.getAll().then((r) => setPlants(r.data)); }, []);
  useEffect(() => { if (autoPlantCode) setPlantCode(autoPlantCode); }, [autoPlantCode]);

  useEffect(() => {
    if (!plantCode) { setData(null); return; }
    if (period === 'custom' && (!from || !to || to < from)) return;
    setLoading(true); setError(null);
    performanceApi.reliability(period === 'custom' ? { plantCode, period, from, to } : { plantCode, period, date })
      .then((r) => setData(r.data))
      .catch((e) => { setData(null); setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Could not work out the metrics.'); })
      .finally(() => setLoading(false));
  }, [plantCode, period, date, from, to]);

  const metrics = METRICS.filter((m) => !m.hydroOnly || data?.hydro);
  const trendOptions = TREND.filter((t) => !t.hydroOnly || data?.hydro);
  const chart = useMemo(() => (data?.trend ?? []).map((d) => ({
    day: new Date(d.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }), value: d[trendKey] as number | null,
  })), [data, trendKey]);

  return (
    <Box>
      <PageHeader title="Reliability Metrics" subtitle="Worked out from the logged availability, starts, outages and energy. Nothing to enter here."
        breadcrumbs={[{ label: 'Daily Readings' }, { label: 'Reliability Metrics' }]} />

      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Grid container spacing={2} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, md: 4 }}>
              <FormControl fullWidth size="small" disabled={plantLocked}>
                <InputLabel>Plant</InputLabel>
                <Select label="Plant" value={plantCode} onChange={(e) => setPlantCode(e.target.value)}>
                  {availablePlants.map((p) => <MenuItem key={p.id} value={p.plantCode}>{p.plantName} ({p.plantCode})</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <ToggleButtonGroup size="small" exclusive value={period} onChange={(_, v) => v && setPeriod(v)}>
                <ToggleButton value="day">Day</ToggleButton>
                <ToggleButton value="month">Month</ToggleButton>
                <ToggleButton value="quarter">Quarter</ToggleButton>
                <ToggleButton value="year">Year</ToggleButton>
                <ToggleButton value="custom">Custom</ToggleButton>
              </ToggleButtonGroup>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              {period === 'custom' ? (
                <Stack direction="row" spacing={1}>
                  <TextField label="From" type="date" size="small" fullWidth value={from} onChange={(e) => setFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                  <TextField label="To" type="date" size="small" fullWidth value={to} onChange={(e) => setTo(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                </Stack>
              ) : (
                <TextField label={period === 'day' ? 'Date' : 'Any date in the period'} type="date" size="small" fullWidth value={date}
                  onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
              )}
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!plantCode && <Alert severity="info">Select a plant.</Alert>}
      {loading && <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /></Box>}

      {data && !loading && (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            {data.plant.name}, {ddmm(data.from)} to {ddmm(data.to)} · {f(data.plant.energyMWh, 1)} MWh · {f(data.plant.capacityMW, 1)} MW installed
          </Typography>
          {data.notes.map((n) => <Alert key={n} severity="info" sx={{ mb: 1 }}>{n}</Alert>)}

          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            {metrics.map((m) => (
              <Grid key={m.key} size={{ xs: 6, sm: 4, md: 2.4 }}>
                <Tooltip title={m.help} placement="top">
                  <Card variant="outlined" sx={{ height: '100%' }}>
                    <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                      <Typography variant="caption" color="text.secondary">{m.label}</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>{show(data.plant, m.key, m.kind)}</Typography>
                    </CardContent>
                  </Card>
                </Tooltip>
              </Grid>
            ))}
          </Grid>

          <Card variant="outlined" sx={{ mb: 2 }}>
            <CardContent>
              <Typography sx={{ fontWeight: 700, mb: 1 }}>By unit</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Unit</TableCell>
                      {metrics.map((m) => <TableCell key={m.key} align="right"><Tooltip title={m.help}><span>{m.label}</span></Tooltip></TableCell>)}
                      <TableCell align="right">SH</TableCell>
                      <TableCell align="right">Starts (ok / failed)</TableCell>
                      <TableCell align="right">Days logged</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.units.map((u) => (
                      <TableRow key={u.code} hover>
                        <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{u.name}</Typography><Typography variant="caption" color="text.secondary">{f(u.capacityMW, 1)} MW</Typography></TableCell>
                        {metrics.map((m) => <TableCell key={m.key} align="right">{show(u, m.key, m.kind)}</TableCell>)}
                        <TableCell align="right">{f(u.serviceHours)}</TableCell>
                        <TableCell align="right">{u.successfulStarts} / {u.unsuccessfulStarts}</TableCell>
                        <TableCell align="right">{u.daysLogged} / {u.daysInPeriod}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>

          {data.trend.length > 1 && (
            <Card variant="outlined">
              <CardContent>
                <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }} spacing={2}>
                  <Typography sx={{ fontWeight: 700 }}>Day by day</Typography>
                  <TextField select size="small" value={trendKey} onChange={(e) => setTrendKey(e.target.value as keyof PerformanceDay)} sx={{ minWidth: 220 }}>
                    {trendOptions.map((t) => <MenuItem key={t.key} value={t.key}>{t.label}</MenuItem>)}
                  </TextField>
                </Stack>
                <Box sx={{ height: 300 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chart} margin={{ top: 8, right: 24, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E9ECEF" />
                      <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} domain={trendKey === 'energyMWh' ? ['auto', 'auto'] : [0, 100]} />
                      <RTooltip formatter={(v) => (v == null ? '–' : trendKey === 'energyMWh' ? `${f(Number(v), 1)} MWh` : `${f(Number(v), 1)}%`)} />
                      <Line type="monotone" dataKey="value" stroke="#1565C0" strokeWidth={2} dot={false} connectNulls={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </Box>
  );
}
