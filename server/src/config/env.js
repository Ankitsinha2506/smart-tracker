import 'dotenv/config';
import Joi from 'joi';

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(5000),
  MONGODB_URI: Joi.string().required(),
  CLIENT_URL: Joi.string().uri().required(),
  CLIENT_ADDITIONAL_ORIGINS: Joi.string().allow('').custom((input, helpers) => {
    try {
      for (const entry of input.split(',').map((item) => item.trim()).filter(Boolean)) {
        const url = new URL(entry);
        if (!['http:', 'https:'].includes(url.protocol) || url.origin !== entry) return helpers.error('any.invalid');
      }
      return input;
    } catch { return helpers.error('any.invalid'); }
  }).default(''),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
  ENCRYPTION_KEY: Joi.string().length(64).hex().required(),
  LOG_LEVEL: Joi.string().default('info'),
  RESEND_API_KEY: Joi.string().trim().allow('').optional(),
  MAIL_PROVIDER: Joi.string().valid('auto', 'resend', 'smtp').default('auto'),
  SMTP_HOST: Joi.string().allow('').optional(),
  SMTP_PORT: Joi.number().port().default(587),
  SMTP_SECURE: Joi.boolean().default(false),
  SMTP_USER: Joi.string().allow('').optional(),
  SMTP_PASSWORD: Joi.string().allow('').optional(),
  MAIL_FROM: Joi.string().email().allow('').optional(),
  MAIL_FROM_NAME: Joi.string().max(120).default('Nexus Corporate Training Center'),
  FRONTEND_RESET_URL: Joi.string().uri({ scheme: ['http', 'https'] }).empty('').optional(),
  TWILIO_ACCOUNT_SID: Joi.string().allow('').optional(),
  TWILIO_AUTH_TOKEN: Joi.string().allow('').optional(),
  TWILIO_FROM_NUMBER: Joi.string().allow('').optional(),
  TWILIO_WHATSAPP_FROM: Joi.string().allow('').optional(),
  TWILIO_WHATSAPP_STUDENT_CONTENT_SID: Joi.string().allow('').optional(),
  TWILIO_WHATSAPP_OWNER_CONTENT_SID: Joi.string().allow('').optional(),
  API_PUBLIC_URL: Joi.string().uri().allow('').optional(),
}).unknown();

const { value, error } = schema.validate(process.env, { abortEarly: false });
if (error) throw new Error(`Invalid environment configuration: ${error.message}`);

const resetUrl = new URL(value.FRONTEND_RESET_URL || '/reset-password', value.CLIENT_URL);
if (value.NODE_ENV === 'production' && (
  resetUrl.protocol !== 'https:' || /^(localhost|.*\.localhost|127\..*|0\.0\.0\.0|\[::1\])$/i.test(resetUrl.hostname)
)) {
  throw new Error('Set FRONTEND_RESET_URL to the public HTTPS reset page or set CLIENT_URL to the deployed frontend.');
}

export const env = Object.freeze({
  nodeEnv: value.NODE_ENV,
  port: value.PORT,
  mongoUri: value.MONGODB_URI,
  clientUrl: value.CLIENT_URL,
  clientOrigins: Object.freeze([...new Set([
    new URL(value.CLIENT_URL).origin,
    ...value.CLIENT_ADDITIONAL_ORIGINS.split(',').map((item) => item.trim()).filter(Boolean),
  ])]),
  jwtAccessSecret: value.JWT_ACCESS_SECRET,
  jwtRefreshSecret: value.JWT_REFRESH_SECRET,
  jwtAccessExpiresIn: value.JWT_ACCESS_EXPIRES_IN,
  jwtRefreshExpiresIn: value.JWT_REFRESH_EXPIRES_IN,
  encryptionKey: value.ENCRYPTION_KEY,
  logLevel: value.LOG_LEVEL,
  resendApiKey: value.RESEND_API_KEY || undefined,
  mailProvider: value.MAIL_PROVIDER,
  smtpHost: value.SMTP_HOST || undefined,
  smtpPort: value.SMTP_PORT,
  smtpSecure: value.SMTP_SECURE,
  smtpUser: value.SMTP_USER,
  smtpPassword: value.SMTP_PASSWORD,
  mailFrom: value.MAIL_FROM,
  mailFromName: value.MAIL_FROM_NAME,
  frontendResetUrl: resetUrl.href,
  twilioAccountSid: value.TWILIO_ACCOUNT_SID || undefined,
  twilioAuthToken: value.TWILIO_AUTH_TOKEN || undefined,
  twilioFromNumber: value.TWILIO_FROM_NUMBER || undefined,
  twilioWhatsAppFrom: value.TWILIO_WHATSAPP_FROM || undefined,
  twilioWhatsAppStudentContentSid: value.TWILIO_WHATSAPP_STUDENT_CONTENT_SID || undefined,
  twilioWhatsAppOwnerContentSid: value.TWILIO_WHATSAPP_OWNER_CONTENT_SID || undefined,
  apiPublicUrl: value.API_PUBLIC_URL?.replace(/\/$/, '') || undefined,
});
