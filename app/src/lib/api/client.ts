/**
 * Real HTTP client for the Spawnr Express REST API (server/).
 * Talks to the endpoints documented in README.md; JWT bearer token
 * is kept in localStorage under SPAWNR_TOKEN_KEY.
 */
import { ApiError, type AuthSession, type SpawnrApi } from "./types";

export const SPAWNR_TOKEN_KEY = "spawnr_token";

// Empty means same-origin /api (recommended for production behind a reverse proxy).
// Never default a deployed browser to localhost:4000.
const BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\\/$/, "");

export function getToken(): string | null {
  return localStorage.getItem(SPAWNR_TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(SPAWNR_TOKEN_KEY, token);
  else localStorage.removeItem(SPAWNR_TOKEN_KEY);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, `Cannot reach the Spawnr API at ${BASE_URL}. Is the server running?`);
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, (data as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export const httpApi: SpawnrApi = {
  async registerCompany(input) {
    const session = await request<AuthSession>("POST", "/api/auth/register", input);
    setToken(session.token);
    return session;
  },
  async login(email, password) {
    const session = await request<AuthSession>("POST", "/api/auth/login", { email, password });
    setToken(session.token);
    return session;
  },
  me: () => request("GET", "/api/auth/me"),

  overview: () => request("GET", "/api/overview"),

  listWorkspaces: () => request("GET", "/api/workspaces"),
  createWorkspace: (input) => request("POST", "/api/workspaces", input),
  deleteWorkspace: (id) => request("DELETE", `/api/workspaces/${id}`),

  listRepositories: () => request("GET", "/api/repositories"),
  createRepository: (input) => request("POST", "/api/repositories", input),
  deleteRepository: (id) => request("DELETE", `/api/repositories/${id}`),

  listTemplates: () => request("GET", "/api/templates"),
  createTemplate: (input) => request("POST", "/api/templates", input),

  listEnvironments: () => request("GET", "/api/environments"),
  createEnvironment: (input) => request("POST", "/api/environments", input),
  extendEnvironment: (id, hours) => request("POST", `/api/environments/${id}/extend`, { hours }),
  destroyEnvironment: (id) => request("DELETE", `/api/environments/${id}`),

  listEmployees: () => request("GET", "/api/employees"),
  inviteEmployee: (input) => request("POST", "/api/employees/invite", input),
  updateEmployeeRole: (id, role) => request("PATCH", `/api/employees/${id}`, { role }),
  removeEmployee: (id) => request("DELETE", `/api/employees/${id}`),

  updateCompany: (name) => request("PATCH", "/api/company", { name }),
};
