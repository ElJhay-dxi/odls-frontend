import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Chip, LinearProgress, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, Tooltip as MuiTooltip, Typography,
} from '@mui/material';
import { CheckCircle, RadioButtonUnchecked, Warning } from '@mui/icons-material';
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import dayjs from 'dayjs';
import { CardShell, Dot, Empty, Stat, num, useCardColor, useCardData } from './cardKit';
import type { DashboardCardProps } from './catalogue';

// ── 1. Today's logging checklist ───────────────────────────────────────────────
interface ChecklistItem { key: string; label: string; done: boolean; count: number; detail?: string | null; link: string }
interface Checklist { date: string; plants: { code: string; name: string; type: string; items: ChecklistItem[] }[] }

export function ChecklistCard({ editing, onRemove }: DashboardCardProps) {
  const color = useCardColor();
  const nav = useNavigate();
  const { data, loading, error, reload } = useCardData<Checklist>('checklist', undefined, !editing);
  const all = data?.plants.flatMap((p) => p.items) ?? [];
  const done = all.filter((i) => i.done).length;
  return (
    <CardShell title="Today's logging" subtitle={data ? `${done} of ${all.length} done · ${dayjs(data.date).format('ddd DD MMM')}` : undefined}
      editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && data.plants.length === 0 && <Empty>Nothing to log for your plants.</Empty>}
      {data && all.length > 0 && <LinearProgress variant="determinate" value={(done / all.length) * 100} sx={{ mb: 1.5, height: 8, borderRadius: 4, bgcolor: `${color}22`, '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 4 } }} />}
      {data?.plants.map((p) => (
        <Box key={p.code} sx={{ mb: 1.5 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{p.name}</Typography>
          {p.items.map((i) => (
            <Stack key={i.key} direction="row" onClick={() => nav(i.link)}
              sx={{ alignItems: 'center', py: 0.6, px: 0.75, mb: 0.25, borderRadius: 1.5, cursor: 'pointer', bgcolor: i.done ? `${color}0D` : '#FFF8E1', '&:hover': { filter: 'brightness(0.97)' } }}>
              {i.done ? <CheckCircle fontSize="small" color="success" /> : <RadioButtonUnchecked fontSize="small" sx={{ color: 'text.disabled' }} />}
              <Typography variant="body2" sx={{ ml: 1, flex: 1 }}>{i.label}</Typography>
              <Typography variant="caption" color={i.done ? 'text.secondary' : 'warning.dark'}>{i.detail ?? (i.done ? 'Done' : 'Not yet')}</Typography>
            </Stack>
          ))}
        </Box>
      ))}
    </CardShell>
  );
}

// ── 4. Generation ─────────────────────────────────────────────────────────────
interface GenPlant { code: string; name: string; type: string; yesterday: number; today: number; monthToDate: number; lastMonthSamePeriod: number; trend: { date: string; mwh: number }[] }

export function GenerationCard({ editing, onRemove }: DashboardCardProps) {
  const color = useCardColor();
  const { data, loading, error, reload } = useCardData<GenPlant[]>('generation', undefined, !editing);
  const [tab, setTab] = useState(0);
  const plants = data ?? [];
  const totals = plants.reduce((a, p) => ({ y: a.y + p.yesterday, m: a.m + p.monthToDate, l: a.l + p.lastMonthSamePeriod }), { y: 0, m: 0, l: 0 });
  const change = totals.l > 0 ? ((totals.m - totals.l) / totals.l) * 100 : null;
  const p = plants[Math.min(tab, plants.length - 1)];
  return (
    <CardShell title="Generation" subtitle="From daily energy readings (MWh)" editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && plants.length === 0 && <Empty>No energy readings for your plants this month.</Empty>}
      {plants.length > 0 && (
        <>
          <Stack direction="row" spacing={3} sx={{ mb: 1 }}>
            <Stat label="Yesterday" value={num(totals.y)} />
            <Stat label="Month to date" value={num(totals.m)}
              hint={change == null ? undefined : `${change >= 0 ? '+' : ''}${num(change, 1)}% vs same days last month`}
              tone={change == null ? undefined : change >= 0 ? 'good' : 'warn'} />
          </Stack>
          {plants.length > 1 && (
            <Tabs value={Math.min(tab, plants.length - 1)} onChange={(_, t) => setTab(t)} variant="scrollable" sx={{ minHeight: 32, '& .MuiTab-root': { minHeight: 32, py: 0 } }}>
              {plants.map((x) => <Tab key={x.code} label={x.code} />)}
            </Tabs>
          )}
          {p && (
            <>
              <Typography variant="caption" color="text.secondary">{p.name}: yesterday {num(p.yesterday)} MWh, month to date {num(p.monthToDate)} MWh</Typography>
              <Box sx={{ height: 120, mt: 0.5 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={p.trend.map((t) => ({ d: dayjs(t.date).format('DD'), mwh: t.mwh }))} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                    <XAxis dataKey="d" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis hide />
                    <Tooltip formatter={(v) => `${num(v as number)} MWh`} />
                    <Bar dataKey="mwh" fill={color} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </>
          )}
        </>
      )}
    </CardShell>
  );
}

// ── 5. Unit status and trips ──────────────────────────────────────────────────
interface Units {
  units: { plant: string; unit: string; unitName: string; date: string; status: string; remarks?: string | null }[];
  trips: { plant: string; unit: string; unitName: string; date: string; count: number; remarks?: string | null }[];
}
const STATUS_COLOR: Record<string, string> = {
  'In service': '#2e7d32', 'Reserve shutdown': '#1565c0', 'Planned outage': '#f39c12', 'Maintenance outage': '#f39c12', 'Forced outage': '#c62828', 'Not recorded': '#9e9e9e',
};

export function UnitsCard({ editing, onRemove }: DashboardCardProps) {
  const { data, loading, error, reload } = useCardData<Units>('units', undefined, !editing);
  const counts = (data?.units ?? []).reduce<Record<string, number>>((a, u) => ({ ...a, [u.status]: (a[u.status] ?? 0) + 1 }), {});
  return (
    <CardShell title="Unit status and trips" subtitle="Latest availability record, trips in the last 7 days" editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && (
        <>
          <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap' }} useFlexGap>
            {Object.entries(counts).map(([s, n]) => (
              <Stack key={s} direction="row" sx={{ alignItems: 'center' }}><Dot color={STATUS_COLOR[s] ?? '#9e9e9e'} /><Typography variant="caption">{s}: <b>{n}</b></Typography></Stack>
            ))}
          </Stack>
          {data.units.length === 0 && <Empty>No availability records in the last 7 days.</Empty>}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 0.75, mb: 1.5 }}>
            {data.units.map((u) => (
              <MuiTooltip key={u.plant + u.unit} title={`${u.unitName}: ${u.status} (${dayjs(u.date).format('DD MMM')})${u.remarks ? `. ${u.remarks}` : ''}`}>
                <Box sx={{ border: 1, borderColor: 'divider', borderLeft: 3, borderLeftColor: STATUS_COLOR[u.status] ?? '#9e9e9e', borderRadius: 1, px: 1, py: 0.5 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.2 }}>{u.plant}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{u.unit}</Typography>
                </Box>
              </MuiTooltip>
            ))}
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>Trips, last 7 days</Typography>
          {data.trips.length === 0 ? <Typography variant="body2" color="text.secondary">No trips.</Typography> : data.trips.map((t) => (
            <Stack key={t.plant + t.unit + t.date} direction="row" sx={{ py: 0.4, alignItems: 'baseline' }}>
              <Warning sx={{ fontSize: 14, color: 'error.main', mr: 0.75, alignSelf: 'center' }} />
              <Typography variant="body2" sx={{ flex: 1 }}>{t.plant} {t.unit}{t.remarks ? ` · ${t.remarks}` : ''}</Typography>
              <Typography variant="caption" color="text.secondary">{t.count} · {dayjs(t.date).format('DD MMM')}</Typography>
            </Stack>
          ))}
        </>
      )}
    </CardShell>
  );
}

// ── 6. Open safety documents ──────────────────────────────────────────────────
interface SafetyDoc { plant: string; asOf: string; type: string; number?: string | null; workOrder?: string | null; woPending: boolean; holder?: string | null; work?: string | null; start?: string | null; daysOpen?: number | null }

export function SafetyCard({ editing, onRemove }: DashboardCardProps) {
  const { data, loading, error, reload } = useCardData<SafetyDoc[]>('safety', undefined, !editing);
  const docs = data ?? [];
  const pending = docs.filter((d) => d.woPending).length;
  return (
    <CardShell title="Open safety documents" subtitle="On each plant's latest station log" editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && (
        <>
          <Stack direction="row" spacing={3} sx={{ mb: 1 }}>
            <Stat label="In effect" value={docs.length} />
            <Stat label="Work order pending" value={pending} tone={pending > 0 ? 'warn' : undefined} />
          </Stack>
          {docs.length === 0 ? <Empty>No safety documents in effect.</Empty> : (
            <Table size="small" sx={{ '& td, & th': { px: 0.75 } }}>
              <TableHead><TableRow><TableCell>Plant</TableCell><TableCell>Document</TableCell><TableCell>Holder</TableCell><TableCell align="right">Days</TableCell></TableRow></TableHead>
              <TableBody>
                {docs.map((d, i) => (
                  <TableRow key={i} hover>
                    <TableCell>{d.plant}</TableCell>
                    <TableCell>
                      <Typography variant="body2" noWrap>{d.type}{d.number ? ` ${d.number}` : ''}</Typography>
                      {d.woPending ? <Typography variant="caption" color="warning.dark">WO pending</Typography>
                        : <Typography variant="caption" color="text.secondary">WO {d.workOrder}</Typography>}
                    </TableCell>
                    <TableCell><Typography variant="body2" noWrap>{d.holder}</Typography></TableCell>
                    <TableCell align="right">{d.daysOpen ?? ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}
    </CardShell>
  );
}

// ── 7. Hydro ─────────────────────────────────────────────────────────────────
interface HydroPlant {
  code: string; name: string;
  levels: { date: string; head: number; tail: number; net: number }[];
  discharge: { date: string; unit: number; spillway: number }[];
}

export function HydroCard({ editing, onRemove }: DashboardCardProps) {
  const color = useCardColor();
  const { data, loading, error, reload } = useCardData<HydroPlant[]>('hydro', undefined, !editing);
  const [tab, setTab] = useState(0);
  const plants = (data ?? []).filter((p) => p.levels.length > 0 || p.discharge.length > 0);
  const p = plants[Math.min(tab, plants.length - 1)];
  const last = p?.levels[p.levels.length - 1];
  const prev = p?.levels[p.levels.length - 8];
  const dis = p?.discharge[p.discharge.length - 1];
  return (
    <CardShell title="Hydrology" subtitle="Head water level and discharge, last 30 days" editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && plants.length === 0 && <Empty>No hydrology readings in the last 30 days.</Empty>}
      {plants.length > 1 && (
        <Tabs value={Math.min(tab, plants.length - 1)} onChange={(_, t) => setTab(t)} sx={{ minHeight: 32, mb: 1, '& .MuiTab-root': { minHeight: 32, py: 0 } }}>
          {plants.map((x) => <Tab key={x.code} label={x.code} />)}
        </Tabs>
      )}
      {p && (
        <>
          <Stack direction="row" spacing={3} sx={{ mb: 1 }}>
            <Stat label="Head water level" value={num(last?.head, 2)}
              hint={last && prev ? `${last.head - prev.head >= 0 ? '+' : ''}${num(last.head - prev.head, 2)} in a week` : undefined} />
            <Stat label="Net head" value={num(last?.net, 2)} />
            <Stat label="Discharge (unit + spill)" value={dis ? num(dis.unit + dis.spillway) : ''} hint={dis?.spillway ? `Spillway ${num(dis.spillway)}` : undefined} />
          </Stack>
          <Box sx={{ height: 110 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={p.levels.map((l) => ({ d: dayjs(l.date).format('DD MMM'), head: l.head }))} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                <XAxis dataKey="d" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={30} />
                <YAxis hide domain={['auto', 'auto']} />
                <Tooltip formatter={(v) => num(v as number, 2)} />
                <Area dataKey="head" name="Head water" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
        </>
      )}
    </CardShell>
  );
}

// ── 8. Thermal fuel ───────────────────────────────────────────────────────────
interface ThermalPlant { code: string; name: string; days: { date: string; gasMmbtu: number; heatRateHhv: number | null; dfoLitres: number; lcoLitres: number }[] }

export function ThermalCard({ editing, onRemove }: DashboardCardProps) {
  const color = useCardColor();
  const { data, loading, error, reload } = useCardData<ThermalPlant[]>('thermal', undefined, !editing);
  const [tab, setTab] = useState(0);
  const plants = (data ?? []).filter((p) => p.days.some((d) => d.gasMmbtu || d.dfoLitres || d.lcoLitres));
  const p = plants[Math.min(tab, plants.length - 1)];
  const y = p?.days[p.days.length - 2];
  return (
    <CardShell title="Thermal fuel" subtitle="From fuel readings, last 14 days" editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}>
      {data && plants.length === 0 && <Empty>No fuel readings in the last 14 days.</Empty>}
      {plants.length > 1 && (
        <Tabs value={Math.min(tab, plants.length - 1)} onChange={(_, t) => setTab(t)} variant="scrollable" sx={{ minHeight: 32, mb: 1, '& .MuiTab-root': { minHeight: 32, py: 0 } }}>
          {plants.map((x) => <Tab key={x.code} label={x.code} />)}
        </Tabs>
      )}
      {p && (
        <>
          <Stack direction="row" spacing={3} sx={{ mb: 1 }}>
            <Stat label="Gas yesterday" value={`${num(y?.gasMmbtu)} MMBtu`} />
            <Stat label="Heat rate HHV" value={y?.heatRateHhv ? `${num(y.heatRateHhv)} kJ/kWh` : ''} />
            {!!(y?.dfoLitres || y?.lcoLitres) && <Stat label="DFO / LCO" value={`${num(y?.dfoLitres)} / ${num(y?.lcoLitres)} L`} />}
          </Stack>
          <Box sx={{ height: 110 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={p.days.map((d) => ({ d: dayjs(d.date).format('DD'), gas: d.gasMmbtu }))} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                <XAxis dataKey="d" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis hide />
                <Tooltip formatter={(v) => `${num(v as number)} MMBtu`} />
                <Bar dataKey="gas" fill={color} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </>
      )}
    </CardShell>
  );
}

// ── 11. Fleet overview ────────────────────────────────────────────────────────
interface FleetPlant {
  code: string; name: string; type: string; units: number; generationYesterday: number | null; availabilityYesterday: number | null;
  forcedOutages: number; hourlyToday: boolean; lastHour: number | null; stationLogToday: boolean;
}

export function FleetCard({ editing, onRemove }: DashboardCardProps) {
  const { data, loading, error, reload } = useCardData<FleetPlant[]>('fleet', undefined, !editing);
  const [type, setType] = useState('all');
  const rows = (data ?? []).filter((p) => type === 'all' || p.type === type);
  const types = [...new Set((data ?? []).map((p) => p.type))];
  return (
    <CardShell title="Fleet overview" subtitle="Yesterday's generation and availability, today's logging"
      editing={editing} onRemove={onRemove} onReload={reload} loading={loading} error={error}
      action={types.length > 1 ? (
        <Stack direction="row" spacing={0.5} sx={{ mr: 1 }}>
          {['all', ...types].map((t) => (
            <Chip key={t} size="small" label={t === 'all' ? 'All' : t[0].toUpperCase() + t.slice(1)} variant={type === t ? 'filled' : 'outlined'} onClick={() => setType(t)} />
          ))}
        </Stack>
      ) : undefined}>
      {data && rows.length === 0 && <Empty>No plants.</Empty>}
      {rows.length > 0 && (
        <Table size="small" stickyHeader sx={{ '& td, & th': { px: 1, whiteSpace: 'nowrap' } }}>
          <TableHead>
            <TableRow>
              <TableCell>Plant</TableCell><TableCell align="right">Units</TableCell><TableCell align="right">Generation (MWh)</TableCell>
              <TableCell align="right">Availability</TableCell><TableCell align="right">Forced outages</TableCell><TableCell>Hourly today</TableCell><TableCell>Station log</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.code} hover>
                <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{p.code}</Typography><Typography variant="caption" color="text.secondary">{p.name}</Typography></TableCell>
                <TableCell align="right">{p.units}</TableCell>
                <TableCell align="right">{num(p.generationYesterday)}</TableCell>
                <TableCell align="right">{p.availabilityYesterday == null ? '' : `${num(p.availabilityYesterday, 1)}%`}</TableCell>
                <TableCell align="right" sx={{ color: p.forcedOutages ? 'error.main' : undefined }}>{p.forcedOutages || ''}</TableCell>
                <TableCell>{p.hourlyToday ? <Typography variant="body2" color="success.main">Up to {String(p.lastHour ?? 0).padStart(2, '0')}:00</Typography> : <Typography variant="body2" color="warning.dark">None yet</Typography>}</TableCell>
                <TableCell>{p.stationLogToday ? <CheckCircle fontSize="small" color="success" /> : <Typography variant="body2" color="warning.dark">Not yet</Typography>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CardShell>
  );
}
