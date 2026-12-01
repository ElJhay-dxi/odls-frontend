import type { ComponentType, ReactNode } from 'react';
import {
  AdminPanelSettings, Bolt, Checklist, GasMeter, HealthAndSafety, History, LocalFireDepartment, PrecisionManufacturing, PushPin, Science, Water, Public,
} from '@mui/icons-material';
import type { DashboardLayout } from '../../api/dashboardApi';
import { AdminCard, EntriesCard, LabCard, PinnedCard, VgifCard } from './OtherCards';
import { ChecklistCard, FleetCard, GenerationCard, HydroCard, SafetyCard, ThermalCard, UnitsCard } from './OperationsCards';

export interface DashboardCardProps {
  editing?: boolean;
  onRemove?: () => void;
  settings?: Record<string, unknown>;
  onSettings?: (s: Record<string, unknown>) => void;
}

/** What the signed-in user has, for deciding which cards they may see. */
export interface CardContext {
  has: (code: string) => boolean;
  isAdmin: boolean;
  isPlantUser: boolean;
  classifications: string[];
}

export interface CardDef {
  id: string;
  title: string;
  description: string;
  w: number; h: number; minW: number; minH: number;
  /** Who may see the card. The server checks the same permissions and the user's plants. */
  visible: (c: CardContext) => boolean;
  needs: string;
  color: string;
  icon: ReactNode;
  component: ComponentType<DashboardCardProps>;
}

const any = (c: CardContext, ...codes: string[]) => codes.some(c.has);
const hasType = (c: CardContext, t: string) => c.isAdmin || !c.isPlantUser || c.classifications.includes(t);

export const CARDS: CardDef[] = [
  {
    id: 'checklist', color: '#2e7d32', icon: <Checklist />, title: "Today's logging", description: "What's been recorded today for your plants and what's still due.",
    w: 6, h: 9, minW: 3, minH: 5, component: ChecklistCard, needs: 'Any hourly, daily or station log view permission',
    visible: (c) => any(c, 'hourly.hydro_units.view', 'hourly.thermal_units.view', 'daily.energy_hydro.view', 'daily.energy_thermal.view',
      'daily.fuel_readings.view', 'daily.plant_availability.view', 'station_logs.hydro.view', 'station_logs.thermal.view', 'station_logs.shift_logs.view'),
  },
  {
    id: 'generation', color: '#1565c0', icon: <Bolt />, title: 'Generation', description: "Yesterday's and month-to-date MWh per plant, with a 14-day trend.",
    w: 6, h: 9, minW: 3, minH: 5, component: GenerationCard, needs: 'View energy readings',
    visible: (c) => any(c, 'daily.energy_hydro.view', 'daily.energy_thermal.view'),
  },
  {
    id: 'fleet', color: '#283593', icon: <Public />, title: 'Fleet overview', description: 'All your plants side by side: generation, availability and logging status.',
    w: 12, h: 9, minW: 6, minH: 5, component: FleetCard, needs: 'View Fleet Overview Card',
    visible: (c) => any(c, 'dashboard.fleet.view'),
  },
  {
    id: 'units', color: '#00838f', icon: <PrecisionManufacturing />, title: 'Unit status and trips', description: 'Which units are in service or on outage, and trips in the last 7 days.',
    w: 6, h: 9, minW: 3, minH: 5, component: UnitsCard, needs: 'View plant availability or trips',
    visible: (c) => any(c, 'daily.plant_availability.view', 'daily.plant_trips.view'),
  },
  {
    id: 'safety', color: '#c62828', icon: <HealthAndSafety />, title: 'Open safety documents', description: 'Permits and certificates in effect, and those still waiting for a work order.',
    w: 6, h: 9, minW: 3, minH: 5, component: SafetyCard, needs: 'View station logs',
    visible: (c) => any(c, 'station_logs.hydro.view', 'station_logs.thermal.view'),
  },
  {
    id: 'vgif', color: '#e65100', icon: <GasMeter />, title: 'VGIF master readings', description: 'AG15 and AG12 status across the metering points, and gas this month.',
    w: 6, h: 8, minW: 3, minH: 5, component: VgifCard, needs: 'View AG15 or AG12 readings',
    visible: (c) => any(c, 'vgif.ag15.view', 'vgif.ag12.view'),
  },
  {
    id: 'hydro', color: '#0277bd', icon: <Water />, title: 'Hydrology', description: 'Head water level, net head and discharge for your hydro plants.',
    w: 6, h: 8, minW: 3, minH: 5, component: HydroCard, needs: 'View hydrology, and a hydro plant',
    visible: (c) => any(c, 'daily.hydrology.view') && hasType(c, 'hydro'),
  },
  {
    id: 'thermal', color: '#d84315', icon: <LocalFireDepartment />, title: 'Thermal fuel', description: 'Gas, DFO and LCO use and heat rate for your thermal plants.',
    w: 6, h: 8, minW: 3, minH: 5, component: ThermalCard, needs: 'View fuel readings, and a thermal plant',
    visible: (c) => any(c, 'daily.fuel_readings.view') && hasType(c, 'thermal'),
  },
  {
    id: 'lab', color: '#6a1b9a', icon: <Science />, title: 'Lab results to look at', description: 'Recent lab results outside their limits or on warning.',
    w: 6, h: 8, minW: 3, minH: 5, component: LabCard, needs: 'View lab analysis',
    visible: (c) => any(c, 'lab.analysis.view'),
  },
  {
    id: 'entries', color: '#455a64', icon: <History />, title: 'My recent entries', description: 'What you recorded or changed recently, with links back to it.',
    w: 6, h: 9, minW: 3, minH: 4, component: EntriesCard, needs: 'Everyone', visible: () => true,
  },
  {
    id: 'pinned', color: '#f9a825', icon: <PushPin />, title: 'Pinned pages', description: 'Shortcuts to the pages you use most.',
    w: 6, h: 5, minW: 2, minH: 3, component: PinnedCard, needs: 'Everyone', visible: () => true,
  },
  {
    id: 'admin', color: '#37474f', icon: <AdminPanelSettings />, title: 'Administration', description: 'Pending access requests, new users and master data changes.',
    w: 12, h: 9, minW: 6, minH: 5, component: AdminCard, needs: 'View Administration Card',
    visible: (c) => any(c, 'dashboard.admin.view'),
  },
];

export const cardDef = (id: string) => CARDS.find((c) => c.id === id);

/** Puts a new card at the bottom of the grid. */
export const appendCard = (layout: DashboardLayout, id: string): DashboardLayout => {
  const d = cardDef(id)!;
  const bottom = layout.cards.reduce((m, c) => Math.max(m, c.y + c.h), 0);
  return { ...layout, cards: [...layout.cards, { id, x: 0, y: bottom, w: d.w, h: d.h }] };
};
