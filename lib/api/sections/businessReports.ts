import type { api as SharedApiClient } from "../../apiService";

type ApiClient = typeof SharedApiClient;

export const createBusinessReportsApi = (api: ApiClient) => ({
  summary: (months: number = 6) =>
    api.get<any>(`/business-reports/summary?months=${months}`),
  downloadAllZip: (months: number = 6) =>
    api.get<Blob>(`/business-reports/export-all?months=${months}`, { responseType: "blob" }),
  downloadFile: (fileKey: string, months: number = 6) =>
    api.get<Blob>(`/business-reports/export/${encodeURIComponent(fileKey)}?months=${months}`, {
      responseType: "blob",
    }),
});
