/**
 * Client for the Python Kubernetes orchestration engine (milestone 2+).
 *
 * The engine will expose:
 *   POST {ORCHESTRATOR_URL}/provision   { environmentId, templateId, branch }
 *   POST {ORCHESTRATOR_URL}/destroy     { environmentId }
 *   POST {ORCHESTRATOR_URL}/extend      { environmentId, expiresAt }
 *
 * Until ORCHESTRATOR_URL is configured these functions are no-ops and
 * environments simply remain in the 'queued' state — the API never pretends
 * infrastructure exists.
 */
import config from "../config.js";

async function post(path, body) {
  if (!config.orchestratorUrl) {
    console.log(`[orchestrator] not configured — skipping ${path}`, body);
    return;
  }
  const res = await fetch(`${config.orchestratorUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Orchestrator ${path} failed: ${res.status}`);
  }
}

export const orchestrator = {
  provision: (payload) => post("/provision", payload),
  destroy: (payload) => post("/destroy", payload),
  extend: (payload) => post("/extend", payload),
};
