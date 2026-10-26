import { createApp } from "./app.js";
import { getConfig } from "./config.js";
import { disconnectDatabase } from "./db.js";

const config = getConfig();
const app = createApp();
const onListening = () => {
  const host = config.isProduction ? "0.0.0.0" : "localhost";
  const service = config.isProduction ? "server" : "API";
  console.log(`EVENTFLOW ${service} listening on http://${host}:${config.port}`);
};
const server = config.isProduction
  ? app.listen(config.port, "0.0.0.0", onListening)
  : app.listen(config.port, onListening);

function shutdown(signal: string) {
  console.log(`${signal} received; shutting down EVENTFLOW API`);
  server.close(() => {
    void disconnectDatabase().finally(() => process.exit(0));
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
