import express, { Request, Response, NextFunction } from 'express';
import zlib from 'zlib';
import cors from 'cors';
import helmet from 'helmet';
import { ENV } from './config/env';
import { apiLimiter } from './middleware/rateLimiter';
import authRoutes from './routes/auth.routes';
import servicesRoutes from './routes/services.routes';
import ordersRoutes from './routes/orders.routes';
import walletRoutes from './routes/wallet.routes';
import adminRoutes from './routes/admin.routes';
import apiV2Routes from './routes/api-v2.routes';
import ticketsRoutes from './routes/tickets.routes';
import { DatabaseService } from './services/db.service';
import { OrdersController } from './controllers/orders.controller';

const app = express();

// Trust reverse proxy (Nginx / Cloudflare) for accurate client IP resolution and rate limiting
app.set('trust proxy', 1);

// Security HTTP headers (XSS filter, Clickjacking denial, NoSniff, HSTS)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    dnsPrefetchControl: { allow: false },
    frameguard: { action: 'deny' },
    hidePoweredBy: true,
    hsts: { maxAge: 31536000, includeSubDomains: true },
    ieNoOpen: true,
    noSniff: true,
    xssFilter: true,
  })
);

// Restrict browser hardware access and enforce strict referrer isolation
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Cross-Origin Resource Sharing with strict domain whitelist
const allowedOrigins: string[] = Array.isArray(ENV.CORS_ORIGIN)
  ? ENV.CORS_ORIGIN.map((o: string) => o.trim())
  : ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173', 'http://localhost:5000'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Blocked by CORS policy: Origin ${origin} is not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
    maxAge: 86400, // Cache preflight for 24h
  })
);

// Body parsing with safe size limit (500kb to mitigate memory exhaustion DoS)
app.use(express.json({ limit: '500kb' }));
app.use(express.urlencoded({ extended: true, limit: '500kb' }));

// Lightweight Gzip response compression (cuts 7,500+ services payload by ~90% for instant load)
app.use((req: Request, res: Response, next: NextFunction) => {
  const acceptEnc = String(req.headers['accept-encoding'] || '');
  if (!acceptEnc.includes('gzip') || req.method === 'HEAD') {
    return next();
  }
  const origSend = res.send.bind(res);
  res.send = ((body?: any): Response => {
    if (res.headersSent || res.getHeader('Content-Encoding') || body == null) {
      return origSend(body);
    }
    const buf = Buffer.isBuffer(body)
      ? body
      : typeof body === 'string'
      ? Buffer.from(body, 'utf8')
      : null;
    if (!buf || buf.length < 1024) {
      return origSend(body);
    }
    try {
      const zipped = zlib.gzipSync(buf, { level: 6 });
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.removeHeader('Content-Length');
      return origSend(zipped);
    } catch {
      return origSend(body);
    }
  }) as any;
  next();
});

// Apply rate limiting across general API
app.use('/api', apiLimiter);

// Public site configuration, Telegram support/admin links & updates notifications
app.get('/api/site-config', (_req: Request, res: Response) => {
  const db = DatabaseService.getInstance();
  res.json({
    success: true,
    config: db.getPublicSiteConfig(),
  });
});

// Register API Routes
app.use('/api/auth', authRoutes);
app.use('/api/services', servicesRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/v2', apiV2Routes);
app.use('/api/tickets', ticketsRoutes);

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    service: 'DigitalSMM Secure API',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// 404 Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ success: false, error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Centralized Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: ENV.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Unknown error',
  });
});

// Initialize database
DatabaseService.getInstance();

// Background order status & refund synchronization (wait 25s for DB hydration, then poll every 60s)
let orderSyncInterval: NodeJS.Timeout | null = null;
const orderSyncInitialTimer = setTimeout(() => {
  OrdersController.syncAllActiveOrdersBackground().catch((err) => {
    console.error('[Server] Initial background order sync failed:', err?.message || err);
  });
  orderSyncInterval = setInterval(() => {
    OrdersController.syncAllActiveOrdersBackground().catch((err) => {
      console.error('[Server] Background order sync failed:', err?.message || err);
    });
  }, 60 * 1000);
}, 25 * 1000);

const server = app.listen(ENV.PORT, () => {
  console.log('====================================================');
  console.log(`🚀 DigitalSMM Backend running on port ${ENV.PORT}`);
  console.log(`🔒 Security: AES-256-GCM Encryption, BCrypt & Strict CORS Active`);
  console.log(`🌐 Provider: SMMFollows API Connected`);
  console.log(`🔑 Reseller API v2 Ready at: http://localhost:${ENV.PORT}/api/v2`);
  console.log(`👤 Admin: ${ENV.ADMIN_EMAIL} (Password protected in secure env)`);
  console.log('====================================================');
});

// Anti-Slowloris / HTTP socket timeout protection
server.setTimeout(30000);
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Gracefully stopping server...');
  clearTimeout(orderSyncInitialTimer);
  if (orderSyncInterval) {
    clearInterval(orderSyncInterval);
    orderSyncInterval = null;
  }
  server.close(() => {
    process.exit(0);
  });
});

export default app;
