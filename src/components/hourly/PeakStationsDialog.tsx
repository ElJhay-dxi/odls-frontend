import { useEffect, useState } from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, Switch, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { Add, DeleteOutlined } from '@mui/icons-material';
import { peakPeriodApi } from '../../api/hourly/peakPeriodApi';
import type { PeakStation } from '../../types/peakPeriod';

const msg = (e: unknown, f: string) => (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? f;

/** Keeps the list of non-VRA plants whose peak readings AGS records. */
export default function PeakStationsDialog({ open, onClose }: { open: boolean; onClose: (changed: boolean) => void }) {
  const [rows, setRows] = useState<PeakStation[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'hydro' | 'thermal'>('thermal');
  const [error, setError] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);

  const load = () => peakPeriodApi.getStations(true).then((r) => setRows(r.data)).catch(() => setError('Could not load the list.'));
  useEffect(() => { if (open) { load(); setChanged(false); setError(null); } }, [open]);

  const add = async () => {
    try {
      await peakPeriodApi.addStation({ name, category, sortOrder: rows.filter((r) => r.category === category).length, isActive: true });
      setName(''); setChanged(true); await load();
    } catch (e) { setError(msg(e, 'Could not add the plant.')); }
  };
  const update = async (r: PeakStation, patch: Partial<PeakStation>) => {
    try { await peakPeriodApi.updateStation(r.id!, { ...r, ...patch }); setChanged(true); await load(); }
    catch (e) { setError(msg(e, 'Could not update the plant.')); }
  };
  const remove = async (r: PeakStation) => {
    if (!window.confirm(`Remove ${r.name}? If it has readings it is switched off instead, so past totals stay right.`)) return;
    try { await peakPeriodApi.deleteStation(r.id!); setChanged(true); await load(); }
    catch (e) { setError(msg(e, 'Could not remove the plant.')); }
  };

  return (
    <Dialog open={open} onClose={() => onClose(changed)} maxWidth="sm" fullWidth>
      <DialogTitle>Other plants (non-VRA)</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Plants that don't log in ODLS. AGS enters their peak MW and MX, and they count towards Total Hydro or Thermal.
        </Typography>
        {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
        <Table size="small" sx={{ mb: 2 }}>
          <TableHead><TableRow><TableCell>Plant</TableCell><TableCell>Counts as</TableCell><TableCell>In use</TableCell><TableCell /></TableRow></TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{r.name}</TableCell>
                <TableCell>
                  <TextField select size="small" value={r.category} onChange={(e) => update(r, { category: e.target.value as 'hydro' | 'thermal' })}>
                    <MenuItem value="hydro">Hydro</MenuItem><MenuItem value="thermal">Thermal</MenuItem>
                  </TextField>
                </TableCell>
                <TableCell><Switch size="small" checked={r.isActive} onChange={(e) => update(r, { isActive: e.target.checked })} /></TableCell>
                <TableCell align="right"><Tooltip title="Remove"><IconButton size="small" onClick={() => remove(r)}><DeleteOutlined fontSize="small" /></IconButton></Tooltip></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Stack direction="row" spacing={1}>
          <TextField size="small" label="Plant name" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
          <TextField select size="small" label="Counts as" value={category} onChange={(e) => setCategory(e.target.value as 'hydro' | 'thermal')} sx={{ minWidth: 130 }}>
            <MenuItem value="hydro">Hydro</MenuItem><MenuItem value="thermal">Thermal</MenuItem>
          </TextField>
          <Button startIcon={<Add />} onClick={add} disabled={!name.trim()}>Add</Button>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={() => onClose(changed)}>Done</Button></DialogActions>
    </Dialog>
  );
}
