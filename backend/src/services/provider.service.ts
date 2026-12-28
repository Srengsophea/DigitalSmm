import http from 'http';
import https from 'https';
import { DatabaseService } from './db.service';
import { ENV } from '../config/env';
import { Provider, ProviderBalanceResponse } from '../models/types';
import { EncryptionService } from './encryption.service';

export interface ProviderServiceRaw {
  service: number | string;
  name: string;
  type: string;
  category: string;
  rate: string;
  min: number | string;
  max: number | string;
  dripfeed?: boolean;
  refill?: boolean;
  cancel?: boolean;
  desc?: string;
  descr?: string;
  description?: string;
  details?: string;
  info?: string;
  service_description?: string;
}

export interface ProviderAddOrderParams {
  service: number;
  link: string;
  quantity: number;
  runs?: number;
  interval?: number;
  comments?: string;
}

export interface ProviderAddOrderResponse {
  order?: number;
  error?: string;
  raw?: any;
}

export interface ProviderStatusResponse {
  charge?: string;
  start_count?: string;
  status?: string;
  remains?: string;
  currency?: string;
  error?: string;
}

export class ProviderService {
  private static instance: ProviderService;

  private constructor() {}

  public static getInstance(): ProviderService {
    if (!ProviderService.instance) {
      ProviderService.instance = new ProviderService();
    }
    return ProviderService.instance;
  }

  /**
   * Helper to normalize API URL (e.g. https://smmpwr.com/api -> https://smmpwr.com/api/v2)
   */
  public normalizeApiUrl(url: string): string {
    if (!url) return '';
    let cleaned = url.trim().replace(/\/+$/, '');
    if (cleaned.endsWith('/api')) {
      cleaned = `${cleaned}/v2`;
    }
    return cleaned;
  }

  /**
   * Retrieve active credentials for a given provider
   */
  public getCredentials(providerId?: string): { id: string; name: string; apiKey: string; apiUrl: string; status?: string } {
    const db = DatabaseService.getInstance();
    const pid = (providerId || 'smmfollows').toLowerCase().trim();

    const provider = db.getProviderById(pid);
    if (provider) {
      let apiKey = provider.apiKey || '';
      if (apiKey.includes(':')) {
        try {
          apiKey = EncryptionService.decryptFromString(apiKey) || apiKey;
        } catch {
          // Leave as-is if decryption fails
        }
      }

      return {
        id: provider.id,
        name: provider.name,
        apiKey: apiKey.trim(),
        apiUrl: this.normalizeApiUrl(provider.apiUrl),
        status: provider.status,
      };
    }

    // Legacy fallback only when explicitly requesting smmfollows without a providers map entry
    if (pid === 'smmfollows') {
      const customKey = db.getSettingValue('smmfollows_api_key');
      const customUrl = db.getSettingValue('smmfollows_api_url');
      return {
        id: 'smmfollows',
        name: 'SMMFollows',
        apiKey: (customKey || ENV.SMMFOLLOWS_API_KEY || '').trim(),
        apiUrl: this.normalizeApiUrl(customUrl || ENV.SMMFOLLOWS_API_URL),
      };
    }

    return {
      id: pid,
      name: pid,
      apiKey: '',
      apiUrl: '',
    };
  }

