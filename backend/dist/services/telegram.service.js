"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramService = void 0;
const https_1 = __importDefault(require("https"));
const db_service_1 = require("./db.service");
/**
 * Lightweight, non-blocking Telegram Bot notification client using IPv4 HTTPS
 * so VPS IPv6 stalls never block user-facing requests.
 */
class TelegramService {
    static instance;
    constructor() { }
    static getInstance() {
        if (!TelegramService.instance) {
            TelegramService.instance = new TelegramService();
        }
        return TelegramService.instance;
    }
    getConfig() {
        const db = db_service_1.DatabaseService.getInstance();
        const botToken = (db.getSettingValue('telegram_bot_token') || '').trim();
        const chatId = (db.getSettingValue('telegram_admin_chat_id') || '').trim();
        return {
            botToken,
            chatId,
            notifyOnOrder: db.getSettingValue('notify_on_order') !== 'false',
            notifyOnDeposit: db.getSettingValue('notify_on_deposit') !== 'false',
            notifyOnTicket: db.getSettingValue('notify_on_ticket') !== 'false',
            notifyOnOrderError: db.getSettingValue('notify_on_order_error') !== 'false',
        };
    }
    escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }
    sendMessage(htmlText, overrideToken, overrideChatId) {
        const cfg = this.getConfig();
        const token = (overrideToken || cfg.botToken).trim();
        const chatId = (overrideChatId || cfg.chatId).trim();
        if (!token || !chatId) {
            return Promise.resolve({ ok: false, error: 'Telegram Bot Token or Chat ID is not configured' });
        }
        const payload = JSON.stringify({
            chat_id: chatId,
            text: htmlText,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
        });
        return new Promise((resolve) => {
            const req = https_1.default.request({
                hostname: 'api.telegram.org',
                port: 443,
                path: `/bot${token}/sendMessage`,
                method: 'POST',
                family: 4,
                timeout: 8000,
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(payload, 'utf8'),
                },
            }, (res) => {
                const chunks = [];
                res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
                res.on('end', () => {
                    try {
                        const json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                        if (json.ok) {
                            resolve({ ok: true });
                        }
                        else {
                            resolve({ ok: false, error: json.description || `HTTP ${res.statusCode}` });
                        }
                    }
                    catch {
                        resolve({ ok: false, error: `Invalid Telegram response (HTTP ${res.statusCode})` });
                    }
                });
            });
            req.on('timeout', () => {
                req.destroy();
                resolve({ ok: false, error: 'Telegram API timed out' });
            });
            req.on('error', (err) => {
                resolve({ ok: false, error: err.message || 'Network error' });
            });
            req.write(payload);
            req.end();
        });
    }
    fireAndForget(htmlText) {
        this.sendMessage(htmlText).catch(() => { });
    }
    notifyNewOrder(params) {
        const cfg = this.getConfig();
        if (!cfg.botToken || !cfg.chatId || !cfg.notifyOnOrder)
            return;
        const msg = [
            `<b>🛒 New Order Placed</b>`,
            `• <b>User:</b> ${this.escapeHtml(params.username)}`,
            `• <b>Order:</b> <code>#${this.escapeHtml(params.orderId.slice(0, 8))}</code> (Provider #${this.escapeHtml(params.externalOrderId || '-')})`,
            `• <b>Provider:</b> ${this.escapeHtml(params.provider.toUpperCase())}`,
            `• <b>Service:</b> ${this.escapeHtml(params.serviceName.slice(0, 80))}`,
            `• <b>Qty:</b> ${params.quantity.toLocaleString()} | <b>Charge:</b> $${params.charge.toFixed(4)} | <b>Profit:</b> $${params.profit.toFixed(4)}`,
        ].join('\n');
        this.fireAndForget(msg);
    }
    notifyDeposit(params) {
        const cfg = this.getConfig();
        if (!cfg.botToken || !cfg.chatId || !cfg.notifyOnDeposit)
            return;
        const msg = [
            `<b>💰 Wallet Top-Up Confirmed</b>`,
            `• <b>User:</b> ${this.escapeHtml(params.username)}`,
            `• <b>Amount:</b> +$${params.amount.toFixed(3)}`,
            `• <b>Method:</b> ${this.escapeHtml(params.method)}`,
            `• <b>New Balance:</b> $${params.newBalance.toFixed(3)}`,
            params.reference ? `• <b>Ref:</b> <code>${this.escapeHtml(params.reference)}</code>` : '',
        ]
            .filter(Boolean)
            .join('\n');
        this.fireAndForget(msg);
    }
    notifyNewTicket(params) {
        const cfg = this.getConfig();
        if (!cfg.botToken || !cfg.chatId || !cfg.notifyOnTicket)
            return;
        const msg = [
            `<b>🎫 New Support Ticket #${params.ticketNumber}</b>`,
            `• <b>User:</b> ${this.escapeHtml(params.username)}`,
            `• <b>Topic:</b> ${this.escapeHtml(params.subjectType)}${params.subType ? ` / ${this.escapeHtml(params.subType)}` : ''}`,
            params.orderIds ? `• <b>Orders:</b> <code>${this.escapeHtml(params.orderIds)}</code>` : '',
            `• <b>Message:</b> ${this.escapeHtml(params.message.slice(0, 300))}`,
        ]
            .filter(Boolean)
            .join('\n');
        this.fireAndForget(msg);
    }
    notifyOrderErrorRefund(params) {
        const cfg = this.getConfig();
        if (!cfg.botToken || !cfg.chatId || !cfg.notifyOnOrderError)
            return;
        const msg = [
            `<b>⚠️ Order ${this.escapeHtml(params.status)} &amp; Auto-Refunded</b>`,
            `• <b>Order:</b> <code>#${this.escapeHtml(params.orderId.slice(0, 8))}</code> (${this.escapeHtml(params.provider.toUpperCase())})`,
            params.username ? `• <b>User:</b> ${this.escapeHtml(params.username)}` : '',
            `• <b>Refunded:</b> $${params.refundAmount.toFixed(4)}`,
            `• <b>Service:</b> ${this.escapeHtml(params.serviceName.slice(0, 80))}`,
        ]
            .filter(Boolean)
            .join('\n');
        this.fireAndForget(msg);
    }
}
exports.TelegramService = TelegramService;
