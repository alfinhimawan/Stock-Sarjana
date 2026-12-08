import { httpClient } from './http.client';

export async function login({ username, password }) {
  const response = await httpClient.post('/auth/login', { username, password });
  return response.data.data;
}

export async function getMe() {
  const response = await httpClient.get('/auth/me');
  return response.data.data;
}
