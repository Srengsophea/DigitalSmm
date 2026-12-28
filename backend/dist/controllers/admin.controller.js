"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminController = void 0;
const db_service_1 = require("../services/db.service");
const provider_service_1 = require("../services/provider.service");
const telegram_service_1 = require("../services/telegram.service");
const encryption_service_1 = require("../services/encryption.service");
const orders_controller_1 = require("./orders.controller");
const env_1 = require("../config/env");
const privacy_1 = require("../utils/privacy");
let cachedProviderBalances = null;
const PROVIDER_BALANCE_CACHE_MS = 25_000;
class AdminController {
    /**
     * Get high-level system analytics & live provider balance
     */
    static async getStats(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const forceRefresh = req.query.refresh === 'true';
        const users = db.getUsers();
        const orders = db.getOrders();
        const services = await db.getServicesAsync();
        // Only compute revenue & costs on billable orders (exclude canceled and refunded)
        const billableOrders = orders.filter((o) => o.status !== 'CANCELED' && !o.isRefunded);
        const totalRevenue = billableOrders.reduce((sum, o) => sum + (o.charge || 0), 0);
        const totalCost = billableOrders.reduce((sum, o) => sum + (o.originalCost || 0), 0);
        const estimatedProfit = totalRevenue - totalCost;
        const profitMargin = totalRevenue > 0 ? Number(((estimatedProfit / totalRevenue) * 100).toFixed(1)) : 0;
        const lossMakingServices = services.filter((s) => s.customRate < s.originalRate).length;
        // Check live balances for all configured providers (short 25s cache unless refresh=true)
        const providersList = db.getProviders();
        const providerService = provider_service_1.ProviderService.getInstance();
        let providersWithBalance;
        if (!forceRefresh && cachedProviderBalances && Date.now() - cachedProviderBalances.at < PROVIDER_BALANCE_CACHE_MS) {
            providersWithBalance = cachedProviderBalances.data;
        }
        else {
            providersWithBalance = await Promise.all(providersList.map(async (p) => {
                try {
                    const bal = await providerService.getBalance(p.id);
                    return {
                        id: p.id,
                        name: p.name,
                        status: 'CONNECTED',
                        balance: bal.balance,
                        currency: bal.currency,
                    };
                }
                catch (err) {
                    return {
                        id: p.id,
                        name: p.name,
                        status: 'ERROR',
                        balance: '0.00',
                        currency: 'USD',
                        error: err.message,
                    };
                }
            }));
            cachedProviderBalances = { at: Date.now(), data: providersWithBalance };
        }
        const totalProviderBalance = Number(providersWithBalance
            .reduce((sum, p) => sum + (parseFloat(p.balance) || 0), 0)
            .toFixed(3));
        const primaryProvider = providersWithBalance.find((p) => p.isDefault) ||
            providersWithBalance[0] || {
            id: 'none',
            name: 'No Provider',
            status: 'DISCONNECTED',
            balance: '0.00',
            currency: 'USD',
        };
        const orderCounts = {
            total: orders.length,
            completed: orders.filter((o) => o.status === 'COMPLETED').length,
            processing: orders.filter((o) => o.status === 'PROCESSING' || o.status === 'IN_PROGRESS').length,
            pending: orders.filter((o) => o.status === 'PENDING').length,
            canceled: orders.filter((o) => o.status === 'CANCELED').length,
            refunded: orders.filter((o) => o.isRefunded).length,
        };
        res.json({
            success: true,
            stats: {
                totalUsers: users.length,
                totalOrders: orders.length,
                totalServices: services.length,
                activeServices: services.filter((s) => s.isActive).length,
                totalRevenue: Number(totalRevenue.toFixed(3)),
                totalCost: Number(totalCost.toFixed(3)),
                estimatedProfit: Number(estimatedProfit.toFixed(3)),
                profitMargin,
                lossMakingServices,
                totalProviderBalance,
                orderCounts,
                provider: primaryProvider,
                providers: providersWithBalance,
            },
        });
    }
    /**
     * List all registered users (with private fields stripped, emails/API keys masked, and order/spend stats)
     */
    static async getAllUsers(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const allOrders = db.getOrders();
        const allTransactions = db.getTransactions();
        const allTickets = db.getTickets();
        const users = db.getUsers().map((u) => {
            const userOrders = allOrders.filter((o) => o.userId === u.id);
            const billableOrders = userOrders.filter((o) => o.status !== 'CANCELED' && !o.isRefunded);
            const totalSpent = Number(billableOrders.reduce((sum, o) => sum + (o.charge || 0), 0).toFixed(3));
            const lastOrderAt = userOrders.length > 0
                ? userOrders.reduce((latest, o) => (o.createdAt > latest ? o.createdAt : latest), userOrders[0].createdAt)
                : null;
            return {
                ...(0, privacy_1.toAdminUserSummary)((0, db_service_1.toSafeUser)(u)),
                totalOrders: userOrders.length,
                totalSpent,
                lastOrderAt,
                transactionCount: allTransactions.filter((t) => t.userId === u.id).length,
                ticketCount: allTickets.filter((t) => t.userId === u.id).length,
            };
        });
        res.json({ success: true, total: users.length, users });
    }
    /**
     * Get full account overview for a single user: profile summary, orders, transactions, and tickets
     */
    static async getUserDetails(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const userId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const targetUser = db.getUserById(userId);
        if (!targetUser) {
            res.status(404).json({ success: false, error: 'User not found' });
            return;
        }
        const orders = db
            .getOrdersByUserId(userId)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const transactions = db
            .getTransactionsByUserId(userId)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const tickets = db
            .getTicketsByUserId(userId)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const billableOrders = orders.filter((o) => o.status !== 'CANCELED' && !o.isRefunded);
        const totalSpent = Number(billableOrders.reduce((sum, o) => sum + (o.charge || 0), 0).toFixed(3));
        const totalProfit = Number(billableOrders.reduce((sum, o) => sum + (o.profit || 0), 0).toFixed(3));
        res.json({
            success: true,
            user: {
                ...(0, privacy_1.toAdminUserSummary)((0, db_service_1.toSafeUser)(targetUser)),
                totalOrders: orders.length,
                totalSpent,
                totalProfit,
            },
            orders,
            transactions,
            tickets,
        });
    }
    /**
     * Adjust user balance by admin
     */
    static async adjustUserBalance(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { userId, amount, reason } = req.body;
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount)) {
            res.status(400).json({ success: false, error: 'Valid amount is required' });
            return;
        }
        const targetUser = db.getUserById(userId);
        if (!targetUser) {
            res.status(404).json({ success: false, error: 'User not found' });
            return;
        }
        const result = await db.adjustUserBalance(userId, numAmount, 'ADMIN_ADJUSTMENT', `ADMIN-${Date.now()}`, reason || `Manual adjustment by administrator ${req.user?.username}`);
        if (!result.success) {
            res.status(400).json({ success: false, error: result.error });
            return;
        }
        await db.logAudit('ADMIN_BALANCE_ADJUST', `Admin ${req.user?.username} adjusted balance of ${targetUser.username} by $${numAmount.toFixed(3)} (${reason || 'No note'})`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({
            success: true,
            message: `Balance updated successfully for ${targetUser.username}`,
            newBalance: result.newBalance,
        });
    }
    /**
     * Toggle user account status (active / suspended)
     */
    static async toggleUserStatus(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { userId, status } = req.body;
        const targetUser = db.getUserById(userId);
        if (!targetUser) {
            res.status(404).json({ success: false, error: 'User not found' });
            return;
        }
        if (targetUser.id === req.user?.id) {
            res.status(400).json({ success: false, error: 'Cannot change status of your own account' });
            return;
        }
        if (targetUser.role === 'ADMIN') {
            res.status(400).json({ success: false, error: 'Cannot suspend admin accounts' });
            return;
        }
        const updated = await db.updateUser(userId, { status });
        await db.logAudit('USER_STATUS_CHANGE', `Admin ${req.user?.username} changed status of ${targetUser.username} to ${status}`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({
            success: true,
            message: `User status changed to ${status}`,
            user: updated ? (0, privacy_1.toAdminUserSummary)((0, db_service_1.toSafeUser)(updated)) : null,
        });
    }
    /**
     * Get all orders with full provider details and optional filters
     */
    static async getAllOrders(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        let orders = db.getOrders();
        const forceSync = req.query.forceSync === 'true';
        try {
            orders = await orders_controller_1.OrdersController.syncActiveOrders(orders, forceSync);
        }
        catch (err) {
            console.warn('Auto live-sync active orders for admin warning:', err.message);
        }
        const userIdFilter = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
        const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
        const providerFilter = typeof req.query.provider === 'string' ? req.query.provider.trim().toLowerCase() : '';
        const searchFilter = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
        if (userIdFilter) {
            orders = orders.filter((o) => o.userId === userIdFilter);
        }
        if (statusFilter && statusFilter !== 'ALL') {
            orders = orders.filter((o) => String(o.status || '').toUpperCase() === statusFilter);
        }
        if (providerFilter && providerFilter !== 'all') {
            orders = orders.filter((o) => String(o.provider || 'smmfollows').toLowerCase() === providerFilter);
        }
        if (searchFilter) {
            orders = orders.filter((o) => o.id.toLowerCase().includes(searchFilter) ||
                String(o.username || '').toLowerCase().includes(searchFilter) ||
                String(o.serviceName || '').toLowerCase().includes(searchFilter) ||
                String(o.link || '').toLowerCase().includes(searchFilter) ||
                String(o.externalOrderId || '').toLowerCase().includes(searchFilter));
        }
        orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        res.json({ success: true, total: orders.length, orders });
    }
    /**
     * Update individual service
     */
    static async updateService(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const { customRate, markupPercent, isActive } = req.body;
        const updated = await db.updateService(id, {
            ...(customRate !== undefined ? { customRate: parseFloat(customRate) } : {}),
            ...(markupPercent !== undefined ? { markupPercent: parseFloat(markupPercent) } : {}),
            ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        });
        if (!updated) {
            res.status(404).json({ success: false, error: 'Service not found' });
            return;
        }
        res.json({ success: true, service: updated });
    }
    /**
     * Batch update markup percentage or fixed increase for services (all, by platform, by category, or selected)
     */
    static async batchUpdateMarkup(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { markupPercent, fixedIncrease, platform, category, serviceIds } = req.body;
        const numMarkup = markupPercent !== undefined ? parseFloat(markupPercent) : undefined;
        const numIncrease = fixedIncrease !== undefined ? parseFloat(fixedIncrease) : undefined;
        if (numMarkup === undefined && numIncrease === undefined) {
            res.status(400).json({ success: false, error: 'Provide either markupPercent or fixedIncrease' });
            return;
        }
        const result = await db.batchUpdateMarkup({
            markupPercent: numMarkup,
            fixedIncrease: numIncrease,
            platform,
            category,
            serviceIds,
        });
        const targetDesc = serviceIds?.length
            ? `${serviceIds.length} selected services`
            : platform
                ? `platform '${platform}'`
                : category
                    ? `category '${category}'`
                    : 'all catalog services';
        const ruleDesc = numMarkup !== undefined ? `+${numMarkup}% margin` : `+$${numIncrease?.toFixed(4)} fixed margin`;
        await db.logAudit('MARKUP_UPDATED', `Admin ${req.user?.username} updated profit margin to ${ruleDesc} for ${targetDesc} (${result.updatedCount} items)`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({
            success: true,
            message: `Profit margin updated (${ruleDesc}) across ${result.updatedCount} services`,
            updatedCount: result.updatedCount,
        });
    }
    /**
     * Auto-fix services selling at loss by enforcing a safety profit floor (default +25%)
     */
    static async autoFixMargins(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const minMargin = req.body?.minMargin !== undefined ? parseFloat(req.body.minMargin) : 25;
        const result = await db.autoFixLossMakingServices(minMargin);
        await db.logAudit('MARKUP_AUTO_FIX', `Admin ${req.user?.username} auto-fixed ${result.updatedCount} services with minimum +${minMargin}% safety margin floor`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({
            success: true,
            message: `Successfully enforced +${minMargin}% profit margin across ${result.updatedCount} services`,
            updatedCount: result.updatedCount,
            fixedServices: result.fixedServices,
        });
    }
    /**
     * Bulk toggle services active/disabled status
     */
    static async bulkUpdateServiceStatus(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { serviceIds, isActive } = req.body;
        const count = await db.bulkUpdateStatus(serviceIds, Boolean(isActive));
        await db.logAudit('SERVICE_STATUS_CHANGE', `Admin ${req.user?.username} set status to ${isActive ? 'ACTIVE' : 'DISABLED'} for ${count} services`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({
            success: true,
            message: `Successfully set ${count} services to ${isActive ? 'ACTIVE' : 'DISABLED'}`,
            updatedCount: count,
        });
    }
    /**
     * Get settings with encrypted sensitive values masked
     */
    static async getSettings(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const rawKey = db.getSettingValue('smmfollows_api_key') || env_1.ENV.SMMFOLLOWS_API_KEY;
        const rawUrl = db.getSettingValue('smmfollows_api_url') || env_1.ENV.SMMFOLLOWS_API_URL;
        const markup = db.getSettingValue('default_markup_percent') || env_1.ENV.DEFAULT_MARKUP_PERCENT.toString();
        const bakongAccountId = db.getSettingValue('bakong_account_id') || env_1.ENV.BAKONG_ACCOUNT_ID;
        const bakongMerchantName = db.getSettingValue('bakong_merchant_name') || env_1.ENV.BAKONG_MERCHANT_NAME;
        const bakongMerchantCity = db.getSettingValue('bakong_merchant_city') || env_1.ENV.BAKONG_MERCHANT_CITY;
        const botTokenRaw = db.getSettingValue('telegram_bot_token') || '';
        const publicCfg = db.getPublicSiteConfig();
        res.json({
            success: true,
            settings: {
                smmfollows_api_key_masked: encryption_service_1.EncryptionService.maskKey(rawKey),
                smmfollows_api_url: rawUrl,
                default_markup_percent: parseFloat(markup),
                site_name: publicCfg.siteName,
                support_email: publicCfg.supportEmail,
                support_hours: publicCfg.supportHours,
                support_telegram: publicCfg.supportTelegram,
                support_telegram_label: publicCfg.supportTelegramLabel,
                admin_telegram: publicCfg.adminTelegram,
                admin_telegram_label: publicCfg.adminTelegramLabel,
                telegram_channel: publicCfg.telegramChannel,
                announcement_enabled: publicCfg.announcementEnabled,
                announcement_text: publicCfg.announcementText,
                announcement_type: publicCfg.announcementType,
                platform_layout: publicCfg.platformLayout,
                hidden_platforms: publicCfg.hiddenPlatforms,
                platform_order: publicCfg.platformOrder,
                show_platform_bar: publicCfg.showPlatformBar,
                telegram_bot_token_masked: botTokenRaw ? encryption_service_1.EncryptionService.maskKey(botTokenRaw) : '',
                telegram_bot_configured: Boolean(botTokenRaw),
                telegram_admin_chat_id: db.getSettingValue('telegram_admin_chat_id') || '',
                notify_on_order: db.getSettingValue('notify_on_order') !== 'false',
                notify_on_deposit: db.getSettingValue('notify_on_deposit') !== 'false',
                notify_on_ticket: db.getSettingValue('notify_on_ticket') !== 'false',
                notify_on_order_error: db.getSettingValue('notify_on_order_error') !== 'false',
                bakong_account_id: bakongAccountId,
                bakong_merchant_name: bakongMerchantName,
                bakong_merchant_city: bakongMerchantCity,
            },
        });
    }
    /**
     * Update provider, branding, Telegram contact, and notification settings
     */
    static async updateSettings(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { apiKey, apiUrl, defaultMarkupPercent, siteName, supportEmail, supportHours, supportTelegram, supportTelegramLabel, adminTelegram, adminTelegramLabel, telegramChannel, announcementEnabled, announcementText, announcementType, platformLayout, hiddenPlatforms, platformOrder, showPlatformBar, telegramBotToken, telegramAdminChatId, notifyOnOrder, notifyOnDeposit, notifyOnTicket, notifyOnOrderError, bakongAccountId, bakongMerchantName, bakongMerchantCity, } = req.body;
        if (apiKey)
            await db.setSetting('smmfollows_api_key', apiKey.trim(), true);
        if (apiUrl)
            await db.setSetting('smmfollows_api_url', apiUrl.trim(), false);
        // Keep providers['smmfollows'] synced when settings are updated
        if (apiKey || apiUrl) {
            const existingProv = db.getProviderById('smmfollows');
            await db.saveProvider({
                id: 'smmfollows',
                name: existingProv?.name || 'SMMFollows',
                apiUrl: (apiUrl || existingProv?.apiUrl || env_1.ENV.SMMFOLLOWS_API_URL).trim(),
                apiKey: (apiKey || existingProv?.apiKey || env_1.ENV.SMMFOLLOWS_API_KEY).trim(),
                isDefault: true,
            });
        }
        if (defaultMarkupPercent !== undefined)
            await db.setSetting('default_markup_percent', defaultMarkupPercent.toString(), false);
        if (siteName !== undefined)
            await db.setSetting('site_name', String(siteName).trim(), false);
        if (supportEmail !== undefined)
            await db.setSetting('support_email', String(supportEmail).trim(), false);
        if (supportHours !== undefined)
            await db.setSetting('support_hours', String(supportHours).trim(), false);
        if (supportTelegram !== undefined)
            await db.setSetting('support_telegram', String(supportTelegram).trim(), false);
        if (supportTelegramLabel !== undefined)
            await db.setSetting('support_telegram_label', String(supportTelegramLabel).trim(), false);
        if (adminTelegram !== undefined)
            await db.setSetting('admin_telegram', String(adminTelegram).trim(), false);
        if (adminTelegramLabel !== undefined)
            await db.setSetting('admin_telegram_label', String(adminTelegramLabel).trim(), false);
        if (telegramChannel !== undefined)
            await db.setSetting('telegram_channel', String(telegramChannel).trim(), false);
        if (announcementEnabled !== undefined)
            await db.setSetting('announcement_enabled', String(Boolean(announcementEnabled)), false);
        if (announcementText !== undefined)
            await db.setSetting('announcement_text', String(announcementText).trim(), false);
        if (announcementType !== undefined)
            await db.setSetting('announcement_type', String(announcementType), false);
        if (platformLayout !== undefined)
            await db.setSetting('platform_layout', String(platformLayout), false);
        if (Array.isArray(hiddenPlatforms))
            await db.setSetting('hidden_platforms', JSON.stringify(hiddenPlatforms), false);
        if (Array.isArray(platformOrder))
            await db.setSetting('platform_order', JSON.stringify(platformOrder), false);
        if (showPlatformBar !== undefined)
            await db.setSetting('show_platform_bar', String(Boolean(showPlatformBar)), false);
        if (telegramBotToken !== undefined && String(telegramBotToken).trim() && !String(telegramBotToken).includes('...')) {
            await db.setSetting('telegram_bot_token', String(telegramBotToken).trim(), true);
        }
        if (telegramAdminChatId !== undefined)
            await db.setSetting('telegram_admin_chat_id', String(telegramAdminChatId).trim(), false);
        if (notifyOnOrder !== undefined)
            await db.setSetting('notify_on_order', String(Boolean(notifyOnOrder)), false);
        if (notifyOnDeposit !== undefined)
            await db.setSetting('notify_on_deposit', String(Boolean(notifyOnDeposit)), false);
        if (notifyOnTicket !== undefined)
            await db.setSetting('notify_on_ticket', String(Boolean(notifyOnTicket)), false);
        if (notifyOnOrderError !== undefined)
            await db.setSetting('notify_on_order_error', String(Boolean(notifyOnOrderError)), false);
        if (bakongAccountId)
            await db.setSetting('bakong_account_id', bakongAccountId.trim(), false);
        if (bakongMerchantName)
            await db.setSetting('bakong_merchant_name', bakongMerchantName.trim(), false);
        if (bakongMerchantCity)
            await db.setSetting('bakong_merchant_city', bakongMerchantCity.trim(), false);
        await db.logAudit('SETTINGS_UPDATED', `Admin ${req.user?.username} updated site, Telegram, and notification settings`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({
            success: true,
            message: 'Settings saved securely!',
            config: db.getPublicSiteConfig(),
        });
    }
    /**
     * Test Telegram Bot alert delivery
     */
    static async testTelegram(req, res) {
        const { telegramBotToken, telegramAdminChatId } = req.body || {};
        const siteName = db_service_1.DatabaseService.getInstance().getSettingValue('site_name') || 'DigitalSMM';
        const overrideToken = telegramBotToken && !String(telegramBotToken).includes('...') ? String(telegramBotToken).trim() : undefined;
        const overrideChatId = telegramAdminChatId ? String(telegramAdminChatId).trim() : undefined;
        const result = await telegram_service_1.TelegramService.getInstance().sendMessage(`<b>✅ ${siteName} Telegram Alert Connected!</b>\nYour Admin notifications are working properly.`, overrideToken, overrideChatId);
        if (!result.ok) {
            res.status(400).json({ success: false, error: result.error || 'Failed to send Telegram test message' });
            return;
        }
        res.json({ success: true, message: 'Test message sent to your Telegram successfully!' });
    }
    /**
     * Manage Website Updates / Notification Feed
     */
    static async getNotifications(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        res.json({ success: true, notifications: db.getSiteNotifications() });
    }
    static async createNotification(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { title, message, type, link, isActive } = req.body;
        if (!title || !message) {
            res.status(400).json({ success: false, error: 'Title and message are required' });
            return;
        }
        const item = await db.addSiteNotification({ title, message, type, link, isActive });
        res.status(201).json({ success: true, message: 'Notification published!', notification: item });
    }
    static async updateNotification(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const updated = await db.updateSiteNotification(id, req.body);
        if (!updated) {
            res.status(404).json({ success: false, error: 'Notification not found' });
            return;
        }
        res.json({ success: true, notification: updated });
    }
    static async deleteNotification(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const ok = await db.deleteSiteNotification(id);
        if (!ok) {
            res.status(404).json({ success: false, error: 'Notification not found' });
            return;
        }
        res.json({ success: true, message: 'Notification removed' });
    }
    /**
     * Get security audit logs
     */
    static async getAuditLogs(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const logs = db.getAuditLogs();
        res.json({ success: true, total: logs.length, logs });
    }
    // ================= PROVIDERS MANAGEMENT =================
    static async buildProviderStatus(p) {
        const providerService = provider_service_1.ProviderService.getInstance();
        const creds = providerService.getCredentials(p.id);
        let balance = '0.00';
        let currency = 'USD';
        let liveStatus = p.status;
        let liveError = null;
        if (p.status === 'active') {
            try {
                const b = await providerService.getBalance(p.id);
                balance = b.balance;
                currency = b.currency;
            }
            catch (err) {
                liveStatus = 'error';
                liveError = err.message;
            }
        }
        return {
            id: p.id,
            name: p.name,
            apiUrl: creds.apiUrl || p.apiUrl,
            apiKeyMasked: encryption_service_1.EncryptionService.maskKey(creds.apiKey || p.apiKey),
            status: p.status,
            liveStatus,
            liveError,
            balance,
            currency,
            isDefault: Boolean(p.isDefault),
            updatedAt: p.updatedAt,
        };
    }
    /**
     * List all providers with balances and masked credentials
     */
    static async getProviders(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const providers = db.getProviders();
        const results = await Promise.all(providers.map((p) => AdminController.buildProviderStatus(p)));
        res.json({ success: true, providers: results });
    }
    /**
     * Add a new SMM provider
     */
    static async addProvider(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { name, apiUrl, apiKey, status, isDefault } = req.body;
        if (!name || !apiUrl || !apiKey) {
            res.status(400).json({ success: false, error: 'Name, API URL, and API Key are required' });
            return;
        }
        const provider = await db.saveProvider({
            name,
            apiUrl,
            apiKey,
            status: status || 'active',
            isDefault: Boolean(isDefault),
        });
        cachedProviderBalances = null;
        await db.logAudit('PROVIDER_ADDED', `Admin ${req.user?.username} added provider "${provider.name}" (${provider.apiUrl})`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        const providerStatus = await AdminController.buildProviderStatus(provider);
        res.status(201).json({
            success: true,
            message: providerStatus.liveStatus === 'error'
                ? `Provider "${provider.name}" saved, but connection failed: ${providerStatus.liveError}`
                : `Provider "${provider.name}" connected! Balance: $${providerStatus.balance} ${providerStatus.currency}`,
            provider: providerStatus,
        });
    }
    /**
     * Update an existing provider
     */
    static async updateProvider(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const { name, apiUrl, apiKey, status, isDefault } = req.body;
        const existing = db.getProviderById(id);
        if (!existing) {
            res.status(404).json({ success: false, error: 'Provider not found' });
            return;
        }
        const updated = await db.saveProvider({
            id: existing.id,
            name: name || existing.name,
            apiUrl: apiUrl || existing.apiUrl,
            apiKey: apiKey || existing.apiKey,
            status: status || existing.status,
            isDefault: isDefault !== undefined ? Boolean(isDefault) : existing.isDefault,
        });
        cachedProviderBalances = null;
        await db.logAudit('PROVIDER_UPDATED', `Admin ${req.user?.username} updated provider "${updated.name}"`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        const providerStatus = await AdminController.buildProviderStatus(updated);
        res.json({
            success: true,
            message: providerStatus.liveStatus === 'error'
                ? `Provider "${updated.name}" updated, but connection failed: ${providerStatus.liveError}`
                : `Provider "${updated.name}" connected! Balance: $${providerStatus.balance} ${providerStatus.currency}`,
            provider: providerStatus,
        });
    }
    /**
     * Delete a provider
     */
    static async deleteProvider(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        try {
            const { deleted, deletedServicesCount } = await db.deleteProvider(id);
            if (!deleted) {
                res.status(404).json({ success: false, error: 'Provider not found' });
                return;
            }
            cachedProviderBalances = null;
            await db.logAudit('PROVIDER_DELETED', `Admin ${req.user?.username} deleted provider "${id}" (${deletedServicesCount} services removed)`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
            res.json({
                success: true,
                message: deletedServicesCount > 0
                    ? `Provider "${id}" and its ${deletedServicesCount} catalog services removed`
                    : `Provider "${id}" deleted successfully`,
                deletedServicesCount,
            });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    }
    /**
     * Fetch live raw services catalog from a provider for preview/selective import
     */
    static async getProviderRawServices(req, res) {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const providerService = provider_service_1.ProviderService.getInstance();
        try {
            const rawServices = await providerService.getServices(id);
            const categories = Array.from(new Set(rawServices.map((r) => r.category || 'General'))).sort();
            res.json({
                success: true,
                total: rawServices.length,
                categories,
                services: rawServices,
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message || 'Failed to fetch provider services' });
        }
    }
    /**
     * Import services from a provider (by category, selected IDs, single ID, or all)
     */
    static async importServices(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { providerId, mode, category, serviceIds, markupPercent, fixedIncrease, isActive } = req.body;
        if (!providerId) {
            res.status(400).json({ success: false, error: 'Provider ID is required' });
            return;
        }
        try {
            const result = await db.importServicesFromProvider({
                providerId,
                mode: mode || 'all',
                category,
                serviceIds,
                markupPercent: markupPercent !== undefined ? parseFloat(markupPercent) : undefined,
                fixedIncrease: fixedIncrease !== undefined ? parseFloat(fixedIncrease) : undefined,
                isActive: isActive !== undefined ? Boolean(isActive) : true,
            });
            await db.logAudit('SERVICES_IMPORTED', `Admin ${req.user?.username} imported ${result.importedCount} new (${result.updatedCount} updated) services from provider "${providerId}" (mode: ${mode || 'all'})`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
            res.json({
                success: true,
                message: `Successfully processed ${result.importedCount + result.updatedCount} services (${result.importedCount} added, ${result.updatedCount} refreshed)`,
                ...result,
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message || 'Failed to import services' });
        }
    }
    /**
     * Delete an individual service from catalog
     */
    static async deleteService(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const ok = await db.deleteService(id);
        if (!ok) {
            res.status(404).json({ success: false, error: 'Service not found' });
            return;
        }
        await db.logAudit('SERVICE_DELETED', `Admin ${req.user?.username} deleted service #${id}`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({ success: true, message: `Service #${id} deleted from catalog` });
    }
    /**
     * Bulk delete services from catalog
     */
    static async bulkDeleteServices(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { serviceIds } = req.body;
        if (!Array.isArray(serviceIds) || serviceIds.length === 0) {
            res.status(400).json({ success: false, error: 'Array of serviceIds is required' });
            return;
        }
        const count = await db.bulkDeleteServices(serviceIds);
        await db.logAudit('SERVICES_BULK_DELETED', `Admin ${req.user?.username} deleted ${count} services from catalog`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({ success: true, message: `Deleted ${count} services from catalog`, count });
    }
    /**
     * Delete services matching provider, category, platform, status, or keyword filters
     */
    static async deleteServicesByFilter(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const { provider, providers, category, categories, platform, platforms, status, search, all } = req.body || {};
        const hasProviders = Array.isArray(providers) && providers.length > 0;
        const hasCategories = Array.isArray(categories) && categories.length > 0;
        const hasPlatforms = Array.isArray(platforms) && platforms.length > 0;
        const hasCriterion = Boolean(all) ||
            hasProviders ||
            hasCategories ||
            hasPlatforms ||
            (provider && provider !== 'All') ||
            (category && category !== 'All') ||
            (platform && platform !== 'All') ||
            (status && status !== 'all') ||
            Boolean(search && String(search).trim());
        if (!hasCriterion) {
            res.status(400).json({
                success: false,
                error: 'Specify at least one removal filter (provider, category, platform, status, search, or all)',
            });
            return;
        }
        const count = await db.deleteServicesByFilter({
            provider,
            providers,
            category,
            categories,
            platform,
            platforms,
            status,
            search,
            all: Boolean(all),
        });
        const summaryParts = [];
        if (all)
            summaryParts.push('ALL services');
        if (hasProviders)
            summaryParts.push(`providers=${providers.join(',')}`);
        else if (provider && provider !== 'All')
            summaryParts.push(`provider=${provider}`);
        if (hasCategories)
            summaryParts.push(`categories=${categories.length} selected`);
        else if (category && category !== 'All')
            summaryParts.push(`category="${category}"`);
        if (hasPlatforms)
            summaryParts.push(`platforms=${platforms.join(',')}`);
        else if (platform && platform !== 'All')
            summaryParts.push(`platform=${platform}`);
        if (status && status !== 'all')
            summaryParts.push(`status=${status}`);
        if (search && String(search).trim())
            summaryParts.push(`search="${String(search).trim()}"`);
        await db.logAudit('SERVICES_FILTER_DELETED', `Admin ${req.user?.username} removed ${count} services (${summaryParts.join(', ')})`, req.ip || '127.0.0.1', req.user?.id, req.user?.username);
        res.json({
            success: true,
            message: `Removed ${count} matching services from catalog`,
            count,
            remainingCount: db.getServices().length,
        });
    }
}
exports.AdminController = AdminController;
