import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  Grid, IconButton, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { Add, DeleteOutlined } from '@mui/icons-material';
import {
  AVAILABILITY_CATEGORIES, unitAvailabilityEventsApi, type AvailabilityKind, type UnitAvailabilityEvent,
} from '../../api/daily/unitAvailabilityEventsApi';
import TimeField from '../shared/TimeField';

const SECTIONS: { kind: AvailabilityKind; title: string; from: string; to: string; result: string; color: string }[] = [
  { kind: 'service', title: 'Service hours', from: 'Separated from grid', to: 'Synchronised to grid', result: 'SH = 24 − out-of-service periods', color: '#1565C0' },
  { kind: 'running', title: 'Running hours', from: 'Shutdown time', to: 'Startup time', result: 'RH = 24 − shutdown periods', color: '#2E7D32' },
  { kind: 'unavailable', title: 'Unavailable hours', from: 'Isolation time', to: 'Restoration time', result: 'Unavailable = sum of periods (SH and RSH stay available)', color: '#C62828' },
];

const toMin = (hm: string, isEnd: boolean) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm ?? '');
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return isEnd && v === 0 ? 1440 : v;
};
const hoursOf = (e: UnitAvailabilityEvent) => {
  const s = toMin(e.start, false); const t = toMin(e.end, true);
  return s == null || t == null || t <= s ? 0 : (t - s) / 60;
};
const f2 = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });
const NOT_UNAVAILABLE = new Set(['SH', 'RSH']);

