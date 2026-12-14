import {
  Box, Drawer, List, ListItemButton, ListItemIcon,
  ListItemText, Collapse, Typography, Divider, Tooltip,
} from '@mui/material';
import {
  Dashboard, Factory, ElectricBolt, AccountTree,
  ExpandLess, ExpandMore, Tune, WaterDrop,
  Science, Assignment, BarChart, Settings, LocationOn,
  AdminPanelSettings, Security, People, OilBarrel,
  Biotech, ContentPaste, Water, FilterAlt, Assessment,
  Cable, Park, LocalFireDepartment, TableChart, Schedule, CalendarMonth, GasMeter,
} from '@mui/icons-material';
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useUser } from '../../context/UserContext';
import { bopTerm } from '../../utils/terminology';
import { SYSTEM_GENERATION_PLANT } from '../../constants/plants';

export const DRAWER_WIDTH = 260;

interface NavItem {
  label: string;
  icon: React.ReactNode;
  path?: string;
  permission?: string;
  /** Only for people assigned to one of these plants (admins and unrestricted users always see it). */
  plants?: string[];
  children?: NavItem[];
}

const getNavItems = (bopLabel: string): NavItem[] => [
  {
    label: 'Dashboard',
    icon: <Dashboard />,
    path: '/',
  },
  {
    label: 'Master Data',
    icon: <Settings />,
    permission: 'master.view',
    children: [
      { label: 'Plant Classifications', icon: <Tune />, path: '/master/plant-classifications', permission: 'master.view' },
      { label: 'Generation Types', icon: <ElectricBolt />, path: '/master/generation-types', permission: 'master.view' },
      { label: 'Plant Locations', icon: <LocationOn />, path: '/master/plant-locations', permission: 'master.view' },
      { label: 'Power Plants', icon: <Factory />, path: '/master/power-plants', permission: 'master.view' },
      { label: 'Plant Units', icon: <AccountTree />, path: '/master/plant-units', permission: 'master.view' },
      { label: 'Unit Systems', icon: <AccountTree />, path: '/master/unit-systems', permission: 'master.view' },
      { label: 'Unit Sub-Systems', icon: <AccountTree />, path: '/master/unit-subsystems', permission: 'master.view' },
      { label: 'Unit Equipment', icon: <Tune />, path: '/master/unit-equipment', permission: 'master.view' },
      { label: bopLabel, icon: <AccountTree />, path: '/master/bop', permission: 'master.view' },
      { label: `${bopLabel} System`, icon: <AccountTree />, path: '/master/bop-systems', permission: 'master.view' },
      { label: `${bopLabel} Sub System`, icon: <AccountTree />, path: '/master/bop-subsystems', permission: 'master.view' },
      { label: `${bopLabel} Equipment`, icon: <Tune />, path: '/master/bop-equipment', permission: 'master.view' },
      { label: 'Bearing Metals', icon: <Settings />, path: '/master/bearing-metals', permission: 'master.view' },
      { label: 'Bearing Drains', icon: <Settings />, path: '/master/bearing-drains', permission: 'master.view' },
      { label: 'Plant Buses', icon: <Settings />, path: '/master/plant-buses', permission: 'master.view' },
      { label: 'Plant Lines', icon: <Cable />, path: '/master/plant-lines', permission: 'master.view' },
      { label: 'Safety Document Types', icon: <Assignment />, path: '/master/safety-document-types', permission: 'master.view' },
    ],
  },
  {
    label: 'Hourly Readings',
    icon: <ElectricBolt />,
    children: [
      { label: 'Unit Readings (Hydro)', icon: <WaterDrop />, path: '/hourly/hydro-units', permission: 'hourly.hydro_units.view' },
      { label: 'Unit Readings (Thermal)', icon: <ElectricBolt />, path: '/hourly/thermal-units', permission: 'hourly.thermal_units.view' },
      { label: 'System Generation', icon: <BarChart />, path: '/hourly/system-conditions', permission: 'hourly.system_conditions.view', plants: [SYSTEM_GENERATION_PLANT] },
      { label: 'Exchange Generation', icon: <ElectricBolt />, path: '/hourly/exchange-generation', permission: 'hourly.exchange_generation.view' },
      { label: 'Bus Voltages', icon: <ElectricBolt />, path: '/hourly/bus-voltages', permission: 'hourly.bus_voltages.view' },
      { label: 'Line Voltages', icon: <ElectricBolt />, path: '/hourly/line-voltages', permission: 'hourly.line_voltages.view' },
      { label: 'Peak Period Readings', icon: <BarChart />, path: '/hourly/peak-period', permission: 'hourly.peak_period.view' },
      { label: 'Hourly Extra Fields', icon: <Tune />, path: '/hourly/extra-fields', permission: 'hourly.extra_fields.view' },
    ],
  },
  {
    label: 'Daily Readings',
    icon: <Assignment />,
    children: [
      { label: 'Energy Readings (Hydro)', icon: <WaterDrop />, path: '/daily/energy-generation-hydro', permission: 'daily.energy_hydro.view' },
      { label: 'Energy Readings (Thermal)', icon: <ElectricBolt />, path: '/daily/energy-generation-thermal', permission: 'daily.energy_thermal.view' },
      { label: 'Station Energy Consumption', icon: <Tune />, path: '/daily/station-energy-consumption', permission: 'daily.station_energy.view' },
      { label: 'Fuel Readings', icon: <OilBarrel />, path: '/daily/fuel-readings', permission: 'daily.fuel_readings.view' },
      { label: 'Daily SCC', icon: <Tune />, path: '/daily/scc-readings', permission: 'daily.scc.view', plants: [SYSTEM_GENERATION_PLANT] },
      { label: 'Plant Availability', icon: <BarChart />, path: '/daily/unit-availability', permission: 'daily.plant_availability.view' },
      { label: 'Plant Trips', icon: <Assignment />, path: '/daily/unit-trips', permission: 'daily.plant_trips.view' },
      { label: 'Reliability Metrics', icon: <BarChart />, path: '/daily/plant-reliability', permission: 'daily.plant_reliability.view' },
      { label: 'Plant Load Factor', icon: <BarChart />, path: '/daily/plant-load-factor', permission: 'daily.plant_load_factor.view' },
      { label: 'Water System', icon: <WaterDrop />, path: '/daily/water-system', permission: 'daily.water_system.view' },
      { label: 'Hydrology', icon: <WaterDrop />, path: '/hydrology', permission: 'daily.hydrology.view' },
      {
        label: 'Daily Readings Settings',
        icon: <Settings />,
        children: [
          { label: 'Efficiency Tables', icon: <TableChart />, path: '/daily/settings/efficiency-tables', permission: 'settings.efficiency.manage' },
        ],
      },
      {
        label: 'VGIF Master Readings',
        icon: <GasMeter />,
        children: [
          { label: 'AG15 Daily', icon: <CalendarMonth />, path: '/daily/vgif/ag15', permission: 'vgif.ag15.view' },
          { label: 'AG12 Composition', icon: <Science />, path: '/daily/vgif/ag12', permission: 'vgif.ag12.view' },
          { label: 'Reports & Summaries', icon: <Assessment />, path: '/daily/vgif/reports', permission: 'vgif.reports.view' },
          { label: 'AG12 Analysis', icon: <BarChart />, path: '/daily/vgif/ag12-analysis', permission: 'vgif.analysis.view' },
          { label: 'VGIF Settings', icon: <Settings />, path: '/daily/vgif/settings', permission: 'vgif.settings.view' },
        ],
      },
    ],
  },
  {
    label: 'Station Logs',
    icon: <Assignment />,
    children: [
      { label: 'Shift Logs', icon: <Assignment />, path: '/station-logs/shift-logs', permission: 'station_logs.shift_logs.view' },
      { label: 'Thermal Station Logs', icon: <ElectricBolt />, path: '/station-logs/thermal', permission: 'station_logs.thermal.view' },
      { label: 'Hydro Station Logs', icon: <WaterDrop />, path: '/station-logs/hydro', permission: 'station_logs.hydro.view' },
      {
        label: 'Station Log Settings',
        icon: <Settings />,
        children: [
          { label: 'Shift Settings', icon: <Schedule />, path: '/station-logs/settings/shifts', permission: 'settings.shifts.manage' },
        ],
      },
    ],
  },
  {
    label: 'Chemical Lab',
    icon: <Science />,
    children: [
      { label: 'Lab Shift Log', icon: <Science />, path: '/lab/shift-log', permission: 'lab.shift_logs.view' },
      { label: 'Sample Records', icon: <ContentPaste />, path: '/lab/samples', permission: 'lab.samples.view' },
      { label: 'Lab Analysis', icon: <Biotech />, path: '/lab/analysis', permission: 'lab.analysis.view' },
      { label: 'Sea Water Monitoring', icon: <Water />, path: '/lab/seawater', permission: 'lab.seawater.view' },
      { label: 'Desalination Logs', icon: <FilterAlt />, path: '/lab/desalination', permission: 'lab.desalination.view' },
      { label: 'Chemical Dosing', icon: <Science />, path: '/lab/dosing', permission: 'lab.dosing.view' },
      { label: 'Fuel & Oil Analysis', icon: <OilBarrel />, path: '/lab/lube-oil', permission: 'lab.lubeoil.view' },
      { label: 'Environmental Monitoring', icon: <Park />, path: '/lab/environmental', permission: 'lab.environmental.view' },
      { label: 'Close Cooling Water', icon: <WaterDrop />, path: '/lab/cooling-water', permission: 'lab.coolingwater.view' },
      { label: 'Safety Documents', icon: <LocalFireDepartment />, path: '/lab/safety-documents', permission: 'lab.safetydocs.view' },
      { label: 'Lab Reports', icon: <Assessment />, path: '/lab/reports', permission: 'lab.reports.view' },
      { label: 'Lab Admin', icon: <AdminPanelSettings />, path: '/lab/admin', permission: 'lab.control_limits.view' },
    ],
  },
  {
    label: 'Record Summaries',
    icon: <TableChart />,
    children: [
      { label: 'Hourly Summary', icon: <Schedule />, path: '/summaries/hourly', permission: 'summaries.hourly.view' },
      { label: 'Daily Summary', icon: <CalendarMonth />, path: '/summaries/daily', permission: 'summaries.daily.view' },
    ],
  },
  {
    label: 'Reports',
    icon: <BarChart />,
    permission: 'reports.view',
    children: [
      { label: 'Hydro Reports', icon: <WaterDrop />, path: '/reports/hydro', permission: 'reports.view' },
      { label: 'Thermal Reports', icon: <LocalFireDepartment />, path: '/reports/thermal', permission: 'reports.thermal.view' },
    ],
  },
  {
    label: 'Admin',
    icon: <AdminPanelSettings />,
    permission: 'users.view',
    children: [
      { label: 'Permissions', icon: <Security />, path: '/admin/permissions', permission: 'permissions.view' },
      { label: 'Roles', icon: <AdminPanelSettings />, path: '/admin/roles', permission: 'roles.view' },
      { label: 'Role Permissions', icon: <Security />, path: '/admin/role-permissions', permission: 'roles.edit' },
      { label: 'Users', icon: <People />, path: '/admin/users', permission: 'users.view' },
      { label: 'Dashboard Layouts', icon: <Dashboard />, path: '/admin/dashboard-layouts', permission: 'dashboard.layouts.manage' },
      { label: 'Audit Trail', icon: <Security />, path: '/admin/audit-log', permission: 'admin.audit.view' },
    ],
  },
];

