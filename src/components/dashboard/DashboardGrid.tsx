import { useMemo, useState } from 'react';
import { Responsive, WidthProvider, type Layout } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { Typography } from '@mui/material';
import type { DashboardCardPlacement, DashboardLayout } from '../../api/dashboardApi';
import { CardShell, CardThemeContext } from './cardKit';
import { cardDef } from './catalogue';

const Grid = WidthProvider(Responsive);

interface Props {
  layout: DashboardLayout;
  editing: boolean;
  /** Admin layout editor: show what each card is instead of loading live data. */
  preview?: boolean;
  onChange: (next: DashboardLayout) => void;
  onSettings?: (cardId: string, settings: Record<string, unknown>) => void;
}

/** Drag-and-resize grid of dashboard cards (12 columns on wide screens, one column on phones). */
export default function DashboardGrid({ layout, editing, preview, onChange, onSettings }: Props) {
  const [breakpoint, setBreakpoint] = useState('lg');
  const cards = layout.cards.filter((c) => cardDef(c.id));
  const items: Layout[] = useMemo(() => cards.map((c) => {
    const d = cardDef(c.id)!;
    return { i: c.id, x: c.x, y: c.y, w: Math.max(c.w, d.minW), h: Math.max(c.h, d.minH), minW: d.minW, minH: d.minH };
  }), [cards]);
  const stacked: Layout[] = useMemo(() => {
    let y = 0;
    return [...items].sort((a, b) => a.y - b.y || a.x - b.x).map((it) => { const r = { ...it, x: 0, w: 1, y }; y += it.h; return r; });
  }, [items]);

  const changed = (current: Layout[]) => {
    if (!editing || breakpoint !== 'lg') return;   // only the wide layout is saved; phones stack the cards
    const byId = new Map(current.map((l) => [l.i, l]));
    const next: DashboardCardPlacement[] = cards.map((c) => {
      const l = byId.get(c.id);
      return l ? { ...c, x: l.x, y: l.y, w: l.w, h: l.h } : c;
    });
    if (next.some((n, i) => n.x !== cards[i].x || n.y !== cards[i].y || n.w !== cards[i].w || n.h !== cards[i].h)) onChange({ ...layout, cards: next });
  };

  return (
    <Grid
      className="odls-dashboard"
      layouts={{ lg: items, sm: stacked }}
      breakpoints={{ lg: 900, sm: 0 }}
      cols={{ lg: 12, sm: 1 }}
      rowHeight={40}
      margin={[12, 12]}
      containerPadding={[0, 0]}
      isDraggable={editing}
      isResizable={editing}
      draggableHandle=".card-drag"
      compactType="vertical"
      onBreakpointChange={(bp) => setBreakpoint(bp)}
      onLayoutChange={(current) => changed(current)}
    >
      {cards.map((c) => {
        const d = cardDef(c.id)!;
        const remove = () => onChange({ ...layout, cards: layout.cards.filter((x) => x.id !== c.id) });
        const Comp = d.component;
        return (
          <div key={c.id}>
            <CardThemeContext.Provider value={{ color: d.color, icon: d.icon }}>
            {preview ? (
              <CardShell title={d.title} editing={editing} onRemove={remove}>
                <Typography variant="body2" color="text.secondary">{d.description}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Shown to: {d.needs}</Typography>
              </CardShell>
            ) : (
              <Comp editing={editing} onRemove={remove} settings={c.settings}
                onSettings={(s) => onSettings?.(c.id, s)} />
            )}
            </CardThemeContext.Provider>
          </div>
        );
      })}
    </Grid>
  );
}