/** 24-hour strip with a marker for each period; hover shows times and the remark. */
function DayStrip({ events }: { events: UnitAvailabilityEvent[] }) {
  return (
    <Stack spacing={0.5} sx={{ mb: 1 }}>
      {SECTIONS.map((s) => (
        <Stack key={s.kind} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="caption" sx={{ width: 72, color: 'text.secondary' }}>{s.title.split(' ')[0]}</Typography>
          <Box sx={{ position: 'relative', flex: 1, height: 10, borderRadius: 1, bgcolor: '#F1F3F5' }}>
            {events.filter((e) => e.kind === s.kind).map((e, i) => {
              const a = toMin(e.start, false) ?? 0; const b = toMin(e.end, true) ?? a;
              return (
                <Tooltip key={i} title={`${e.start}–${e.end === '00:00' ? '24:00' : e.end}${e.category ? ` · ${e.category}` : ''}${e.activity ? ` · ${e.activity}` : ''}`}>
                  <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${(a / 1440) * 100}%`, width: `${Math.max(((b - a) / 1440) * 100, 0.6)}%`, bgcolor: s.color, borderRadius: 1, opacity: 0.85 }} />
                </Tooltip>
              );
            })}
          </Box>
        </Stack>
      ))}
      <Stack direction="row" sx={{ justifyContent: 'space-between', pl: '80px' }}>
        {['00', '06', '12', '18', '24'].map((h) => <Typography key={h} variant="caption" color="text.disabled">{h}</Typography>)}
      </Stack>
    </Stack>
  );
}

export interface UnitRef { unitCode: string; unitName: string }

/**
 * The events form for one unit's day (service, running and unavailable periods). Saving calculates the hours
 * and fills the unit's availability card; people who don't use it can still type the hours on the card.
 */
export default function UnitAvailabilityEventsDialog({ plantCode, date, unit, fromEvents, onClose }: {
  plantCode: string; date: string; unit: UnitRef | null;
  /** The card was filled from events, so the periods can be dropped to type the hours again. */
  fromEvents: boolean;
  onClose: (saved: boolean) => void;
}) {
  const editing = unit;
  const [events, setEvents] = useState<UnitAvailabilityEvent[]>([]);
  const [starts, setStarts] = useState('');
  const [failedStarts, setFailedStarts] = useState('');
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  useEffect(() => {
    if (!unit) return;
    setDialogError(null); setEvents([]); setStarts(''); setFailedStarts(''); setRemarks(''); setLoading(true);
    unitAvailabilityEventsApi.getDays(plantCode, date).then((r) => {
      const d = r.data.find((x) => x.unitCode === unit.unitCode);
      if (d) {
        setEvents(d.events.map((e) => ({ ...e })));
        setStarts(d.successfulStarts != null ? String(d.successfulStarts) : '');
        setFailedStarts(d.unsuccessfulStarts != null ? String(d.unsuccessfulStarts) : '');
        setRemarks(d.remarks ?? '');
      }
    }).catch(() => setDialogError('Could not load the periods already entered.')).finally(() => setLoading(false));
  }, [unit, plantCode, date]);

  const addRow = (kind: AvailabilityKind) => setEvents((p) => [...p, { kind, start: '', end: '', category: kind === 'unavailable' ? '' : null, activity: '' }]);
  const setRow = (i: number, patch: Partial<UnitAvailabilityEvent>) => setEvents((p) => p.map((e, k) => (k === i ? { ...e, ...patch } : e)));
  const removeRow = (i: number) => setEvents((p) => p.filter((_, k) => k !== i));

  const live = useMemo(() => {
    const sum = (k: AvailabilityKind, pred: (e: UnitAvailabilityEvent) => boolean = () => true) =>
      events.filter((e) => e.kind === k && pred(e)).reduce((s, e) => s + hoursOf(e), 0);
    const un = sum('unavailable', (e) => !!e.category && !NOT_UNAVAILABLE.has(e.category));
    return { sh: 24 - sum('service'), rh: 24 - sum('running'), un, pct: (1 - un / 24) * 100 };
  }, [events]);

  const save = async () => {
    if (!editing) return;
    setSaving(true); setDialogError(null);
    try {
      await unitAvailabilityEventsApi.save({
        plantCode, unitCode: editing.unitCode, logDate: date,
        successfulStarts: starts === '' ? null : Number(starts),
        unsuccessfulStarts: failedStarts === '' ? null : Number(failedStarts), remarks: remarks.trim() || null,
        events: events.filter((e) => e.start || e.end).map((e) => ({ ...e, category: e.kind === 'unavailable' ? e.category : null })),
      });
      onClose(true);
    } catch (e) {
      setDialogError((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Could not save. Please try again.');
    } finally { setSaving(false); }
  };
  const setEditing = (_: null) => onClose(false);

  const stopUsingEvents = async () => {
    if (!editing) return;
    if (!window.confirm('Remove the periods for this day? The card keeps its hours and you can type them again.')) return;
    setSaving(true); setDialogError(null);
    try { await unitAvailabilityEventsApi.clear(plantCode, editing.unitCode, date); onClose(true); }
    catch { setDialogError('Could not remove the periods.'); }
    finally { setSaving(false); }
  };

  return (
      <Dialog open={!!editing} onClose={() => !saving && setEditing(null)} maxWidth="lg" fullWidth>
        <DialogTitle>Fill from events: {editing?.unitName}, {date}</DialogTitle>
        <DialogContent dividers>
          {dialogError && <Alert severity="error" sx={{ mb: 2 }}>{dialogError}</Alert>}
          {loading && <Box sx={{ textAlign: 'center', py: 2 }}><CircularProgress size={24} /></Box>}
          <DayStrip events={events.filter((e) => e.start && e.end)} />
          {SECTIONS.map((s) => {
            const rows = events.map((e, i) => ({ e, i })).filter(({ e }) => e.kind === s.kind);
            return (
              <Box key={s.kind} sx={{ mb: 3 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mb: 0.5 }}>
                  <Typography sx={{ fontWeight: 700, color: s.color }}>{s.title}</Typography>
                  <Typography variant="caption" color="text.secondary">{s.result}</Typography>
                </Stack>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ width: 150 }}>{s.from}</TableCell>
                      <TableCell sx={{ width: 150 }}>{s.to}</TableCell>
                      <TableCell sx={{ width: 80 }}>Hours</TableCell>
                      {s.kind === 'unavailable' && <TableCell sx={{ width: 260 }}>Category</TableCell>}
                      <TableCell>{s.kind === 'unavailable' ? 'Activity carried out' : 'Remark'}</TableCell>
                      <TableCell sx={{ width: 48 }} />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map(({ e, i }) => (
                      <TableRow key={i}>
                        <TableCell><TimeField size="small" value={e.start} onChange={(ev) => setRow(i, { start: ev.target.value })} /></TableCell>
                        <TableCell><TimeField size="small" value={e.end} onChange={(ev) => setRow(i, { end: ev.target.value })} /></TableCell>
                        <TableCell>{f2(hoursOf(e))}</TableCell>
                        {s.kind === 'unavailable' && (
                          <TableCell>
                            <TextField select size="small" fullWidth value={e.category ?? ''} onChange={(ev) => setRow(i, { category: ev.target.value })}>
                              {AVAILABILITY_CATEGORIES.map((c) => <MenuItem key={c.code} value={c.code}>{c.label}</MenuItem>)}
                            </TextField>
                          </TableCell>
                        )}
                        <TableCell><TextField size="small" fullWidth value={e.activity ?? ''} onChange={(ev) => setRow(i, { activity: ev.target.value })} slotProps={{ htmlInput: { maxLength: 500 } }} /></TableCell>
                        <TableCell><IconButton size="small" onClick={() => removeRow(i)}><DeleteOutlined fontSize="small" /></IconButton></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Button size="small" startIcon={<Add />} onClick={() => addRow(s.kind)} sx={{ mt: 0.5 }}>Add period</Button>
              </Box>
            );
          })}
          <Grid container spacing={2}>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField label="Successful starts" type="number" size="small" fullWidth value={starts} onChange={(e) => setStarts(e.target.value)}
                slotProps={{ htmlInput: { min: 0, step: 1 } }} />
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField label="Unsuccessful starts" type="number" size="small" fullWidth value={failedStarts} onChange={(e) => setFailedStarts(e.target.value)}
                slotProps={{ htmlInput: { min: 0, step: 1 } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Remarks" size="small" fullWidth value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </Grid>
          </Grid>
          <Typography variant="body2" sx={{ mt: 2 }}>
            SH <b>{f2(live.sh)}</b> · RH <b>{f2(live.rh)}</b> · Unavailable <b>{f2(live.un)}</b> · Availability <b>{f2(live.pct)}%</b>
          </Typography>
          <Typography variant="caption" color="text.secondary">An end time of 00:00 means the end of the day (24:00).</Typography>
        </DialogContent>
        <DialogActions>
          {fromEvents && (
            <Button color="inherit" onClick={stopUsingEvents} disabled={saving} sx={{ mr: 'auto' }}>Stop using events for this day</Button>
          )}
          <Button onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={saving} startIcon={saving ? <CircularProgress size={14} color="inherit" /> : undefined}>Calculate and fill the card</Button>
        </DialogActions>
      </Dialog>
  );
}
