import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

export interface SiteNotification {
  id: string;
  title: string;
  message: string;
  type: 'update' | 'promo' | 'alert' | 'maintenance';
  link?: string;
  isActive: boolean;
  createdAt: string;
}

export interface PublicSiteConfig {
  siteName: string;
  supportEmail: string;
  supportHours: string;
  supportTelegram: string;
  supportTelegramLabel: string;
  adminTelegram: string;
  adminTelegramLabel: string;
  telegramChannel: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementType: 'info' | 'success' | 'warning' | 'promo';
  platformLayout: 'rows_3' | 'wrap' | 'single_row' | 'compact_grid';
  hiddenPlatforms: string[];
  platformOrder: string[];
  showPlatformBar: boolean;
  notifications: SiteNotification[];
  activeServicesCount: number;
  totalServicesCount: number;
  totalOrdersCount: number;
}

const DEFAULT_CONFIG: PublicSiteConfig = {
  siteName: 'DigitalSMM',
  supportEmail: 'contact@digitalsmm.site',
  supportHours: '24/7 Live Support',
  supportTelegram: '',
  supportTelegramLabel: 'Telegram Support',
  adminTelegram: '',
  adminTelegramLabel: 'Contact Admin',
  telegramChannel: '',
  announcementEnabled: false,
  announcementText: '',
  announcementType: 'info',
  platformLayout: 'rows_3',
  hiddenPlatforms: [],
  platformOrder: [],
  showPlatformBar: true,
  notifications: [],
  activeServicesCount: 0,
  totalServicesCount: 0,
  totalOrdersCount: 0,
};

export function toTelegramUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^t\.me\//i.test(trimmed)) return `https://${trimmed}`;
  return `https://t.me/${trimmed.replace(/^@+/, '')}`;
}

export function formatTelegramHandle(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/t\.me\/([^/?#]+)/i);
  const handle = match ? match[1] : trimmed.replace(/^@+/, '');
  return handle ? `@${handle}` : trimmed;
}

interface SiteConfigContextType {
  config: PublicSiteConfig;
  isLoaded: boolean;
  unreadCount: number;
  refreshConfig: () => Promise<void>;
  markAllNotificationsRead: () => void;
}

const SiteConfigContext = createContext<SiteConfigContextType>({
  config: DEFAULT_CONFIG,
  isLoaded: false,
  unreadCount: 0,
  refreshConfig: async () => {},
  markAllNotificationsRead: () => {},
});

const SEEN_STORAGE_KEY = 'digitalsmm_seen_notifications';

export const SiteConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<PublicSiteConfig>(DEFAULT_CONFIG);
  const [isLoaded, setIsLoaded] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SEEN_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const refreshConfig = useCallback(async () => {
    try {
      const res = await api.site.getConfig();
      if (res?.success && res.config) {
        setConfig({ ...DEFAULT_CONFIG, ...res.config });
      }
    } catch {
      // Keep default/cached config silently
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshConfig();
    const timer = setInterval(() => {
      refreshConfig();
    }, 30000);
    return () => clearInterval(timer);
  }, [refreshConfig]);

  const unreadCount = config.notifications.filter((n) => !seenIds.includes(n.id)).length;

  const markAllNotificationsRead = useCallback(() => {
    const allIds = config.notifications.map((n) => n.id);
    setSeenIds(allIds);
    try {
      localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(allIds));
    } catch {}
  }, [config.notifications]);

  return (
    <SiteConfigContext.Provider
      value={{
        config,
        isLoaded,
        unreadCount,
        refreshConfig,
        markAllNotificationsRead,
      }}
    >
      {children}
    </SiteConfigContext.Provider>
  );
};

export const useSiteConfig = () => useContext(SiteConfigContext);
