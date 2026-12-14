import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton,
  MenuItem, Snackbar, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { Add, ContentPaste, DeleteOutlined, Settings } from '@mui/icons-material';
import PageHeader from '../../components/shared/PageHeader';
import ConfirmDialog from '../../components/shared/ConfirmDialog';
import { useUser } from '../../context/UserContext';
import { usePermission, useSectionPermissions } from '../../hooks/usePermission';
import { SYSTEM_GENERATION_PLANT } from '../../constants/plants';
import {
  dailySccApi, parseSccPaste, TOTAL_ROWS, type ParsedScc, type SccCategory, type SccDay, type SccMonth, type SccStation,
} from '../../api/daily/dailySccApi';

const today = () => new Date().toISOString().split('T')[0];
const f = (n: number | null | undefined) => (n == null ? '–' : Math.round(n).toLocaleString('en-GB'));
const msg = (e: unknown, d: string) => (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? d;

/** Stations on the Daily SCC sheet: code (as in the pasted header), category and VRA. */
function StationsDialog({ open, onClose }: { open: boolean; onClose: (changed: boolean) => void }) {
  const [rows, setRows] = useState<SccStation[]>([]);
  const [draft, setDraft] = useState<SccStation>({ code: '', name: '', category: 'thermal', isVra: false, aliases: '', sortOrder: 0, isActive: true });
  const [error, setError] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const load = () => dailySccApi.stations(true).then((r) => setRows(r.data)).catch(() => setError('Could not load the stations.'));
  useEffect(() => { if (open) { load(); setChanged(false); setError(null); } }, [open]);
  const save = async (s: SccStation) => {
    try {
      if (s.id) await dailySccApi.updateStation(s.id, s); else await dailySccApi.addStation({ ...s, sortOrder: rows.length });
      setChanged(true); await load();
      if (!s.id) setDraft({ code: '', name: '', category: 'thermal', isVra: false, aliases: '', sortOrder: 0, isActive: true });
    } catch (e) { setError(msg(e, 'Could not save the station.')); }
  };
  const remove = async (s: SccStation) => {
    if (!window.confirm(`Remove ${s.name}? If it has readings it is switched off instead.`)) return;
    try { await dailySccApi.deleteStation(s.id!); setChanged(true); await load(); } catch (e) { setError(msg(e, 'Could not remove the station.')); }
  };
  return (
    <Dialog open={open} onClose={() => onClose(changed)} maxWidth="md" fullWidth>
      <DialogTitle>Daily SCC stations</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          The code is the name in the pasted sheet's header row. Other names it may appear under go in Also matches, separated by commas.
        </Typography>
        {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
        <Table size="small">
          <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>Type</TableCell><TableCell>VRA</TableCell><TableCell>Also matches</TableCell><TableCell>In use</TableCell><TableCell /></TableRow></TableHead>
          <TableBody>
            {rows.map((s) => (
              <TableRow key={s.id}>
                <TableCell sx={{ fontWeight: 600 }}>{s.code}</TableCell>
                <TableCell>{s.name}</TableCell>
                <TableCell>
                  <TextField select size="small" value={s.category} onChange={(e) => save({ ...s, category: e.target.value as SccCategory })}>
                    <MenuItem value="hydro">Hydro</MenuItem><MenuItem value="thermal">Thermal</MenuItem><MenuItem value="solar">Solar</MenuItem>
                  </TextField>
                </TableCell>
                <TableCell><Switch size="small" checked={s.isVra} onChange={(e) => save({ ...s, isVra: e.target.checked })} /></TableCell>
                <TableCell><Typography variant="caption">{s.aliases}</Typography></TableCell>
                <TableCell><Switch size="small" checked={s.isActive} onChange={(e) => save({ ...s, isActive: e.target.checked })} /></TableCell>
                <TableCell><IconButton size="small" onClick={() => remove(s)}><DeleteOutlined fontSize="small" /></IconButton></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap' }} useFlexGap>
          <TextField size="small" label="Code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} sx={{ width: 120 }} />
          <TextField size="small" label="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} sx={{ width: 200 }} />
          <TextField select size="small" label="Type" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as SccCategory })} sx={{ width: 120 }}>
            <MenuItem value="hydro">Hydro</MenuItem><MenuItem value="thermal">Thermal</MenuItem><MenuItem value="solar">Solar</MenuItem>
          </TextField>
          <TextField size="small" label="Also matches" value={draft.aliases ?? ''} onChange={(e) => setDraft({ ...draft, aliases: e.target.value })} sx={{ width: 160 }} />
          <Stack direction="row" sx={{ alignItems: 'center' }}><Switch size="small" checked={draft.isVra} onChange={(e) => setDraft({ ...draft, isVra: e.target.checked })} /><Typography variant="body2">VRA</Typography></Stack>
          <Button startIcon={<Add />} disabled={!draft.code.trim() || !draft.name.trim()} onClick={() => save(draft)}>Add</Button>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={() => onClose(changed)}>Done</Button></DialogActions>
    </Dialog>
  );
}

/** Daily SCC: every station's total generation and station service for the day, pasted by AGS from the daily sheet. */
export default function DailySccReadingPage() {
  const { canCreate, canEdit, canDelete } = useSectionPermissions('daily.scc');
  const { isAdmin, isPlantUser, userPlantCodes } = useUser();
  const plantAllowed = isAdmin || !isPlantUser || userPlantCodes.some((c) => c.toUpperCase() === SYSTEM_GENERATION_PLANT);
  const canManageStations = usePermission('settings.scc_stations.manage');
  const [date, setDate] = useState(today());
  const [stations, setStations] = useState<SccStation[]>([]);
  const [day, setDay] = useState<SccDay | null>(null);
  const [month, setMonth] = useState<SccMonth | null>(null);
  const [paste, setPaste] = useState('');
  const [parsed, setParsed] = useState<{ rows: ParsedScc[]; unknown: string[]; error?: string } | null>(null);
  /** The pasted rows as the user edits them before saving. */
  const [draft, setDraft] = useState<{ stationId: string; code: string; name: string; total: string; ss: string }[]>([]);
  const [addPick, setAddPick] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [stationsOpen, setStationsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadStations = () => dailySccApi.stations().then((r) => setStations(r.data)).catch(() => setStations([]));
  const load = useCallback(async () => {
    try {
      const [d, m] = await Promise.all([dailySccApi.day(date), dailySccApi.month(date)]);
      setDay(d.data); setMonth(m.data);
    } catch { setError('Could not load the Daily SCC.'); }
  }, [date]);
  useEffect(() => { if (plantAllowed) loadStations(); }, [plantAllowed]);
  useEffect(() => { if (plantAllowed) load(); }, [load, plantAllowed]);

  const read = (text: string) => {
    setPaste(text);
    const p = text.trim() ? parseSccPaste(text, stations) : null;
    setParsed(p);
    setDraft((p?.rows ?? []).map((r) => ({ stationId: r.stationId, code: r.code, name: r.name, total: String(Math.round(r.total * 100) / 100), ss: String(Math.round(r.stationService * 100) / 100) })));
  };
  const n = (v: string) => (v.trim() === '' || isNaN(Number(v.replace(/,/g, ''))) ? null : Number(v.replace(/,/g, '')));
  const setDraftField = (id: string, key: 'total' | 'ss', v: string) => setDraft((d) => d.map((r) => (r.stationId === id ? { ...r, [key]: v } : r)));
  const draftInvalid = draft.some((r) => n(r.total) == null || n(r.ss) == null || (n(r.total) ?? 0) < 0 || (n(r.ss) ?? 0) < 0);
  const notInDraft = stations.filter((st) => !draft.some((r) => r.stationId === st.id));
  const clearDraft = () => { setPaste(''); setParsed(null); setDraft([]); };

  const save = async () => {
    if (draft.length === 0 || draftInvalid) return;
    setSaving(true); setError(null);
    try {
      await dailySccApi.saveDay(date, draft.map((r) => ({ stationId: r.stationId, totalGenerationKwh: n(r.total) ?? 0, stationServiceKwh: n(r.ss) ?? 0 })));
      setToast(`Saved ${draft.length} stations for ${date}.`);
      clearDraft();
      await load();
    } catch (e) { setError(msg(e, 'Could not save.')); }
    finally { setSaving(false); }
  };

  const doDelete = async () => {
    try { await dailySccApi.deleteDay(date); setConfirmDelete(false); await load(); } catch (e) { setError(msg(e, 'Could not delete.')); }
  };

  const allowed = canCreate || canEdit;
  const saved = day?.readings ?? [];
  const missing = useMemo(() => stations.filter((s) => !saved.some((r) => r.stationId === s.id)), [stations, saved]);

  return (
    <Box>
      <PageHeader title="Daily SCC" subtitle="Each station's daily total generation and station service (kWh), pasted from the daily sheet"
        breadcrumbs={[{ label: 'Daily Readings' }, { label: 'Daily SCC' }]} />
      {!plantAllowed && <Alert severity="info">Daily SCC is kept by {SYSTEM_GENERATION_PLANT}. Your plant assignment doesn't include it.</Alert>}
      {plantAllowed && (
        <>
          {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
          <Card variant="outlined" sx={{ mb: 2 }}>
            <CardContent>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 2 }}>
                <TextField label="Date" type="date" size="small" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                <Typography variant="body2" color="text.secondary">{saved.length} of {stations.length} stations logged</Typography>
                <Box sx={{ flex: 1 }} />
                {canManageStations && <Tooltip title="Stations"><IconButton onClick={() => setStationsOpen(true)}><Settings /></IconButton></Tooltip>}
                {canDelete && saved.length > 0 && <Button color="error" size="small" startIcon={<DeleteOutlined />} onClick={() => setConfirmDelete(true)}>Delete day</Button>}
              </Stack>
              {allowed && (
                <>
                  <TextField label="Paste the SCC block from the daily sheet" placeholder="Copy from the row of station codes (TAPCO, TICO, …) down to the values row, then paste here"
                    multiline minRows={3} maxRows={8} fullWidth value={paste} onChange={(e) => read(e.target.value)}
                    slotProps={{ input: { startAdornment: <ContentPaste sx={{ color: 'text.disabled', mr: 1, alignSelf: 'flex-start', mt: 0.5 }} /> } }} />
                  {parsed?.error && <Alert severity="warning" sx={{ mt: 1 }}>{parsed.error}</Alert>}
                  {parsed && parsed.unknown.length > 0 && (
                    <Alert severity="warning" sx={{ mt: 1 }}>Not on the station list, so left out: {parsed.unknown.join(', ')}. Add them under Stations if they should be kept.</Alert>
                  )}
                  {draft.length > 0 && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>Check and correct each station, then save ({draft.length} stations).</Typography>
                      <TableContainer sx={{ maxHeight: 460 }}>
                        <Table size="small" stickyHeader>
                          <TableHead>
                            <TableRow>
                              <TableCell>Station</TableCell>
                              <TableCell align="right" sx={{ width: 180 }}>Total Gen (kWh)</TableCell>
                              <TableCell align="right" sx={{ width: 180 }}>Stn Serv. (kWh)</TableCell>
                              <TableCell align="right" sx={{ width: 150 }}>Net Gen (kWh)</TableCell>
                              <TableCell sx={{ width: 48 }} />
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {draft.map((r) => {
                              const t = n(r.total); const ss = n(r.ss);
                              return (
                                <TableRow key={r.stationId} hover>
                                  <TableCell>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.name}</Typography>
                                    <Typography variant="caption" color="text.secondary">{r.code}</Typography>
                                  </TableCell>
                                  <TableCell align="right">
                                    <TextField size="small" value={r.total} error={t == null || t < 0} onChange={(e) => setDraftField(r.stationId, 'total', e.target.value)}
                                      slotProps={{ htmlInput: { inputMode: 'decimal', style: { textAlign: 'right' } } }} />
                                  </TableCell>
                                  <TableCell align="right">
                                    <TextField size="small" value={r.ss} error={ss == null || ss < 0} onChange={(e) => setDraftField(r.stationId, 'ss', e.target.value)}
                                      slotProps={{ htmlInput: { inputMode: 'decimal', style: { textAlign: 'right' } } }} />
                                  </TableCell>
                                  <TableCell align="right" sx={{ fontWeight: 600 }}>{t != null && ss != null ? f(t - ss) : '–'}</TableCell>
                                  <TableCell>
                                    <Tooltip title="Leave this station out">
                                      <IconButton size="small" onClick={() => setDraft((d) => d.filter((x) => x.stationId !== r.stationId))}><DeleteOutlined fontSize="small" /></IconButton>
                                    </Tooltip>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </TableContainer>
                      <Stack direction="row" spacing={1} sx={{ mt: 1.5, alignItems: 'center', flexWrap: 'wrap' }} useFlexGap>
                        {notInDraft.length > 0 && (
                          <>
                            <TextField select size="small" label="Add a station" value={addPick} onChange={(e) => setAddPick(e.target.value)} sx={{ minWidth: 220 }}>
                              {notInDraft.map((st) => <MenuItem key={st.id} value={st.id}>{st.name} ({st.code})</MenuItem>)}
                            </TextField>
                            <Button startIcon={<Add />} disabled={!addPick} onClick={() => {
                              const st = stations.find((x) => x.id === addPick);
                              if (st) setDraft((d) => [...d, { stationId: st.id!, code: st.code, name: st.name, total: '', ss: '0' }]);
                              setAddPick('');
                            }}>Add</Button>
                          </>
                        )}
                        <Box sx={{ flex: 1 }} />
                        {draftInvalid && <Typography variant="caption" color="error">Fix the boxes in red (numbers, not negative).</Typography>}
                        <Button onClick={clearDraft}>Clear</Button>
                        <Button variant="contained" onClick={save} disabled={saving || draftInvalid}
                          startIcon={saving ? <CircularProgress size={14} color="inherit" /> : undefined}>Save for {date}</Button>
                      </Stack>
                    </Box>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardContent>
                  <Typography sx={{ fontWeight: 700, mb: 1 }}>Stations on {date}</Typography>
                  {saved.length === 0 ? <Typography variant="body2" color="text.secondary">Nothing saved for this day yet.</Typography> : (
                    <TableContainer sx={{ maxHeight: 480 }}>
                      <Table size="small" stickyHeader>
                        <TableHead><TableRow><TableCell>Station</TableCell><TableCell>Type</TableCell><TableCell align="right">Total Gen</TableCell><TableCell align="right">Stn Serv.</TableCell><TableCell align="right">Net Gen</TableCell></TableRow></TableHead>
                        <TableBody>
                          {saved.map((r) => (
                            <TableRow key={r.stationId} hover>
                              <TableCell>{r.name}{r.isVra && <Chip label="VRA" size="small" variant="outlined" sx={{ ml: 1, height: 18 }} />}</TableCell>
                              <TableCell sx={{ textTransform: 'capitalize' }}>{r.category}</TableCell>
                              <TableCell align="right">{f(r.totalGenerationKwh)}</TableCell>
                              <TableCell align="right">{f(r.stationServiceKwh)}</TableCell>
                              <TableCell align="right">{f(r.netGenerationKwh)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                  {saved.length > 0 && missing.length > 0 && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Not logged: {missing.map((s) => s.code).join(', ')}</Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, lg: 5 }}>
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardContent>
                  <Typography sx={{ fontWeight: 700, mb: 1 }}>Totals (kWh)</Typography>
                  <Table size="small">
                    <TableHead><TableRow><TableCell /><TableCell align="right">Total Gen</TableCell><TableCell align="right">Stn Serv.</TableCell><TableCell align="right">Net Gen</TableCell></TableRow></TableHead>
                    <TableBody>
                      {TOTAL_ROWS.map((t) => (
                        <TableRow key={t.key} sx={t.key === 'systemTotal' || t.key === 'vraTotal' ? { '& td': { fontWeight: 700 } } : undefined}>
                          <TableCell>{t.label}</TableCell>
                          <TableCell align="right">{f(day?.totals[t.key].total)}</TableCell>
                          <TableCell align="right">{f(day?.totals[t.key].stationService)}</TableCell>
                          <TableCell align="right">{f(day?.totals[t.key].net)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Typography variant="caption" color="text.secondary">Totals of the stations on this sheet. Akosombo and Kpong come from their own pages.</Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {month && month.days.length > 0 && (
            <Card variant="outlined">
              <CardContent>
                <Typography sx={{ fontWeight: 700, mb: 1 }}>This month (total generation, kWh)</Typography>
                <TableContainer sx={{ maxHeight: 420 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow><TableCell>Date</TableCell>{TOTAL_ROWS.map((t) => <TableCell key={t.key} align="right">{t.label}</TableCell>)}</TableRow>
                    </TableHead>
                    <TableBody>
                      {month.days.map((d) => (
                        <TableRow key={d.date} hover selected={d.date.slice(0, 10) === date} sx={{ cursor: 'pointer' }} onClick={() => setDate(d.date.slice(0, 10))}>
                          <TableCell>{new Date(d.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</TableCell>
                          {TOTAL_ROWS.map((t) => <TableCell key={t.key} align="right">{f(d.totals[t.key].total)}</TableCell>)}
                        </TableRow>
                      ))}
                      <TableRow sx={{ '& td': { fontWeight: 700 } }}>
                        <TableCell>Month</TableCell>
                        {TOTAL_ROWS.map((t) => <TableCell key={t.key} align="right">{f(month.month[t.key].total)}</TableCell>)}
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          )}
        </>
      )}
      <StationsDialog open={stationsOpen} onClose={(c) => { setStationsOpen(false); if (c) { loadStations(); load(); } }} />
      <ConfirmDialog open={confirmDelete} title="Delete Daily SCC" message={`Delete every station's reading for ${date}?`}
        confirmLabel="Delete" onConfirm={doDelete} onCancel={() => setConfirmDelete(false)} />
      <Snackbar open={!!toast} autoHideDuration={3000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
