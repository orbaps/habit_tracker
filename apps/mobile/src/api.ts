import Constants from 'expo-constants';

const API_BASE_URL =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ||
  'http://localhost:8000';

export async function apiRequest<T>(
  path: string,
  method: string,
  token?: string,
  body?: unknown
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });

  if (!res.ok) {
    throw new Error(await res.text());
  }

  return (await res.json()) as T;
}

export async function authWithFirebaseIdToken(idToken: string) {
  return apiRequest<{ api_token: string; user: { full_name: string; email: string } }>(
    '/api/auth/firebase',
    'POST',
    undefined,
    { id_token: idToken }
  );
}

export { API_BASE_URL };
