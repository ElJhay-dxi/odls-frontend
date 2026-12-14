import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Autocomplete, Box, Button, Chip, IconButton, LinearProgress, List, ListItemButton, ListItemText, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import { Add, CheckCircle, Close, PushPin, RadioButtonUnchecked, Schedule } from '@mui/icons-material';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { CardShell, Empty, Stat, num, useCardData } from './cardKit';
import { DASHBOARD_PAGES } from './pages';
import type { DashboardCardProps } from './catalogue';
import { useUser } from '../../context/UserContext';
import { vgifApi, vgifReportsApi, type VgifChecklistItem, type VgifGasMonth } from '../../api/vgif/vgifApi';

dayjs.extend(relativeTime);

/** Friendly names and pages for the audit log's table names. */
const TABLES: Record<string, { label: string; path?: string }> = {
  HourlyHydroReadings: { label: 'Hydro unit readings', path: '/hourly/hydro-units' },
  HourlyThermalReadings: { label: 'Thermal unit readings', path: '/hourly/thermal-units' },
  HourlySystemConditions: { label: 'System generation', path: '/hourly/system-conditions' },
  HourlyExchangeGenerations: { label: 'Exchange generation', path: '/hourly/exchange-generation' },
  HourlyBusVoltages: { label: 'Bus voltages', path: '/hourly/bus-voltages' },
  HourlyBusVoltageReadings: { label: 'Bus voltages', path: '/hourly/bus-voltages' },
  HourlyLineVoltages: { label: 'Line voltages', path: '/hourly/line-voltages' },
  HourlyLineVoltageReadings: { label: 'Line voltages', path: '/hourly/line-voltages' },
  PeakPeriodReadings: { label: 'Peak period readings', path: '/hourly/peak-period' },
  DailyEnergyGenerationHydro: { label: 'Energy readings (hydro)', path: '/daily/energy-generation-hydro' },
  DailyEnergyGenerationThermal: { label: 'Energy readings (thermal)', path: '/daily/energy-generation-thermal' },
  DailyStationEnergyConsumption: { label: 'Station energy consumption', path: '/daily/station-energy-consumption' },
  DailyNaturalGasTurbine: { label: 'Fuel readings (gas turbine)', path: '/daily/fuel-readings' },
  DailyNaturalGasChromatograph: { label: 'Fuel readings (flow computer)', path: '/daily/fuel-readings' },
  DailyDfoReadings: { label: 'Fuel readings (DFO)', path: '/daily/fuel-readings' },
  DailyLcoReadings: { label: 'Fuel readings (LCO)', path: '/daily/fuel-readings' },
  DailySccReadings: { label: 'Daily SCC', path: '/daily/scc-readings' },
  DailySccStationReadings: { label: 'Daily SCC', path: '/daily/scc-readings' },
  DailyUnitAvailability: { label: 'Plant availability', path: '/daily/unit-availability' },
  DailyUnitTrips: { label: 'Plant trips', path: '/daily/unit-trips' },
  DailyPlantReliability: { label: 'Reliability metrics', path: '/daily/plant-reliability' },
  DailyPlantLoadFactor: { label: 'Plant load factor', path: '/daily/plant-load-factor' },
  DailyHydroWaterLevel: { label: 'Hydrology (water level)', path: '/hydrology' },
  DailyHydroWaterDischarge: { label: 'Hydrology (discharge)', path: '/hydrology' },
  HydroStationLogs: { label: 'Hydro station log', path: '/station-logs/hydro' },
  ThermalStationLogs: { label: 'Thermal station log', path: '/station-logs/thermal' },
  ShiftLogs: { label: 'Shift log', path: '/station-logs/shift-logs' },
  LabAnalysisRecords: { label: 'Lab analysis', path: '/lab/analysis' },
  LabShiftLogs: { label: 'Lab shift log', path: '/lab/shift-log' },
  VgifAg15Readings: { label: 'VGIF AG15 readings', path: '/daily/vgif/ag15' },
  VgifImportBatches: { label: 'VGIF import', path: '/daily/vgif/ag12' },
  PowerPlants: { label: 'Power plants', path: '/master/power-plants' },
  PlantUnits: { label: 'Plant units', path: '/master/plant-units' },
  AppUsers: { label: 'Users', path: '/admin/users' },
  AppRoles: { label: 'Roles', path: '/admin/roles' },
};
const tableLabel = (t: string) => TABLES[t]?.label ?? t.replace(/([a-z])([A-Z])/g, '$1 $2');
const ACTION: Record<string, string> = { Create: 'Added', Update: 'Changed', Delete: 'Deleted' };

