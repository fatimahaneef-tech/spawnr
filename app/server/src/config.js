import "dotenv/config";

const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL ?? "postgres://spawnr:spawnr@localhost:5432/spawnr",
  jwtSecret: process.env.JWT_SECRET ?? "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  /** Python orchestration engine base URL. Unset = environments stay queued. */
  orchestratorUrl: process.env.ORCHESTRATOR_URL ?? null,
};

if (process.env.NODE_ENV === "production" && !config.jwtSecret) {
  throw new Error("JWT_SECRET must be set in production");
}

export default config;
