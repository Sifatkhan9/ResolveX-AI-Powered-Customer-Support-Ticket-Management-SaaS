import prisma from "../lib/prisma.js";

export async function getHealth(req, res) {
  let databaseStatus = "connected";

  try {
    // Cheapest possible query to prove the database is reachable.
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    console.error("Health check: database unreachable ->", error.message);
    databaseStatus = "disconnected";
  }

  const isHealthy = databaseStatus === "connected";

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "ok" : "degraded",
    database: databaseStatus,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
