import HourlyVoltageListPage, { type HourlyVoltageListConfig } from '../../components/hourly/HourlyVoltageListPage';
import { hourlyBusVoltageApi, plantBusApi } from '../../api/hourly/hourlyBusVoltageApi';

const toRows = (rows: { code: string; voltage: number | null; remarks?: string | null }[]) =>
  rows.map((r) => ({ busCode: r.code, voltage: r.voltage, remarks: r.remarks ?? null }));

const cfg: HourlyVoltageListConfig = {
  title: 'Hourly Bus Voltages',
  subtitle: 'Every bus of the plant, with a voltage and a remark each hour',
  crumb: 'Bus Voltages',
  permission: 'hourly.bus_voltages',
  itemLabel: 'Bus',
  noItemsText: 'No buses in master data for this plant. Add them under the plant\'s buses.',
  voltageRequired: true,
  loadItems: async (plantCode) => (await plantBusApi.getAll(plantCode)).data.map((b) => ({ code: b.busCode, name: b.busName })),
  list: async (plantCode, date) => (await hourlyBusVoltageApi.getAll({ plantCode, date })).data.map((r) => ({
    id: r.id, plantCode: r.plantCode, logDate: r.logDate, logHour: r.logHour, remarks: r.remarks,
    readings: (r.busReadings ?? []).map((b) => ({ code: b.busCode, name: b.busName, voltage: b.voltage === '' ? null : Number(b.voltage), remarks: b.remarks })),
  })),
  create: (plantCode, logDate, logHour, remarks, rows) => hourlyBusVoltageApi.create({ plantCode, logDate, logHour, remarks, busReadings: toRows(rows) }),
  update: (id, remarks, rows) => hourlyBusVoltageApi.update(id, { remarks, busReadings: toRows(rows) }),
  remove: (id) => hourlyBusVoltageApi.delete(id),
};

export default function HourlyBusVoltagePage() {
  return <HourlyVoltageListPage cfg={cfg} />;
}
