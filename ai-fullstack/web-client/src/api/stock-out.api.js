import { httpClient } from './http.client';

export async function createStockOut(payload) {
  const response = await httpClient.post('/stock-out', payload);
  return response.data.data;
}

export async function listStockOut(params = {}) {
  const response = await httpClient.get('/stock-out', { params });
  return response.data;
}

export async function getStockOutById(id) {
  const response = await httpClient.get(`/stock-out/${id}`);
  return response.data.data;
}
