import rateLimit from 'express-rate-limit';

const proxyValidateConfig = {
  xForwardedForHeader: false,
  default: true,
};

// Global API rate limit: 120 requests per minute
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  validate: proxyValidateConfig,
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again in a minute.',
  },
});

// Auth endpoints rate limit: 30 attempts per 15 minutes (Anti-Brute Force)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  validate: proxyValidateConfig,
  message: {
    success: false,
    error: 'Too many authentication attempts from this IP address. Please wait 15 minutes.',
  },
});

// Strict Email OTP Dispatch Limiter: max 5 OTP requests per 15 minutes (Anti-Email Flooding / SMTP exhaustion)
export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  validate: proxyValidateConfig,
  message: {
    success: false,
    error: 'Verification code request limit reached. Please wait 15 minutes before requesting more codes.',
  },
});

// Order placement rate limit: 30 orders per minute
export const orderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  validate: proxyValidateConfig,
  message: {
    success: false,
    error: 'Order rate limit exceeded. Please wait a moment before creating more orders.',
  },
});

// Support ticket creation rate limit: 10 tickets per 15 minutes (Anti-Spam / Flooding)
export const ticketLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  validate: proxyValidateConfig,
  message: {
    success: false,
    error: 'Ticket submission limit reached. Please wait a few minutes before submitting more support tickets.',
  },
});

// Admin endpoint rate limit: 120 requests per minute per IP
export const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  validate: proxyValidateConfig,
  message: {
    success: false,
    error: 'Admin request rate limit exceeded. Please wait a moment.',
  },
});

// KHQR payment endpoint rate limit: 25 requests per minute per IP
export const khqrLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  validate: proxyValidateConfig,
  message: {
    success: false,
    error: 'Too many payment verification requests. Please wait a moment.',
  },
});

