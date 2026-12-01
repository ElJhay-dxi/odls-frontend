import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, Drawer, IconButton, List, ListItemButton, ListItemText, Paper, Snackbar, Stack, Typography,
} from '@mui/material';
import { Add, Close, ContentCopy, RestartAlt } from '@mui/icons-material';
import dayjs from 'dayjs';
import PageHeader from '../../components/shared/PageHeader';
import DashboardGrid from '../../components/dashboard/DashboardGrid';
import { CARDS, appendCard } from '../../components/dashboard/catalogue';
import { dashboardLayoutApi, parseLayout, type DashboardLayout, type ManagedLayouts } from '../../api/dashboardApi';

type Target = { kind: 'default' } | { kind: 'role'; roleId: string };

/** Admins set the standard dashboard and, optionally, a different one for each role. People can still change their own. */
export default function DashboardLayoutsPage() {
  const [data, setData] = useState<ManagedLayouts | null>(null);
  const [target, setTarget] = useState<Target>({ kind: 'default' });
  const [layout, setLayout] = useState<DashboardLayout>({ version: 1, cards: [] });
  const [dirty, setDirty] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = () => dashboardLayoutApi.all().then((r) => setData(r.data))
    .catch((e) => setError((e as { response?: { status?: number } })?.response?.status === 403 ? "You can't manage dashboard layouts." : 'Could not load the layouts.'));
  useEffect(() => { load(); }, []);

  const role = target.kind === 'role' ? data?.roles.find((r) => r.roleId === target.roleId) : undefined;
  useEffect(() => {
    if (!data) return;
    const json = target.kind === 'default' ? data.default.layoutJson : role?.layoutJson ?? data.default.layoutJson;
    setLayout(parseLayout(json)); setDirty(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, target.kind, target.kind === 'role' ? target.roleId : '']);

  const save = async () => {
    try {
      if (target.kind === 'default') await dashboardLayoutApi.saveDefault(layout);
      else await dashboardLayoutApi.saveRole(target.roleId, layout);
      setToast('Layout saved.'); await load();
    } catch { setError('Could not save the layout.'); }
  };
  const revert = async () => {
    if (target.kind !== 'role') return;
    try { await dashboardLayoutApi.resetRole(target.roleId); setToast('This role now uses the standard layout.'); await load(); }
    catch { setError('Could not reset the role layout.'); }
  };
  const pick = (t: Target) => {
    if (dirty && !window.confirm('Leave without saving the changes to this layout?')) return;
    setTarget(t);
  };
  const addable = CARDS.filter((d) => !layout.cards.some((c) => c.id === d.id));
  const meta = target.kind === 'default' ? data?.default : role;

  return (
    <Box>
      <PageHeader title="Dashboard layouts" subtitle="The standard dashboard, and a different one for any role. People only see the cards their permissions allow, and can still arrange their own."
        breadcrumbs={[{ label: 'Admin' }, { label: 'Dashboard layouts' }]} />
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {data && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px 1fr' }, gap: 2 }}>
          <Paper variant="outlined" sx={{ p: 1, alignSelf: 'start' }}>
            <List dense disablePadding>
              <ListItemButton selected={target.kind === 'default'} onClick={() => pick({ kind: 'default' })} sx={{ borderRadius: 1 }}>
                <ListItemText primary="Standard layout" secondary="Everyone without a role layout" slotProps={{ primary: { sx: { fontWeight: 600 } } }} />
              </ListItemButton>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 2, pt: 1.5, pb: 0.5 }}>Roles</Typography>
              {data.roles.map((r) => (
                <ListItemButton key={r.roleId} selected={target.kind === 'role' && target.roleId === r.roleId} onClick={() => pick({ kind: 'role', roleId: r.roleId })} sx={{ borderRadius: 1 }}>
                  <ListItemText primary={r.roleName} secondary={`${r.users} user(s) · ${r.customised ? 'Own layout' : 'Uses standard'}`} />
                </ListItemButton>
              ))}
            </List>
          </Paper>
          <Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1.5, alignItems: { sm: 'center' } }}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {target.kind === 'default' ? 'Standard layout' : role?.roleName}
                  {target.kind === 'role' && !role?.customised && <Chip size="small" label="Copy of standard" sx={{ ml: 1 }} />}
                </Typography>
                {meta?.modifiedOn && <Typography variant="caption" color="text.secondary">Last changed {dayjs(meta.modifiedOn).format('DD MMM YYYY HH:mm')} by {meta.modifiedByName}</Typography>}
              </Box>
              <Button size="small" startIcon={<Add />} onClick={() => setAdding(true)}>Add cards</Button>
              {target.kind === 'role' && role?.customised && <Button size="small" startIcon={<RestartAlt />} onClick={revert}>Use standard</Button>}
              {target.kind === 'role' && <Button size="small" startIcon={<ContentCopy />} onClick={() => { setLayout(parseLayout(data.default.layoutJson)); setDirty(true); }}>Copy standard</Button>}
              <Button size="small" variant="contained" disabled={!dirty} onClick={save}>Save</Button>
            </Stack>
            <Box sx={{ bgcolor: '#F4F6FA', borderRadius: 3, p: 1.5, border: '1px dashed #B8C4D6', minHeight: 200 }}>
              <DashboardGrid layout={layout} editing preview onChange={(l) => { setLayout(l); setDirty(true); }} />
            </Box>
            {layout.cards.length === 0 && <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>No cards. Use Add cards.</Typography>}
          </Box>
        </Box>
      )}
      <Drawer anchor="right" open={adding} onClose={() => setAdding(false)}>
        <Box sx={{ width: 340, p: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>Add cards</Typography>
            <IconButton size="small" onClick={() => setAdding(false)}><Close fontSize="small" /></IconButton>
          </Stack>
          {addable.length === 0 && <Typography variant="body2" color="text.secondary">Every card is already in this layout.</Typography>}
          <List dense>
            {addable.map((d) => (
              <ListItemButton key={d.id} onClick={() => { setLayout((l) => appendCard(l, d.id)); setDirty(true); }} sx={{ borderRadius: 1, mb: 0.5, border: 1, borderColor: 'divider' }}>
                <ListItemText primary={d.title} secondary={`${d.description} Shown to: ${d.needs}.`} slotProps={{ primary: { sx: { fontWeight: 600 } } }} />
                <Add fontSize="small" color="action" />
              </ListItemButton>
            ))}
          </List>
        </Box>
      </Drawer>
      <Snackbar open={!!toast} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
