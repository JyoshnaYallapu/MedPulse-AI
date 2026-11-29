import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let authToken: string | null = sessionStorage.getItem('medicare_jwt_token');

export function setApiToken(token: string | null) {
  authToken = token;
  if (token) {
    sessionStorage.setItem('medicare_jwt_token', token);
  } else {
    sessionStorage.removeItem('medicare_jwt_token');
  }
}

export function getApiToken(): string | null {
  return authToken;
}

api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && authToken) {
      const requestUrl = error.config?.url || '';
      if (!requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/register')) {
        setApiToken(null);
        window.dispatchEvent(new CustomEvent('medicare:session-expired'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
