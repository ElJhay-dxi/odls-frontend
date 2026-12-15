import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, FormControl, InputLabel, Select, MenuItem,
  Checkbox, FormControlLabel, Stack, Typography, Alert, CircularProgress, Box,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { plantUnitSystemApi } from '../../api/masterData/plantUnitSystemApi';
import type { PowerPlant, PlantUnit } from '../../types/masterData';

interface Props {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  plants: PowerPlant[];
  units: PlantUnit[];
  /** Pre-selects the plant / unit from the page filter */
  initialPlantCode?: string;
  initialUnitCode?: string;
}

/** Copy one unit's systems (and optionally their sub-systems and equipment) to other units of the same plant. */
export default function CopyUnitSystemsDialog({ open, onClose, onDone, plants, units, initialPlantCode, initialUnitCode }: Props) {
  const [plantCode, setPlantCode] = useState('');
  const [fromUnit, setFromUnit] = useState('');
  const [toUnits, setToUnits] = useState<string[]>([]);
  const [includeChildren, setIncludeChildren] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const plantUnits = useMemo(() => units.filter((u) => u.plantCode === plantCode), [units, plantCode]);
  const others = plantUnits.filter((u) => u.unitCode !== fromUnit);

  useEffect(() => {
    if (!open) return;
    setPlantCode(initialPlantCode ?? ''); setFromUnit(initialUnitCode ?? '');
    setError(null); setResult(null); setIncludeChildren(true);
  }, [open, initialPlantCode, initialUnitCode]);

  // Every other unit of the plant is ticked by default
  useEffect(() => { setToUnits(others.map((u) => u.unitCode)); }, [plantCode, fromUnit]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (code: string) => setToUnits((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code]));

  const handleCopy = async () => {
    setSaving(true); setError(null); setResult(null);
    try {
      const { data } = await plantUnitSystemApi.copyToUnits({ plantCode, fromUnitCode: fromUnit, toUnitCodes: toUnits, includeChildren });
      setResult(`Copied to ${data.units} unit${data.units === 1 ? '' : 's'}: ${data.systems} systems`
        + (includeChildren ? `, ${data.subSystems} sub-systems, ${data.equipment} equipment` : '')
        + (data.skipped ? `. ${data.skipped} already existed and were left as they are.` : '.'));
      onDone();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg ?? 'Copy failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 600 }}>Copy systems to other units</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Set up one unit fully, then copy its systems to the other units. Anything a unit already has is left as it is.
            A unit code inside a name (e.g. "91G3 MV Compartment AC") changes to each unit's own code.
          </Typography>
          <FormControl fullWidth size="small">
            <InputLabel>Power Plant</InputLabel>
            <Select label="Power Plant" value={plantCode} onChange={(e) => { setPlantCode(e.target.value); setFromUnit(''); }}>
              {plants.map((p) => <MenuItem key={p.id} value={p.plantCode}>{p.plantName} ({p.plantCode})</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small" disabled={!plantCode}>
            <InputLabel>Copy from unit</InputLabel>
            <Select label="Copy from unit" value={fromUnit} onChange={(e) => setFromUnit(e.target.value)}>
              {plantUnits.map((u) => <MenuItem key={u.id} value={u.unitCode}>{u.unitName} ({u.unitCode})</MenuItem>)}
            </Select>
          </FormControl>
          {fromUnit && (
            <Box>
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Copy to</Typography>
                <Button size="small" onClick={() => setToUnits(toUnits.length === others.length ? [] : others.map((u) => u.unitCode))}>
                  {toUnits.length === others.length ? 'Clear all' : 'Select all'}
                </Button>
              </Stack>
              <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
                {others.map((u) => (
                  <FormControlLabel key={u.id} sx={{ width: 140 }}
                    control={<Checkbox size="small" checked={toUnits.includes(u.unitCode)} onChange={() => toggle(u.unitCode)} />}
                    label={<Typography variant="body2">{u.unitCode}</Typography>} />
                ))}
              </Stack>
            </Box>
          )}
          <FormControlLabel
            control={<Checkbox size="small" checked={includeChildren} onChange={(e) => setIncludeChildren(e.target.checked)} />}
            label={<Typography variant="body2">Include sub-systems and equipment</Typography>} />
          {error && <Alert severity="error">{error}</Alert>}
          {result && <Alert severity="success">{result}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving}>{result ? 'Close' : 'Cancel'}</Button>
        {!result && (
          <Button variant="contained" onClick={handleCopy} disabled={saving || !plantCode || !fromUnit || toUnits.length === 0}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}>
            {saving ? 'Copying...' : `Copy to ${toUnits.length} unit${toUnits.length === 1 ? '' : 's'}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
