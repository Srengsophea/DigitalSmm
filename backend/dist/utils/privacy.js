"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isEncryptedField = isEncryptedField;
exports.encryptField = encryptField;
exports.decryptField = decryptField;
exports.hashLookupValue = hashLookupValue;
exports.maskEmail = maskEmail;
exports.toAdminUserSummary = toAdminUserSummary;
exports.toPublicServiceId = toPublicServiceId;
exports.sanitizeUpstreamError = sanitizeUpstreamError;
exports.sanitizeOrderForUser = sanitizeOrderForUser;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
const encryption_service_1 = require("../services/encryption.service");
const ENCRYPTED_FORMAT_REGEX = /^[0-9a-f]{32}:[0-9a-f]{32}:[0-9a-f]*$/i;
function isEncryptedField(value) {
    return typeof value === 'string' && ENCRYPTED_FORMAT_REGEX.test(value);
}
function encryptField(value) {
    if (!value || typeof value !== 'string')
        return undefined;
    if (isEncryptedField(value))
        return value;
    return encryption_service_1.EncryptionService.encryptToString(value);
}
function decryptField(value) {
    if (!value || typeof value !== 'string')
        return undefined;
    if (!isEncryptedField(value))
        return value;
    try {
        return encryption_service_1.EncryptionService.decryptFromString(value);
    }
    catch {
        return value;
    }
}
function hashLookupValue(value) {
    return crypto_1.default.createHmac('sha256', env_1.ENV.ENCRYPTION_KEY).update(value).digest('hex');
}
function maskEmail(email) {
    if (!email || !email.includes('@'))
        return '***';
    const [local, domain] = email.split('@');
    if (!local || !domain)
        return '***';
    const visible = local.length <= 2 ? local[0] : `${local.slice(0, 2)}`;
    const tail = local.length > 3 ? local.slice(-1) : '';
    return `${visible}***${tail}@${domain}`;
}
function toAdminUserSummary(safeUser) {
    const { passwordHash: _pw, twoFactorSecret: _tfa, failedLoginAttempts: _fla, lockoutUntil: _lu, tokenVersion: _tv, apiKey, email, ...rest } = safeUser;
    return {
        ...rest,
        email: maskEmail(email),
        apiKeyMasked: apiKey ? encryption_service_1.EncryptionService.maskKey(apiKey) : '********',
    };
}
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
function toPublicServiceId(rawId) {
    const idStr = String(rawId || '');
    if (!idStr)
        return '';
    if (idStr.startsWith('srv_'))
        return idStr;
    const digest = crypto_1.default
        .createHmac('sha256', env_1.ENV.JWT_SECRET)
        .update(`svc:${idStr}`)
        .digest('hex')
        .slice(0, 12);
    return `srv_${digest}`;
}
/**
 * Strips upstream domains, URLs, provider names, API key errors, and upstream balance
 * errors before returning messages to customers or API v2 resellers.
 */
function sanitizeUpstreamError(rawMsg, fallback = 'Service temporarily unavailable. Please try again shortly.') {
    if (!rawMsg || typeof rawMsg !== 'string')
        return fallback;
    const cleaned = rawMsg.trim();
    if (!cleaned)
        return fallback;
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
function sanitizeOrderForUser(order) {
    if (!order || typeof order !== 'object')
        return order;
    const { provider: _provider, externalOrderId, externalServiceId: _externalServiceId, originalCost: _originalCost, profit: _profit, providerResponse: _providerResponse, ...rest } = order;
    return {
        ...rest,
        serviceId: order.serviceId ? toPublicServiceId(String(order.serviceId)) : order.serviceId,
        canSync: Boolean(externalOrderId),
    };
}