// Paths that are hydro-only — hidden from thermal-only users
const HYDRO_ONLY_PATHS = [
  '/daily/energy-generation-hydro',
  '/hydrology',
  '/station-logs/hydro',
  '/hourly/hydro-units',
  '/reports/hydro',
];

// Paths that are thermal-only — hidden from hydro-only users
const THERMAL_ONLY_PATHS = [
  '/reports/thermal',
  '/daily/energy-generation-thermal',
  '/daily/fuel-readings',
  '/daily/water-system',
  '/station-logs/thermal',
  '/hourly/thermal-units',
  '/lab/shift-log',
  '/lab/analysis',
  '/lab/samples',
  '/lab/seawater',
  '/lab/desalination',
  '/lab/dosing',
  '/lab/lube-oil',
  '/lab/environmental',
  '/lab/cooling-water',
  '/lab/safety-documents',
  '/lab/admin',
  '/lab/reports',
];

interface SidebarProps {
  open: boolean;
}

export default function Sidebar({ open }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, hasPermission, isPlantUser, isAdmin, userPlantClassifications, userPlantCodes } = useUser();
  const [expanded, setExpanded] = useState<string[]>(['Dashboard']);

  const toggleExpand = (label: string) => {
    setExpanded((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const isActive = (path?: string) => path && location.pathname === path;

  const canSee = (item: NavItem): boolean => {
    if (!item.permission) return true;
    if (!hasPermission(item.permission)) return false;
    if (item.plants && !isAdmin && isPlantUser && !item.plants.some((p) => userPlantCodes.some((c) => c.toUpperCase() === p.toUpperCase()))) return false;

    // Only apply plant-type filtering to plant-restricted users with a known classification
    if (isPlantUser && userPlantClassifications.length > 0) {
      const isThermalOnly = !userPlantClassifications.includes('hydro');
      const isHydroOnly = !userPlantClassifications.includes('thermal');

      // Thermal-only users cannot see hydro paths
      if (isThermalOnly && item.path && HYDRO_ONLY_PATHS.includes(item.path)) return false;

      // Hydro-only users cannot see thermal paths
      if (isHydroOnly && item.path && THERMAL_ONLY_PATHS.includes(item.path)) return false;
    }

    return true;
  };

  const filterItems = (items: NavItem[]): NavItem[] =>
    items
      .filter(canSee)
      .map((item) => ({
        ...item,
        children: item.children ? filterItems(item.children) : undefined,
      }))
      .filter((item) => !item.children || item.children.length > 0);

  const navItems = getNavItems(bopTerm(userPlantClassifications, isAdmin));
  const visibleItems = filterItems(navItems);

  const renderItems = (items: NavItem[], depth = 0) =>
    items.map((item) => {
      const hasChildren = item.children && item.children.length > 0;
      const isExpanded = expanded.includes(item.label);

      return (
        <Box key={item.label}>
          <Tooltip title={!open ? item.label : ''} placement="right">
            <ListItemButton
              onClick={() => {
                if (hasChildren) toggleExpand(item.label);
                else if (item.path) navigate(item.path);
              }}
              sx={{
                pl: depth === 0 ? 2 : 2 + depth * 1.5,
                py: 0.9,
                mx: 1,
                borderRadius: 1.5,
                mb: 0.3,
                color: isActive(item.path) ? '#F0A500' : 'rgba(255,255,255,0.78)',
                backgroundColor: isActive(item.path) ? 'rgba(240,165,0,0.12)' : 'transparent',
                '&:hover': { backgroundColor: 'rgba(255,255,255,0.08)', color: '#FFFFFF' },
                transition: 'all 0.15s ease',
              }}
            >
              <ListItemIcon sx={{ minWidth: 36, color: isActive(item.path) ? '#F0A500' : 'rgba(255,255,255,0.6)', '& svg': { fontSize: depth === 0 ? '1.3rem' : '1.1rem' } }}>
                {item.icon}
              </ListItemIcon>
              {open && (
                <ListItemText primary={item.label} slotProps={{ primary: { sx: { fontSize: depth === 0 ? '0.875rem' : '0.813rem', fontWeight: depth === 0 ? 600 : 400 } } }} />
              )}
              {open && hasChildren && (isExpanded ? <ExpandLess sx={{ fontSize: '1rem', opacity: 0.7 }} /> : <ExpandMore sx={{ fontSize: '1rem', opacity: 0.7 }} />)}
            </ListItemButton>
          </Tooltip>

          {hasChildren && (
            <Collapse in={isExpanded && open} timeout="auto" unmountOnExit>
              <List disablePadding>
                {renderItems(item.children!, depth + 1)}
              </List>
            </Collapse>
          )}
        </Box>
      );
    });

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: open ? DRAWER_WIDTH : 64,
        flexShrink: 0,
        transition: 'width 0.25s ease',
        '& .MuiDrawer-paper': {
          width: open ? DRAWER_WIDTH : 64,
          overflowX: 'hidden',
          transition: 'width 0.25s ease',
          boxSizing: 'border-box',
        },
      }}
    >
      <Box sx={{ height: 64, display: 'flex', alignItems: 'center', px: 2, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <ElectricBolt sx={{ color: '#F0A500', fontSize: '1.6rem', mr: open ? 1.5 : 0 }} />
        {open && (
          <Box>
            <Typography variant="subtitle1" sx={{ color: '#FFFFFF', fontWeight: 700, lineHeight: 1.2, fontSize: '0.95rem' }}>ODL System</Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem' }}>Operational Data Logging</Typography>
          </Box>
        )}
      </Box>

      <Box sx={{ overflowY: 'auto', overflowX: 'hidden', flex: 1, py: 1 }}>
        <List disablePadding>{renderItems(visibleItems)}</List>
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)' }} />
      <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ width: 32, height: 32, borderRadius: '50%', backgroundColor: '#F0A500', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: '#000' }}>{profile?.fullName?.charAt(0)?.toUpperCase() ?? 'U'}</Typography>
        </Box>
        {open && (
          <Box>
            <Typography variant="caption" sx={{ color: '#FFF', fontWeight: 600, display: 'block', fontSize: '0.75rem' }}>{profile?.fullName ?? 'User'}</Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.68rem' }}>{profile?.roleName ?? ''}</Typography>
          </Box>
        )}
      </Box>
    </Drawer>
  );
}