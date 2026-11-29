import crypto from 'crypto';
import { ENV } from '../config/env';

const SAFE_ERROR_PATTERNS = [
  /quantity/i,
  /minimum/i,
  /maximum/i,
  /min\b/i,
  /max\b/i,
  /invalid link/i,
  /active order/i,
  /already/i,
  /not eligible/i,
  /refill/i,
  /cancel/i,
  /completed/i,
  /in progress/i,
  /incorrect order/i,
];

const INTERNAL_LEAK_PATTERNS = [
  /https?:\/\/[^\s]+/i,
  /smmfollows|smmpwr|smmwiz|smmfollower/i,
  /api\s*key|invalid\s*key/i,
  /not\s*enough\s*funds|insufficient\s*balance|balance\s*on\s*panel/i,
  /enotfound|econnrefused|etimedout|eai_again|fetch failed|socket hang up/i,
  /localhost|127\.0\.0\.1|:\d{4,5}\b/i,
  /\.(com|net|org|io|site|xyz)\b/i,
];

/**
 * Generates an opaque deterministic public service ID so upstream provider prefixes
 * (e.g. "smmpwr_1842") are never exposed to non-admin users or public visitors.
 */
export function toPublicServiceId(rawId: string): string {
  const idStr = String(rawId || '');
  if (!idStr) return '';
  if (idStr.startsWith('srv_')) return idStr;
  const digest = crypto
    .createHmac('sha256', ENV.JWT_SECRET)
    .update(`svc:${idStr}`)
    .digest('hex')
    .slice(0, 12);
  return `srv_${digest}`;
}

/**
 * Strips upstream domains, URLs, provider names, API key errors, and upstream balance
 * errors before returning messages to customers or API v2 resellers.
 */
export function sanitizeUpstreamError(
  rawMsg?: string,
  fallback: string = 'Service temporarily unavailable. Please try again shortly.'
): string {
  if (!rawMsg || typeof rawMsg !== 'string') return fallback;
  const cleaned = rawMsg.trim();
  if (!cleaned) return fallback;

  if (INTERNAL_LEAK_PATTERNS.some((re) => re.test(cleaned))) {
    return fallback;
  }

  if (SAFE_ERROR_PATTERNS.some((re) => re.test(cleaned))) {
    return cleaned.replace(/\bprovider\b/gi, 'system');
  }

  return fallback;
}

/**
 * Removes all internal upstream provider fields, wholesale costs, and profit margins
 * from order objects before sending them to non-admin users.
 */
export function sanitizeOrderForUser<T extends Record<string, any>>(order: T): Record<string, any> {
  if (!order || typeof order !== 'object') return order;
  const {
    provider: _provider,
    externalOrderId,
    externalServiceId: _externalServiceId,
    originalCost: _originalCost,
    profit: _profit,
    providerResponse: _providerResponse,
    ...rest
  } = order;

  return {
    ...rest,
    serviceId: order.serviceId ? toPublicServiceId(String(order.serviceId)) : order.serviceId,
    canSync: Boolean(externalOrderId),
  };
}
