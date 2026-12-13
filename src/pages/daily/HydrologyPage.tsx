import { useSearchDeepLink } from '../../hooks/useSearchDeepLink';
import {
  Box, Card, CardContent, CardHeader, TextField, Button, CircularProgress,
  Alert, Typography, MenuItem, FormControl, InputLabel, Select,
  Grid, Divider, Chip, Stack, Paper, Tab, Tabs,
  Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, IconButton, Tooltip,
} from '@mui/material';
import { Save, Search, Edit, Delete, WaterDrop, History } from '@mui/icons-material';
import { useEffect, useState, useCallback, type SyntheticEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/shared/PageHeader';
import ConfirmDialog from '../../components/shared/ConfirmDialog';
import { powerPlantApi } from '../../api/masterData/powerPlantApi';
import { hydroWaterLevelApi, hydroWaterDischargeApi, hydroDischargePreviewApi } from '../../api/daily/waterSystemApi';
import type { PowerPlant } from '../../types/masterData';
import type { HydroWaterLevel, HydroWaterDischarge, HydroDischargePreview } from '../../types/waterSystem';
import { useSectionPermissions, usePlantFilter } from '../../hooks/usePermission';
import { usePlantTypeGuard } from '../../hooks/usePlantTypeGuard';

/** Plants that keep levels in ft and discharge in cfs (matches the backend); others use m and m³/s. */
const IMPERIAL = new Set(['AGS']);
const levelUnitOf = (plant: string) => (IMPERIAL.has(plant.toUpperCase()) ? 'ft' : 'm');
const fmt = (n: number | null | undefined, d = 2) => (n == null ? '–' : n.toLocaleString('en-GB', { maximumFractionDigits: d }));

const TABS = [
  { label: 'Water Levels', key: 'levels' },
  { label: 'Water Discharge', key: 'discharge' },
];

export default function HydrologyPage() {
  const { canCreate, canEdit, canDelete } = useSectionPermissions('daily.hydrology');
  const isWrongPlantType = usePlantTypeGuard('hydro');
  const navigate = useNavigate();

  const [plants, setPlants] = useState<PowerPlant[]>([]);
  const { availablePlants, plantLocked, autoPlantCode } = usePlantFilter(plants);
  const [tabIndex, setTabIndex] = useState(0);

  const deepLink = useSearchDeepLink();

  const [plantCode, setPlantCode] = useState(deepLink.plant ?? '');
  const [logDate, setLogDate] = useState(deepLink.date ?? new Date().toISOString().split('T')[0]);
  const [headWaterLevel, setHeadWaterLevel] = useState('');
  const [tailWaterLevel, setTailWaterLevel] = useState('');
  const [spillwayDischarge, setSpillwayDischarge] = useState('');
  const [unitInputs, setUnitInputs] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<HydroDischargePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [editTarget, setEditTarget] = useState<HydroWaterLevel | HydroWaterDischarge | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [filterPlant, setFilterPlant] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [levelRecords, setLevelRecords] = useState<HydroWaterLevel[]>([]);
  const [dischargeRecords, setDischargeRecords] = useState<HydroWaterDischarge[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    powerPlantApi.getAll().then((res) =>
      setPlants(res.data.filter((p) => p.classificationType === 'Hydro'))
    );
  }, []);

  useEffect(() => {
    if (autoPlantCode) { setPlantCode(autoPlantCode); setFilterPlant(autoPlantCode); }
  }, [autoPlantCode]);

  useEffect(() => {
    setPlantCode(''); setLogDate(new Date().toISOString().split('T')[0]);
    setHeadWaterLevel(''); setTailWaterLevel('');
    setSpillwayDischarge(''); setUnitInputs({});
    setEditTarget(null); setSaveError(null); setSaveSuccess(false);
  }, [tabIndex]);

  // Discharge: what the units come to for this plant and day (calculated from the efficiency table, or to enter)
  useEffect(() => {
    if (tabIndex !== 1 || !plantCode || !logDate) { setPreview(null); return; }
    let cancelled = false;
    setLoadingPreview(true);
    hydroDischargePreviewApi(plantCode, logDate)
      .then((r) => { if (!cancelled) setPreview(r.data); })
      .catch(() => { if (!cancelled) setPreview(null); })
      .finally(() => { if (!cancelled) setLoadingPreview(false); });
    return () => { cancelled = true; };
  }, [tabIndex, plantCode, logDate]);

  const fetchRecords = useCallback(async () => {
    if (!filterPlant) return;
    setLoadingRecords(true); setRecordsError(null);
    try {
      const params = { plantCode: filterPlant, date: filterDate || undefined };
      const [lvl, dis] = await Promise.all([
        hydroWaterLevelApi.getAll(params),
        hydroWaterDischargeApi.getAll(params),
      ]);
      setLevelRecords(lvl.data.sort((a, b) => b.logDate.localeCompare(a.logDate)));
      setDischargeRecords(dis.data.sort((a, b) => b.logDate.localeCompare(a.logDate)));
    } catch {
      setRecordsError('Failed to load records.');
    } finally {
      setLoadingRecords(false);
    }
  }, [filterPlant, filterDate]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const resetForm = () => {
    setEditTarget(null);
    setHeadWaterLevel(''); setTailWaterLevel('');
    setSpillwayDischarge(''); setUnitInputs({});
    setSaveError(null); setSaveSuccess(false);
  };

  const openEditLevel = (row: HydroWaterLevel) => {
    setEditTarget(row); setTabIndex(0); setSaveError(null); setSaveSuccess(false);
    setPlantCode(row.plantCode); setLogDate(row.logDate.split('T')[0]);
    setHeadWaterLevel(String(row.headWaterLevel));
    setTailWaterLevel(String(row.tailWaterLevel));
  };

  const openEditDischarge = (row: HydroWaterDischarge) => {
    setEditTarget(row); setTabIndex(1); setSaveError(null); setSaveSuccess(false);
    setPlantCode(row.plantCode); setLogDate(row.logDate.split('T')[0]);
    setSpillwayDischarge(String(row.spillwayDischarge));
    setUnitInputs(Object.fromEntries((row.units ?? []).map((u) => [u.unitCode, String(u.discharge)])));
  };

  const handleSave = async () => {
    setSaving(true); setSaveError(null); setSaveSuccess(false);
    try {
      if (tabIndex === 0) {
        const payload = { headWaterLevel: Number(headWaterLevel), tailWaterLevel: Number(tailWaterLevel) };
        if (editTarget) await hydroWaterLevelApi.update(editTarget.id, payload);
        else await hydroWaterLevelApi.create({ plantCode, logDate, ...payload });
      } else {
        const payload = {
          spillwayDischarge: Number(spillwayDischarge) || 0,
          units: (preview?.units ?? []).map((u) => ({ unitCode: u.unitCode, unitName: u.unitName, discharge: Number(unitInputs[u.unitCode]) || 0 })),
        };
        if (editTarget) await hydroWaterDischargeApi.update(editTarget.id, payload);
        else await hydroWaterDischargeApi.create({ plantCode, logDate, ...payload });
      }
      setSaveSuccess(true); resetForm(); fetchRecords();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setSaveError(msg ?? 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (tabIndex === 0) await hydroWaterLevelApi.delete(deleteTarget.id);
      else await hydroWaterDischargeApi.delete(deleteTarget.id);
      setDeleteTarget(null); fetchRecords();
    } catch {
      setRecordsError('Failed to delete record.');
    } finally {
      setDeleting(false);
    }
  };

  const netHead = (Number(headWaterLevel) || 0) - (Number(tailWaterLevel) || 0);
  const lu = levelUnitOf(plantCode || filterPlant);
  const isFormValid = tabIndex === 0
    ? plantCode && logDate && headWaterLevel !== '' && tailWaterLevel !== ''
    : plantCode && logDate && spillwayDischarge !== '' && !!preview;

  // Discharge totals as they will be saved
  const du = preview?.dischargeUnit ?? 'm³/s';
  const unitQ = (preview?.units ?? []).reduce((s, u) => s + (preview?.calculated ? u.discharge : (Number(unitInputs[u.unitCode]) || 0)), 0);
  const spillQ = Number(spillwayDischarge) || 0;
  const avgKw = (preview?.plantEnergyKwh ?? 0) / 24;
  const cfs = du === 'cfs' ? unitQ : unitQ * 35.315;
  const m3s = du === 'cfs' ? unitQ * 0.0283 : unitQ;

  // ── Plant type guard — blocks access for thermal-only users ──────────────────
  if (isWrongPlantType) return (
    <Box>
      <PageHeader title="Hydrology" subtitle="Daily hydro water levels and discharge readings"
        breadcrumbs={[{ label: 'Hydrology' }]} />
      <Alert severity="error" sx={{ mt: 2 }}
        action={<Button color="error" size="small" variant="outlined" onClick={() => navigate(-1)}>Go Back</Button>}>
        You do not have access to this page. Your plant assignment is thermal only.
      </Alert>
    </Box>
  );

  return (
    <Box>
      <PageHeader title="Hydrology" subtitle="Daily hydro water levels and discharge readings — Hydro plants only"
        breadcrumbs={[{ label: 'Hydrology' }]} />

      <Tabs value={tabIndex} onChange={(_: SyntheticEvent, v: number) => setTabIndex(v)}
        sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        {TABS.map((t, i) => <Tab key={t.key} label={t.label} value={i} />)}
      </Tabs>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardHeader title={
              <Stack direction="row" sx={{ alignItems: 'center' }} spacing={1.5}>
                <WaterDrop sx={{ color: '#1565C0' }} />
                <Typography sx={{ fontWeight: 700 }}>
                  {editTarget
                    ? `Editing: ${(editTarget as HydroWaterLevel).plantCode} — ${(editTarget as HydroWaterLevel).logDate?.split('T')[0]}`
                    : `New ${TABS[tabIndex].label} Reading`}
                </Typography>
                {editTarget && <Chip label="Edit Mode" size="small" color="warning" onDelete={resetForm} />}
              </Stack>
            } />
            <Divider />
            <CardContent>
              {saveError && <Alert severity="error" onClose={() => setSaveError(null)} sx={{ mb: 2 }}>{saveError}</Alert>}
              {saveSuccess && <Alert severity="success" onClose={() => setSaveSuccess(false)} sx={{ mb: 2 }}>Saved successfully.</Alert>}
              <Stack spacing={2.5}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <FormControl fullWidth required disabled={!!editTarget || plantLocked}>
                      <InputLabel>Hydro Plant</InputLabel>
                      <Select label="Hydro Plant" value={plantCode} onChange={(e) => setPlantCode(e.target.value)}>
                        {availablePlants.map((p: PowerPlant) => (
                          <MenuItem key={p.id} value={p.plantCode}>{p.plantName} ({p.plantCode})</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="Log Date" type="date" fullWidth required disabled={!!editTarget}
                      value={logDate} onChange={(e) => setLogDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                  </Grid>
                </Grid>

                {tabIndex === 0 && (
                  <>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField label="Headwater Level" type="number" fullWidth required
                          value={headWaterLevel} onChange={(e) => setHeadWaterLevel(e.target.value)}
                          slotProps={{ input: { endAdornment: <Typography variant="caption" color="text.secondary">{lu}</Typography> } }} />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField label="Tailwater Level" type="number" fullWidth required
                          value={tailWaterLevel} onChange={(e) => setTailWaterLevel(e.target.value)}
                          slotProps={{ input: { endAdornment: <Typography variant="caption" color="text.secondary">{lu}</Typography> } }} />
                      </Grid>
                    </Grid>
                    {(headWaterLevel || tailWaterLevel) && (
                      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, backgroundColor: 'action.hover' }}>
                        <Typography variant="caption" color="text.secondary">Net Head</Typography>
                        <Typography variant="h5" sx={{ fontWeight: 700 }}>{netHead.toFixed(3)} {lu}</Typography>
                        <Typography variant="caption" color="text.secondary">Headwater − Tailwater</Typography>
                      </Paper>
                    )}
                  </>
                )}

                {tabIndex === 1 && (
                  !plantCode ? (
                    <Typography variant="body2" color="text.secondary">Select a plant and date.</Typography>
                  ) : loadingPreview && !preview ? (
                    <Box sx={{ textAlign: 'center', py: 2 }}><CircularProgress size={24} /></Box>
                  ) : preview && (
                    <Stack spacing={2}>
                      <Typography variant="body2" color="text.secondary">
                        {preview.calculated
                          ? `Unit discharge is calculated from each unit's energy, service hours, the net head and the efficiency table${preview.headFt != null ? ` (net head ${fmt(preview.headFt, 2)} ft, ${fmt(preview.netHeadM, 3)} m)` : ''}.`
                          : `Enter each unit's discharge in ${du}.`}
                      </Typography>
                      {preview.notes.map((n) => <Alert key={n} severity="warning">{n}</Alert>)}
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Unit</TableCell>
                            {preview.calculated && <><TableCell align="right">kWh</TableCell><TableCell align="right">SH</TableCell><TableCell align="right">Avg MW</TableCell><TableCell align="right">Efficiency</TableCell></>}
                            <TableCell align="right">Discharge ({du})</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {preview.units.map((u) => (
                            <TableRow key={u.unitCode}>
                              <TableCell>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>{u.unitName}</Typography>
                                {u.note && <Typography variant="caption" color="warning.main">{u.note}</Typography>}
                              </TableCell>
                              {preview.calculated ? (
                                <>
                                  <TableCell align="right">{fmt(u.energyKwh, 0)}</TableCell>
                                  <TableCell align="right">{fmt(u.serviceHours, 2)}</TableCell>
                                  <TableCell align="right">{fmt(u.averageLoadMW, 2)}</TableCell>
                                  <TableCell align="right">{fmt(u.efficiency, 4)}</TableCell>
                                  <TableCell align="right" sx={{ fontWeight: 700 }}>{fmt(u.discharge, 2)}</TableCell>
                                </>
                              ) : (
                                <TableCell align="right">
                                  <TextField type="number" size="small" sx={{ width: 140 }} value={unitInputs[u.unitCode] ?? ''}
                                    onChange={(e) => setUnitInputs((p) => ({ ...p, [u.unitCode]: e.target.value }))}
                                    slotProps={{ htmlInput: { min: 0, step: 'any' } }} />
                                </TableCell>
                              )}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <TextField label={`Spillway Discharge (${du})`} type="number" fullWidth required value={spillwayDischarge}
                        onChange={(e) => setSpillwayDischarge(e.target.value)} slotProps={{ htmlInput: { min: 0, step: 'any' } }} />
                      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                        <Grid container spacing={1.5}>
                          {[
                            ['Units', `${fmt(unitQ)} ${du}`], ['Spill', `${fmt(spillQ)} ${du}`], ['Total plant discharge', `${fmt(unitQ + spillQ)} ${du}`],
                            ['Efficiency', cfs > 0 ? `${fmt(avgKw / cfs, 3)} kW/cfs` : '–'], ['', m3s > 0 ? `${fmt(avgKw / m3s, 1)} kW/(m³/s)` : '–'],
                          ].map(([k, v], idx) => (
                            <Grid key={idx} size={{ xs: 6, sm: 4 }}>
                              <Typography variant="caption" color="text.secondary">{k || ' '}</Typography>
                              <Typography sx={{ fontWeight: 700 }}>{v}</Typography>
                            </Grid>
                          ))}
                        </Grid>
                        <Typography variant="caption" color="text.secondary">Efficiency = plant average kW (day's kWh ÷ 24) ÷ unit discharge.</Typography>
                      </Paper>
                    </Stack>
                  )
                )}

                <Stack direction="row" spacing={1.5}>
                  {editTarget && <Button variant="outlined" onClick={resetForm} disabled={saving}>Cancel</Button>}
                  {(editTarget ? canEdit : canCreate) && (
                    <Button variant="contained" onClick={handleSave} disabled={saving || !isFormValid}
                      startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save />} sx={{ minWidth: 140 }}>
                      {saving ? 'Saving...' : editTarget ? 'Update Reading' : 'Save Reading'}
                    </Button>
                  )}
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Card>
            <CardHeader title={
              <Stack direction="row" sx={{ alignItems: 'center' }} spacing={1}>
                <History sx={{ color: 'text.secondary', fontSize: '1.2rem' }} />
                <Typography sx={{ fontWeight: 700 }}>Logged Readings</Typography>
              </Stack>
            } />
            <Divider />
            <CardContent>
              <Stack spacing={1.5} sx={{ mb: 2 }}>
                <FormControl size="small" fullWidth>
                  <InputLabel>Plant</InputLabel>
                  <Select label="Plant" value={filterPlant} onChange={(e) => setFilterPlant(e.target.value)} disabled={plantLocked}>
                    <MenuItem value="">Select plant…</MenuItem>
                    {availablePlants.map((p: PowerPlant) => <MenuItem key={p.id} value={p.plantCode}>{p.plantName}</MenuItem>)}
                  </Select>
                </FormControl>
                <Stack direction="row" spacing={1}>
                  <TextField label="Date" type="date" size="small" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
                  <Button variant="outlined" size="small" startIcon={loadingRecords ? <CircularProgress size={14} /> : <Search />} onClick={fetchRecords} disabled={!filterPlant || loadingRecords}>
                    {loadingRecords ? 'Loading...' : 'Load'}
                  </Button>
                </Stack>
              </Stack>

              {recordsError && <Alert severity="error" onClose={() => setRecordsError(null)} sx={{ mb: 1.5 }}>{recordsError}</Alert>}

              {tabIndex === 0 && (
                levelRecords.length === 0 && !loadingRecords ? (
                  <Box sx={{ textAlign: 'center', py: 4 }}>
                    <WaterDrop sx={{ fontSize: '2rem', color: 'text.disabled', mb: 1 }} />
                    <Typography variant="body2" color="text.secondary">{filterPlant ? 'No records found.' : 'Select a plant and click Load.'}</Typography>
                  </Box>
                ) : (
                  <TableContainer sx={{ maxHeight: 480 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell>Date</TableCell><TableCell>Head ({lu})</TableCell><TableCell>Tail ({lu})</TableCell><TableCell>Net Head ({lu})</TableCell><TableCell align="right">Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {levelRecords.map((row) => (
                          <TableRow key={row.id} data-record-id={row.id} hover>
                            <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{row.logDate.split('T')[0]}</Typography></TableCell>
                            <TableCell><Typography variant="body2">{row.headWaterLevel.toFixed(3)}</Typography></TableCell>
                            <TableCell><Typography variant="body2">{row.tailWaterLevel.toFixed(3)}</Typography></TableCell>
                            <TableCell><Chip label={row.netHead.toFixed(3)} size="small" color="info" variant="outlined" sx={{ fontWeight: 700 }} /></TableCell>
                            <TableCell align="right">
                              {canEdit && <Tooltip title="Edit"><IconButton size="small" color="primary" onClick={() => openEditLevel(row)}><Edit fontSize="small" /></IconButton></Tooltip>}
                              {canDelete && <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteTarget({ id: row.id, label: `${row.plantCode} levels on ${row.logDate.split('T')[0]}` })}><Delete fontSize="small" /></IconButton></Tooltip>}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )
              )}

              {tabIndex === 1 && (
                dischargeRecords.length === 0 && !loadingRecords ? (
                  <Box sx={{ textAlign: 'center', py: 4 }}>
                    <WaterDrop sx={{ fontSize: '2rem', color: 'text.disabled', mb: 1 }} />
                    <Typography variant="body2" color="text.secondary">{filterPlant ? 'No records found.' : 'Select a plant and click Load.'}</Typography>
                  </Box>
                ) : (
                  <TableContainer sx={{ maxHeight: 480 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell>Date</TableCell><TableCell>Units</TableCell><TableCell>Spillway</TableCell><TableCell>Total</TableCell><TableCell>kW/cfs</TableCell><TableCell>kW/(m³/s)</TableCell><TableCell align="right">Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {dischargeRecords.map((row) => (
                          <TableRow key={row.id} data-record-id={row.id} hover>
                            <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{row.logDate.split('T')[0]}</Typography></TableCell>
                            <TableCell><Typography variant="body2">{fmt(row.unitDischarge)}</Typography></TableCell>
                            <TableCell><Typography variant="body2">{fmt(row.spillwayDischarge)}</Typography></TableCell>
                            <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{fmt(row.totalDischarge || row.unitDischarge + row.spillwayDischarge)} {row.dischargeUnit ?? ''}</Typography></TableCell>
                            <TableCell><Typography variant="body2">{fmt(row.efficiencyKwCfs, 3)}</Typography></TableCell>
                            <TableCell><Typography variant="body2">{fmt(row.efficiencyKwMcs, 1)}</Typography></TableCell>
                            <TableCell align="right">
                              {canEdit && <Tooltip title="Edit"><IconButton size="small" color="primary" onClick={() => openEditDischarge(row)}><Edit fontSize="small" /></IconButton></Tooltip>}
                              {canDelete && <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteTarget({ id: row.id, label: `${row.plantCode} discharge on ${row.logDate.split('T')[0]}` })}><Delete fontSize="small" /></IconButton></Tooltip>}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <ConfirmDialog open={!!deleteTarget} title="Delete Reading" message={`Delete ${deleteTarget?.label}?`}
        confirmLabel="Delete" loading={deleting} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />
    </Box>
  );
}