  /**
   * Low-level POST helper over Node http/https forcing IPv4 first so broken VPS IPv6 routes
   * or Node undici fetch() Happy Eyeballs stalls do not cause generic "fetch failed" errors.
   */
  private postForm(
    targetUrl: string,
    bodyStr: string,
    family: 4 | 0 = 4,
    redirectsLeft = 3
  ): Promise<{ status: number; statusText: string; text: string }> {
    return new Promise((resolve, reject) => {
      let parsed: URL;
      try {
        parsed = new URL(targetUrl);
      } catch {
        return reject(new Error(`Invalid provider URL: ${targetUrl}`));
      }

      const isHttps = parsed.protocol === 'https:';
      const transport = isHttps ? https : http;
      const bodyBuffer = Buffer.from(bodyStr, 'utf8');

      const options: https.RequestOptions = {
        hostname: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : isHttps ? 443 : 80,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        timeout: 20000,
        ...(family ? { family } : {}),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': bodyBuffer.length,
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (compatible; DigitalSMM/2.0)',
        },
      };

      const req = transport.request(options, (res) => {
        const status = res.statusCode || 0;
        const statusText = res.statusMessage || '';

        if ([301, 302, 307, 308].includes(status) && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, targetUrl).toString();
          return this.postForm(nextUrl, bodyStr, family, redirectsLeft - 1).then(resolve, reject);
        }

        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on('end', () => {
          resolve({
            status,
            statusText,
            text: Buffer.concat(chunks).toString('utf8'),
          });
        });
      });

      req.on('timeout', () => {
        req.destroy(new Error(`Connection timed out after 20s (${parsed.hostname})`));
      });

      req.on('error', (err: any) => {
        if (family === 4 && (err.code === 'ENOTFOUND' || err.code === 'EAI_AGAIN')) {
          return this.postForm(targetUrl, bodyStr, 0, redirectsLeft).then(resolve, reject);
        }
        const detail = [err.code, err.message, err.cause?.code, err.cause?.message]
          .filter(Boolean)
          .join(' - ');
        reject(new Error(detail || 'Network connection failed'));
      });

      req.write(bodyBuffer);
      req.end();
    });
  }

  /**
   * Universal authenticated POST request to SMM panel APIs
   * Uses application/x-www-form-urlencoded for maximum compatibility across all SMM platforms
   */
  public async request<T>(
    providerId: string | undefined,
    action: string,
    extraParams: Record<string, any> = {}
  ): Promise<T> {
    const { apiKey, apiUrl, name, status: provStatus } = this.getCredentials(providerId);

    if (provStatus === 'disabled') {
      throw new Error(`Provider "${name || providerId}" is currently disabled`);
    }

    if (!apiKey) {
      throw new Error(`Provider API key for "${name || providerId}" is not configured`);
    }

    if (!apiUrl) {
      throw new Error(`Provider API URL for "${name || providerId}" is not configured`);
    }

    const formParams = new URLSearchParams();
    formParams.append('key', apiKey);
    formParams.append('action', action);

    for (const [k, v] of Object.entries(extraParams)) {
      if (v !== undefined && v !== null) {
        formParams.append(k, String(v));
      }
    }

    const { status, statusText, text } = await this.postForm(apiUrl, formParams.toString());

    let data: any = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }

    const safeRedact = (msg: string) => (apiKey ? msg.split(apiKey).join('[REDACTED]') : msg);

    if (status < 200 || status >= 300) {
      const upstreamMsg = data?.error || data?.message;
      if (upstreamMsg) {
        throw new Error(safeRedact(`HTTP ${status}: ${upstreamMsg}`));
      }
      if (text.includes('Cloudflare') || text.includes('Just a moment')) {
        throw new Error(`HTTP ${status}: Blocked by provider Cloudflare/WAF protection`);
      }
      throw new Error(safeRedact(`Provider HTTP error ${status}: ${statusText}`));
    }

    if (!data) {
      throw new Error(safeRedact(`Invalid JSON received from provider: ${text.slice(0, 100)}`));
    }

    return data as T;
  }

  /**
   * Check Provider Account Balance
   */
  public async getBalance(providerId?: string): Promise<ProviderBalanceResponse> {
    try {
      const data = await this.request<{ balance?: string; currency?: string; error?: string }>(
        providerId,
        'balance'
      );
      if (data.error) {
        throw new Error(data.error);
      }
      return {
        balance: data.balance || '0.00',
        currency: data.currency || 'USD',
        rawResponse: data,
      };
    } catch (err: any) {
      console.error(`Failed to fetch ${providerId || 'provider'} balance:`, err.message);
      throw err;
    }
  }

  /**
   * Fetch complete raw services catalog from provider
   */
  public async getServices(providerId?: string): Promise<ProviderServiceRaw[]> {
    try {
      const data = await this.request<any>(providerId, 'services');
      if (Array.isArray(data)) {
        return data as ProviderServiceRaw[];
      }
      if (data && data.error) {
        throw new Error(data.error);
      }
      return [];
    } catch (err: any) {
      console.error(`Failed to fetch services from ${providerId || 'provider'}:`, err.message);
      throw err;
    }
  }

  /**
   * Place an order on provider
   */
  public async addOrder(
    providerId: string | undefined,
    params: ProviderAddOrderParams
  ): Promise<ProviderAddOrderResponse> {
    try {
      const response = await this.request<any>(providerId, 'add', {
        service: params.service,
        link: params.link,
        quantity: params.quantity,
        ...(params.runs ? { runs: params.runs } : {}),
        ...(params.interval ? { interval: params.interval } : {}),
        ...(params.comments ? { comments: params.comments } : {}),
      });

      if (response && response.order) {
        return {
          order: Number(response.order),
          raw: response,
        };
      }

      if (response && response.error) {
        return {
          error: response.error,
          raw: response,
        };
      }

      return {
        error: 'Unexpected response from upstream gateway',
        raw: response,
      };
    } catch (err: any) {
      return {
        error: err.message || 'Provider connection error',
      };
    }
  }

  /**
   * Check status of a single order
   */
  public async getOrderStatus(
    providerId: string | undefined,
    orderId: string | number
  ): Promise<ProviderStatusResponse> {
    try {
      const data = await this.request<any>(providerId, 'status', { order: orderId });
      return data as ProviderStatusResponse;
    } catch (err: any) {
      return {
        error: err.message,
      };
    }
  }

  /**
   * Check status of multiple orders (comma-separated IDs)
   */
  public async getMultipleOrdersStatus(
    providerId: string | undefined,
    orderIds: (string | number)[]
  ): Promise<Record<string, ProviderStatusResponse>> {
    if (!orderIds || orderIds.length === 0) return {};
    try {
      const data = await this.request<any>(providerId, 'status', { orders: orderIds.join(',') });
      if (!data || typeof data !== 'object' || data.error) {
        return {};
      }
      // Normalize string/number keys or nested { orders: {...} } shape
      const mapObj = data.orders && typeof data.orders === 'object' ? data.orders : data;
      const normalized: Record<string, ProviderStatusResponse> = {};
      for (const [k, v] of Object.entries(mapObj)) {
        if (v && typeof v === 'object') {
          normalized[String(k)] = v as ProviderStatusResponse;
        }
      }
      return normalized;
    } catch (err: any) {
      console.error(`Failed to fetch multi-order status from ${providerId}:`, err.message);
      return {};
    }
  }

  /**
   * Request refill for an order on provider
   */
  public async refillOrder(
    providerId: string | undefined,
    orderId: string | number
  ): Promise<{ refill?: number | string; error?: string }> {
    try {
      const data = await this.request<any>(providerId, 'refill', { order: orderId });
      return data;
    } catch (err: any) {
      return { error: err.message };
    }
  }

  /**
   * Request cancellation for orders on provider
   */
  public async cancelOrders(
    providerId: string | undefined,
    orderIds: (string | number)[]
  ): Promise<any> {
    try {
      const data = await this.request<any>(providerId, 'cancel', { orders: orderIds.join(',') });
      return data;
    } catch (err: any) {
      return { error: err.message };
    }
  }
}
