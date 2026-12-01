import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMsal } from '@azure/msal-react';
import {
  Alert, Box, Button, Drawer, IconButton, LinearProgress, List, ListItemButton, ListItemText, Paper, Snackbar, Stack, Typography,
} from '@mui/material';
import { Add, Close, DashboardCustomize, NightsStay, RestartAlt, ViewQuilt, WbSunny, WbTwilight } from '@mui/icons-material';
import DashboardGrid from '../../components/dashboard/DashboardGrid';
import { CARDS, appendCard, cardDef, type CardContext } from '../../components/dashboard/catalogue';
import { useUser } from '../../context/UserContext';
import { dashboardLayoutApi, parseLayout, type DashboardLayout, type MyDashboardLayout } from '../../api/dashboardApi';

export default function DashboardPage() {
  const nav = useNavigate();
  const { accounts } = useMsal();
  const { hasPermission, isAdmin, isPlantUser, userPlantClassifications, userPlantCodes } = useUser();
  const [mine, setMine] = useState<MyDashboardLayout | null>(null);
  const [layout, setLayout] = useState<DashboardLayout>({ version: 1, cards: [] });
  const [saved, setSaved] = useState<DashboardLayout>({ version: 1, cards: [] });
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const ctx: CardContext = useMemo(() => ({ has: hasPermission, isAdmin, isPlantUser, classifications: userPlantClassifications }),
    [hasPermission, isAdmin, isPlantUser, userPlantClassifications]);
  const allowed = (id: string) => !!cardDef(id)?.visible(ctx);

  const load = () => dashboardLayoutApi.mine().then((r) => {
    setMine(r.data);
    const l = parseLayout(r.data.layoutJson);
    setLayout(l); setSaved(l);
  }).catch(() => setError('Could not load your dashboard.'));
  useEffect(() => { load(); }, []);

  // Only the cards this person may see; cards they can't see stay in the saved layout untouched.
  const visible: DashboardLayout = { ...layout, cards: layout.cards.filter((c) => allowed(c.id)) };
  const hidden = saved.cards.filter((c) => !allowed(c.id));

  const persist = async (next: DashboardLayout, message?: string) => {
    try {
      await dashboardLayoutApi.saveMine({ ...next, cards: [...next.cards.filter((c) => allowed(c.id)), ...hidden.filter((h) => !next.cards.some((c) => c.id === h.id))] });
      setSaved(next); setMine((m) => (m ? { ...m, source: 'user' } : m));
      if (message) setToast(message);
    } catch { setError('Could not save your dashboard.'); }
  };

  const onSettings = (id: string, settings: Record<string, unknown>) => {
    const next = { ...layout, cards: layout.cards.map((c) => (c.id === id ? { ...c, settings } : c)) };
    setLayout(next);
    if (!editing) persist(next);
  };

  const reset = async () => {
    try { await dashboardLayoutApi.resetMine(); setEditing(false); await load(); setToast('Dashboard reset.'); }
    catch { setError('Could not reset your dashboard.'); }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const TimeIcon = hour < 12 ? WbSunny : hour < 17 ? WbTwilight : NightsStay;
  const timeColor = hour < 12 ? '#f9a825' : hour < 17 ? '#ef6c00' : '#3949ab';
  const plantsText = !isPlantUser || isAdmin ? 'All plants' : userPlantCodes.length ? userPlantCodes.join(' · ') : 'No plants assigned';
  const todayLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const sourceText = mine?.source === 'user' ? 'Your own layout'
    : mine?.source === 'role' ? `The ${mine.roleName} layout` : 'The standard layout';
  const addable = CARDS.filter((d) => d.visible(ctx) && !layout.cards.some((c) => c.id === d.id));

  return (
    <Box>
      <Paper variant="outlined" sx={{
        mb: 2, p: { xs: 2, md: 2.5 }, borderRadius: 3, borderColor: '#E3E8F0',
        background: 'linear-gradient(115deg, #E8F1FC 0%, #F1EEFB 50%, #FFF3E3 100%)',
        display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, gap: 2,
      }}>
        <Box sx={{ width: 52, height: 52, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: '#fff', boxShadow: '0 2px 8px rgba(16,24,40,0.08)', flexShrink: 0 }}>
          <TimeIcon sx={{ color: timeColor, fontSize: 28 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" sx={{ fontWeight: 800, color: '#1B3A5C', lineHeight: 1.2 }}>
            {greeting}, {accounts[0]?.name?.split(' ')[0] ?? 'there'}
          </Typography>
          <Typography variant="body2" sx={{ color: '#4A5B70', mt: 0.25 }}>{todayLabel}</Typography>
          <Typography variant="caption" sx={{ color: '#6B7A8F' }}>{plantsText}{mine ? ` · ${sourceText}` : ''}</Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }} useFlexGap>
          {!editing && mine?.canManage && <Button size="small" startIcon={<ViewQuilt />} onClick={() => nav('/admin/dashboard-layouts')}>Role layouts</Button>}
          {!editing && <Button size="small" variant="contained" disableElevation startIcon={<DashboardCustomize />} onClick={() => setEditing(true)}>Customise</Button>}
          {editing && (
            <>
              <Button size="small" startIcon={<Add />} onClick={() => setAdding(true)}>Add cards</Button>
              {mine?.source === 'user' && <Button size="small" startIcon={<RestartAlt />} onClick={reset}>Reset</Button>}
              <Button size="small" onClick={() => { setLayout(saved); setEditing(false); }}>Cancel</Button>
              <Button size="small" variant="contained" disableElevation onClick={async () => { await persist(layout, 'Dashboard saved.'); setEditing(false); }}>Save</Button>
            </>
          )}
        </Stack>
      </Paper>
      {!mine && !error && <LinearProgress sx={{ mb: 2 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {editing && (
        <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
          Drag cards by their title, resize from the bottom-right corner, and remove with ×. {sourceText} is what you started from; saving makes it your own.
        </Alert>
      )}
      {mine && visible.cards.length === 0 && !editing && (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography color="text.secondary" sx={{ mb: 2 }}>Your dashboard is empty.</Typography>
          <Button variant="outlined" startIcon={<Add />} onClick={() => { setEditing(true); setAdding(true); }}>Add cards</Button>
        </Box>
      )}

      <Box sx={{ bgcolor: '#F4F6FA', borderRadius: 3, p: { xs: 1, md: 1.5 }, border: editing ? '1px dashed #B8C4D6' : '1px solid #EEF1F6' }}>
        <DashboardGrid layout={visible} editing={editing} onSettings={onSettings}
          onChange={(next) => setLayout({ ...next, cards: [...next.cards, ...layout.cards.filter((c) => !allowed(c.id))] })} />
      </Box>

      <Drawer anchor="right" open={adding} onClose={() => setAdding(false)}>
        <Box sx={{ width: 340, p: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>Add cards</Typography>
            <IconButton size="small" onClick={() => setAdding(false)}><Close fontSize="small" /></IconButton>
          </Stack>
          {addable.length === 0 && <Typography variant="body2" color="text.secondary">Every card available to you is already on your dashboard.</Typography>}
          <List dense>
            {addable.map((d) => (
              <ListItemButton key={d.id} onClick={() => setLayout((l) => appendCard(l, d.id))} sx={{ borderRadius: 1, mb: 0.5, border: 1, borderColor: 'divider' }}>
                <ListItemText primary={d.title} secondary={d.description} slotProps={{ primary: { sx: { fontWeight: 600 } } }} />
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
