import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, CircularProgress, FormControl, Grid, InputLabel, MenuItem, Select, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { DeleteOutlined, UploadFile } from '@mui/icons-material';
import PageHeader from '../../components/shared/PageHeader';
import { powerPlantApi } from '../../api/masterData/powerPlantApi';
import { hydroEfficiencyApi, type EfficiencyGrid, type EfficiencyTableInfo } from '../../api/admin/hydroEfficiencyApi';
import type { PowerPlant } from '../../types/masterData';

const msg = (e: unknown, f: string) => (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? f;

/** View and upload hydro unit efficiency tables (efficiency by load and net head), used to calculate unit discharge. */
export default function EfficiencyTablesPage() {
  const [plants, setPlants] = useState<PowerPlant[]>([]);
  const [tables, setTables] = useState<EfficiencyTableInfo[]>([]);
  const [plantCode, setPlantCode] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [grid, setGrid] = useState<EfficiencyGrid | null>(null);
  const [step, setStep] = useState(5);
  const [testMw, setTestMw] = useState('');
  const [testHead, setTestHead] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);

  const load = () => hydroEfficiencyApi.list().then((r) => setTables(r.data)).catch(() => setError('Could not load the tables.'));
  useEffect(() => {
    powerPlantApi.getAll().then((r) => setPlants(r.data.filter((p) => p.classificationType?.toLowerCase() === 'hydro')));
    load();
  }, []);

  const current = tables.find((t) => t.plantCode === plantCode);
  useEffect(() => {
    setGrid(null); setTestResult(null);
    if (!plantCode || !current) return;
    hydroEfficiencyApi.grid(plantCode, step).then((r) => setGrid(r.data)).catch(() => setGrid(null));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantCode, step, current?.id]);

  const upload = async () => {
    if (!plantCode || !file) return;
    setUploading(true); setError(null); setSuccess(null);
    try {
      const r = await hydroEfficiencyApi.upload(plantCode, file);
      setSuccess(`Uploaded ${r.data.pointCount.toLocaleString()} efficiencies for ${plantCode} (${r.data.minLoadMW}–${r.data.maxLoadMW} MW, ${r.data.minHeadFt}–${r.data.maxHeadFt} ft).`);
      setFile(null);
      await load();
    } catch (e) { setError(msg(e, 'Could not upload the table.')); }
    finally { setUploading(false); }
  };

  const remove = async () => {
    if (!current || !window.confirm(`Remove the efficiency table for ${plantCode}? Its discharge will have to be entered per unit until a table is uploaded again.`)) return;
    try { await hydroEfficiencyApi.remove(plantCode); await load(); } catch (e) { setError(msg(e, 'Could not remove the table.')); }
  };

  const test = async () => {
    try {
      const r = await hydroEfficiencyApi.lookup(plantCode, Number(testMw), Number(testHead));
      setTestResult(r.data.efficiency == null ? 'No efficiency found.'
        : `Efficiency ${r.data.efficiency.toFixed(4)}${r.data.dischargeCfsAt24h != null ? `, discharge ${r.data.dischargeCfsAt24h.toLocaleString()} cfs at this load for 24 h` : ''}${r.data.note ? ` (${r.data.note})` : ''}`);
    } catch (e) { setTestResult(msg(e, 'Lookup failed.')); }
  };

  return (
    <Box>
      <PageHeader title="Efficiency tables" subtitle="Unit efficiency by load (MW) and net head (ft). Plants with a table get their unit discharge calculated; others enter it."
        breadcrumbs={[{ label: 'Daily Readings' }, { label: 'Settings' }, { label: 'Efficiency tables' }]} />
      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 2 }}>{success}</Alert>}

      <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
          <Grid container spacing={2} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <FormControl fullWidth size="small">
                <InputLabel>Hydro plant</InputLabel>
                <Select label="Hydro plant" value={plantCode} onChange={(e) => setPlantCode(e.target.value)}>
                  {plants.map((p) => (
                    <MenuItem key={p.id} value={p.plantCode}>
                      {p.plantName} ({p.plantCode}){tables.some((t) => t.plantCode === p.plantCode) ? '  ✓' : ''}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 5 }}>
              <Button component="label" variant="outlined" startIcon={<UploadFile />} disabled={!plantCode} fullWidth>
                {file ? file.name : 'Choose the Excel workbook'}
                <input hidden type="file" accept=".xlsx,.xlsm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </Button>
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <Button variant="contained" fullWidth disabled={!plantCode || !file || uploading} onClick={upload}
                startIcon={uploading ? <CircularProgress size={16} color="inherit" /> : undefined}>
                {current ? 'Replace table' : 'Upload table'}
              </Button>
            </Grid>
          </Grid>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            The page reads the "Efficiency Tables" sheet (or the first sheet): a row of heads in ft from column C, then a row per load with the MW in column A.
          </Typography>
        </CardContent>
      </Card>

      {current && (
        <Card variant="outlined" sx={{ mb: 2 }}>
          <CardContent>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 2, flexWrap: 'wrap' }} useFlexGap>
              <Typography sx={{ fontWeight: 700 }}>{plantCode}</Typography>
              <Typography variant="body2" color="text.secondary">
                {current.minLoadMW}–{current.maxLoadMW} MW · {current.minHeadFt}–{current.maxHeadFt} ft · {current.pointCount.toLocaleString()} values · {current.fileName} · {current.uploadedByName}, {new Date(current.uploadedOn).toLocaleDateString('en-GB')}
              </Typography>
              <Box sx={{ flex: 1 }} />
              <Button size="small" color="error" startIcon={<DeleteOutlined />} onClick={remove}>Remove</Button>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2, flexWrap: 'wrap' }} useFlexGap>
              <TextField label="Load (MW)" size="small" type="number" value={testMw} onChange={(e) => setTestMw(e.target.value)} sx={{ width: 130 }} />
              <TextField label="Net head (ft)" size="small" type="number" value={testHead} onChange={(e) => setTestHead(e.target.value)} sx={{ width: 140 }} />
              <Button size="small" variant="outlined" disabled={!testMw || !testHead} onClick={test}>Look up</Button>
              {testResult && <Typography variant="body2">{testResult}</Typography>}
            </Stack>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
              <Typography variant="body2" color="text.secondary">Show every</Typography>
              <TextField select size="small" value={step} onChange={(e) => setStep(Number(e.target.value))} sx={{ width: 100 }}>
                {[0.1, 1, 5, 10].map((v) => <MenuItem key={v} value={v}>{v} MW</MenuItem>)}
              </TextField>
            </Stack>
            {!grid ? <CircularProgress size={22} /> : (
              <TableContainer sx={{ maxHeight: 520 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>MW \ ft</TableCell>
                      {grid.heads.map((h) => <TableCell key={h} align="right">{h}</TableCell>)}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {grid.rows.map((r) => (
                      <TableRow key={r.loadMW} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{r.loadMW.toFixed(1)}</TableCell>
                        {r.values.map((v, i) => <TableCell key={i} align="right" sx={{ color: v == null ? 'text.disabled' : undefined }}>{v == null ? '–' : v.toFixed(4)}</TableCell>)}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