// ── 2. My recent entries ──────────────────────────────────────────────────────
interface Entries { rows: { id: string; tableName: string; recordId: string; action: string; changedOn: string }[]; last7Days: { day: string; n: number }[] }

export function EntriesCard({ editing, onRemove }: DashboardCardProps) {
  const nav = useNavigate();
  const { data, loading, error, reload } = useCardData<Entries>('entries', { take: 20 }, !editing);
  const week = (data?.last7Days ?? []).reduce((a, d) => a + d.n, 0);
  return (
    <CardShell title="My recent entries" subtitle={data ? `${week} change(s) in the last 7 days` : undefined} editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && data.rows.length === 0 && <Empty>You haven't recorded anything yet.</Empty>}
      <List dense disablePadding>
        {data?.rows.map((r) => {
          const t = TABLES[r.tableName];
          return (
            <ListItemButton key={r.id} disabled={!t?.path} onClick={() => t?.path && nav(t.path)} sx={{ borderRadius: 1, px: 1 }}>
              <ListItemText primary={`${ACTION[r.action] ?? r.action}: ${tableLabel(r.tableName)}`}
                secondary={`${dayjs(r.changedOn).format('ddd DD MMM, HH:mm')} · ${dayjs(r.changedOn).fromNow()}`}
                slotProps={{ primary: { variant: 'body2' }, secondary: { variant: 'caption' } }} />
            </ListItemButton>
          );
        })}
      </List>
    </CardShell>
  );
}

