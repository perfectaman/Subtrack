export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const UNREACHABLE = "L'API SubTrack ne répond pas. Vérifiez que le serveur est démarré.";

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

export async function api<T>(path: string, { method = 'GET', body }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        'x-subtrack-client': 'web',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }

  if (!response.ok) {
    const payload: { message?: string | string[] } | null = await response.json().catch(() => null);
    // Une erreur sans corps JSON vient du relais Next.js, pas de l'API.
    if (!payload) throw new ApiError(response.status, UNREACHABLE);
    const message = [payload.message ?? 'Erreur inattendue.'].flat().join(' ');
    throw new ApiError(response.status, message);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export interface User {
  displayName: string;
  email: string;
}

export interface AuthStatus {
  setupRequired: boolean;
  user: User | null;
}

export const authStatusQuery = {
  queryKey: ['auth'],
  queryFn: () => api<AuthStatus>('/auth/status'),
};
