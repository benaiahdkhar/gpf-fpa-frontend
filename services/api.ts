import axios, { AxiosError } from 'axios';
import type { ApiErrorBody } from '../types/api';

/** Same-origin SPA + Spring Security cookie session (HttpOnly session cookie + XSRF-TOKEN header). No tokens in JS storage (XSS-safe). */
export const api = axios.create({ baseURL: '/api/v1', withCredentials: true, withXSRFToken: true, xsrfCookieName: 'XSRF-TOKEN', xsrfHeaderName: 'X-XSRF-TOKEN', headers: { Accept: 'application/json' } });

export async function ensureCsrf(): Promise<void> {
  await axios.get('/api/v1/auth/csrf', { withCredentials: true });   // Spring sets the XSRF-TOKEN cookie
}

export class ApiError extends Error {
  constructor(public status: number, public body: ApiErrorBody) { super(body.message); }
  get code() { return this.body.code; }
}

api.interceptors.response.use(
  (r) => r,
  (e: AxiosError<ApiErrorBody>) => {
    const status = e.response?.status ?? 0;
    const body: ApiErrorBody = e.response?.data ?? { message: 'Cannot reach the server.' };
    if (status === 401 && !location.pathname.startsWith('/login')) window.dispatchEvent(new Event('fpa:unauthenticated'));
    if (status === 422 && body.errors) body.message = Object.values(body.errors)[0]?.[0] ?? body.message;
    return Promise.reject(new ApiError(status, body));
  },
);

export const get = async <T,>(url: string, params?: object): Promise<T> => (await api.get<T>(url, { params })).data;
export const post = async <T,>(url: string, data?: object): Promise<T> => (await api.post<T>(url, data)).data;
export const put = async <T,>(url: string, data?: object): Promise<T> => (await api.put<T>(url, data)).data;
export const del = async <T,>(url: string, data?: object): Promise<T> => (await api.delete<T>(url, { data })).data;