// ── 3. Pinned pages ───────────────────────────────────────────────────────────
export function PinnedCard({ editing, onRemove, settings, onSettings }: DashboardCardProps) {
  const nav = useNavigate();
  const { hasPermission } = useUser();
  const [adding, setAdding] = useState(false);
  const paths = Array.isArray(settings?.paths) ? (settings!.paths as string[]) : [];
  const available = DASHBOARD_PAGES.filter((p) => hasPermission(p.permission));
  const pinned = paths.map((p) => available.find((x) => x.path === p)).filter((x): x is (typeof available)[number] => !!x);
  const save = (next: string[]) => onSettings?.({ ...(settings ?? {}), paths: next });
  return (
    <CardShell title="Pinned pages" editing={editing} onRemove={onRemove}
      action={<Tooltip title="Pin a page"><IconButton size="small" onClick={() => setAdding((a) => !a)}><Add fontSize="small" /></IconButton></Tooltip>}>
      {adding && (
        <Autocomplete size="small" options={available.filter((p) => !paths.includes(p.path))} getOptionLabel={(o) => o.label} sx={{ mb: 1 }}
          onChange={(_, v) => { if (v) { save([...paths, v.path]); setAdding(false); } }}
          renderInput={(p) => <TextField {...p} autoFocus placeholder="Find a page to pin" />} />
      )}
      {pinned.length === 0 && !adding && <Empty>Pin the pages you use most with the + button.</Empty>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {pinned.map((p) => (
          <Chip key={p.path} icon={<PushPin sx={{ fontSize: 14 }} />} label={p.label} onClick={() => nav(p.path)} variant="outlined"
            onDelete={() => save(paths.filter((x) => x !== p.path))} deleteIcon={<Close sx={{ fontSize: 14 }} />} />
        ))}
      </Box>
    </CardShell>
  );
}

// ── 9. VGIF ──────────────────────────────────────────────────────────────────
export function VgifCard({ editing, onRemove }: DashboardCardProps) {
  const nav = useNavigate();
  const { hasPermission } = useUser();
  const [items, setItems] = useState<VgifChecklistItem[] | null>(null);
  const [month, setMonth] = useState<VgifGasMonth | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const day = dayjs().subtract(1, 'day');
  const load = () => {
    setLoading(true); setError(null);
    Promise.all([
      vgifApi.checklist(day.format('YYYY-MM-DD')).then((r) => setItems(r.data)),
      hasPermission('vgif.reports.view') ? vgifReportsApi.gasMonth(dayjs().year(), dayjs().month() + 1).then((r) => setMonth(r.data)) : Promise.resolve(),
    ]).catch(() => setError('Could not load VGIF.')).finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!editing) load(); }, [editing]);
  const due15 = (items ?? []).filter((i) => i.hasAg15); const done15 = due15.filter((i) => i.ag15Done).length;
  const totalMtd = month ? Object.values(month.totals).reduce((a, t) => a + t.consumption, 0) : null;
  return (
    <CardShell title="VGIF master readings" subtitle={`AG15 and AG12 for ${day.format('ddd DD MMM')}`} editing={editing} onRemove={onRemove} onReload={load} loading={loading} error={error}>
      {items && (
        <>
          <Stack direction="row" spacing={3} sx={{ mb: 1 }}>
            <Stat label="AG15 recorded" value={`${done15} / ${due15.length}`} tone={done15 === due15.length ? 'good' : 'warn'} />
            {totalMtd != null && <Stat label="Gas this month (all points)" value={`${num(totalMtd)} MMBtu`} />}
          </Stack>
          {items.map((i) => (
            <Stack key={i.pointId} direction="row" sx={{ alignItems: 'center', py: 0.4 }}>
              <Typography variant="body2" sx={{ width: 64, fontWeight: 600 }}>{i.pointCode}</Typography>
              {i.hasAg15 && (i.ag15Done ? <CheckCircle sx={{ fontSize: 16 }} color="success" /> : <RadioButtonUnchecked sx={{ fontSize: 16, color: 'text.disabled' }} />)}
              <Typography variant="caption" sx={{ ml: 0.5, width: 90 }}>{i.hasAg15 ? (i.ag15Done ? `${num(i.ag15Consumption)} MMBtu` : 'AG15 due') : ''}</Typography>
              {i.hasAg12 && (
                <Box sx={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                  <Schedule sx={{ fontSize: 14, color: 'text.secondary', mr: 0.5 }} />
                  <LinearProgress variant="determinate" value={Math.min(100, (i.ag12Rows / i.ag12Expected) * 100)} sx={{ flex: 1, height: 5, borderRadius: 3 }}
                    color={i.ag12Rows >= i.ag12Expected ? 'success' : 'warning'} />
                  <Typography variant="caption" sx={{ ml: 0.75, width: 34, textAlign: 'right' }}>{Math.round((i.ag12Rows / i.ag12Expected) * 100)}%</Typography>
                </Box>
              )}
            </Stack>
          ))}
          <Button size="small" sx={{ mt: 1 }} onClick={() => nav('/daily/vgif/ag15')}>Open AG15</Button>
        </>
      )}
    </CardShell>
  );
}

// ── 10. Lab ──────────────────────────────────────────────────────────────────
interface LabRow { plant: string; date: string; time?: string | null; samplePoint: string; sampleType: string; parameter: string; value?: number | null; unit?: string | null; status: string }

