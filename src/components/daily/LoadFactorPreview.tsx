import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, CircularProgress, Collapse, FormControl, Grid, InputLabel, MenuItem, Select,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { performanceApi, type LoadFactorResult } from '../../api/daily/performanceApi';
import type { PowerPlant } from '../../types/masterData';

const f = (n: number | null | undefined, d = 2) => (n == null ? '–' : n.toLocaleString('en-GB', { maximumFractionDigits: d }));
const ddmm = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

/** Load factor over a day, a month or a quarter: energy ÷ (highest peak in the period × hours). */
export default function LoadFactorPreview({ plants, initialPlant }: { plants: PowerPlant[]; initialPlant?: string }) {
  const [plantCode, setPlantCode] = useState(initialPlant ?? '');
  const [period, setPeriod] = useState<'day' | 'month' | 'quarter'>('month');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [data, setData] = useState<LoadFactorResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDays, setShowDays] = useState(false);

  useEffect(() => { if (initialPlant && !plantCode) setPlantCode(initialPlant); }, [initialPlant, plantCode]);
  useEffect(() => {
    if (!plantCode || !date) { setData(null); return; }
    setLoading(true); setError(null);
    performanceApi.loadFactor({ plantCode, period, date })
      .then((r) => setData(r.data))
      .catch((e) => { setData(null); setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Could not work out the load factor.'); })
      .finally(() => setLoading(false));
  }, [plantCode, period, date]);

  return (
    <Card variant="outlined" sx={{ mt: 3 }}>
      <CardContent>
        <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Load factor preview</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
          Energy in the period ÷ (highest peak load in the period × hours). Energy comes from the energy readings; peaks from this page (or the hydro energy page).
        </Typography>
        <Grid container spacing={2} sx={{ alignItems: 'center', mb: 2 }}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Plant</InputLabel>
              <Select label="Plant" value={plantCode} onChange={(e) => setPlantCode(e.target.value)}>
                {plants.map((p) => <MenuItem key={p.id} value={p.plantCode}>{p.plantName} ({p.plantCode})</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <ToggleButtonGroup size="small" exclusive value={period} onChange={(_, v) => v && setPeriod(v)}>
              <ToggleButton value="day">Day</ToggleButton>
              <ToggleButton value="month">Month</ToggleButton>
              <ToggleButton value="quarter">Quarter</ToggleButton>
            </ToggleButtonGroup>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField label={period === 'day' ? 'Date' : 'Any date in the period'} type="date" size="small" fullWidth value={date}
              onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          </Grid>
        </Grid>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {loading && <CircularProgress size={22} />}
        {data && !loading && (
          <>
            {data.notes.map((n) => <Alert key={n} severity="info" sx={{ mb: 1 }}>{n}</Alert>)}
            <Grid container spacing={2} sx={{ mb: 1 }}>
              {[
                ['Load factor', data.loadFactorPct != null ? `${f(data.loadFactorPct)}%` : '–'],
                ['Energy', `${f(data.energyMWh, 1)} MWh`],
                ['Highest peak', data.peakMW != null ? `${f(data.peakMW, 1)} MW` : '–'],
                ['Peak on', data.peakDate ? `${ddmm(data.peakDate)}${data.peakTime ? ` ${data.peakTime}` : ''}` : '–'],
                ['Hours', f(data.hours, 0)],
              ].map(([k, v]) => (
                <Grid key={k} size={{ xs: 6, sm: 2.4 }}>
                  <Typography variant="caption" color="text.secondary">{k}</Typography>
                  <Typography variant={k === 'Load factor' ? 'h5' : 'body1'} sx={{ fontWeight: 700 }}>{v}</Typography>
                </Grid>
              ))}
            </Grid>
            <Typography variant="caption" color="text.secondary">{ddmm(data.from)} to {ddmm(data.to)}</Typography>
            {data.days.length > 1 && (
              <Box sx={{ mt: 1 }}>
                <Button size="small" onClick={() => setShowDays((v) => !v)}>{showDays ? 'Hide days' : 'Show each day'}</Button>
                <Collapse in={showDays}>
                  <TableContainer sx={{ maxHeight: 360 }}>
                    <Table size="small" stickyHeader>
                      <TableHead><TableRow><TableCell>Date</TableCell><TableCell align="right">Energy (MWh)</TableCell><TableCell align="right">Peak (MW)</TableCell><TableCell>Time</TableCell><TableCell align="right">Daily LF</TableCell></TableRow></TableHead>
                      <TableBody>
                        {data.days.map((d) => (
                          <TableRow key={d.date} hover>
                            <TableCell>{ddmm(d.date)}</TableCell>
                            <TableCell align="right">{f(d.energyMWh, 1)}</TableCell>
                            <TableCell align="right">{f(d.peakMW, 1)}</TableCell>
                            <TableCell>{d.peakTime ?? ''}</TableCell>
                            <TableCell align="right">{d.loadFactorPct != null ? `${f(d.loadFactorPct)}%` : '–'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Collapse>
              </Box>
            )}

          </>
        )}
      </CardContent>
    </Card>
  );
}
