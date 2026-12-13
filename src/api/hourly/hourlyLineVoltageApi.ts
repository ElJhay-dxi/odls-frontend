import axiosInstance from '../axiosInstance';

export interface LineVoltageReading { lineCode: string; lineName: string; voltage: number | null; remarks?: string | null }
export interface HourlyLineVoltage {
  id: string; plantName: string; plantCode: string; logDate: string; logHour: number; remarks?: string | null;
  createdOn: string; createdByName: string; lineReadings: LineVoltageReading[];
}

const BASE = '/hourlylinevoltages';

export const hourlyLineVoltageApi = {
  getAll: (params?: { plantCode?: string; date?: string }) => axiosInstance.get<HourlyLineVoltage[]>(BASE, { params }),
  create: (data: { plantCode: string; logDate: string; logHour: number; remarks?: string; lineReadings: LineVoltageReading[] }) =>
    axiosInstance.post<HourlyLineVoltage>(BASE, data),
  update: (id: string, data: { remarks?: string; lineReadings: LineVoltageReading[] }) => axiosInstance.put<HourlyLineVoltage>(`${BASE}/${id}`, data),
  delete: (id: string) => axiosInstance.delete(`${BASE}/${id}`),
};
