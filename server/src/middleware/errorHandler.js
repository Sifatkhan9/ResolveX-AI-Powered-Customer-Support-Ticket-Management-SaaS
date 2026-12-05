import env from "../config/env.js";

// Runs when no route matched the request.
export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Express recognises an error handler by its 4 arguments.
// Any error thrown in a route (including async ones in Express 5) ends up here.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  const statusCode = error.statusCode || 500;

  console.error(`[${req.method} ${req.originalUrl}]`, error);

  res.status(statusCode).json({
    message: statusCode === 500 ? "Something went wrong on the server" : error.message,
    ...(error.details && { errors: error.details }),
    // Only expose the stack trace while developing.
    ...(env.nodeEnv === "development" && { stack: error.stack }),
  });
}
