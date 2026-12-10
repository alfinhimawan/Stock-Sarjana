import { httpClient } from './http.client';

export async function getItems() {
  const response = await httpClient.get('/items');
  return response.data.data;
}

export async function getStockBalance() {
  const response = await httpClient.get('/stock/balance');
  return response.data.data;
}

export async function getStockMovements(params = {}) {
  const response = await httpClient.get('/stock/movements', { params });
  return response.data;
}

export async function getStockOpening() {
  const response = await httpClient.get('/stock/opening');
  return response.data.data;
}

export async function upsertStockOpening(payload) {
  const response = await httpClient.put('/stock/opening', payload);
  return response.data.data;
}

export async function getUsageHistory(days = 400) {
  const response = await httpClient.get('/stock/usage-history', {
    params: { days },
  });
  return response.data.data;
}
