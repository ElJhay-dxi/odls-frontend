import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Alert, Box, CircularProgress, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { DragIndicator, Close, Refresh } from '@mui/icons-material';
import { dashboardCardApi } from '../../api/dashboardApi';

/** Accent colour and icon of the card being drawn (set by the grid from the card catalogue). */
export const CardThemeContext = createContext<{ color: string; icon?: ReactNode }>({ color: '#1565c0' });
export const useCardColor = () => useContext(CardThemeContext).color;

/** Loads one card's data from /api/dashboard/cards/{card}. */
export function useCardData<T>(card: string, params?: Record<string, unknown>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(params ?? {});
  const load = useCallback(() => {
    if (!enabled) return;
    setLoading(true); setError(null);
    dashboardCardApi.get<T>(card, params)
      .then((r) => setData(r.data))
      .catch((e) => {
        const status = (e as { response?: { status?: number } })?.response?.status;
        setError(status === 403 ? 'You no longer have access to this card.' : 'Could not load this card.');
      })
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, key, enabled]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load };
}

export interface CardShellProps {
  title: string;
  subtitle?: string;
  editing?: boolean;
  onRemove?: () => void;
  onReload?: () => void;
  loading?: boolean;
  error?: string | null;
  action?: ReactNode;
  children?: ReactNode;
}

/** Flat card frame used by every dashboard card. In edit mode the header becomes the drag handle. */
export function CardShell({ title, subtitle, editing, onRemove, onReload, loading, error, action, children }: CardShellProps) {
  const { color, icon } = useContext(CardThemeContext);
  return (
    <Paper variant="outlined" sx={{
      height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 3, bgcolor: '#fff',
      borderColor: alpha(color, 0.18), borderTop: `3px solid ${color}`,
      boxShadow: '0 1px 2px rgba(16, 24, 40, 0.04)', transition: 'box-shadow .2s ease, transform .2s ease',
      '&:hover': editing ? undefined : { boxShadow: `0 6px 18px ${alpha(color, 0.12)}` },
    }}>
      <Stack direction="row" className={editing ? 'card-drag' : undefined}
        sx={{ alignItems: 'center', px: 1.5, pt: 1.25, pb: 1, minHeight: 50, cursor: editing ? 'move' : 'default', gap: 1.25 }}>
        {editing && <DragIndicator fontSize="small" sx={{ color: 'text.disabled' }} />}
        {icon && (
          <Box sx={{ width: 32, height: 32, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: alpha(color, 0.12), color, flexShrink: 0, '& svg': { fontSize: 18 } }}>
            {icon}
          </Box>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, lineHeight: 1.3 }}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', lineHeight: 1.2 }}>{subtitle}</Typography>}
        </Box>
        {!editing && action}
        {!editing && onReload && (
          <Tooltip title="Refresh"><span><IconButton size="small" onClick={onReload} disabled={loading} sx={{ color: alpha(color, 0.8) }}>
            {loading ? <CircularProgress size={16} sx={{ color }} /> : <Refresh fontSize="small" />}
          </IconButton></span></Tooltip>
        )}
        {editing && onRemove && (
          <Tooltip title="Remove from dashboard"><IconButton size="small" onMouseDown={(e) => e.stopPropagation()} onClick={onRemove}><Close fontSize="small" /></IconButton></Tooltip>
        )}
      </Stack>
      <Box sx={{ flex: 1, overflow: 'auto', px: 1.5, pb: 1.5, pt: 0.5, pointerEvents: editing ? 'none' : 'auto', opacity: editing ? 0.85 : 1 }}>
        {error ? <Alert severity="warning" variant="outlined">{error}</Alert> : children}
      </Box>
    </Paper>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>{children}</Typography>;
}

/** A labelled number on a soft tinted tile. */
export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'good' | 'bad' | 'warn' }) {
  const accent = useCardColor();
  const c = tone === 'good' ? '#2e7d32' : tone === 'bad' ? '#c62828' : tone === 'warn' ? '#ed6c02' : accent;
  return (
    <Box sx={{ flex: 1, minWidth: 0, bgcolor: alpha(c, 0.07), borderRadius: 2, px: 1.25, py: 0.75 }}>
      <Typography variant="caption" sx={{ display: 'block', color: alpha(c, 0.9), fontWeight: 600 }} noWrap>{label}</Typography>
      <Typography variant="h6" sx={{ fontWeight: 700, color: tone ? c : 'text.primary', lineHeight: 1.25 }} noWrap>{value}</Typography>
      {hint && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>{hint}</Typography>}
    </Box>
  );
}

/** Small coloured dot for statuses. */
export const Dot = ({ color }: { color: string }) => (
  <Box component="span" sx={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', bgcolor: color, mr: 0.75, flexShrink: 0 }} />
);

export const num = (v: number | null | undefined, d = 0) =>
  v == null || Number.isNaN(v) ? '' : v.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: 0 });
