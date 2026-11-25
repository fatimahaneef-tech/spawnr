# Spawnr implementation audit and remediation notes

## Scope
This audit compares the supplied `app/` source tree with the uploaded Spawnr FYP thesis Chapters 1–3 (FR-01 to FR-18 and NFR-01 to NFR-10). It is a source-code inspection, not a claim that the public deployment or infrastructure has been runtime-tested.

## Authentication finding and correction
The frontend API selector previously enabled browser-local mock authentication automatically for production builds when `VITE_API_URL` was absent. In that mode, registrations and passwords were stored in that browser's `localStorage`, not in PostgreSQL. That is not a durable company account: it is not shared across browsers/devices and can disappear when site storage is cleared or the preview origin changes.

The real Express registration/login implementation already hashes passwords with bcrypt and stores users/companies in PostgreSQL. The production mode selection has been corrected:
- mock mode is now enabled only by explicit `VITE_MOCK_MODE=true`;
- otherwise the app uses the real API;
- when `VITE_API_URL` is omitted, API calls use same-origin `/api` (for a reverse-proxy deployment), not `localhost:4000`;
- README and `.env.example` now explain that mock mode is only for local UI demonstrations and that production needs a persistent PostgreSQL database and a deployed API.

**Important:** this source correction does not magically deploy the API or provision a database. A working public sign-up/login requires the frontend to reach the deployed Express service and that service to use a persistent PostgreSQL database. On a frontend-only Kimi page, the correct behavior after this fix is an API connection error rather than a fake account that cannot be found later.

## Requirement-by-requirement source audit

| Thesis requirement | Finding in supplied source |
|---|---|
| FR-01 Create environment | Partial: API inserts metadata row; no actual provisioning engine |
| FR-02 Provision within 5 minutes incl. seed | Missing: no Python/Kubernetes implementation |
| FR-03 Unique public URL | Missing: no real Ingress/URL generation |
| FR-04 Display lifecycle status | Partial: UI and status fields exist; no live engine/status callback |
| FR-05 Manual destroy | Partial: API marks DB row destroyed; orchestrator is only a stub |
| FR-06 Automatic TTL cleanup | Missing: GET handlers can mark expired in DB, but no scheduler destroys infrastructure |
| FR-07 Full-stack template catalog | Partial: template metadata exists, not a deployable food-delivery stack with images and seed config |
| FR-08 Admin template create/update/delete | Partial/missing: create metadata exists; update/delete admin workflow not present |
| FR-09 Display available templates | Implemented at metadata/API/UI level |
| FR-10 POST environment API | Implemented as metadata queue endpoint |
| FR-11 GET environments API | Implemented, company-scoped |
| FR-12 GET environment by ID | Missing as a dedicated detail endpoint |
| FR-13 DELETE environment API | Partial: metadata state updated; Kubernetes resources are not actually deleted |
| FR-14 Extend TTL | Partial: implemented as POST `/:id/extend`; thesis specifies PATCH |
| FR-15 GET templates API | Implemented |
| FR-16 Namespace isolation | Missing: no Kubernetes client or namespace creation |
| FR-17 Seed database per environment | Missing |
| FR-18 PostgreSQL metadata | Implemented at schema/API level |

### Non-functional requirements
- NFR-01 (5-minute provisioning): cannot pass without the orchestration engine and measurement.
- NFR-02 (API under 2 seconds): not benchmarked.
- NFR-03 (cleanup within 5 minutes): not met by current code; no cleanup scheduler.
- NFR-04 (3 concurrent environments): not demonstrated.
- NFR-05 (environment isolation): not demonstrated; no namespaces exist.
- NFR-06 (no-DevOps usability): dashboard exists, but end-to-end journey is incomplete.
- NFR-07 (maintainability): frontend/backend modules are separated; code review still required.
- NFR-08 (Minikube and EC2 portability): not implemented/verified.
- NFR-09 (resource quotas): missing.
- NFR-10 (48-hour uptime): not measured.

## Other important findings
1. `server/src/services/orchestrator.js` is an HTTP client stub only. It calls `/provision`, `/destroy`, and `/extend` on an external service if configured; there is no Python service in this ZIP.
2. There are no Kubernetes manifests, Kubernetes client dependency, Dockerfiles for the application services, or food-delivery application source in this ZIP.
3. The environment API can create queued records, but the README correctly states that without `ORCHESTRATOR_URL` environments stay queued.
4. The environment list/status code updates expired records in the database when queried, but it does not destroy Kubernetes resources and is not a periodic scheduler.
5. The current invite endpoint creates an invited user with a random password that is not returned and no email/password setup flow is included; invitation is therefore incomplete.
6. The company registration and login routes use bcrypt and PostgreSQL. The most likely cause of the observed preview-site behavior is the production mock-mode fallback, not a password comparison bug in those routes.

## Completion estimate
A rough implementation estimate, not an academic grade:
- Dashboard and frontend flows: about 80% of the dashboard milestone.
- API and PostgreSQL company-platform milestone: about 65% of that milestone.
- Authentication: real backend flow is present; public deployment wiring was the key issue.
- Kubernetes orchestration, actual template stack, seed data, public URLs, TTL destruction and resource isolation: close to 0% in this ZIP.
- Overall thesis implementation: approximately 35–40% complete.

## Required next implementation phases
1. Deploy persistent PostgreSQL and the Express API; set `DATABASE_URL`, strong `JWT_SECRET`, correct `CORS_ORIGIN`, and frontend `VITE_API_URL`; run migrations. Verify register -> logout -> login -> `/api/auth/me` on the same deployed domain.
2. Implement the Python Kubernetes service with authenticated internal API endpoints for provision/destroy/extend/status/logs. Create one namespace per environment.
3. Build and publish the food-delivery frontend, backend and database images; define a complete template including environment variables, readiness checks and seed SQL/scripts.
4. Implement namespace resources (Deployments, Services, Secrets/ConfigMaps, PVC as needed, ResourceQuota, NetworkPolicy, and Ingress). Return a unique reachable URL only after readiness.
5. Add engine-to-API status updates and a GET `/api/environments/:id` details endpoint; implement logs access.
6. Implement a real periodic TTL worker (or Kubernetes CronJob) that destroys expired namespaces and updates PostgreSQL; it must run independently of dashboard requests and meet the 5-minute target.
7. Align extend endpoint with the thesis contract (`PATCH /api/environments/:id/extend`) or update the thesis consistently.
8. Add tests: auth persistence, company isolation, role permissions, environment CRUD, orchestration failure/retry, seed-data verification, TTL cleanup timing, three concurrent namespaces and failure isolation.
9. Deploy the full stack to the demonstration host and run the 48-hour uptime test.

## Validation performed
- All 18 backend JavaScript source files passed `node --check`.
- Dependency installation (`npm ci`) did not complete within the available execution window, so the frontend production build, lint suite, and live API/database integration tests could not be run in this environment.
- The public URL returned no readable page content to the inspection tool; its interactive behavior and deployed API wiring could not be independently confirmed.
