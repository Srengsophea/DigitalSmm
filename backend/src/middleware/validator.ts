import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';

export const validateBody = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: err.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        });
        return;
      }
      res.status(400).json({ success: false, error: 'Invalid request data' });
    }
  };
};

export const registerSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username cannot exceed 30 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  email: z.string().email('Please provide a valid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100, 'Password is too long'),
  otp: z.string().optional(),
});

export const sendSignupOtpSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username cannot exceed 30 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  email: z.string().email('Please provide a valid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100, 'Password is too long'),
});

export const verifySignupOtpSchema = z.object({
  email: z.string().email('Please provide a valid email address'),
  otp: z.string().min(4, 'Verification code is required').max(10),
});

export const resendOtpSchema = z.object({
  email: z.string().email('Please provide a valid email address'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().min(1, 'Email or username is required'),
});

export const resetPasswordSchema = z.object({
  email: z.string().min(1, 'Email or username is required'),
  otp: z.string().min(4, 'Verification code is required').max(10),
  newPassword: z.string().min(6, 'Password must be at least 6 characters').max(100, 'Password is too long'),
});

export const loginSchema = z.object({
  login: z.string().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
  twoFactorCode: z.string().optional(),
});

export const createOrderSchema = z.object({
  serviceId: z.string().min(1, 'Service ID is required'),
  link: z.string().url('Target URL must be a valid link').or(z.string().min(3, 'Target account/link is required')),
  quantity: z.number().int().positive('Quantity must be a positive number'),
  runs: z.number().int().min(1).max(1000).optional(),
  interval: z.number().int().min(1).max(43200).optional(),
});

export const depositSchema = z.object({
  amount: z.number().min(5, 'Minimum deposit is $5.00').max(10000, 'Maximum single deposit is $10,000.00'),
  method: z.enum(['CRYPTO_USDT', 'CREDIT_CARD', 'PAYPAL', 'STRIPE', 'BANK_TRANSFER']).default('CRYPTO_USDT'),
});

export const updateServiceMarkupSchema = z.object({
  markupPercent: z.number().min(0, 'Markup cannot be negative').max(1000, 'Markup cannot exceed 1000%').optional(),
  fixedIncrease: z.number().min(0, 'Fixed increase cannot be negative').max(1000).optional(),
  platform: z.string().optional(),
  category: z.string().optional(),
  serviceIds: z.array(z.string()).optional(),
});

export const bulkStatusSchema = z.object({
  serviceIds: z.array(z.string()).min(1, 'At least one service ID is required'),
  isActive: z.boolean(),
});

export const updateIndividualServiceSchema = z.object({
  customRate: z.number().min(0, 'Custom rate must be non-negative').optional(),
  markupPercent: z.number().min(0, 'Markup percent must be non-negative').optional(),
  isActive: z.boolean().optional(),
});

export const updateProviderSettingsSchema = z
  .object({
    apiKey: z.string().min(10, 'Provider API key is invalid').optional(),
    apiUrl: z.string().url('Invalid API URL').optional(),
    defaultMarkupPercent: z.number().min(0).max(1000).optional(),
    siteName: z.string().max(100).optional(),
    supportEmail: z.string().max(120).optional(),
    supportHours: z.string().max(100).optional(),
    supportTelegram: z.string().max(200).optional(),
    supportTelegramLabel: z.string().max(60).optional(),
    adminTelegram: z.string().max(200).optional(),
    adminTelegramLabel: z.string().max(60).optional(),
    telegramChannel: z.string().max(200).optional(),
    announcementEnabled: z.boolean().optional(),
    announcementText: z.string().max(500).optional(),
    announcementType: z.enum(['info', 'success', 'warning', 'promo']).optional(),
    platformLayout: z.enum(['rows_3', 'wrap', 'single_row', 'compact_grid']).optional(),
    hiddenPlatforms: z.array(z.string()).optional(),
    platformOrder: z.array(z.string()).optional(),
    showPlatformBar: z.boolean().optional(),
    telegramBotToken: z.string().max(200).optional(),
    telegramAdminChatId: z.string().max(100).optional(),
    notifyOnOrder: z.boolean().optional(),
    notifyOnDeposit: z.boolean().optional(),
    notifyOnTicket: z.boolean().optional(),
    notifyOnOrderError: z.boolean().optional(),
  })
  .passthrough();

const safePublicHttpUrl = z
  .string()
  .url('Valid URL is required')
  .refine((raw) => {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '0.0.0.0' ||
        host === '::1' ||
        host.startsWith('169.254.') ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }, 'Provider URL must be a public HTTP/HTTPS endpoint');

export const adjustUserBalanceSchema = z.object({
  userId: z.string().min(1, 'User ID is required').max(100),
  amount: z.coerce
    .number()
    .finite('Amount must be a finite number')
    .refine((v) => v !== 0, 'Adjustment amount cannot be zero')
    .refine((v) => Math.abs(v) <= 100000, 'Single adjustment cannot exceed $100,000'),
  reason: z.string().max(300, 'Reason cannot exceed 300 characters').optional(),
});

export const toggleUserStatusSchema = z.object({
  userId: z.string().min(1, 'User ID is required').max(100),
  status: z.enum(['active', 'suspended'], {
    errorMap: () => ({ message: 'Status must be active or suspended' }),
  }),
});

export const addProviderSchema = z.object({
  name: z.string().trim().min(2, 'Provider name is required').max(80),
  apiUrl: safePublicHttpUrl,
  apiKey: z.string().trim().min(6, 'Provider API key is required').max(256),
  status: z.enum(['active', 'disabled']).optional(),
  isDefault: z.boolean().optional(),
});

export const updateProviderSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  apiUrl: safePublicHttpUrl.optional(),
  apiKey: z.string().trim().min(6).max(256).optional(),
  status: z.enum(['active', 'disabled']).optional(),
  isDefault: z.boolean().optional(),
});

export const notificationSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  message: z.string().trim().min(1, 'Message is required').max(2000),
  type: z.enum(['update', 'promo', 'alert', 'maintenance']).optional(),
  link: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
});

export const updateNotificationSchema = notificationSchema.partial();

export const khqrGenerateSchema = z.object({
  amount: z.coerce.number().finite().min(1, 'Minimum deposit is $1.00').max(10000, 'Maximum deposit is $10,000'),
  currency: z.enum(['USD', 'KHR']).default('USD'),
});

export const khqrVerifySchema = z.object({
  md5: z.string().trim().regex(/^[0-9a-fA-F]{32}$/, 'Valid 32-character MD5 hash is required'),
});