export function LabCard({ editing, onRemove }: DashboardCardProps) {
  const nav = useNavigate();
  const { data, loading, error, reload } = useCardData<LabRow[]>('lab', undefined, !editing);
  const out = (data ?? []).filter((r) => r.status === 'OutOfRange').length;
  return (
    <CardShell title="Lab results to look at" subtitle="Outside limits or on warning, last 7 days" editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && (
        <>
          <Stack direction="row" spacing={3} sx={{ mb: 1 }}>
            <Stat label="Out of range" value={out} tone={out ? 'bad' : 'good'} />
            <Stat label="Warning" value={data.length - out} tone={data.length - out ? 'warn' : undefined} />
          </Stack>
          {data.length === 0 ? <Empty>All lab results within limits.</Empty> : (
            <List dense disablePadding>
              {data.map((r, i) => (
                <ListItemButton key={i} onClick={() => nav('/lab/analysis')} sx={{ borderRadius: 1, px: 1 }}>
                  <ListItemText
                    primary={<span><b style={{ color: r.status === 'OutOfRange' ? '#c62828' : '#b26a00' }}>{r.parameter}</b> {r.value != null ? `${num(r.value, 3)} ${r.unit ?? ''}` : ''}</span>}
                    secondary={`${r.plant} · ${r.samplePoint} · ${dayjs(r.date).format('DD MMM')}${r.time ? ` ${r.time}` : ''}`}
                    slotProps={{ primary: { variant: 'body2' }, secondary: { variant: 'caption' } }} />
                </ListItemButton>
              ))}
            </List>
          )}
        </>
      )}
    </CardShell>
  );
}

// ── 12. Administration ────────────────────────────────────────────────────────
interface AdminData {
  pending: { id: string; fullName: string; email: string; designation?: string | null; requestedOn?: string | null; plants?: string | null; requestNote?: string | null }[];
  newUsers: { id: string; fullName: string; email: string; role: string; createdOn: string }[];
  changes: { id: string; tableName: string; recordId: string; action: string; changedByName: string; changedOn: string }[];
  activeUsers: number;
}

export function AdminCard({ editing, onRemove }: DashboardCardProps) {
  const nav = useNavigate();
  const { data, loading, error, reload } = useCardData<AdminData>('admin', undefined, !editing);
  return (
    <CardShell title="Administration" subtitle="Access requests, new users and master data changes" editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
          <Box>
            <Stack direction="row" spacing={3} sx={{ mb: 1 }}>
              <Stat label="Access requests" value={data.pending.length} tone={data.pending.length ? 'warn' : undefined} />
              <Stat label="Active users" value={data.activeUsers} />
            </Stack>
            {data.pending.length === 0 ? <Typography variant="body2" color="text.secondary">No pending requests.</Typography> : (
              <List dense disablePadding>
                {data.pending.map((u) => (
                  <ListItemButton key={u.id} onClick={() => nav(`/admin/users/${u.id}`)} sx={{ borderRadius: 1, px: 1 }}>
                    <ListItemText primary={u.fullName} secondary={`${u.plants ?? 'No plants'}${u.requestedOn ? ` · ${dayjs(u.requestedOn).fromNow()}` : ''}`}
                      slotProps={{ primary: { variant: 'body2' }, secondary: { variant: 'caption' } }} />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>New users, last 30 days</Typography>
            {data.newUsers.length === 0 ? <Typography variant="body2" color="text.secondary">None.</Typography> : (
              <List dense disablePadding>
                {data.newUsers.map((u) => (
                  <ListItemButton key={u.id} onClick={() => nav(`/admin/users/${u.id}`)} sx={{ borderRadius: 1, px: 1 }}>
                    <ListItemText primary={u.fullName} secondary={`${u.role} · ${dayjs(u.createdOn).format('DD MMM')}`}
                      slotProps={{ primary: { variant: 'body2' }, secondary: { variant: 'caption' } }} />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Master data and access changes</Typography>
            {data.changes.length === 0 ? <Typography variant="body2" color="text.secondary">None.</Typography> : (
              <List dense disablePadding>
                {data.changes.map((c) => (
                  <ListItemButton key={c.id} onClick={() => nav('/admin/audit-log')} sx={{ borderRadius: 1, px: 1 }}>
                    <ListItemText primary={`${ACTION[c.action] ?? c.action}: ${tableLabel(c.tableName)}`} secondary={`${c.changedByName} · ${dayjs(c.changedOn).fromNow()}`}
                      slotProps={{ primary: { variant: 'body2' }, secondary: { variant: 'caption' } }} />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Box>
        </Box>
      )}
    </CardShell>
  );
}
