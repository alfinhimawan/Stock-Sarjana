import { httpClient } from './http.client';

export async function getThresholds() {
  const response = await httpClient.get('/thresholds');
  return response.data.data;
}

export async function updateThreshold(key, minStock) {
  const response = await httpClient.patch(`/thresholds/${key}`, { min_stock: minStock });
  return response.data.data;
}

export async function resetThreshold(key) {
  const response = await httpClient.post(`/thresholds/${key}/reset`);
  return response.data.data;
}
