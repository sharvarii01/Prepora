import dotenv from "dotenv";
import path from "node:path";

// Force deterministic offline-safe test configuration BEFORE backend env.ts loads
process.env.NODE_ENV = "test";
process.env.AI_PROVIDER = "groq";
process.env.GROQ_API_KEY = "test-stub-key";
process.env.GROQ_MODEL = "openai/gpt-oss-120b";
process.env.AUTH_MAX_FAILED_ATTEMPTS = "5";
process.env.AUTH_LOCKOUT_MINUTES = "15";
// Prevent dotenv from populating SMTP credentials so tests never hit real SMTP
process.env.EMAIL_HOST = "";
process.env.EMAIL_USER = "";
process.env.EMAIL_PASSWORD = "";

dotenv.config({ path: path.resolve(__dirname, "../.env") });
