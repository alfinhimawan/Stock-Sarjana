import { httpClient } from './http.client';

export async function getPurchaseRecommendation(horizonDays = 1) {
  const response = await httpClient.get('/recommendations/purchase', {
    params: { horizon_days: horizonDays },
  });
  return response.data.data;
}

export async function listRecommendations(params = {}) {
  const response = await httpClient.get('/recommendations', { params });
  return response.data;
}
