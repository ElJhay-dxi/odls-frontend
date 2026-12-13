import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, FormControl, Grid, IconButton, InputLabel, MenuItem, Paper,
  Select, Snackbar, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { CheckCircle, Refresh, Save, SaveAlt, Settings, ShowChart } from '@mui/icons-material';
import PeakStationsDialog from '../../components/hourly/PeakStationsDialog';
import { PEAK_EXCHANGE_PLANT } from '../../constants/plants';
import PageHeader from '../../components/shared/PageHeader';
import { powerPlantApi } from '../../api/masterData/powerPlantApi';
import { plantUnitApi } from '../../api/masterData/plantUnitApi';
import { peakPeriodApi } from '../../api/hourly/peakPeriodApi';
import type { PowerPlant, PlantUnit } from '../../types/masterData';
import {
  PEAK_INTERVALS, EXCHANGE_FIELDS, type ExchangeKey, type PeakPeriodExchange, type PeakPeriodInterval, type PeakPeriodReading,
  type PeakSlotTotals, type PeakStation, type PeakStationReading,
} from '../../types/peakPeriod';
import { useSectionPermissions, usePlantFilter, usePermission } from '../../hooks/usePermission';
import { useSearchDeepLink } from '../../hooks/useSearchDeepLink';

const FIELDS = [
  { key: 'mW', label: 'MW', unit: 'MW' },
  { key: 'mVar', label: 'MVar', unit: 'MVar' },
  { key: 'voltage', label: 'Voltage', unit: 'kV' },
  { key: 'frequency', label: 'Frequency', unit: 'Hz' },
  { key: 'powerFactor', label: 'Power factor', unit: '' },
] as const;
type FieldKey = typeof FIELDS[number]['key'];
type UnitForm = Record<FieldKey, string>;
type ExchangeForm = Record<ExchangeKey, string>;
type StationForm = Record<string, { mW: string; mVar: string }>;
const fmt = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

const blankUnit = (): UnitForm => ({ mW: '', mVar: '', voltage: '', frequency: '', powerFactor: '' });
const blankExchange = (): ExchangeForm =>
  Object.fromEntries(EXCHANGE_FIELDS.map((f) => [f.key, ''])) as ExchangeForm;
const str = (v: unknown) => (v === null || v === undefined || v === '' ? '' : String(v));
const num = (v: string) => (v.trim() === '' || isNaN(Number(v)) ? null : Number(v));
const today = () => new Date().toISOString().split('T')[0];
const valueOf = (i: PeakPeriodInterval, key: FieldKey) =>
  key === 'mW' ? (i.mW ?? (i as unknown as { mw?: number }).mw) : i[key];

