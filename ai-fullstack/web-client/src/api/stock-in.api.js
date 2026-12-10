import { httpClient } from './http.client';

export async function createStockIn(payload) {
  const response = await httpClient.post('/stock-in', payload);
  return response.data.data;
}

export async function listStockIn(params = {}) {
  const response = await httpClient.get('/stock-in', { params });
  return response.data;
}

export async function getStockInById(id) {
  const response = await httpClient.get(`/stock-in/${id}`);
  return response.data.data;
}

export async function getStockInSummary(params = {}) {
  const response = await httpClient.get('/stock-in/summary', { params });
  return response.data.data;
}
