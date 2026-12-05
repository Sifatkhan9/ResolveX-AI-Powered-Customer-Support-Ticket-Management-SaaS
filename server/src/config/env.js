// Reads environment variables in one place so the rest of the app
// never touches process.env directly. Fails fast if something required is missing.

const requiredVariables = ["DATABASE_URL", "JWT_SECRET"];

for (const name of requiredVariables) {
  if (!process.env[name]) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
}

// A short secret can be brute-forced, which would let attackers forge tokens.
if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters long");
}

const nodeEnv = process.env.NODE_ENV || "development";

const env = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1d",
  // "lax" works when frontend and API share a site. Use "none" (with HTTPS)
  // only if they are deployed on completely different domains.
  cookieSameSite: process.env.COOKIE_SAMESITE || "lax",

  // Optional AI provider settings (OpenAI-compatible). App runs safely without them.
  aiApiKey: process.env.AI_API_KEY || "",
  aiBaseUrl: (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, ""),
  aiModel: process.env.AI_MODEL || "gpt-4o-mini",
  aiTimeoutMs: Math.max(2000, Number(process.env.AI_TIMEOUT_MS) || 15000),

  // Optional SMTP settings for email notifications. In-app notifications work without them.
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  smtpFrom: process.env.SMTP_FROM || "ResolveX <no-reply@resolvex.local>",

  // Optional payment provider settings. Defaults to safe dev-simulated mode without real charges.
  paymentProvider: process.env.PAYMENT_PROVIDER || "dev",
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || "",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
};

export default env;
