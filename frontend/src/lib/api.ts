const rawEnvUrl = import.meta.env.VITE_API_URL;
const API_BASE_URL =
  import.meta.env.PROD && (!rawEnvUrl || rawEnvUrl.includes('localhost'))
    ? '/api'
    : rawEnvUrl || 'http://localhost:3001/api';

const TOKEN_KEY = 'cricket_coach_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const rawMsg = data?.message || data?.error || 'Request failed';
    const message = Array.isArray(rawMsg) ? rawMsg.join(', ') : String(rawMsg);
    throw new ApiError(message, response.status);
  }

  return data as T;
}
