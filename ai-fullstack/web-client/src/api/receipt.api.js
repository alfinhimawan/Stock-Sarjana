import { httpClient } from './http.client';

export const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function scanReceipt(file) {
  const formData = new FormData();
  formData.append('image', file);

  const response = await httpClient.post('/receipts/scan', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 45000,
  });
  return response.data.data;
}
