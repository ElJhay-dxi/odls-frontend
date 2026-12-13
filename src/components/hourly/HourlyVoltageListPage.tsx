import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, CardHeader, Chip, CircularProgress, Divider, FormControl, Grid, IconButton,
  InputLabel, MenuItem, Paper, Select, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Tooltip, Typography,
} from '@mui/material';
import { Bolt, Delete, Edit, History, Save, Search } from '@mui/icons-material';
import type { AxiosResponse } from 'axios';
import PageHeader from '../shared/PageHeader';
import ConfirmDialog from '../shared/ConfirmDialog';
import { powerPlantApi } from '../../api/masterData/powerPlantApi';
import type { PowerPlant } from '../../types/masterData';
import { useSectionPermissions, usePlantFilter } from '../../hooks/usePermission';
import { useSearchDeepLink } from '../../hooks/useSearchDeepLink';

const HOURS = Array.from({ length: 24 }, (_, i) => i + 1);
const today = () => new Date().toISOString().split('T')[0];

/** One reading in a saved record, whatever the item is called (bus or line). */
export interface VoltageItemReading { code: string; name: string; voltage: number | null; remarks?: string | null }
export interface VoltageRecord { id: string; plantCode: string; logDate: string; logHour: number; remarks?: string | null; readings: VoltageItemReading[] }
export interface VoltageItem { code: string; name: string }

export interface HourlyVoltageListConfig {
  title: string;
  subtitle: string;
  crumb: string;
  /** e.g. hourly.bus_voltages */
  permission: string;
  /** "Bus" / "Line" */
  itemLabel: string;
  /** Shown when the plant has none in master data. */
  noItemsText: string;
  /** A voltage is needed for every row that's saved (buses); otherwise a remark on its own is kept (lines). */
  voltageRequired: boolean;
  loadItems: (plantCode: string) => Promise<VoltageItem[]>;
  list: (plantCode: string, date: string) => Promise<VoltageRecord[]>;
  create: (plantCode: string, logDate: string, logHour: number, remarks: string | undefined, rows: VoltageItemReading[]) => Promise<AxiosResponse>;
  update: (id: string, remarks: string | undefined, rows: VoltageItemReading[]) => Promise<AxiosResponse>;
  remove: (id: string) => Promise<AxiosResponse>;
}

type Row = { code: string; name: string; voltage: string; remarks: string };

