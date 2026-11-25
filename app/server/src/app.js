import express from "express";
import helmet from "helmet";
import cors from "cors";
import config from "./config.js";
import { requireAuth } from "./middleware/auth.js";
import { errorHandler } from "./middleware/validate.js";
import authRoutes from "./routes/auth.js";
import overviewRoutes from "./routes/overview.js";
import workspaceRoutes from "./routes/workspaces.js";
import repositoryRoutes from "./routes/repositories.js";
import templateRoutes from "./routes/templates.js";
import environmentRoutes from "./routes/environments.js";
import employeeRoutes from "./routes/employees.js";
import companyRoutes from "./routes/company.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin.split(","), credentials: false }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => res.json({ status: "ok", orchestrator: Boolean(config.orchestratorUrl) }));

  app.use("/api/auth", authRoutes);

  // Everything below requires a valid JWT; every query is company-scoped.
  app.use("/api/overview", requireAuth, overviewRoutes);
  app.use("/api/workspaces", requireAuth, workspaceRoutes);
  app.use("/api/repositories", requireAuth, repositoryRoutes);
  app.use("/api/templates", requireAuth, templateRoutes);
  app.use("/api/environments", requireAuth, environmentRoutes);
  app.use("/api/employees", requireAuth, employeeRoutes);
  app.use("/api/company", requireAuth, companyRoutes);

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  app.use(errorHandler);

  return app;
}
