// Reads environment variables in one place so the rest of the app
// never touches process.env directly. Fails fast if something required is missing.

const requiredVariables = ["DATABASE_URL"];

for (const name of requiredVariables) {
  if (!process.env[name]) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
}

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  databaseUrl: process.env.DATABASE_URL,
};

export default env;
