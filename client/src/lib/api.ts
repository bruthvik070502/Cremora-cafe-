const DEFAULT_PROD_API = 'https://cremora-api.onrender.com';

function resolveApiBase(): string {
  const configured =
    process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_SOCKET_URL;
  if (configured && !configured.includes('example.com')) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return DEFAULT_PROD_API;
  }
  return 'http://localhost:4000';
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  retryRefresh = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const method = (init.method ?? 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const apiBase = resolveApiBase();
    let csrf = readCookie('cremora_csrf');
    if (!csrf && typeof window !== 'undefined') {
      try {
        const res = await fetch(`${apiBase}/api/v1/csrf-token`, { credentials: 'include' });
        if (res.ok) {
          const json = (await res.json()) as { data?: { csrfToken?: string } };
          csrf = json.data?.csrfToken ?? readCookie('cremora_csrf');
        }
      } catch {
        // Proceed without CSRF cookie if server unreachable
      }
    }
    if (csrf) {
      headers.set('x-csrf-token', csrf);
    }
  }

  const apiBase = resolveApiBase();
  const response = await fetch(`${apiBase}/api/v1${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && retryRefresh && !path.startsWith('/auth/')) {
    const refreshed = await fetch(`${apiBase}/api/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'x-csrf-token': readCookie('cremora_csrf') ?? '' },
    });
    if (refreshed.ok) {
      return apiFetch<T>(path, init, false);
    }
  }

  const json = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: { code?: string; message?: string; details?: unknown };
  };

  if (!response.ok) {
    throw new ApiError(
      response.status,
      json.error?.code ?? 'REQUEST_FAILED',
      json.error?.message ?? `Request failed (${response.status})`,
      json.error?.details,
    );
  }

  return json.data as T;
}

export function getApiBase(): string {
  return resolveApiBase();
}
