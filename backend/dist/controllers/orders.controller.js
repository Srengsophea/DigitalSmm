"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrdersController = void 0;
const db_service_1 = require("../services/db.service");
const smmfollows_service_1 = require("../services/smmfollows.service");
const provider_service_1 = require("../services/provider.service");
const telegram_service_1 = require("../services/telegram.service");
const privacy_1 = require("../utils/privacy");
// Prevent duplicate concurrent status syncs / refunds and throttle auto-polling
const inFlightOrderUpdates = new Set();
const lastOrderSyncAt = new Map();
const ORDER_SYNC_COOLDOWN_MS = 15_000;
class OrdersController {
    /**
     * Place an order with atomic balance deduction and automated provider dispatch
     */
    static async createOrder(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        const smm = smmfollows_service_1.SMMFollowsService.getInstance();
        const { serviceId, link, quantity, runs, interval } = req.body;
        const service = (await db.getServiceByIdAsync(serviceId)) ||
            (await db.getServiceByExternalIdAsync(parseInt(serviceId, 10)));
        if (!service) {
            res.status(404).json({ success: false, error: 'Selected service does not exist' });
            return;
        }
        if (!service.isActive) {
            res.status(400).json({ success: false, error: 'This service is currently disabled' });
            return;
        }
        if (!Number.isFinite(service.customRate) || service.customRate <= 0) {
            res.status(400).json({ success: false, error: 'This service rate is invalid or disabled' });
            return;
        }
        const providerId = service.provider || 'smmfollows';
        const providerCfg = db.getProviderById(providerId);
        if (providerCfg && providerCfg.status === 'disabled') {
            res.status(400).json({ success: false, error: 'Service provider is currently disabled' });
            return;
        }
        if (!Number.isInteger(quantity) || quantity < service.min) {
            res.status(400).json({
                success: false,
                error: `Minimum order quantity for this service is ${service.min.toLocaleString()}`,
            });
            return;
        }
        if (quantity > service.max) {
            res.status(400).json({
                success: false,
                error: `Maximum order quantity for this service is ${service.max.toLocaleString()}`,
            });
            return;
        }
        let dripRuns;
        let dripInterval;
        if (runs !== undefined || interval !== undefined) {
            if (!service.dripfeed) {
                res.status(400).json({
                    success: false,
                    error: 'Drip-feed is not supported for this service',
                });
                return;
            }
            const parsedRuns = Number(runs);
            const parsedInterval = Number(interval);
            if (!Number.isInteger(parsedRuns) ||
                parsedRuns < 1 ||
                parsedRuns > 1000 ||
                !Number.isInteger(parsedInterval) ||
                parsedInterval < 1 ||
                parsedInterval > 43200) {
                res.status(400).json({
                    success: false,
                    error: 'Drip-feed requires valid integer runs (1-1000) and interval (1-43200 minutes)',
                });
                return;
            }
            dripRuns = parsedRuns;
            dripInterval = parsedInterval;
        }
        const totalQuantity = dripRuns && dripRuns > 1 ? quantity * dripRuns : quantity;
        if (!Number.isSafeInteger(totalQuantity) || totalQuantity <= 0) {
            res.status(400).json({ success: false, error: 'Invalid total order quantity' });
            return;
        }
        const rawCharge = (totalQuantity / 1000) * service.customRate;
        const charge = Math.max(0.0001, Number((Math.ceil(rawCharge * 10000) / 10000).toFixed(4)));
        const originalCost = Number(((totalQuantity / 1000) * service.originalRate).toFixed(4));
        const profit = Number((charge - originalCost).toFixed(4));
        if (!Number.isFinite(charge) || charge <= 0) {
            res.status(400).json({ success: false, error: 'Invalid order charge calculation' });
            return;
        }
        const dripDesc = dripRuns && dripRuns > 1 ? ` (${quantity.toLocaleString()} x ${dripRuns} runs @ ${dripInterval}m)` : '';
        // 1. ATOMICALLY RESERVE & DEDUCT BALANCE FIRST (eliminates TOCTOU concurrent free-order race)
        const debitResult = await db.adjustUserBalance(req.user.id, -charge, 'ORDER_CHARGE', undefined, `Order: ${service.name.slice(0, 40)} (Qty: ${totalQuantity.toLocaleString()}${dripDesc})`);
        if (!debitResult.success) {
            const freshUser = db.getUserById(req.user.id);
            res.status(400).json({
                success: false,
                error: `Insufficient funds in your wallet. Required: $${charge.toFixed(3)}, Current balance: $${(freshUser?.balance || 0).toFixed(3)}. Please add funds.`,
                requiredCharge: charge,
                currentBalance: freshUser?.balance || 0,
            });
            return;
        }
        // 2. Dispatch to provider API ONLY AFTER funds are safely debited
        const providerService = provider_service_1.ProviderService.getInstance();
        let providerResult;
        try {
            providerResult = await providerService.addOrder(providerId, {
                service: service.externalId,
                link,
                quantity,
                runs: dripRuns,
                interval: dripInterval,
            });
        }
        catch (netErr) {
            console.error(`[${providerId}] order connection error:`, netErr?.message || netErr);
            const refund = await db.adjustUserBalance(req.user.id, charge, 'REFUND', undefined, `Auto-refund for failed order dispatch (${service.name.slice(0, 35)})`);
            res.status(400).json({
                success: false,
                error: `${(0, privacy_1.sanitizeUpstreamError)(netErr?.message, 'Order service temporarily unavailable. Please try again.')} Funds were refunded to your wallet.`,
                currentBalance: refund.newBalance,
            });
            return;
        }
        // 3. Handle provider rejection: Immediately refund the reserved amount
        if (!providerResult || !providerResult.order) {
            const errorMsg = providerResult?.error || 'Order could not be processed';
            console.warn(`[${providerId}] order dispatch rejected: ${errorMsg}`);
            const refund = await db.adjustUserBalance(req.user.id, charge, 'REFUND', undefined, `Auto-refund for rejected order (${service.name.slice(0, 35)})`);
            await db.logAudit('ORDER_REJECTED', `Order for "${service.name.slice(0, 30)}" rejected by ${providerId} (${errorMsg}). Refunded $${charge} to ${req.user.username}.`, req.ip || '127.0.0.1', req.user.id, req.user.username);
            res.status(400).json({
                success: false,
                error: `${(0, privacy_1.sanitizeUpstreamError)(errorMsg, 'Unable to place order right now. Please try again later.')} Funds were refunded to your wallet.`,
                currentBalance: refund.newBalance,
            });
            return;
        }
        // 5. Create local active order record
        const localOrder = await db.createOrder({
            userId: req.user.id,
            username: req.user.username,
            serviceId: service.id,
            externalServiceId: service.externalId,
            provider: providerId,
            externalOrderId: providerResult.order,
            serviceName: service.name,
            category: service.category,
            platform: service.platform,
            link,
            quantity: totalQuantity,
            ratePerThousand: service.customRate,
            charge,
            originalCost,
            profit,
            status: 'PROCESSING',
            refill: service.refill,
            cancel: service.cancel,
            providerResponse: JSON.stringify(providerResult.raw || {}),
        });
        // Link transaction referenceId to localOrder.id
        const userTxs = db.getTransactionsByUserId(req.user.id);
        if (userTxs.length > 0 && userTxs[0].type === 'ORDER_CHARGE' && !userTxs[0].referenceId) {
            userTxs[0].referenceId = localOrder.id;
        }
        await db.logAudit('ORDER_PLACED', `Order #${localOrder.id.slice(0, 8)} placed on ${providerId} (#${providerResult.order}) for $${charge}`, req.ip || '127.0.0.1', req.user.id, req.user.username);
        telegram_service_1.TelegramService.getInstance().notifyNewOrder({
            orderId: localOrder.id,
            externalOrderId: providerResult.order,
            provider: providerId,
            username: req.user.username,
            serviceName: service.name,
            quantity: totalQuantity,
            charge,
            profit,
        });
        const isAdmin = req.user.role === 'ADMIN';
        res.status(201).json({
            success: true,
            message: 'Order placed successfully!',
            order: isAdmin ? localOrder : (0, privacy_1.sanitizeOrderForUser)(localOrder),
            newBalance: debitResult.newBalance,
        });
    }
    /**
     * Place mass orders (one per line: service_id | link | quantity)
     */
    static async createMassOrder(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const { massOrderData } = req.body;
        if (!massOrderData || typeof massOrderData !== 'string') {
            res.status(400).json({ success: false, error: 'Mass order data required in format: service_id | link | quantity' });
            return;
        }
        const lines = massOrderData.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
        if (lines.length === 0) {
            res.status(400).json({ success: false, error: 'No order lines found' });
            return;
        }
        if (lines.length > 100) {
            res.status(400).json({ success: false, error: 'Maximum 100 order lines per mass order request' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        const smm = smmfollows_service_1.SMMFollowsService.getInstance();
        const results = [];
        let successfulCount = 0;
        const allServices = await db.getServicesAsync();
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const parts = line.split('|').map((p) => p.trim());
            if (parts.length < 3) {
                results.push({ line: i + 1, raw: line, success: false, error: 'Invalid format. Use service_id | link | quantity' });
                continue;
            }
            const serviceIdRaw = parts[0];
            const link = parts[1];
            const qtyRaw = parts[2];
            const quantity = /^\d+$/.test(qtyRaw) ? parseInt(qtyRaw, 10) : NaN;
            if (!link || link.length < 3) {
                results.push({ line: i + 1, raw: line, success: false, error: 'Target link/username is required' });
                continue;
            }
            if (!Number.isSafeInteger(quantity) || isNaN(quantity) || quantity <= 0) {
                results.push({ line: i + 1, raw: line, success: false, error: 'Quantity must be a positive integer' });
                continue;
            }
            const numId = parseInt(serviceIdRaw, 10);
            const service = allServices.find((s) => s.id === serviceIdRaw || (!isNaN(numId) && s.externalId === numId));
            if (!service || !service.isActive) {
                results.push({ line: i + 1, raw: line, success: false, error: `Service #${serviceIdRaw} not found or inactive` });
                continue;
            }
            if (!Number.isFinite(service.customRate) || service.customRate <= 0) {
                results.push({ line: i + 1, raw: line, success: false, error: `Service #${serviceIdRaw} rate is invalid` });
                continue;
            }
            if (quantity < service.min || quantity > service.max) {
                results.push({ line: i + 1, raw: line, success: false, error: `Quantity must be between ${service.min} and ${service.max}` });
                continue;
            }
            const providerId = service.provider || 'smmfollows';
            const providerCfg = db.getProviderById(providerId);
            if (providerCfg && providerCfg.status === 'disabled') {
                results.push({ line: i + 1, raw: line, success: false, error: 'Service provider is disabled' });
                continue;
            }
            const rawCharge = (quantity / 1000) * service.customRate;
            const charge = Math.max(0.0001, Number((Math.ceil(rawCharge * 10000) / 10000).toFixed(4)));
            const originalCost = Number(((quantity / 1000) * service.originalRate).toFixed(4));
            const profit = Number((charge - originalCost).toFixed(4));
            // Debit atomically BEFORE calling provider
            const debitResult = await db.adjustUserBalance(req.user.id, -charge, 'ORDER_CHARGE', undefined, `Mass Order: #${service.externalId} Qty: ${quantity}`);
            if (!debitResult.success) {
                results.push({ line: i + 1, raw: line, success: false, error: debitResult.error || 'Insufficient funds for this line item' });
                continue;
            }
            let providerResult;
            try {
                providerResult = await provider_service_1.ProviderService.getInstance().addOrder(providerId, {
                    service: service.externalId,
                    link,
                    quantity,
                });
            }
            catch (err) {
                await db.adjustUserBalance(req.user.id, charge, 'REFUND', undefined, `Auto-refund for failed Mass Order: #${service.externalId}`);
                results.push({ line: i + 1, raw: line, success: false, error: (0, privacy_1.sanitizeUpstreamError)(err?.message, 'Service temporarily unavailable') });
                continue;
            }
            if (providerResult && providerResult.order) {
                const localOrder = await db.createOrder({
                    userId: req.user.id,
                    username: req.user.username,
                    serviceId: service.id,
                    externalServiceId: service.externalId,
                    provider: providerId,
                    externalOrderId: providerResult.order,
                    serviceName: service.name,
                    category: service.category,
                    platform: service.platform,
                    link,
                    quantity,
                    ratePerThousand: service.customRate,
                    charge,
                    originalCost,
                    profit,
                    status: 'PROCESSING',
                    refill: service.refill,
                    cancel: service.cancel,
                    providerResponse: JSON.stringify(providerResult.raw || {}),
                });
                telegram_service_1.TelegramService.getInstance().notifyNewOrder({
                    orderId: localOrder.id,
                    externalOrderId: providerResult.order,
                    provider: providerId,
                    username: req.user.username,
                    serviceName: service.name,
                    quantity,
                    charge,
                    profit,
                });
                results.push({ line: i + 1, raw: line, success: true, orderId: localOrder.id, charge });
                successfulCount++;
            }
            else {
                await db.adjustUserBalance(req.user.id, charge, 'REFUND', undefined, `Auto-refund for rejected Mass Order: #${service.externalId}`);
                results.push({ line: i + 1, raw: line, success: false, error: (0, privacy_1.sanitizeUpstreamError)(providerResult?.error, 'Order could not be processed') });
            }
        }
        const finalUser = db.getUserById(req.user.id);
        res.json({
            success: true,
            totalLines: lines.length,
            successfulCount,
            failedCount: lines.length - successfulCount,
            results,
            newBalance: finalUser?.balance || 0,
        });
    }
    /**
     * Get orders for authenticated user
     */
    static async getMyOrders(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        let orders = db.getOrdersByUserId(req.user.id);
        const forceSync = req.query.forceSync === 'true';
        const skipSync = req.query.sync === 'false';
        if (!skipSync) {
            orders = await OrdersController.syncActiveOrders(orders, forceSync);
        }
        const { status, platform, search } = req.query;
        if (status && typeof status === 'string' && status.toUpperCase() !== 'ALL') {
            const target = status.toUpperCase().replace(/[\s-]+/g, '_');
            orders = orders.filter((o) => o.status.toUpperCase().replace(/[\s-]+/g, '_') === target);
        }
        if (platform && typeof platform === 'string' && platform.toUpperCase() !== 'ALL') {
            orders = orders.filter((o) => o.platform.toLowerCase() === platform.toLowerCase());
        }
        if (search && typeof search === 'string') {
            const q = search.toLowerCase();
            orders = orders.filter((o) => o.id.toLowerCase().includes(q) ||
                o.serviceName.toLowerCase().includes(q) ||
                o.link.toLowerCase().includes(q) ||
                (o.externalOrderId && o.externalOrderId.toString().includes(q)));
        }
        const servicesList = db.getServices();
        const serviceMap = new Map();
        servicesList.forEach((s) => {
            serviceMap.set(s.id, s);
            if (s.externalId)
                serviceMap.set(s.externalId.toString(), s);
        });
        const isAdmin = req.user.role === 'ADMIN';
        const enrichedOrders = orders.map((o) => {
            let refill = o.refill;
            let cancel = o.cancel;
            if (refill === undefined || cancel === undefined) {
                const svc = serviceMap.get(o.serviceId) ||
                    (o.externalServiceId ? serviceMap.get(o.externalServiceId.toString()) : undefined);
                if (svc) {
                    if (refill === undefined)
                        refill = svc.refill;
                    if (cancel === undefined)
                        cancel = svc.cancel;
                }
            }
            const normalized = {
                ...o,
                refill: Boolean(refill),
                cancel: Boolean(cancel),
            };
            return isAdmin ? normalized : (0, privacy_1.sanitizeOrderForUser)(normalized);
        });
        res.json({
            success: true,
            total: enrichedOrders.length,
            orders: enrichedOrders,
        });
    }
    /**
     * Resolve the true upstream provider for an order (handles legacy PostgreSQL rows
     * whose `provider` defaulted to 'smmfollows' even though `serviceId` is e.g. 'smmpwr_1842').
     */
    static resolveOrderProvider(order) {
        const db = db_service_1.DatabaseService.getInstance();
        const svcId = String(order.serviceId || '');
        if (svcId.includes('_')) {
            const prefix = svcId.split('_')[0].toLowerCase().trim();
            if (prefix && db.getProviderById(prefix)) {
                return prefix;
            }
        }
        const catalogSvc = db.getServices().find((s) => s.id === svcId);
        if (catalogSvc?.provider) {
            return catalogSvc.provider;
        }
        if (order.provider && order.provider !== 'smmfollows') {
            return order.provider;
        }
        // Legacy unprefixed order check by externalServiceId + serviceName across other providers
        if (order.externalServiceId) {
            const matchOther = db
                .getServices()
                .find((s) => s.externalId === Number(order.externalServiceId) &&
                s.provider &&
                s.provider !== 'smmfollows' &&
                (!order.serviceName || s.name === order.serviceName));
            if (matchOther?.provider) {
                return matchOther.provider;
            }
        }
        return order.provider || 'smmfollows';
    }
    /**
     * Fetch live status from upstream provider and update local DB
     */
    static async checkLiveStatus(req, res) {
        const db = db_service_1.DatabaseService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const order = db.getOrderById(id);
        if (!order) {
            res.status(404).json({ success: false, error: 'Order not found' });
            return;
        }
        // Only owner or admin can check order
        if (req.user?.role !== 'ADMIN' && order.userId !== req.user?.id) {
            res.status(403).json({ success: false, error: 'Unauthorized access to this order' });
            return;
        }
        const isAdmin = req.user?.role === 'ADMIN';
        if (!order.externalOrderId) {
            res.json({ success: true, order: isAdmin ? order : (0, privacy_1.sanitizeOrderForUser)(order) });
            return;
        }
        try {
            let pid = OrdersController.resolveOrderProvider(order);
            if (pid !== order.provider) {
                await db.updateOrder(order.id, { provider: pid });
            }
            let statusRes = await provider_service_1.ProviderService.getInstance().getOrderStatus(pid, order.externalOrderId);
            // Recovery fallback if legacy order said 'smmfollows' but provider returned Incorrect order ID
            if (statusRes.error && /incorrect order/i.test(String(statusRes.error)) && !String(order.serviceId || '').includes('_')) {
                for (const prov of db.getProviders()) {
                    if (prov.id === pid || prov.status === 'disabled')
                        continue;
                    const retry = await provider_service_1.ProviderService.getInstance().getOrderStatus(prov.id, order.externalOrderId);
                    if (retry && !retry.error && retry.status) {
                        pid = prov.id;
                        statusRes = retry;
                        await db.updateOrder(order.id, { provider: pid });
                        break;
                    }
                }
            }
            if (statusRes.error) {
                res.status(400).json({ success: false, error: (0, privacy_1.sanitizeUpstreamError)(statusRes.error, 'Could not sync order status') });
                return;
            }
            const updated = await OrdersController.processOrderStatusUpdate(order, statusRes);
            const freshUser = db.getUserById(order.userId);
            const finalOrder = updated || order;
            res.json({
                success: true,
                order: isAdmin ? finalOrder : (0, privacy_1.sanitizeOrderForUser)(finalOrder),
                ...(isAdmin ? { providerStatus: statusRes } : {}),
                newBalance: freshUser?.balance,
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: (0, privacy_1.sanitizeUpstreamError)(err?.message, 'Failed to check order status') });
        }
    }
    /**
     * Batch sync active orders across providers in parallel with cooldown throttling
     * and single-order fallback for panels that don't support comma-separated batch status.
     */
    static async syncActiveOrders(orders, forceSync = false) {
        const db = db_service_1.DatabaseService.getInstance();
        const providerService = provider_service_1.ProviderService.getInstance();
        const now = Date.now();
        const activeOrders = orders.filter((o) => {
            if (!o.externalOrderId || ['COMPLETED', 'CANCELED'].includes(o.status))
                return false;
            if (!forceSync) {
                const last = lastOrderSyncAt.get(o.id) || 0;
                if (now - last < ORDER_SYNC_COOLDOWN_MS)
                    return false;
            }
            return true;
        });
        if (activeOrders.length === 0)
            return orders;
        const byProvider = new Map();
        for (const ord of activeOrders) {
            const pid = OrdersController.resolveOrderProvider(ord);
            if (pid !== ord.provider) {
                ord.provider = pid;
                db.updateOrder(ord.id, { provider: pid }).catch(() => { });
            }
            const prov = db.getProviderById(pid);
            if (prov && prov.status === 'disabled')
                continue;
            if (!byProvider.has(pid))
                byProvider.set(pid, []);
            byProvider.get(pid).push(ord);
        }
        const updatedMap = new Map();
        await Promise.allSettled(Array.from(byProvider.entries()).map(async ([pid, pOrders]) => {
            const extIds = pOrders.map((o) => o.externalOrderId);
            const unmatched = [];
            for (let i = 0; i < extIds.length; i += 50) {
                const chunkIds = extIds.slice(i, i + 50);
                const chunkOrders = pOrders.slice(i, i + 50);
                const multiStatus = await providerService.getMultipleOrdersStatus(pid, chunkIds);
                for (const order of chunkOrders) {
                    const extId = String(order.externalOrderId);
                    const statusRes = multiStatus?.[extId];
                    if (statusRes && !statusRes.error && statusRes.status) {
                        lastOrderSyncAt.set(order.id, Date.now());
                        const updated = await OrdersController.processOrderStatusUpdate(order, statusRes);
                        if (updated)
                            updatedMap.set(order.id, updated);
                    }
                    else {
                        unmatched.push(order);
                    }
                }
            }
            // Single-order fallback in small parallel batches (up to 40 unmatched orders)
            const toFallback = unmatched.slice(0, 40);
            for (let i = 0; i < toFallback.length; i += 5) {
                const batch = toFallback.slice(i, i + 5);
                await Promise.allSettled(batch.map(async (order) => {
                    try {
                        let targetPid = pid;
                        let single = await providerService.getOrderStatus(targetPid, order.externalOrderId);
                        // Auto-recover legacy unprefixed order if provider replied "Incorrect order ID"
                        if (single?.error && /incorrect order/i.test(String(single.error)) && !String(order.serviceId || '').includes('_')) {
                            for (const prov of db.getProviders()) {
                                if (prov.id === targetPid || prov.status === 'disabled')
                                    continue;
                                const retry = await providerService.getOrderStatus(prov.id, order.externalOrderId);
                                if (retry && !retry.error && retry.status) {
                                    targetPid = prov.id;
                                    single = retry;
                                    await db.updateOrder(order.id, { provider: targetPid });
                                    break;
                                }
                            }
                        }
                        lastOrderSyncAt.set(order.id, Date.now());
                        if (single && !single.error && single.status) {
                            const updated = await OrdersController.processOrderStatusUpdate(order, single);
                            if (updated)
                                updatedMap.set(order.id, updated);
                        }
                    }
                    catch {
                        // Skip single fallback failure
                    }
                }));
            }
        }));
        if (updatedMap.size === 0)
            return orders;
        return orders.map((o) => updatedMap.get(o.id) || o);
    }
    static backgroundSyncRunning = false;
    /**
     * Background worker invoked periodically so orders update & auto-refund even when
     * users do not have the Orders page open.
     */
    static async syncAllActiveOrdersBackground() {
        if (OrdersController.backgroundSyncRunning)
            return;
        OrdersController.backgroundSyncRunning = true;
        try {
            const db = db_service_1.DatabaseService.getInstance();
            const orders = db.getOrders();
            await OrdersController.syncActiveOrders(orders, true);
        }
        catch (err) {
            console.warn('Background order status sync error:', err.message);
        }
        finally {
            OrdersController.backgroundSyncRunning = false;
        }
    }
    /**
     * Process provider status update, with automated refund handling for Canceled, Refunded, or Partial orders
     */
    static async processOrderStatusUpdate(order, statusRes) {
        const db = db_service_1.DatabaseService.getInstance();
        if (!statusRes || statusRes.error || !statusRes.status) {
            return null;
        }
        if (inFlightOrderUpdates.has(order.id)) {
            return db.getOrderById(order.id) || order;
        }
        inFlightOrderUpdates.add(order.id);
        try {
            const freshOrder = db.getOrderById(order.id) || order;
            const mappedStatus = OrdersController.mapProviderStatus(statusRes.status);
            let isRefunded = Boolean(freshOrder.isRefunded);
            let refundAmount = freshOrder.refundAmount || 0;
            // 1. Full refund if provider canceled/refunded/failed order and order was not already refunded
            if (mappedStatus === 'CANCELED' && !isRefunded && (freshOrder.charge || 0) > 0) {
                const refundVal = freshOrder.charge;
                const refRes = await db.adjustUserBalance(freshOrder.userId, refundVal, 'REFUND', freshOrder.id, `Automated refund for canceled order #${freshOrder.id.slice(0, 8)} (${freshOrder.serviceName.slice(0, 30)})`);
                if (refRes.success) {
                    isRefunded = true;
                    refundAmount = refundVal;
                    await db.logAudit('ORDER_AUTO_REFUND', `Order #${freshOrder.id.slice(0, 8)} was canceled by provider. Auto-refunded $${refundVal} to ${freshOrder.username || freshOrder.userId}`, '127.0.0.1', freshOrder.userId, freshOrder.username);
                    telegram_service_1.TelegramService.getInstance().notifyOrderErrorRefund({
                        orderId: freshOrder.id,
                        username: freshOrder.username,
                        provider: freshOrder.provider || 'smmfollows',
                        status: 'CANCELED',
                        refundAmount: refundVal,
                        serviceName: freshOrder.serviceName,
                    });
                }
            }
            // 2. Partial refund if provider marked partial and order was not already refunded
            if (mappedStatus === 'PARTIAL' && !isRefunded) {
                const remainsNum = statusRes.remains !== undefined ? parseInt(String(statusRes.remains), 10) : NaN;
                let partialRefund = 0;
                let refundLabel = 'partial delivery';
                if (!isNaN(remainsNum) && remainsNum > 0 && freshOrder.quantity > 0) {
                    const refundableRemains = Math.min(remainsNum, freshOrder.quantity);
                    const proportional = (refundableRemains / freshOrder.quantity) * (freshOrder.charge || 0);
                    partialRefund = Number(Math.min(freshOrder.charge || 0, proportional).toFixed(4));
                    refundLabel = `${refundableRemains} remains`;
                }
                else if (statusRes.charge !== undefined && parseFloat(String(statusRes.charge)) === 0 && (freshOrder.charge || 0) > 0) {
                    partialRefund = freshOrder.charge;
                    refundLabel = '0 delivered';
                }
                if (partialRefund > 0) {
                    const refRes = await db.adjustUserBalance(freshOrder.userId, partialRefund, 'REFUND', freshOrder.id, `Partial refund for order #${freshOrder.id.slice(0, 8)} (${refundLabel})`);
                    if (refRes.success) {
                        isRefunded = true;
                        refundAmount = partialRefund;
                        await db.logAudit('ORDER_PARTIAL_REFUND', `Order #${freshOrder.id.slice(0, 8)} was partial (${refundLabel}). Auto-refunded $${partialRefund} to ${freshOrder.username || freshOrder.userId}`, '127.0.0.1', freshOrder.userId, freshOrder.username);
                        telegram_service_1.TelegramService.getInstance().notifyOrderErrorRefund({
                            orderId: freshOrder.id,
                            username: freshOrder.username,
                            provider: freshOrder.provider || 'smmfollows',
                            status: 'PARTIAL',
                            refundAmount: partialRefund,
                            serviceName: freshOrder.serviceName,
                        });
                    }
                }
            }
            const updated = await db.updateOrder(freshOrder.id, {
                status: mappedStatus,
                startCount: statusRes.start_count ?? freshOrder.startCount,
                remains: statusRes.remains ?? freshOrder.remains,
                providerResponse: JSON.stringify(statusRes),
                isRefunded,
                refundAmount,
            });
            return updated;
        }
        finally {
            inFlightOrderUpdates.delete(order.id);
        }
    }
    static mapProviderStatus(rawStatus) {
        if (!rawStatus)
            return 'PROCESSING';
        const s = rawStatus.toLowerCase().replace(/[-_]/g, ' ').trim();
        if (s.includes('complete') || s.includes('compleat') || s.includes('finish') || s === 'done' || s === 'success')
            return 'COMPLETED';
        if (s.includes('in progress') || s.includes('inprogress') || s === 'progress')
            return 'IN_PROGRESS';
        if (s.includes('processing'))
            return 'PROCESSING';
        if (s.includes('pending') || s.includes('awaiting') || s.includes('waiting') || s.includes('queue'))
            return 'PENDING';
        if (s.includes('partial'))
            return 'PARTIAL';
        if (s.includes('cancel') ||
            s.includes('refund') ||
            s.includes('fail') ||
            s.includes('error') ||
            s.includes('reject') ||
            s.includes('stop') ||
            s.includes('abort')) {
            return 'CANCELED';
        }
        return 'PROCESSING';
    }
    /**
     * Request refill for an order on SMMFollows
     */
    static async refillOrder(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        const smm = smmfollows_service_1.SMMFollowsService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const order = db.getOrderById(id);
        if (!order) {
            res.status(404).json({ success: false, error: 'Order not found' });
            return;
        }
        if (req.user.role !== 'ADMIN' && order.userId !== req.user.id) {
            res.status(403).json({ success: false, error: 'Unauthorized access to this order' });
            return;
        }
        if (!order.externalOrderId) {
            res.status(400).json({ success: false, error: 'This order has no external provider reference' });
            return;
        }
        try {
            const pid = OrdersController.resolveOrderProvider(order);
            const refillResult = await provider_service_1.ProviderService.getInstance().refillOrder(pid, order.externalOrderId);
            if (refillResult.error) {
                res.status(400).json({ success: false, error: (0, privacy_1.sanitizeUpstreamError)(refillResult.error, 'Refill request could not be processed') });
                return;
            }
            await db.logAudit('ORDER_REFILL', `Refill requested for order #${order.id.slice(0, 8)} on ${pid} (refill #${refillResult.refill})`, req.ip || '127.0.0.1', req.user.id, req.user.username);
            res.json({
                success: true,
                message: 'Refill requested successfully!',
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: (0, privacy_1.sanitizeUpstreamError)(err?.message, 'Failed to request refill') });
        }
    }
    /**
     * Request cancellation for an order
     */
    static async cancelOrder(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const order = db.getOrderById(id);
        if (!order) {
            res.status(404).json({ success: false, error: 'Order not found' });
            return;
        }
        if (req.user.role !== 'ADMIN' && order.userId !== req.user.id) {
            res.status(403).json({ success: false, error: 'Unauthorized access to this order' });
            return;
        }
        if (!order.externalOrderId) {
            res.status(400).json({ success: false, error: 'This order has no external provider reference' });
            return;
        }
        try {
            const pid = OrdersController.resolveOrderProvider(order);
            const cancelResult = await provider_service_1.ProviderService.getInstance().cancelOrders(pid, [order.externalOrderId]);
            if (cancelResult && typeof cancelResult === 'object') {
                if (cancelResult.error) {
                    res.status(400).json({ success: false, error: (0, privacy_1.sanitizeUpstreamError)(cancelResult.error, 'Cancellation request not eligible') });
                    return;
                }
                if (Array.isArray(cancelResult) && cancelResult.length > 0) {
                    const item = cancelResult[0];
                    if (item?.cancel?.error) {
                        res.status(400).json({ success: false, error: (0, privacy_1.sanitizeUpstreamError)(item.cancel.error, 'Cancellation request not eligible') });
                        return;
                    }
                }
                const keyed = cancelResult[String(order.externalOrderId)];
                if (keyed?.error || keyed?.cancel?.error) {
                    res.status(400).json({ success: false, error: (0, privacy_1.sanitizeUpstreamError)(keyed.error || keyed.cancel.error, 'Cancellation request not eligible') });
                    return;
                }
            }
            await db.logAudit('ORDER_CANCEL_REQUEST', `Cancellation requested for order #${order.id.slice(0, 8)} on ${pid}`, req.ip || '127.0.0.1', req.user.id, req.user.username);
            // Immediately query live status so if the provider cancels immediately, the user is refunded right away
            let latestOrder = order;
            try {
                const statusRes = await provider_service_1.ProviderService.getInstance().getOrderStatus(pid, order.externalOrderId);
                if (statusRes && !statusRes.error && statusRes.status) {
                    const synced = await OrdersController.processOrderStatusUpdate(order, statusRes);
                    if (synced)
                        latestOrder = synced;
                }
            }
            catch {
                // Provider may cancel asynchronously over the next minute; background sync will catch it
            }
            const freshUser = db.getUserById(order.userId);
            const isAdmin = req.user.role === 'ADMIN';
            res.json({
                success: true,
                message: latestOrder.status === 'CANCELED'
                    ? 'Order canceled and refunded to your wallet!'
                    : 'Cancellation requested! Balance will auto-refund once cancellation completes.',
                order: isAdmin ? latestOrder : (0, privacy_1.sanitizeOrderForUser)(latestOrder),
                newBalance: freshUser?.balance,
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: (0, privacy_1.sanitizeUpstreamError)(err?.message, 'Failed to request cancellation') });
        }
    }
}
exports.OrdersController = OrdersController;
