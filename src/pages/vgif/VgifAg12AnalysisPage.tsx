import { useEffect, useState } from 'react';
import {
  Box, Checkbox, FormControl, InputLabel, ListItemText, MenuItem, OutlinedInput, Paper, Select, Stack, Tab, Tabs, Typography,
} from '@mui/material';
import PageHeader from '../../components/shared/PageHeader';
import { usePermission } from '../../hooks/usePermission';
import { vgifApi, type VgifPoint } from '../../api/vgif/vgifApi';
import { PeriodPicker, loadPeriod, type Period } from '../../components/vgif/analysis/shared';
import TrendsTab from '../../components/vgif/analysis/TrendsTab';
import SpecTab from '../../components/vgif/analysis/SpecTab';
import ReportTab from '../../components/vgif/analysis/ReportTab';
import ExploreTab from '../../components/vgif/analysis/ExploreTab';
import CoverageTab from '../../components/vgif/analysis/CoverageTab';

const TAB_KEY = 'odls.vgif.analysis.tab';
const POINTS_KEY = 'odls.vgif.analysis.points';

export default function VgifAg12AnalysisPage() {
  const canExport = usePermission('vgif.analysis.export');
  const [points, setPoints] = useState<VgifPoint[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [period, setPeriod] = useState<Period>(loadPeriod);
  const [tab, setTab] = useState(() => { try { return Number(localStorage.getItem(TAB_KEY) ?? 0); } catch { return 0; } });

  useEffect(() => {
    vgifApi.getPoints().then((r) => {
      const ag12 = r.data.filter((p) => p.hasAg12);
      setPoints(ag12);
      let saved: string[] = [];
      try { saved = JSON.parse(localStorage.getItem(POINTS_KEY) ?? '[]') as string[]; } catch { /* storage unavailable */ }
      const keep = saved.filter((id) => ag12.some((p) => p.id === id));
      setSelected(keep.length ? keep : ag12.filter((p) => p.code === 'TTPC').map((p) => p.id).concat(ag12.length && !ag12.some((p) => p.code === 'TTPC') ? [ag12[0].id] : []));
    }).catch(() => setPoints([]));
  }, []);

  const choose = (ids: string[]) => { setSelected(ids); try { localStorage.setItem(POINTS_KEY, JSON.stringify(ids)); } catch { /* storage unavailable */ } };
  const pickTab = (t: number) => { setTab(t); try { localStorage.setItem(TAB_KEY, String(t)); } catch { /* storage unavailable */ } };

  return (
    <Box>
      <PageHeader title="AG12 Analysis" subtitle="Gas quality and composition from the 5-minute chromatograph readings, for any period"
        breadcrumbs={[{ label: 'Daily Readings' }, { label: 'VGIF Master Readings' }, { label: 'AG12 Analysis' }]} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} sx={{ alignItems: { lg: 'center' } }}>
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel>Metering points</InputLabel>
            <Select multiple value={selected} input={<OutlinedInput label="Metering points" />}
              onChange={(e) => choose(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
              renderValue={(ids) => points.filter((p) => ids.includes(p.id)).map((p) => p.code).join(', ')}>
              {points.map((p) => (
                <MenuItem key={p.id} value={p.id}><Checkbox size="small" checked={selected.includes(p.id)} /><ListItemText primary={`${p.code} · ${p.name}`} /></MenuItem>
              ))}
            </Select>
          </FormControl>
          <PeriodPicker value={period} onChange={setPeriod} />
          <Box sx={{ flex: 1 }} />
          <Typography variant="body2" color="text.secondary">{period.label}</Typography>
        </Stack>
      </Paper>

      <Tabs value={tab} onChange={(_, t) => pickTab(t)} sx={{ mb: 2 }} variant="scrollable">
        <Tab label="Trends" />
        <Tab label="Against specification" />
        <Tab label="Composition report" />
        <Tab label="Explore" />
        <Tab label="Data coverage" />
      </Tabs>

      <Paper variant="outlined" sx={{ p: 2 }}>
        {selected.length === 0 ? (
          <Typography variant="body2" color="text.secondary">Choose at least one metering point.</Typography>
        ) : (
          <>
            {tab === 0 && <TrendsTab pointIds={selected} period={period} />}
            {tab === 1 && <SpecTab pointIds={selected} period={period} />}
            {tab === 2 && <ReportTab points={points} pointIds={selected} period={period} canExport={canExport} />}
            {tab === 3 && <ExploreTab points={points} pointIds={selected} period={period} />}
            {tab === 4 && <CoverageTab pointIds={selected} period={period} />}
          </>
        )}
      </Paper>
    </Box>
  );
}
