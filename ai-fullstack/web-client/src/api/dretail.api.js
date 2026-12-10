import { httpClient } from './http.client';

export async function uploadDretailFile(file) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await httpClient.post('/dretail/uploads', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 25000,
  });
  return response.data.data;
}

export async function listDretailUploads() {
  const response = await httpClient.get('/dretail/uploads');
  return response.data.data;
}

export async function getMenuMapping() {
  const response = await httpClient.get('/dretail/menu-mapping');
  return response.data.data;
}

export async function upsertMenuMapping(items) {
  const response = await httpClient.put('/dretail/menu-mapping', { items });
  return response.data.data;
}

export async function getReconciliation(date) {
  const response = await httpClient.get('/reconciliation/dretail', { params: { date } });
  return response.data.data;
}
