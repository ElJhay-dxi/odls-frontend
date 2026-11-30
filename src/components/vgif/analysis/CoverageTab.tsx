import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Card, CardContent, Grid, LinearProgress, Stack, Tooltip, Typography } from '@mui/material';
import dayjs from 'dayjs';
import { vgifAnalysisApi, apiError, type VgifCoverage } from '../../../api/vgif/vgifApi';
import type { Period } from './shared';

const FULL = 288;
const colour = (n: number) => (n === 0 ? '#eef0f3' : n >= FULL ? '#2e7d32' : n >= FULL * 0.75 ? '#81c784' : n >= FULL * 0.25 ? '#ffb74d' : '#ef9a9a');

export default function CoverageTab({ pointIds, period }: { pointIds: string[]; period: Period }) {
  const [data, setData] = useState<VgifCoverage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pointIds.length === 0) { setData([]); return; }
    let live = true;
    setLoading(true); setError(null);
    vgifAnalysisApi.coverage(pointIds, period.from, period.to)
      .then((r) => { if (live) setData(r.data); })
      .catch((e) => { if (live) { setError(apiError(e, 'Could not load the coverage.')); setData([]); } })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointIds.join(','), period.from, period.to]);

  const months = useMemo(() => {
    const out: dayjs.Dayjs[] = [];
    let m = dayjs(period.from).startOf('month');
    const end = dayjs(period.to).endOf('month');
    while (m.isBefore(end)) { out.push(m); m = m.add(1, 'month'); }
    return out;
  }, [period.from, period.to]);

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Stack direction="row" spacing={2} sx={{ mb: 2, alignItems: 'center', flexWrap: 'wrap' }} useFlexGap>
        <Typography variant="caption" color="text.secondary">Each square is a day:</Typography>
        {[['All 288 readings', FULL], ['Most', FULL * 0.8], ['Some', FULL * 0.5], ['Few', 10], ['None', 0]].map(([l, n]) => (
          <Stack key={l as string} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: colour(n as number) }} />
            <Typography variant="caption">{l as string}</Typography>
          </Stack>
        ))}
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: '#2e7d32', outline: '2px solid #c62828' }} />
          <Typography variant="caption">Has abnormal states</Typography>
        </Stack>
      </Stack>

      {data.map((p) => {
        const byDay = new Map(p.days.map((d) => [d.date.slice(0, 10), d]));
        const inRange = dayjs(period.to).diff(dayjs(period.from), 'day') + 1;
        const complete = p.days.filter((d) => d.readings >= FULL).length;
        const total = p.days.reduce((a, d) => a + d.readings, 0);
        const abnormal = p.days.reduce((a, d) => a + d.abnormal, 0);
        return (
          <Card key={p.pointId} variant="outlined" sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>{p.code}</Typography>
              <Grid container spacing={1.5} sx={{ mb: 2 }}>
                {[
                  { l: 'Days with data', v: `${p.days.length} of ${inRange}` },
                  { l: 'Complete days', v: `${complete}` },
                  { l: 'Readings', v: `${total.toLocaleString()} of ${(inRange * FULL).toLocaleString()} (${Math.round((total / (inRange * FULL)) * 100)}%)` },
                  { l: 'With abnormal states', v: abnormal.toLocaleString() },
                ].map((s) => (
                  <Grid key={s.l} size={{ xs: 6, md: 3 }}>
                    <Typography variant="caption" color="text.secondary">{s.l}</Typography>
                    <Typography variant="body1" sx={{ fontWeight: 600 }}>{s.v}</Typography>
                  </Grid>
                ))}
              </Grid>
              <Box sx={{ overflowX: 'auto' }}>
                {months.map((m) => (
                  <Stack key={m.format('YYYY-MM')} direction="row" spacing={0.4} sx={{ alignItems: 'center', mb: 0.4 }}>
                    <Typography variant="caption" sx={{ width: 64, flexShrink: 0 }}>{m.format('MMM YYYY')}</Typography>
                    {Array.from({ length: m.daysInMonth() }, (_, i) => {
                      const day = m.date(i + 1); const key = day.format('YYYY-MM-DD');
                      const out = day.isBefore(dayjs(period.from), 'day') || day.isAfter(dayjs(period.to), 'day');
                      const d = byDay.get(key);
                      const n = d?.readings ?? 0;
                      return (
                        <Tooltip key={key} title={out ? '' : `${day.format('ddd DD MMM YYYY')}: ${n} of ${FULL} readings${d?.abnormal ? `, ${d.abnormal} with abnormal states` : ''}`}>
                          <Box sx={{
                            width: 14, height: 14, borderRadius: 0.5, flexShrink: 0,
                            bgcolor: out ? 'transparent' : colour(n),
                            outline: d?.abnormal ? '2px solid #c62828' : 'none', outlineOffset: -2,
                          }} />
                        </Tooltip>
                      );
                    })}
                  </Stack>
                ))}
              </Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
}
