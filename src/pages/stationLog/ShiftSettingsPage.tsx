import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  IconButton, MenuItem, Snackbar, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { Add, DeleteOutlined, Edit } from '@mui/icons-material';
import PageHeader from '../../components/shared/PageHeader';
import { shiftsApi, type SaveShiftDefinition, type ShiftDefinition } from '../../api/admin/shiftsApi';
import { loadShifts } from '../../utils/shiftConfig';
import TimeField from '../../components/shared/TimeField';

const TYPES: { value: 'hydro' | 'thermal'; label: string; hint: string }[] = [
  { value: 'hydro', label: 'Hydro plants', hint: 'Used by every hydro plant.' },
  { value: 'thermal', label: 'Thermal plants', hint: 'Used by thermal and all other plant types.' },
];

const blank = (plantType: string, sortOrder: number): SaveShiftDefinition =>
  ({ plantType, name: '', startTime: '06:00', endTime: '14:00', sortOrder, isActive: true });

const errorText = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

/** Admins set the shifts (code, name and times) for hydro and thermal plants. */
export default function ShiftSettingsPage() {
  const [rows, setRows] = useState<ShiftDefinition[]>([]);
  const [editing, setEditing] = useState<{ id?: string; form: SaveShiftDefinition } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = () => shiftsApi.list(true).then((r) => setRows(r.data)).catch(() => setError('Could not load the shift settings.'));
  useEffect(() => { load(); }, []);

  const after = async (msg: string) => { setToast(msg); await load(); loadShifts(true); };

  const save = async () => {
    if (!editing) return;
    try {
      if (editing.id) await shiftsApi.update(editing.id, editing.form);
      else await shiftsApi.add(editing.form);
      setEditing(null); setDialogError(null);
      await after('Shift saved.');
    } catch (e) { setDialogError(errorText(e, 'Could not save the shift.')); }
  };

  const remove = async (s: ShiftDefinition) => {
    if (!window.confirm(`Remove the ${s.plantType} ${s.name} shift? Shift logs already saved keep their shift.`)) return;
    try { await shiftsApi.remove(s.id); await after('Shift removed.'); }
    catch (e) { setError(errorText(e, 'Could not remove the shift.')); }
  };

  const set = (patch: Partial<SaveShiftDefinition>) => setEditing((e) => (e ? { ...e, form: { ...e.form, ...patch } } : e));
  const f = editing?.form;
  const crosses = f ? f.endTime <= f.startTime : false;

  return (
    <Box>
      <PageHeader title="Shift settings" subtitle="The shifts plants work in. The first shift of a day hands over from the last shift of the day before."
        breadcrumbs={[{ label: 'Station Logs' }, { label: 'Settings' }, { label: 'Shift settings' }]} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <Stack spacing={2}>
        {TYPES.map((t) => {
          const list = rows.filter((r) => r.plantType === t.value).sort((a, b) => a.sortOrder - b.sortOrder);
          return (
            <Card key={t.value} variant="outlined">
              <CardContent>
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{t.label}</Typography>
                    <Typography variant="caption" color="text.secondary">{t.hint}</Typography>
                  </Box>
                  <Button size="small" startIcon={<Add />} onClick={() => { setDialogError(null); setEditing({ form: blank(t.value, list.length) }); }}>Add shift</Button>
                </Stack>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Order</TableCell><TableCell>Shift</TableCell>
                      <TableCell>Start</TableCell><TableCell>End</TableCell><TableCell>Status</TableCell><TableCell align="right" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {list.length === 0 && (
                      <TableRow><TableCell colSpan={6}><Typography variant="body2" color="text.secondary">No shifts yet.</Typography></TableCell></TableRow>
                    )}
                    {list.map((s) => (
                      <TableRow key={s.id} sx={{ opacity: s.isActive ? 1 : 0.55 }}>
                        <TableCell>{s.sortOrder + 1}</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>{s.name}</TableCell>
                        <TableCell>{s.startTime}</TableCell>
                        <TableCell>
                          {s.endTime}
                          {s.crossesMidnight && <Chip label="next day" size="small" sx={{ ml: 1, height: 20 }} />}
                        </TableCell>
                        <TableCell>{s.isActive ? 'Active' : 'Not in use'}</TableCell>
                        <TableCell align="right">
                          <Tooltip title="Edit"><IconButton size="small" onClick={() => { setDialogError(null); setEditing({ id: s.id, form: { plantType: s.plantType, name: s.name, startTime: s.startTime, endTime: s.endTime, sortOrder: s.sortOrder, isActive: s.isActive } }); }}><Edit fontSize="small" /></IconButton></Tooltip>
                          <Tooltip title="Remove"><IconButton size="small" onClick={() => remove(s)}><DeleteOutlined fontSize="small" /></IconButton></Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          );
        })}
      </Stack>

      <Dialog open={!!editing} onClose={() => setEditing(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{editing?.id ? 'Edit shift' : 'Add shift'}</DialogTitle>
        <DialogContent>
          {f && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              {dialogError && <Alert severity="error">{dialogError}</Alert>}
              <TextField select label="Plant type" size="small" value={f.plantType} onChange={(e) => set({ plantType: e.target.value })}>
                {TYPES.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
              </TextField>
              <TextField label="Shift name" size="small" value={f.name} fullWidth onChange={(e) => set({ name: e.target.value })} helperText="e.g. Morning" />
              <Stack direction="row" spacing={2}>
                <TimeField label="Starts"  size="small" fullWidth value={f.startTime} onChange={(e) => set({ startTime: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                <TimeField label="Ends"  size="small" fullWidth value={f.endTime} onChange={(e) => set({ endTime: e.target.value })} slotProps={{ inputLabel: { shrink: true } }}
                  helperText={crosses ? 'Ends the next day' : ' '} />
              </Stack>
              <TextField label="Order in the day" type="number" size="small" value={f.sortOrder + 1}
                onChange={(e) => set({ sortOrder: Math.max(0, (parseInt(e.target.value, 10) || 1) - 1) })} helperText="1 is the first shift of the day." />
              <FormControlLabel control={<Switch checked={f.isActive} onChange={(e) => set({ isActive: e.target.checked })} />} label="In use" />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(null)}>Cancel</Button>
          <Button variant="contained" onClick={save}>Save</Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={!!toast} autoHideDuration={3000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
