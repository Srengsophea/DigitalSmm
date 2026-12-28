import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';
import { adminLimiter } from '../middleware/rateLimiter';
import {
  validateBody,
  updateServiceMarkupSchema,
  updateIndividualServiceSchema,
  updateProviderSettingsSchema,
  bulkStatusSchema,
  adjustUserBalanceSchema,
  toggleUserStatusSchema,
  addProviderSchema,
  updateProviderSchema,
  notificationSchema,
  updateNotificationSchema,
} from '../middleware/validator';

const router = Router();

// Protect all admin routes with rate limiting, JWT authentication, and admin role check
router.use(adminLimiter, authenticate, requireAdmin);

router.get('/stats', AdminController.getStats);
router.get('/users', AdminController.getAllUsers);
router.get('/users/:id/details', AdminController.getUserDetails);
router.post('/users/balance', validateBody(adjustUserBalanceSchema), AdminController.adjustUserBalance);
router.post('/users/status', validateBody(toggleUserStatusSchema), AdminController.toggleUserStatus);
router.get('/orders', AdminController.getAllOrders);
router.put('/services/:id', validateBody(updateIndividualServiceSchema), AdminController.updateService);
router.delete('/services/:id', AdminController.deleteService);
router.post('/services/markup', validateBody(updateServiceMarkupSchema), AdminController.batchUpdateMarkup);
router.post('/services/auto-fix-margins', AdminController.autoFixMargins);
router.post('/services/bulk-status', validateBody(bulkStatusSchema), AdminController.bulkUpdateServiceStatus);
router.post('/services/bulk-delete', AdminController.bulkDeleteServices);
router.post('/services/delete-by-filter', AdminController.deleteServicesByFilter);
router.post('/services/import', AdminController.importServices);

// Providers Management
router.get('/providers', AdminController.getProviders);
router.post('/providers', validateBody(addProviderSchema), AdminController.addProvider);
router.put('/providers/:id', validateBody(updateProviderSchema), AdminController.updateProvider);
router.delete('/providers/:id', AdminController.deleteProvider);
router.get('/providers/:id/raw-services', AdminController.getProviderRawServices);

router.get('/settings', AdminController.getSettings);
router.post('/settings', validateBody(updateProviderSettingsSchema), AdminController.updateSettings);
router.post('/settings/test-telegram', AdminController.testTelegram);
router.get('/notifications', AdminController.getNotifications);
router.post('/notifications', validateBody(notificationSchema), AdminController.createNotification);
router.put('/notifications/:id', validateBody(updateNotificationSchema), AdminController.updateNotification);
router.delete('/notifications/:id', AdminController.deleteNotification);
router.get('/audit-logs', AdminController.getAuditLogs);

export default router;