/** Peak period: pick a time slot, then log each unit's readings and the exchange & load figures for that slot. */
export default function PeakPeriodPage() {
  const { canCreate, canEdit } = useSectionPermissions('hourly.peak_period');
  const deepLink = useSearchDeepLink();
  const [plants, setPlants] = useState<PowerPlant[]>([]);
  const { availablePlants, plantLocked, autoPlantCode } = usePlantFilter(plants);
  const [plantCode, setPlantCode] = useState(deepLink.plant ?? '');
  const [logDate, setLogDate] = useState(deepLink.date ?? today());
  const [slot, setSlot] = useState(PEAK_INTERVALS[0]);
  const [units, setUnits] = useState<PlantUnit[]>([]);
  const [records, setRecords] = useState<PeakPeriodReading[]>([]);
  const [exchanges, setExchanges] = useState<PeakPeriodExchange[]>([]);
  const [forms, setForms] = useState<Record<string, UnitForm>>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [exchange, setExchange] = useState<ExchangeForm>(blankExchange());
  const [exchangeDirty, setExchangeDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isAgs = plantCode.toUpperCase() === PEAK_EXCHANGE_PLANT;
  const canManageStations = usePermission('settings.peak_plants.manage');
  const [stations, setStations] = useState<PeakStation[]>([]);
  const [stationReadings, setStationReadings] = useState<PeakStationReading[]>([]);
  const [stationForm, setStationForm] = useState<StationForm>({});
  const [stationDirty, setStationDirty] = useState(false);
  const [totals, setTotals] = useState<PeakSlotTotals[]>([]);
  const [stationsOpen, setStationsOpen] = useState(false);

  useEffect(() => { powerPlantApi.getAll().then((r) => setPlants(r.data)); }, []);
  useEffect(() => { if (autoPlantCode) setPlantCode(autoPlantCode); }, [autoPlantCode]);
  useEffect(() => {
    if (!plantCode) { setUnits([]); return; }
    plantUnitApi.getByPlant(plantCode).then((r) => setUnits(r.data)).catch(() => setUnits([]));
  }, [plantCode]);

  const load = useCallback(async () => {
    if (!plantCode || !logDate) { setRecords([]); setExchanges([]); return; }
    setLoading(true);
    try {
      const ags = plantCode.toUpperCase() === PEAK_EXCHANGE_PLANT;
      const [r, e, st, sr, tt] = await Promise.all([
        peakPeriodApi.getAll({ plantCode, date: logDate }),
        ags ? peakPeriodApi.getExchange(plantCode, logDate) : Promise.resolve({ data: [] as PeakPeriodExchange[] }),
        ags ? peakPeriodApi.getStations() : Promise.resolve({ data: [] as PeakStation[] }),
        ags ? peakPeriodApi.getStationReadings(logDate) : Promise.resolve({ data: [] as PeakStationReading[] }),
        ags ? peakPeriodApi.getSystemTotals(logDate) : Promise.resolve({ data: [] as PeakSlotTotals[] }),
      ]);
      setRecords(r.data); setExchanges(e.data); setStations(st.data); setStationReadings(sr.data); setTotals(tt.data);
    } catch { setError('Could not load the peak period readings.'); }
    finally { setLoading(false); }
  }, [plantCode, logDate]);
  useEffect(() => { load(); }, [load]);

  const intervalFor = useCallback((unitCode: string, time: string) =>
    records.find((r) => r.unitCode === unitCode)?.intervals.find((i) => i.intervalTime === time), [records]);

  // Fill the cards from what's saved for the chosen slot
  useEffect(() => {
    const next: Record<string, UnitForm> = {};
    for (const u of units) {
      const i = intervalFor(u.unitCode, slot);
      next[u.unitCode] = i ? (Object.fromEntries(FIELDS.map((f) => [f.key, str(valueOf(i, f.key))])) as UnitForm) : blankUnit();
    }
    setForms(next); setDirty(new Set());
    const ex = exchanges.find((e) => e.intervalTime === slot);
    setExchange(ex ? (Object.fromEntries(EXCHANGE_FIELDS.map((f) => [f.key, str(ex[f.key])])) as ExchangeForm) : blankExchange());
    setExchangeDirty(false);
    setStationForm(Object.fromEntries(stations.map((st) => {
      const r = stationReadings.find((x) => x.stationId === st.id && x.intervalTime === slot);
      return [st.id!, { mW: str(r?.mW), mVar: str(r?.mVar) }];
    })));
    setStationDirty(false);
  }, [units, records, exchanges, stations, stationReadings, slot, intervalFor]);

  const refreshTotals = async () => {
    if (!isAgs) return;
    try { setTotals((await peakPeriodApi.getSystemTotals(logDate)).data); } catch { /* keep the last totals */ }
  };

  const slotDone = useMemo(() => new Set(PEAK_INTERVALS.filter((t) =>
    records.some((r) => r.intervals.some((i) => i.intervalTime === t)) || exchanges.some((e) => e.intervalTime === t))), [records, exchanges]);

  const setField = (unitCode: string, key: FieldKey, v: string) => {
    setForms((p) => ({ ...p, [unitCode]: { ...(p[unitCode] ?? blankUnit()), [key]: v } }));
    setDirty((p) => new Set(p).add(unitCode));
  };

  const saveUnits = async (codes: string[]) => {
    if (codes.length === 0) return;
    setBusy(codes.length === 1 ? codes[0] : 'all'); setError(null);
    try {
      const res = await peakPeriodApi.saveSlot({
        plantCode, logDate, intervalTime: slot,
        units: codes.map((c) => {
          const f = forms[c] ?? blankUnit();
          return { unitCode: c, mW: num(f.mW), mVar: num(f.mVar), voltage: num(f.voltage), frequency: num(f.frequency), powerFactor: num(f.powerFactor) };
        }),
      });
      setRecords(res.data);
      refreshTotals();
      setToast(codes.length === 1 ? `${units.find((u) => u.unitCode === codes[0])?.unitName ?? codes[0]} saved for ${slot}.` : `All units saved for ${slot}.`);
    } catch (e) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Could not save. Please try again.');
    } finally { setBusy(null); }
  };

  const saveExchange = async () => {
    setBusy('exchange'); setError(null);
    try {
      const body = { plantCode, logDate, intervalTime: slot } as PeakPeriodExchange;
      for (const f of EXCHANGE_FIELDS) body[f.key] = num(exchange[f.key]);
      const res = await peakPeriodApi.saveExchange(body);
      setExchanges((p) => [...p.filter((e) => e.intervalTime !== slot), res.data]);
      refreshTotals();
      setToast(`Exchange saved for ${slot}.`);
    } catch (e) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Could not save the exchange and load figures.');
    } finally { setBusy(null); }
  };

  const saveStations = async () => {
    setBusy('stations'); setError(null);
    try {
      await peakPeriodApi.saveStationReadings({
        logDate, intervalTime: slot,
        readings: stations.map((st) => ({ stationId: st.id!, mW: num(stationForm[st.id!]?.mW ?? ''), mVar: num(stationForm[st.id!]?.mVar ?? '') })),
      });
      setStationReadings((await peakPeriodApi.getStationReadings(logDate)).data);
      refreshTotals();
      setToast(`Other plants saved for ${slot}.`);
    } catch (e) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Could not save the other plants.');
    } finally { setBusy(null); }
  };

  const allowed = canCreate || canEdit;
  const slotTotals = totals.find((t) => t.intervalTime === slot);
  const totalMw = units.reduce((s, u) => s + (num(forms[u.unitCode]?.mW ?? '') ?? 0), 0);

  return (
    <Box>
      <PageHeader title="Peak Period Readings" subtitle="Pick a time slot, then log each unit's readings for it"
        breadcrumbs={[{ label: 'Hourly Readings' }, { label: 'Peak Period' }]} />
      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Grid container spacing={2} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <FormControl fullWidth size="small" disabled={plantLocked}>
                <InputLabel>Power Plant</InputLabel>
                <Select label="Power Plant" value={plantCode} onChange={(e) => setPlantCode(e.target.value)}>
                  {availablePlants.map((p) => <MenuItem key={p.id} value={p.plantCode}>{p.plantName} ({p.plantCode})</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField label="Date" type="date" size="small" fullWidth value={logDate}
                onChange={(e) => setLogDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 6, sm: 2 }}>
              <FormControl fullWidth size="small">
                <InputLabel>Time slot</InputLabel>
                <Select label="Time slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
                  {PEAK_INTERVALS.map((t) => <MenuItem key={t} value={t}>{t}{slotDone.has(t) ? '  ✓' : ''}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }} sx={{ display: 'flex', justifyContent: { sm: 'flex-end' } }}>
              {allowed && units.length > 0 && (
                <Button variant="contained" startIcon={busy === 'all' ? <CircularProgress size={16} color="inherit" /> : <SaveAlt />}
                  disabled={!!busy} onClick={() => saveUnits(units.map((u) => u.unitCode))}>
                  Save all units
                </Button>
              )}
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {!plantCode ? (
        <Alert severity="info">Select a plant to start.</Alert>
      ) : loading ? (
        <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /></Box>
      ) : (
        <>
          <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: 'center' }}>
            <ShowChart sx={{ color: '#1565C0' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Units at {slot}</Typography>
            <Chip size="small" label={`Total ${totalMw.toFixed(1)} MW`} />
          </Stack>
          {units.length === 0 && <Alert severity="info" sx={{ mb: 2 }}>No units in master data for this plant.</Alert>}
          <Grid container spacing={2} sx={{ mb: 3 }}>
            {units.map((u) => {
              const f = forms[u.unitCode] ?? blankUnit();
              const saved = !!intervalFor(u.unitCode, slot);
              const isDirty = dirty.has(u.unitCode);
              return (
                <Grid key={u.unitCode} size={{ xs: 12, sm: 6, lg: 4 }}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
                    <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5 }} spacing={1}>
                      <Typography sx={{ fontWeight: 700 }}>{u.unitName}</Typography>
                      <Typography variant="caption" color="text.secondary">{u.unitCode}</Typography>
                      <Box sx={{ flex: 1 }} />
                      {saved && !isDirty && <Chip size="small" color="success" variant="outlined" icon={<CheckCircle />} label="Saved" />}
                      {isDirty && <Chip size="small" color="warning" variant="outlined" label="Not saved" />}
                    </Stack>
                    <Grid container spacing={1.5}>
                      {FIELDS.map((fd) => (
                        <Grid key={fd.key} size={{ xs: 6 }}>
                          <TextField label={fd.label} type="number" size="small" fullWidth value={f[fd.key]} disabled={!allowed}
                            onChange={(e) => setField(u.unitCode, fd.key, e.target.value)}
                            slotProps={{ input: fd.unit ? { endAdornment: <Typography variant="caption" color="text.secondary">{fd.unit}</Typography> } : undefined }} />
                        </Grid>
                      ))}
                      <Grid size={{ xs: 6 }} sx={{ display: 'flex', alignItems: 'center' }}>
                        {allowed && (
                          <Button fullWidth variant={isDirty ? 'contained' : 'outlined'} size="small" disabled={!!busy}
                            startIcon={busy === u.unitCode ? <CircularProgress size={14} color="inherit" /> : <Save />}
                            onClick={() => saveUnits([u.unitCode])}>
                            Save
                          </Button>
                        )}
                      </Grid>
                    </Grid>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>

          {isAgs && (
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid size={{ xs: 12, lg: 7 }}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
                  <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5 }} spacing={1}>
                    <Typography sx={{ fontWeight: 700 }}>Exchange at {slot}</Typography>
                    <Typography variant="caption" color="text.secondary">MW</Typography>
                    <Box sx={{ flex: 1 }} />
                    {exchangeDirty && <Chip size="small" color="warning" variant="outlined" label="Not saved" />}
                  </Stack>
                  <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
                    {EXCHANGE_FIELDS.map((f) => (
                      <Grid key={f.key} size={{ xs: 6, sm: 4, md: 2.4 }}>
                        <TextField label={f.label} type="number" size="small" fullWidth value={exchange[f.key]} disabled={!allowed}
                          onChange={(e) => { setExchange((p) => ({ ...p, [f.key]: e.target.value })); setExchangeDirty(true); }}
                          slotProps={{ input: { endAdornment: <Typography variant="caption" color="text.secondary">MW</Typography> } }} />
                      </Grid>
                    ))}
                  </Grid>
                  {allowed && (
                    <Button variant={exchangeDirty ? 'contained' : 'outlined'} size="small" disabled={!!busy} onClick={saveExchange}
                      startIcon={busy === 'exchange' ? <CircularProgress size={14} color="inherit" /> : <Save />}>
                      Save exchange
                    </Button>
                  )}
                </Paper>

                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5 }} spacing={1}>
                    <Typography sx={{ fontWeight: 700 }}>Other plants at {slot}</Typography>
                    <Typography variant="caption" color="text.secondary">non-VRA</Typography>
                    <Box sx={{ flex: 1 }} />
                    {stationDirty && <Chip size="small" color="warning" variant="outlined" label="Not saved" />}
                    {canManageStations && (
                      <Tooltip title="Manage the list"><IconButton size="small" onClick={() => setStationsOpen(true)}><Settings fontSize="small" /></IconButton></Tooltip>
                    )}
                  </Stack>
                  {stations.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">No other plants on the list yet.</Typography>
                  ) : (
                    <Table size="small" sx={{ mb: 1.5 }}>
                      <TableHead><TableRow><TableCell>Plant</TableCell><TableCell>Counts as</TableCell><TableCell sx={{ width: 130 }}>MW</TableCell><TableCell sx={{ width: 130 }}>MX</TableCell></TableRow></TableHead>
                      <TableBody>
                        {stations.map((st) => (
                          <TableRow key={st.id}>
                            <TableCell sx={{ fontWeight: 600 }}>{st.name}</TableCell>
                            <TableCell sx={{ textTransform: 'capitalize' }}>{st.category}</TableCell>
                            {(['mW', 'mVar'] as const).map((k) => (
                              <TableCell key={k}>
                                <TextField type="number" size="small" value={stationForm[st.id!]?.[k] ?? ''} disabled={!allowed}
                                  onChange={(e) => { setStationForm((p) => ({ ...p, [st.id!]: { ...(p[st.id!] ?? { mW: '', mVar: '' }), [k]: e.target.value } })); setStationDirty(true); }} />
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                  {allowed && stations.length > 0 && (
                    <Button variant={stationDirty ? 'contained' : 'outlined'} size="small" disabled={!!busy} onClick={saveStations}
                      startIcon={busy === 'stations' ? <CircularProgress size={14} color="inherit" /> : <Save />}>
                      Save other plants
                    </Button>
                  )}
                </Paper>
              </Grid>

              <Grid size={{ xs: 12, lg: 5 }}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
                  <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5 }} spacing={1}>
                    <Typography sx={{ fontWeight: 700 }}>System totals at {slot}</Typography>
                    <Box sx={{ flex: 1 }} />
                    <Tooltip title="Refresh (other plants may have saved since)"><IconButton size="small" onClick={refreshTotals}><Refresh fontSize="small" /></IconButton></Tooltip>
                  </Stack>
                  <Table size="small">
                    <TableHead><TableRow><TableCell /><TableCell align="right">MW</TableCell><TableCell align="right">MX</TableCell></TableRow></TableHead>
                    <TableBody>
                      <TableRow><TableCell>Total Hydro</TableCell><TableCell align="right">{fmt(slotTotals?.hydroMW ?? 0)}</TableCell><TableCell align="right">{fmt(slotTotals?.hydroMVar ?? 0)}</TableCell></TableRow>
                      <TableRow><TableCell>Thermal</TableCell><TableCell align="right">{fmt(slotTotals?.thermalMW ?? 0)}</TableCell><TableCell align="right">{fmt(slotTotals?.thermalMVar ?? 0)}</TableCell></TableRow>
                      <TableRow><TableCell>CIE</TableCell><TableCell align="right">{slotTotals?.cieMW != null ? fmt(slotTotals.cieMW) : ''}</TableCell><TableCell /></TableRow>
                      <TableRow sx={{ '& td': { fontWeight: 700 } }}>
                        <TableCell>Grand Total</TableCell><TableCell align="right">{fmt(slotTotals?.grandTotalMW ?? 0)}</TableCell><TableCell align="right">{fmt(slotTotals?.grandTotalMVar ?? 0)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                    Grand Total = Total Hydro + Thermal + CIE. VRA plants come from their own peak readings; other plants are entered here.
                  </Typography>
                  {(slotTotals?.parts.length ?? 0) > 0 && (
                    <Box sx={{ mt: 1.5 }}>
                      {(slotTotals?.parts ?? []).map((p) => (
                        <Stack key={`${p.category}-${p.name}`} direction="row" sx={{ justifyContent: 'space-between' }}>
                          <Typography variant="caption">{p.name} <span style={{ color: '#888' }}>({p.category}{p.entered ? ', entered' : ''})</span></Typography>
                          <Typography variant="caption">{fmt(p.mW)} MW · {fmt(p.mVar)} MX</Typography>
                        </Stack>
                      ))}
                    </Box>
                  )}
                </Paper>
              </Grid>
            </Grid>
          )}

          <Paper variant="outlined" sx={{ borderRadius: 2 }}>
            <Typography sx={{ fontWeight: 700, p: 2, pb: 1 }}>The day so far (MW)</Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Slot</TableCell>
                    {units.map((u) => <TableCell key={u.unitCode} align="right">{u.unitName}</TableCell>)}
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Total</TableCell>
                    {isAgs && <TableCell align="right">Total Hydro</TableCell>}
                    {isAgs && <TableCell align="right" sx={{ fontWeight: 700 }}>Grand Total</TableCell>}
                    {isAgs && EXCHANGE_FIELDS.map((f) => <TableCell key={f.key} align="right">{f.label}</TableCell>)}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {PEAK_INTERVALS.map((t) => {
                    const mws = units.map((u) => { const i = intervalFor(u.unitCode, t); const v = i ? valueOf(i, 'mW') : undefined; return v === undefined || v === '' || v === null ? null : Number(v); });
                    const ex = exchanges.find((e) => e.intervalTime === t);
                    const tot = totals.find((x) => x.intervalTime === t);
                    const any = mws.some((v) => v !== null) || !!ex;
                    return (
                      <TableRow key={t} hover selected={t === slot} sx={{ cursor: 'pointer', opacity: any ? 1 : 0.5 }} onClick={() => setSlot(t)}>
                        <TableCell sx={{ fontFamily: 'monospace', fontWeight: 600 }}>{t}</TableCell>
                        {mws.map((v, k) => <TableCell key={k} align="right">{v ?? ''}</TableCell>)}
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{mws.some((v) => v !== null) ? mws.reduce<number>((s, v) => s + (v ?? 0), 0).toFixed(1) : ''}</TableCell>
                        {isAgs && <TableCell align="right">{tot ? fmt(tot.hydroMW) : ''}</TableCell>}
                        {isAgs && <TableCell align="right" sx={{ fontWeight: 700 }}>{tot ? fmt(tot.grandTotalMW) : ''}</TableCell>}
                        {isAgs && EXCHANGE_FIELDS.map((f) => <TableCell key={f.key} align="right">{ex?.[f.key] ?? ''}</TableCell>)}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      )}
      <PeakStationsDialog open={stationsOpen} onClose={(changed) => { setStationsOpen(false); if (changed) load(); }} />
      <Snackbar open={!!toast} autoHideDuration={3000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
