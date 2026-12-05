import express from "express";
import cors from "cors";
import env from "./config/env.js";
import healthRoutes from "./routes/health.routes.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: "1mb" }));

// All API routes live under /api
app.use("/api/health", healthRoutes);

// These two must be registered last.
app.use(notFound);
app.use(errorHandler);

export default app;
