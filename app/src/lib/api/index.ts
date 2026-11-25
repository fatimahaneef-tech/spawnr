/**
 * API mode selection.
 *
 * Mock mode is active only when VITE_MOCK_MODE=true is explicitly set.
 * Production builds never silently fall back to browser-local mock accounts:
 * they use the configured API URL, or same-origin /api when it is omitted.
 * This prevents registrations from appearing successful while being stored
 * only in one browser's localStorage.
 */
import { httpApi } from "./client";
import { mockApi } from "./mock";
import type { SpawnrApi } from "./types";

export const isMockMode: boolean = import.meta.env.VITE_MOCK_MODE === "true";

export const api: SpawnrApi = isMockMode ? mockApi : httpApi;

export * from "./types";
export { setToken, getToken } from "./client";
