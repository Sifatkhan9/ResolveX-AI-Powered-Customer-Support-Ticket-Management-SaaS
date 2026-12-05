import http from "node:http";
import app from "./app.js";
import env from "./config/env.js";
import prisma from "./lib/prisma.js";

// We create the HTTP server ourselves (instead of app.listen)
// so Socket.IO can attach to the same server in Phase 6.
const server = http.createServer(app);

server.listen(env.port, () => {
  console.log(`ResolveX API running on http://localhost:${env.port} (${env.nodeEnv})`);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
