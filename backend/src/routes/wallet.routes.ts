import { Router } from 'express';
import { WalletController } from '../controllers/wallet.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateBody, depositSchema, khqrGenerateSchema, khqrVerifySchema } from '../middleware/validator';
import { khqrLimiter } from '../middleware/rateLimiter';

const router = Router();

router.get('/balance', authenticate, WalletController.getBalance);
router.post('/deposit', authenticate, validateBody(depositSchema), WalletController.deposit);
router.post('/khqr/generate', authenticate, khqrLimiter, validateBody(khqrGenerateSchema), WalletController.generateKhqr);
router.post('/khqr/verify', authenticate, khqrLimiter, validateBody(khqrVerifySchema), WalletController.verifyKhqr);
router.get('/transactions', authenticate, WalletController.getTransactions);

export default router;
