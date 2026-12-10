import { httpClient } from './http.client';

export async function createOpname(payload) {
  const response = await httpClient.post('/opname', payload);
  return response.data.data;
}

export async function listOpname(params = {}) {
  const response = await httpClient.get('/opname', { params });
  return response.data;
}

export async function getOpnameByBatchId(batchId) {
  const response = await httpClient.get(`/opname/${batchId}`);
  return response.data.data;
}
