import HourlyVoltageListPage, { type HourlyVoltageListConfig } from '../../components/hourly/HourlyVoltageListPage';
import { hourlyLineVoltageApi } from '../../api/hourly/hourlyLineVoltageApi';
import { plantLineApi } from '../../api/masterData/plantLineApi';

const toRows = (rows: { code: string; name: string; voltage: number | null; remarks?: string | null }[]) =>
  rows.map((r) => ({ lineCode: r.code, lineName: r.name, voltage: r.voltage, remarks: r.remarks ?? null }));

const cfg: HourlyVoltageListConfig = {
  title: 'Hourly Line Voltages',
  subtitle: 'Every line of the plant, with a voltage and a remark each hour',
  crumb: 'Line Voltages',
  permission: 'hourly.line_voltages',
  itemLabel: 'Line',
  noItemsText: 'No lines in master data for this plant. Add them under the plant\'s lines.',
  voltageRequired: false,
  loadItems: async (plantCode) => (await plantLineApi.getAll(plantCode)).data.map((l) => ({ code: l.lineCode, name: l.lineName })),
  list: async (plantCode, date) => (await hourlyLineVoltageApi.getAll({ plantCode, date })).data.map((r) => ({
    id: r.id, plantCode: r.plantCode, logDate: r.logDate, logHour: r.logHour, remarks: r.remarks,
    readings: r.lineReadings.map((l) => ({ code: l.lineCode, name: l.lineName, voltage: l.voltage, remarks: l.remarks })),
  })),
  create: (plantCode, logDate, logHour, remarks, rows) => hourlyLineVoltageApi.create({ plantCode, logDate, logHour, remarks, lineReadings: toRows(rows) }),
  update: (id, remarks, rows) => hourlyLineVoltageApi.update(id, { remarks, lineReadings: toRows(rows) }),
  remove: (id) => hourlyLineVoltageApi.delete(id),
};

export default function HourlyLineVoltagePage() {
  return <HourlyVoltageListPage cfg={cfg} />;
}
