"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletController = void 0;
const db_service_1 = require("../services/db.service");
const bakong_service_1 = require("../services/bakong.service");
const telegram_service_1 = require("../services/telegram.service");
const pendingKhqrIntents = new Map();
const inFlightKhqrVerifications = new Set();
setInterval(() => {
    const now = Date.now();
    for (const [md5, intent] of pendingKhqrIntents.entries()) {
        if (now > intent.expiresAt)
            pendingKhqrIntents.delete(md5);
    }
}, 5 * 60 * 1000);
class WalletController {
    /**
     * Get current user balance and stats
     */
    static async getBalance(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        const user = db.getUserById(req.user.id);
        if (!user) {
            res.status(404).json({ success: false, error: 'User not found' });
            return;
        }
        const orders = db.getOrdersByUserId(user.id);
        const totalSpent = orders
            .filter((o) => o.status !== 'CANCELED')
            .reduce((sum, o) => sum + o.charge, 0);
        res.json({
            success: true,
            balance: user.balance,
            totalOrders: orders.length,
            totalSpent: Number(totalSpent.toFixed(3)),
            accountPoints: 0,
            statusTier: user.role === 'ADMIN' ? 'VIP Admin' : 'New',
        });
    }
    /**
     * Top-up balance (Standard simulated payment gateways)
     */
    static async deposit(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        const { amount, method } = req.body;
        // Security Guard: Direct unverified deposits are strictly restricted to ADMIN accounts for sandbox testing.
        // Real users must top up via cryptographic/banking settlements (Bakong KHQR).
        if (req.user.role !== 'ADMIN') {
            res.status(403).json({
                success: false,
                error: 'Direct unverified deposits are restricted. Please top up your wallet using Bakong KHQR.',
            });
            return;
        }
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount < 1) {
            res.status(400).json({ success: false, error: 'Minimum deposit is $1.00' });
            return;
        }
        const paymentReference = `DEP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const result = await db.adjustUserBalance(req.user.id, numAmount, 'DEPOSIT', paymentReference, `Deposit via ${method || 'Instant Payment Gateway'}`);
        if (!result.success) {
            res.status(500).json({ success: false, error: result.error || 'Failed to credit balance' });
            return;
        }
        await db.logAudit('DEPOSIT_COMPLETED', `Deposit of $${numAmount.toFixed(3)} completed via ${method} (Ref: ${paymentReference})`, req.ip || '127.0.0.1', req.user.id, req.user.username);
        telegram_service_1.TelegramService.getInstance().notifyDeposit({
            username: req.user.username,
            amount: numAmount,
            method: method || 'Admin Deposit',
            newBalance: result.newBalance ?? 0,
            reference: paymentReference,
        });
        res.json({
            success: true,
            message: `Successfully added $${numAmount.toFixed(3)} to your balance!`,
            newBalance: result.newBalance,
            reference: paymentReference,
        });
    }
    /**
     * Generate Bakong KHQR for Cambodia banks (ABA, Wing, ACLEDA, etc.)
     */
    static async generateKhqr(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const { amount, currency = 'USD' } = req.body;
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount < 1) {
            res.status(400).json({ success: false, error: 'Minimum deposit is $1.00 USD' });
            return;
        }
        const bakong = bakong_service_1.BakongService.getInstance();
        const billNumber = `KHQR${Date.now().toString().slice(-6)}`;
        try {
            const khqrRes = await bakong.generateKHQR({
                amount: numAmount,
                currency: currency,
                billNumber,
                storeLabel: 'DigitalSMM',
            });
            const normMd5 = String(khqrRes.data.md5 || '').trim().toLowerCase();
            if (normMd5) {
                pendingKhqrIntents.set(normMd5, {
                    userId: req.user.id,
                    amount: numAmount,
                    currency: currency === 'KHR' ? 'KHR' : 'USD',
                    accountId: khqrRes.data.accountId,
                    expiresAt: Date.now() + 20 * 60 * 1000,
                });
            }
            res.json({
                success: true,
                data: {
                    md5: khqrRes.data.md5,
                    qrString: khqrRes.data.qrString,
                    qrImage: khqrRes.data.qrImage,
                    deeplink: khqrRes.data.deeplink,
                    accountId: khqrRes.data.accountId,
                    merchantName: khqrRes.data.merchantName,
                    merchantCity: khqrRes.data.merchantCity,
                    amount: numAmount,
                    currency,
                    billNumber,
                },
            });
        }
        catch (err) {
            console.error('Bakong KHQR generation error:', err);
            res.status(500).json({
                success: false,
                error: 'Payment gateway temporarily unavailable. Please try again.',
            });
        }
    }
    /**
     * Verify Bakong KHQR settlement by MD5 hash
     */
    static async verifyKhqr(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        const { md5 } = req.body;
        const cleanMd5 = typeof md5 === 'string' ? md5.trim().toLowerCase() : '';
        if (!cleanMd5 || !/^[0-9a-f]{32}$/.test(cleanMd5)) {
            res.status(400).json({ success: false, error: 'Valid 32-character MD5 hash is required' });
            return;
        }
        const bakong = bakong_service_1.BakongService.getInstance();
        // Prevent concurrent double-crediting for the same MD5 hash
        if (inFlightKhqrVerifications.has(cleanMd5)) {
            res.json({
                success: true,
                confirmed: false,
                message: 'Verification already in progress. Please wait a moment.',
            });
            return;
        }
        inFlightKhqrVerifications.add(cleanMd5);
        try {
            // Security check: Verify globally across ALL users to prevent cross-account replay / double-crediting
            const allTransactions = db.getTransactions();
            const alreadyCredited = allTransactions.some((tx) => String(tx.referenceId || '').toLowerCase() === cleanMd5);
            if (alreadyCredited) {
                const refreshedUser = db.getUserById(req.user.id);
                res.json({
                    success: true,
                    confirmed: true,
                    alreadyProcessed: true,
                    message: 'This payment transaction has already been credited to a wallet.',
                    newBalance: refreshedUser?.balance ?? req.user.balance,
                });
                return;
            }
            const intent = pendingKhqrIntents.get(cleanMd5);
            if (intent && intent.userId !== req.user.id) {
                res.status(403).json({
                    success: false,
                    error: 'This KHQR invoice belongs to another account.',
                });
                return;
            }
            const checkRes = await bakong.checkPayment(cleanMd5);
            if (checkRes.responseCode === 0) {
                // Verify recipient account matches ours if reported by gateway/NBC
                const expectedAccount = bakong.getAccountId().toLowerCase().trim();
                if (checkRes.data?.toAccountId && checkRes.data.toAccountId.toLowerCase().trim() !== expectedAccount) {
                    res.status(400).json({
                        success: false,
                        error: 'Payment recipient does not match this platform.',
                    });
                    return;
                }
                // Never trust client-supplied req.body.amount; require verified amount from Bakong/gateway
                const rawVerifiedAmount = Number(checkRes.data?.amount);
                if (!Number.isFinite(rawVerifiedAmount) || rawVerifiedAmount <= 0) {
                    res.json({
                        success: true,
                        confirmed: false,
                        message: 'Payment settlement could not confirm a valid amount yet.',
                    });
                    return;
                }
                const verifiedCurrency = String(checkRes.data?.currency || intent?.currency || 'USD').toUpperCase();
                const creditAmount = verifiedCurrency === 'KHR'
                    ? Number((rawVerifiedAmount / 4100).toFixed(4))
                    : Number(rawVerifiedAmount.toFixed(4));
                // Final re-check immediately before mutating ledger
                const duplicateNow = db.getTransactions().some((tx) => String(tx.referenceId || '').toLowerCase() === cleanMd5);
                if (duplicateNow) {
                    const refreshedUser = db.getUserById(req.user.id);
                    res.json({
                        success: true,
                        confirmed: true,
                        alreadyProcessed: true,
                        message: 'This payment transaction has already been credited to a wallet.',
                        newBalance: refreshedUser?.balance ?? req.user.balance,
                    });
                    return;
                }
                const creditResult = await db.adjustUserBalance(req.user.id, creditAmount, 'DEPOSIT', cleanMd5, `Bakong KHQR to ${bakong.getAccountId()} (MD5: ${cleanMd5.slice(0, 10)})`);
                pendingKhqrIntents.delete(cleanMd5);
                await db.logAudit('KHQR_PAYMENT_CONFIRMED', `Bakong payment of $${creditAmount.toFixed(3)} confirmed & credited to ${req.user.username} (MD5: ${cleanMd5})`, req.ip || '127.0.0.1', req.user.id, req.user.username);
                telegram_service_1.TelegramService.getInstance().notifyDeposit({
                    username: req.user.username,
                    amount: creditAmount,
                    method: 'Bakong KHQR',
                    newBalance: creditResult.newBalance ?? 0,
                    reference: cleanMd5.slice(0, 12),
                });
                res.json({
                    success: true,
                    confirmed: true,
                    message: 'Payment confirmed by Bakong network! Balance credited.',
                    newBalance: creditResult.newBalance,
                });
                return;
            }
            // Not yet paid/confirmed in Bakong network
            res.json({
                success: true,
                confirmed: false,
                message: 'Payment pending in Bakong network. Please approve the payment in your banking app.',
            });
        }
        catch (err) {
            // Real check failed or still pending; do NOT credit fake balance
            res.json({
                success: true,
                confirmed: false,
                message: 'Payment is pending verification in the NBC Bakong network. Please ensure payment is submitted.',
            });
        }
        finally {
            inFlightKhqrVerifications.delete(cleanMd5);
        }
    }
    /**
     * Get transaction history for authenticated user
     */
    static async getTransactions(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required' });
            return;
        }
        const db = db_service_1.DatabaseService.getInstance();
        const transactions = db.getTransactionsByUserId(req.user.id);
        res.json({
            success: true,
            total: transactions.length,
            transactions,
        });
    }
}
exports.WalletController = WalletController;
