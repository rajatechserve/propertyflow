export interface AppEnv {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigins: string[];
  uploadDir: string;
  swaggerEnabled: boolean;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  razorpayWebhookSecret: string;
  whatsappApiUrl: string;
  whatsappApiToken: string;
  smsApiUrl: string;
  smsApiKey: string;
  appBaseUrl: string;
}

export function validateEnv(raw: Record<string, unknown>): Record<string, unknown> {
  const errors: string[] = [];
  const str = (key: string): string => (typeof raw[key] === 'string' ? (raw[key] as string).trim() : '');
  const nodeEnv = str('NODE_ENV') || 'development';
  const production = nodeEnv === 'production';

  if (!str('DATABASE_URL')) errors.push('DATABASE_URL is required');
  if (str('JWT_SECRET').length < 32) errors.push('JWT_SECRET is required and must be at least 32 characters');
  if (production && !str('CORS_ORIGIN')) errors.push('CORS_ORIGIN is required in production');
  if (production && !str('UPLOAD_DIR')) errors.push('UPLOAD_DIR is required in production');
  const port = str('PORT') || '3000';
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) errors.push('PORT must be a valid port');

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration: ${errors.join('; ')}`);
  }
  return { ...raw, NODE_ENV: nodeEnv, PORT: port };
}

export function loadEnv(source: Record<string, unknown> = process.env): AppEnv {
  const v = validateEnv(source);
  const s = (k: string, d = ''): string => (typeof v[k] === 'string' && v[k] !== '' ? (v[k] as string) : d);
  return {
    nodeEnv: s('NODE_ENV'),
    port: Number(s('PORT')),
    databaseUrl: s('DATABASE_URL'),
    jwtSecret: s('JWT_SECRET'),
    jwtExpiresIn: s('JWT_EXPIRES_IN', '8h'),
    corsOrigins: s('CORS_ORIGIN', 'http://localhost:8080')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    uploadDir: s('UPLOAD_DIR', './uploads'),
    swaggerEnabled: s('SWAGGER_ENABLED', 'true') !== 'false',
    razorpayKeyId: s('RAZORPAY_KEY_ID'),
    razorpayKeySecret: s('RAZORPAY_KEY_SECRET'),
    razorpayWebhookSecret: s('RAZORPAY_WEBHOOK_SECRET'),
    whatsappApiUrl: s('WHATSAPP_API_URL'),
    whatsappApiToken: s('WHATSAPP_API_TOKEN'),
    smsApiUrl: s('SMS_API_URL'),
    smsApiKey: s('SMS_API_KEY'),
    appBaseUrl: s('APP_BASE_URL', 'http://localhost:8080'),
  };
}