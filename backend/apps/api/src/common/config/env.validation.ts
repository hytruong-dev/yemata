import { z } from 'zod';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://zomate:zomate_secret@localhost:5432/zomate'),
  DIRECT_URL: z.string().optional().default(''),
  DATABASE_SSL: z.string().optional().default('false'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().default(6379),
  REDIS_PASSWORD: z.string().optional().default(''),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-only-access-secret-min-32-chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  APP_PUBLIC_URL: z.string().default('http://localhost:3000'),
  API_PUBLIC_URL: z.string().optional().default('http://localhost:4000'),
  MEDIA_STORAGE_DRIVER: z.enum(['auto', 'local', 'supabase']).default('auto'),
  SUPABASE_STORAGE_BUCKET: z.string().optional().default(''),
  S3_BUCKET: z.string().optional().default('zomate-media'),
  S3_PUBLIC_URL: z.string().optional().default('http://localhost:4000/uploads'),

  // Free Android SMS Gateway (sms-gate.app) & VN SMS Gateways (eSMS.vn / SpeedSMS.vn)
  SMS_DRIVER: z.enum(['auto', 'android_gateway', 'esms', 'speedsms', 'console']).default('auto'),
  SMS_REQUIRE_REAL: z.string().optional().default('false'),
  SMS_OTP_COOLDOWN_SECONDS: z.coerce.number().int().min(0).max(300).default(60),
  ANDROID_SMS_GATEWAY_USERNAME: z.string().optional().default(''),
  ANDROID_SMS_GATEWAY_PASSWORD: z.string().optional().default(''),
  ESMS_API_KEY: z.string().optional().default(''),
  ESMS_SECRET_KEY: z.string().optional().default(''),
  ESMS_BRANDNAME: z.string().optional().default(''),
  ESMS_SMS_TYPE: z.string().optional().default(''),
  ESMS_SANDBOX: z.string().optional().default('false'),
  SPEEDSMS_ACCESS_TOKEN: z.string().optional().default(''),
  SPEEDSMS_SMS_TYPE: z.coerce.number().int().min(1).max(8).default(2),
  SPEEDSMS_SENDER: z.string().optional().default(''),
});

export type EnvConfig = z.infer<typeof EnvSchema>;

export function validateEnv(raw: Record<string, unknown>): EnvConfig {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `Invalid environment configuration: ${parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ')}`,
    );
  }
  return parsed.data;
}

