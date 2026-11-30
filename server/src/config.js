import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const bool = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

/** All configuration is read from environment variables, see .env.example. */
export function loadConfig(env = process.env) {
  const demoMode = bool(env.DEMO_MODE, true);
  return {
    port: Number(env.PORT) || 3000,
    dbPath: env.DB_PATH || path.join(root, 'data', 'flexben.db'),
    uploadDir: env.UPLOAD_DIR || path.join(root, 'data', 'uploads'),
    clientDir: env.CLIENT_DIR || path.resolve(root, '..', 'client', 'dist'),
    publicUrl: (env.PUBLIC_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    sharedSecret: env.SHARED_SECRET || 'dev-only-secret-ganti-di-produksi',
    chatbotApiKey: env.CHATBOT_API_KEY || 'dev-chatbot-key',
    demoMode,
    defaultPersonNumber: String(env.DEFAULT_PERSON_NUMBER ?? '478992').trim(),
    linkTtlSeconds: Number(env.LINK_TTL_SECONDS) || 15 * 60,
    sessionTtlSeconds: Number(env.SESSION_TTL_SECONDS) || 8 * 60 * 60,
    maxFileBytes: Number(env.MAX_FILE_BYTES) || 5 * 1024 * 1024,
    maxFiles: Number(env.MAX_FILES) || 5,
    seedOnEmpty: bool(env.SEED_ON_EMPTY, true),
  };
}
