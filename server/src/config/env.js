import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  MONGO_URI: z.string().default(''),
  JWT_SECRET: z.string().default(''),
  JWT_EXPIRES_IN: z.string().default('7d'),
  DEMO_MATCH_ID: z.string().trim().toLowerCase().default('demo'),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(500).max(60000).default(3000),
  ENABLE_SIMULATOR: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  AI_PROVIDER: z.enum(['gemini', 'groq']).default('gemini'),
  GEMINI_API_KEY: z.string().default(''),
  GROQ_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
  GROQ_MODEL: z.string().default('llama-3.1-8b-instant'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const raw = parsed.data;
const jwtSecret = raw.JWT_SECRET.trim();
const isPlaceholderJwtSecret =
  !jwtSecret ||
  jwtSecret.startsWith('replace_with_') ||
  jwtSecret.length < 32;

if (isPlaceholderJwtSecret) {
  const message =
    'JWT_SECRET is missing, uses a placeholder, or is shorter than 32 characters. Generate a strong secret in server/.env.';
  if (raw.NODE_ENV === 'production') {
    console.error(`❌ ${message}`);
    process.exit(1);
  }
  console.warn(`⚠️  ${message}`);
}

const geminiApiKey = raw.GEMINI_API_KEY.trim();
const groqApiKey = raw.GROQ_API_KEY.trim();
const isGeminiConfigured =
  Boolean(geminiApiKey) && !geminiApiKey.startsWith('your_gemini');
const isGroqConfigured =
  Boolean(groqApiKey) && !groqApiKey.startsWith('your_groq');

export const env = {
  port: raw.PORT,
  nodeEnv: raw.NODE_ENV,
  isProduction: raw.NODE_ENV === 'production',
  isDevelopment: raw.NODE_ENV === 'development',
  clientUrl: raw.CLIENT_URL,
  clientOrigins: raw.CLIENT_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  mongoUri: raw.MONGO_URI.trim(),
  jwtSecret,
  jwtExpiresIn: raw.JWT_EXPIRES_IN.trim() || '7d',
  isPlaceholderJwtSecret,
  demoMatchId: raw.DEMO_MATCH_ID || 'demo',
  simulatorIntervalMs: raw.SIMULATOR_INTERVAL_MS,
  enableSimulator: raw.ENABLE_SIMULATOR && raw.NODE_ENV !== 'test',
  aiProvider: raw.AI_PROVIDER,
  geminiApiKey,
  groqApiKey,
  geminiModel: raw.GEMINI_MODEL.trim() || 'gemini-2.0-flash',
  groqModel: raw.GROQ_MODEL.trim() || 'llama-3.1-8b-instant',
  isGeminiConfigured,
  isGroqConfigured,
  isAiConfigured:
    (raw.AI_PROVIDER === 'gemini' && isGeminiConfigured) ||
    (raw.AI_PROVIDER === 'groq' && isGroqConfigured) ||
    isGeminiConfigured ||
    isGroqConfigured,
};
