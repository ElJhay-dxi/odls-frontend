import axiosInstance from '../axiosInstance';

export interface EfficiencyTableInfo {
  id: string; plantCode: string; fileName: string;
  minLoadMW: number; maxLoadMW: number; minHeadFt: number; maxHeadFt: number;
  pointCount: number; uploadedOn: string; uploadedByName: string;
}
export interface EfficiencyGrid { heads: number[]; rows: { loadMW: number; values: (number | null)[] }[] }

const BASE = '/hydroefficiency';

export const hydroEfficiencyApi = {
  list: () => axiosInstance.get<EfficiencyTableInfo[]>(BASE),
  grid: (plantCode: string, loadStep = 1) => axiosInstance.get<EfficiencyGrid>(`${BASE}/grid`, { params: { plantCode, loadStep } }),
  lookup: (plantCode: string, loadMW: number, headFt: number) =>
    axiosInstance.get<{ efficiency: number | null; note?: string | null; dischargeCfsAt24h?: number | null }>(`${BASE}/lookup`, { params: { plantCode, loadMW, headFt } }),
  upload: (plantCode: string, file: File) => {
    const fd = new FormData();
    fd.append('plantCode', plantCode);
    fd.append('file', file);
    return axiosInstance.post(`${BASE}/upload`, fd, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 300000 });
  },
  remove: (plantCode: string) => axiosInstance.delete(`${BASE}/${plantCode}`),
};