/** Hourly voltages for every bus or line of a plant, each with its own remark. */
export default function HourlyVoltageListPage({ cfg }: { cfg: HourlyVoltageListConfig }) {
  const { canCreate, canEdit, canDelete } = useSectionPermissions(cfg.permission);
  const deepLink = useSearchDeepLink();
  const [plants, setPlants] = useState<PowerPlant[]>([]);
  const { availablePlants, plantLocked, autoPlantCode } = usePlantFilter(plants);

  const [plantCode, setPlantCode] = useState(deepLink.plant ?? '');
  const [logDate, setLogDate] = useState(deepLink.date ?? today());
  const [logHour, setLogHour] = useState<number>(Math.min(24, new Date().getHours() + 1));
  const [items, setItems] = useState<VoltageItem[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [remarks, setRemarks] = useState('');
  const [editTarget, setEditTarget] = useState<VoltageRecord | null>(null);
  const [records, setRecords] = useState<VoltageRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VoltageRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => { powerPlantApi.getAll().then((r) => setPlants(r.data)); }, []);
  useEffect(() => { if (autoPlantCode) setPlantCode(autoPlantCode); }, [autoPlantCode]);

  useEffect(() => {
    if (!plantCode) { setItems([]); return; }
    cfg.loadItems(plantCode).then(setItems).catch(() => setItems([]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantCode]);

  const fetchRecords = useCallback(async () => {
    if (!plantCode || !logDate) { setRecords([]); return; }
    setLoadingRecords(true);
    try { setRecords(await cfg.list(plantCode, logDate)); }
    catch { setError('Could not load the logged readings.'); }
    finally { setLoadingRecords(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantCode, logDate]);
  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  // The hour already logged opens for editing; a new hour starts blank with every item listed.
  const existing = records.find((r) => r.logHour === logHour) ?? null;
  useEffect(() => {
    setEditTarget(existing);
    setRemarks(existing?.remarks ?? '');
    setRows(items.map((it) => {
      const saved = existing?.readings.find((r) => r.code === it.code);
      return { code: it.code, name: it.name, voltage: saved?.voltage != null ? String(saved.voltage) : '', remarks: saved?.remarks ?? '' };
    }).concat((existing?.readings ?? []).filter((r) => !items.some((i) => i.code === r.code))
      .map((r) => ({ code: r.code, name: r.name, voltage: r.voltage != null ? String(r.voltage) : '', remarks: r.remarks ?? '' }))));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, existing?.id, records]);

  const setRow = (code: string, patch: Partial<Row>) => setRows((p) => p.map((r) => (r.code === code ? { ...r, ...patch } : r)));

  const payload = (): VoltageItemReading[] => rows
    .filter((r) => (r.voltage !== '' && !isNaN(Number(r.voltage))) || (!cfg.voltageRequired && r.remarks.trim()))
    .map((r) => ({ code: r.code, name: r.name, voltage: r.voltage === '' ? null : Number(r.voltage), remarks: r.remarks.trim() || null }));

  const remarkWithoutVoltage = cfg.voltageRequired && rows.some((r) => r.remarks.trim() && r.voltage === '');

  const save = async () => {
    setError(null); setSuccess(null);
    if (remarkWithoutVoltage) { setError(`Enter a voltage for every ${cfg.itemLabel.toLowerCase()} that has a remark.`); return; }
    const data = payload();
    if (data.length === 0) { setError('Enter at least one reading.'); return; }
    setSaving(true);
    try {
      if (editTarget) await cfg.update(editTarget.id, remarks.trim() || undefined, data);
      else await cfg.create(plantCode, logDate, logHour, remarks.trim() || undefined, data);
      setSuccess(`Hour ${String(logHour).padStart(2, '0')}:00 saved.`);
      await fetchRecords();
    } catch (e) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Could not save. Please try again.');
    } finally { setSaving(false); }
  };

  const doDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try { await cfg.remove(deleteTarget.id); setDeleteTarget(null); await fetchRecords(); }
    catch { setError('Could not delete the record.'); }
    finally { setDeleting(false); }
  };

  const filled = rows.filter((r) => r.voltage !== '').length;
  const allowed = editTarget ? canEdit : canCreate;

  return (
    <Box>
      <PageHeader title={cfg.title} subtitle={cfg.subtitle} breadcrumbs={[{ label: 'Hourly Readings' }, { label: cfg.crumb }]} />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card>
            <CardHeader title={
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Bolt sx={{ color: '#1565C0' }} />
                <Typography sx={{ fontWeight: 700 }}>
                  {editTarget ? `Hour ${String(logHour).padStart(2, '0')}:00 (logged)` : 'New reading'}
                </Typography>
                {editTarget && <Chip label="Editing" size="small" color="warning" />}
              </Stack>
            } />
            <Divider />
            <CardContent>
              {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
              {success && <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 2 }}>{success}</Alert>}
              <Grid container spacing={2} sx={{ mb: 2.5 }}>
                <Grid size={{ xs: 12, sm: 5 }}>
                  <FormControl fullWidth size="small" disabled={plantLocked}>
                    <InputLabel>Power Plant</InputLabel>
                    <Select label="Power Plant" value={plantCode} onChange={(e) => setPlantCode(e.target.value)}>
                      {availablePlants.map((p) => <MenuItem key={p.id} value={p.plantCode}>{p.plantName} ({p.plantCode})</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 6, sm: 4 }}>
                  <TextField label="Log Date" type="date" size="small" fullWidth value={logDate}
                    onChange={(e) => setLogDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Hour</InputLabel>
                    <Select label="Hour" value={logHour} onChange={(e) => setLogHour(Number(e.target.value))}>
                      {HOURS.map((h) => (
                        <MenuItem key={h} value={h}>
                          {String(h).padStart(2, '0')}:00{records.some((r) => r.logHour === h) ? '  ✓' : ''}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>

              {!plantCode ? (
                <Typography variant="body2" color="text.secondary">Select a plant to list its {cfg.itemLabel.toLowerCase()}s.</Typography>
              ) : rows.length === 0 ? (
                <Alert severity="info">{cfg.noItemsText}</Alert>
              ) : (
                <Paper variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>{cfg.itemLabel}</TableCell>
                        <TableCell sx={{ width: 150 }}>Voltage</TableCell>
                        <TableCell>Remark</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((r) => (
                        <TableRow key={r.code}>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.name}</Typography>
                            <Typography variant="caption" color="text.secondary">{r.code}</Typography>
                          </TableCell>
                          <TableCell>
                            <TextField type="number" size="small" value={r.voltage} disabled={!allowed}
                              onChange={(e) => setRow(r.code, { voltage: e.target.value })}
                              slotProps={{ input: { endAdornment: <Typography variant="caption" color="text.secondary">kV</Typography> } }} />
                          </TableCell>
                          <TableCell>
                            <TextField size="small" fullWidth value={r.remarks} disabled={!allowed} placeholder="Optional"
                              onChange={(e) => setRow(r.code, { remarks: e.target.value })} slotProps={{ htmlInput: { maxLength: 300 } }} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Paper>
              )}

              <TextField label="General remarks for the hour" value={remarks} onChange={(e) => setRemarks(e.target.value)}
                fullWidth multiline minRows={2} disabled={!allowed} placeholder="Optional" />

              <Stack direction="row" spacing={1.5} sx={{ mt: 2.5, alignItems: 'center' }}>
                {allowed && (
                  <Button variant="contained" onClick={save} disabled={saving || !plantCode || rows.length === 0}
                    startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save />} sx={{ minWidth: 140 }}>
                    {saving ? 'Saving...' : editTarget ? 'Update hour' : 'Save hour'}
                  </Button>
                )}
                {rows.length > 0 && <Typography variant="caption" color="text.secondary">{filled} of {rows.length} entered</Typography>}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Card>
            <CardHeader title={
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <History sx={{ color: 'text.secondary', fontSize: '1.2rem' }} />
                <Typography sx={{ fontWeight: 700 }}>Logged hours</Typography>
                <Box sx={{ flex: 1 }} />
                <Tooltip title="Reload"><span><IconButton size="small" onClick={fetchRecords} disabled={!plantCode || loadingRecords}>
                  {loadingRecords ? <CircularProgress size={16} /> : <Search fontSize="small" />}
                </IconButton></span></Tooltip>
              </Stack>
            } />
            <Divider />
            <CardContent>
              {records.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
                  {plantCode ? 'Nothing logged for this day yet.' : 'Select a plant.'}
                </Typography>
              ) : (
                <TableContainer sx={{ maxHeight: 520 }}>
                  <Table size="small" stickyHeader>
                    <TableHead><TableRow><TableCell>Hour</TableCell><TableCell>Entered</TableCell><TableCell align="right" /></TableRow></TableHead>
                    <TableBody>
                      {records.map((r) => (
                        <TableRow key={r.id} data-record-id={r.id} hover selected={r.logHour === logHour}>
                          <TableCell>
                            <Chip label={`${String(r.logHour).padStart(2, '0')}:00`} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontWeight: 600 }} />
                          </TableCell>
                          <TableCell><Typography variant="caption" color="text.secondary">{r.readings.length} {cfg.itemLabel.toLowerCase()}s</Typography></TableCell>
                          <TableCell align="right">
                            {canEdit && <Tooltip title="Open"><IconButton size="small" color="primary" onClick={() => setLogHour(r.logHour)}><Edit fontSize="small" /></IconButton></Tooltip>}
                            {canDelete && <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteTarget(r)}><Delete fontSize="small" /></IconButton></Tooltip>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      <ConfirmDialog open={!!deleteTarget} title="Delete reading"
        message={`Delete the ${cfg.itemLabel.toLowerCase()} voltages for ${deleteTarget?.plantCode} on ${deleteTarget?.logDate?.split('T')[0]} hour ${deleteTarget?.logHour}?`}
        confirmLabel="Delete" loading={deleting} onConfirm={doDelete} onCancel={() => setDeleteTarget(null)} />
    </Box>
  );
}
