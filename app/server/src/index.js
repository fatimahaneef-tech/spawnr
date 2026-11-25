import { createApp } from "./app.js";
import config from "./config.js";

const app = createApp();

app.listen(config.port, () => {
  console.log(`Spawnr API listening on http://localhost:${config.port}`);
  if (!config.orchestratorUrl) {
    console.log("[orchestrator] ORCHESTRATOR_URL not set — environments will stay queued.");
  }
});
