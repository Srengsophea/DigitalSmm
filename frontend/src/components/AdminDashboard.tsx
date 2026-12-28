import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  DollarSign,
  Users,
  ShoppingBag,
  RefreshCw,
  Percent,
  Lock,
  Activity,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  Eye,
  EyeOff,
  Edit3,
  Sliders,
  Database,
  ArrowUpDown,
  CheckSquare,
  Square,
  X,
  Plus,
  Minus,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Server,
  Zap,
  DownloadCloud,
  Trash2,
  Layers,
  Globe,
  Send,
  Bell,
  Megaphone,
} from 'lucide-react';
import { ImportServicesModal } from './ImportServicesModal';
import { PlatformPillsBar, ALL_PLATFORMS } from './PlatformPillsBar';

interface ServiceItem {
  id: string;
  externalId: number;
  provider?: string;
  name: string;
  category: string;
  platform: string;
  originalRate: number;
  customRate: number;
  markupPercent: number;
  min: number;
  max: number;
  type: string;
  isActive: boolean;
  dripfeed?: boolean;
  refill?: boolean;
  cancel?: boolean;
  updatedAt?: string;
}

export const AdminDashboard: React.FC = () => {
  const { showToast } = useAuth();
  const { theme } = useTheme();
  const { refreshConfig } = useSiteConfig();
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<'services' | 'margins' | 'users' | 'orders' | 'provider' | 'telegram' | 'logs'>('services');

  // Stats & Data
  const [stats, setStats] = useState<any>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [adminOrders, setAdminOrders] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);

  // User & Order Filters / Detail Drawer
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'USER' | 'ADMIN'>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderProviderFilter, setOrderProviderFilter] = useState('all');
  const [orderUserFilter, setOrderUserFilter] = useState('all');
  const [detailUser, setDetailUser] = useState<any>(null);
  const [detailUserOrders, setDetailUserOrders] = useState<any[]>([]);
  const [detailUserTransactions, setDetailUserTransactions] = useState<any[]>([]);
  const [detailUserTickets, setDetailUserTickets] = useState<any[]>([]);
  const [isLoadingUserDetail, setIsLoadingUserDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<'orders' | 'transactions' | 'tickets'>('orders');

  // Loading States
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [isLoadingServices, setIsLoadingServices] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [removeMode, setRemoveMode] = useState<'provider' | 'category' | 'platform' | 'other'>('category');
  const [removeProvider, setRemoveProvider] = useState<string>('All');
  const [selectedRemoveProviders, setSelectedRemoveProviders] = useState<string[]>([]);
  const [selectedRemoveCategories, setSelectedRemoveCategories] = useState<string[]>([]);
  const [selectedRemovePlatforms, setSelectedRemovePlatforms] = useState<string[]>([]);
  const [removeListSearch, setRemoveListSearch] = useState<string>('');
  const [removeOtherType, setRemoveOtherType] = useState<'disabled' | 'loss' | 'keyword' | 'all'>('disabled');
  const [removeKeyword, setRemoveKeyword] = useState<string>('');
  const [isRemovingByFilter, setIsRemovingByFilter] = useState(false);

  // Filters & Search for Services
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPlatform, setFilterPlatform] = useState('All');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterProvider, setFilterProvider] = useState('All');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'disabled'>('all');
  const [sortOption, setSortOption] = useState<'id_asc' | 'id_desc' | 'rate_asc' | 'rate_desc' | 'profit_desc'>('id_asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Multi-selection for bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkActionLoading, setIsBulkActionLoading] = useState(false);

  // Edit Single Service Modal State
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [pricingMode, setPricingMode] = useState<'percentage' | 'fixed'>('percentage');
  const [modalMarkupPercent, setModalMarkupPercent] = useState<string>('30');
  const [modalFixedRate, setModalFixedRate] = useState<string>('1.00');
  const [modalIsActive, setModalIsActive] = useState<boolean>(true);
  const [isSavingService, setIsSavingService] = useState(false);

  // Batch Markup Tool State (Tab 2)
  const [batchGlobalMarkup, setBatchGlobalMarkup] = useState<string>('35');
  const [batchPlatform, setBatchPlatform] = useState<string>('TikTok');
  const [batchPlatformMarkup, setBatchPlatformMarkup] = useState<string>('45');
  const [batchFixedAdder, setBatchFixedAdder] = useState<string>('0.50');
  const [batchFixedPlatform, setBatchFixedPlatform] = useState<string>('All');
  const [isApplyingBatch, setIsApplyingBatch] = useState(false);

  // User Balance Modal State
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [adjustAmount, setAdjustAmount] = useState<string>('20.00');
  const [adjustType, setAdjustType] = useState<'add' | 'deduct'>('add');
  const [adjustReason, setAdjustReason] = useState<string>('Promotional bonus credit');
  const [isAdjustingBalance, setIsAdjustingBalance] = useState(false);

  // Multi-Provider Management State
  const [providersList, setProvidersList] = useState<any[]>([]);
  const [newApiKey, setNewApiKey] = useState('');
  const [newApiUrl, setNewApiUrl] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isAddingProvider, setIsAddingProvider] = useState(false);
  const [createProvName, setCreateProvName] = useState('');
  const [createProvUrl, setCreateProvUrl] = useState('');
  const [createProvKey, setCreateProvKey] = useState('');
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);
  const [editProvUrl, setEditProvUrl] = useState('');
  const [editProvKey, setEditProvKey] = useState('');
  const [isUpdatingProvider, setIsUpdatingProvider] = useState(false);

  // Telegram, Support Contact, Branding & Notifications Customization State
  const [cfgSiteName, setCfgSiteName] = useState('DigitalSMM');
  const [cfgSupportEmail, setCfgSupportEmail] = useState('contact@digitalsmm.site');
  const [cfgSupportHours, setCfgSupportHours] = useState('24/7 Live Support');
  const [cfgSupportTg, setCfgSupportTg] = useState('');
  const [cfgSupportTgLabel, setCfgSupportTgLabel] = useState('Telegram Support');
  const [cfgAdminTg, setCfgAdminTg] = useState('');
  const [cfgAdminTgLabel, setCfgAdminTgLabel] = useState('Contact Admin');
  const [cfgTgChannel, setCfgTgChannel] = useState('');
  const [cfgAnnEnabled, setCfgAnnEnabled] = useState(false);
  const [cfgAnnText, setCfgAnnText] = useState('');
  const [cfgAnnType, setCfgAnnType] = useState<'info' | 'success' | 'warning' | 'promo'>('info');
  const [cfgBotToken, setCfgBotToken] = useState('');
  const [cfgChatId, setCfgChatId] = useState('');
  const [cfgNotifyOrder, setCfgNotifyOrder] = useState(true);
  const [cfgNotifyDeposit, setCfgNotifyDeposit] = useState(true);
  const [cfgNotifyTicket, setCfgNotifyTicket] = useState(true);
  const [cfgNotifyError, setCfgNotifyError] = useState(true);
  const [isSavingSiteCfg, setIsSavingSiteCfg] = useState(false);
  const [isTestingTg, setIsTestingTg] = useState(false);

  // Platform Bar Layout & Visibility Customizer State
  const [cfgPlatformLayout, setCfgPlatformLayout] = useState<'rows_3' | 'wrap' | 'single_row' | 'compact_grid'>('rows_3');
  const [cfgHiddenPlatforms, setCfgHiddenPlatforms] = useState<string[]>([]);
  const [cfgPlatformOrder, setCfgPlatformOrder] = useState<string[]>(ALL_PLATFORMS);
  const [cfgShowPlatformBar, setCfgShowPlatformBar] = useState(true);
  const [previewPlatform, setPreviewPlatform] = useState('All');
  const [isSavingPlatformLayout, setIsSavingPlatformLayout] = useState(false);

  // Website Updates / Notification Feed Manager
  const [siteNotifications, setSiteNotifications] = useState<any[]>([]);
  const [newNotifTitle, setNewNotifTitle] = useState('');
  const [newNotifMsg, setNewNotifMsg] = useState('');
  const [newNotifType, setNewNotifType] = useState<'update' | 'promo' | 'alert' | 'maintenance'>('update');
  const [newNotifLink, setNewNotifLink] = useState('');
  const [isPublishingNotif, setIsPublishingNotif] = useState(false);

  // 1. Fetch High Level Analytics & Settings
  const fetchStatsAndMeta = async () => {
    setIsLoadingStats(true);
    try {
      const [statsRes, settingsRes, usersRes, ordersRes, auditRes, provRes, notifRes] = await Promise.all([
        api.admin.getStats().catch(() => null),
        api.admin.getSettings().catch(() => null),
        api.admin.getAllUsers().catch(() => null),
        api.admin.getAllOrders().catch(() => null),
        api.admin.getAuditLogs().catch(() => null),
        api.admin.getProviders().catch(() => null),
        api.admin.getNotifications().catch(() => null),
      ]);

      if (statsRes?.success) setStats(statsRes.stats);
      if (ordersRes?.success) setAdminOrders(ordersRes.orders || []);
      if (provRes?.success) setProvidersList(provRes.providers || []);
      if (notifRes?.success) setSiteNotifications(notifRes.notifications || []);
      if (settingsRes?.success) {
        const s = settingsRes.settings;
        setSettings(s);
        setNewApiUrl(s.smmfollows_api_url || '');
        setCfgSiteName(s.site_name || 'DigitalSMM');
        setCfgSupportEmail(s.support_email || 'contact@digitalsmm.site');
        setCfgSupportHours(s.support_hours || '24/7 Live Support');
        setCfgSupportTg(s.support_telegram || '');
        setCfgSupportTgLabel(s.support_telegram_label || 'Telegram Support');
        setCfgAdminTg(s.admin_telegram || '');
        setCfgAdminTgLabel(s.admin_telegram_label || 'Contact Admin');
        setCfgTgChannel(s.telegram_channel || '');
        setCfgAnnEnabled(Boolean(s.announcement_enabled));
        setCfgAnnText(s.announcement_text || '');
        setCfgAnnType(s.announcement_type || 'info');
        setCfgChatId(s.telegram_admin_chat_id || '');
        setCfgNotifyOrder(s.notify_on_order !== false);
        setCfgNotifyDeposit(s.notify_on_deposit !== false);
        setCfgNotifyTicket(s.notify_on_ticket !== false);
        setCfgNotifyError(s.notify_on_order_error !== false);
        setCfgPlatformLayout(s.platform_layout || 'rows_3');
        setCfgHiddenPlatforms(Array.isArray(s.hidden_platforms) ? s.hidden_platforms : []);
        setCfgShowPlatformBar(s.show_platform_bar !== false);
        if (Array.isArray(s.platform_order) && s.platform_order.length > 0) {
          const existingSet = new Set(s.platform_order.map((x: string) => x.toLowerCase()));
          const merged = [
            'All',
            ...s.platform_order.filter((x: string) => x !== 'All'),
            ...ALL_PLATFORMS.filter((x) => x !== 'All' && !existingSet.has(x.toLowerCase())),
          ];
          setCfgPlatformOrder(merged);
        } else {
          setCfgPlatformOrder(ALL_PLATFORMS);
        }
      }
      if (usersRes?.success) setUsers(usersRes.users || []);
      if (auditRes?.success) setAuditLogs(auditRes.logs || []);
    } catch (err: any) {
      showToast(err.message || 'Error loading dashboard statistics', 'error');
    } finally {
      setIsLoadingStats(false);
    }
  };

  // 2. Fetch All Services for Control
  const fetchServices = async () => {
    setIsLoadingServices(true);
    try {
      const res = await api.services.getServices({ activeOnly: false });
      if (res?.success) {
        setServices(res.services || []);
        setCategories(res.categories || []);
        setPlatforms(res.platforms || []);
        refreshConfig();
      }
    } catch (err: any) {
      showToast(err.message || 'Error loading services catalog', 'error');
    } finally {
      setIsLoadingServices(false);
    }
  };

  useEffect(() => {
    fetchStatsAndMeta();
    fetchServices();
  }, []);

  // Filtered & Sorted Services
  const filteredServices = useMemo(() => {
    let result = [...services];

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.externalId.toString().includes(q)
      );
    }

    // Platform
    if (filterPlatform !== 'All') {
      result = result.filter((s) => s.platform.toLowerCase() === filterPlatform.toLowerCase());
    }

    // Category
    if (filterCategory !== 'All') {
      result = result.filter((s) => s.category.toLowerCase().includes(filterCategory.toLowerCase()));
    }

    // Provider
    if (filterProvider !== 'All') {
      result = result.filter((s) => (s.provider || 'smmfollows').toLowerCase() === filterProvider.toLowerCase());
    }

    // Status
    if (filterStatus === 'active') {
      result = result.filter((s) => s.isActive);
    } else if (filterStatus === 'disabled') {
      result = result.filter((s) => !s.isActive);
    }

    // Sort
    result.sort((a, b) => {
      if (sortOption === 'id_asc') return (a.externalId || 0) - (b.externalId || 0);
      if (sortOption === 'id_desc') return (b.externalId || 0) - (a.externalId || 0);
      if (sortOption === 'rate_asc') return Number(a.customRate || 0) - Number(b.customRate || 0);
      if (sortOption === 'rate_desc') return Number(b.customRate || 0) - Number(a.customRate || 0);
      if (sortOption === 'profit_desc') {
        const profitA = Number(a.customRate || 0) - Number(a.originalRate || 0);
        const profitB = Number(b.customRate || 0) - Number(b.originalRate || 0);
        return profitB - profitA;
      }
      return 0;
    });

    return result;
  }, [services, searchQuery, filterPlatform, filterCategory, filterProvider, filterStatus, sortOption]);

  // Pagination Slice
  const totalPages = Math.ceil(filteredServices.length / pageSize) || 1;
  const paginatedServices = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredServices.slice(start, start + pageSize);
  }, [filteredServices, currentPage, pageSize]);

  // Reset to page 1 on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterPlatform, filterCategory, filterStatus, sortOption, pageSize]);

  // Toggle Single Service Active Status
  const handleToggleSingleStatus = async (service: ServiceItem) => {
    const nextState = !service.isActive;
    try {
      const res = await api.admin.updateService(service.id, { isActive: nextState });
      if (res?.success) {
        setServices((prev) =>
          prev.map((s) => (s.id === service.id ? { ...s, isActive: nextState } : s))
        );
        showToast(`Service #${service.externalId} is now ${nextState ? 'ACTIVE' : 'DISABLED'}`, 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to update service status', 'error');
    }
  };

  // Open Edit Price & Profit Modal
  const handleOpenEditModal = (service: ServiceItem) => {
    setEditingService(service);
    setPricingMode('percentage');
    setModalMarkupPercent((service.markupPercent || 30).toString());
    setModalFixedRate(Number(service.customRate || 0).toFixed(4));
    setModalIsActive(service.isActive);
  };

  // Save Changes from Edit Modal
  const handleSaveModalService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;

    setIsSavingService(true);
    try {
      let payload: { customRate?: number; markupPercent?: number; isActive: boolean } = {
        isActive: modalIsActive,
      };

      if (pricingMode === 'percentage') {
        const pct = parseFloat(modalMarkupPercent);
        if (isNaN(pct) || pct < 0) {
          showToast('Please enter a valid positive markup percentage', 'error');
          setIsSavingService(false);
          return;
        }
        payload.markupPercent = pct;
        // Compute rate for instant optimistic update
        payload.customRate = Number((Number(editingService.originalRate || 0) * (1 + pct / 100)).toFixed(4));
      } else {
        const rate = parseFloat(modalFixedRate);
        if (isNaN(rate) || rate < 0) {
          showToast('Please enter a valid selling price', 'error');
          setIsSavingService(false);
          return;
        }
        payload.customRate = rate;
      }

      const res = await api.admin.updateService(editingService.id, payload);
      if (res?.success) {
        showToast(`Pricing updated for #${editingService.externalId}!`, 'success');
        setServices((prev) =>
          prev.map((s) => (s.id === editingService.id ? { ...s, ...res.service } : s))
        );
        setEditingService(null);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to save service pricing', 'error');
    } finally {
      setIsSavingService(false);
    }
  };

  // Select / Deselect All on current page
  const handleToggleSelectAllPage = () => {
    const pageIds = paginatedServices.map((s) => s.id);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));

    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  // Select single item
  const handleToggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Bulk Status Update (Enable / Disable)
  const handleBulkStatusChange = async (enable: boolean) => {
    if (selectedIds.length === 0) return;
    setIsBulkActionLoading(true);
    try {
      const res = await api.admin.bulkUpdateStatus(selectedIds, enable);
      if (res?.success) {
        showToast(res.message || `Updated ${res.updatedCount} services!`, 'success');
        setServices((prev) =>
          prev.map((s) => (selectedIds.includes(s.id) ? { ...s, isActive: enable } : s))
        );
        setSelectedIds([]);
      }
    } catch (err: any) {
      showToast(err.message || 'Bulk status update failed', 'error');
    } finally {
      setIsBulkActionLoading(false);
    }
  };

  // Batch Update 1: Global Markup %
  const handleApplyGlobalMarkup = async (e: React.FormEvent) => {
    e.preventDefault();
    const pct = parseFloat(batchGlobalMarkup);
    if (isNaN(pct) || pct < 0) {
      showToast('Enter a valid percentage', 'error');
      return;
    }
    setIsApplyingBatch(true);
    try {
      const res = await api.admin.batchMarkup({ markupPercent: pct });
      if (res?.success) {
        showToast(res.message || `Applied +${pct}% to all services!`, 'success');
        await fetchServices();
        await fetchStatsAndMeta();
      }
    } catch (err: any) {
      showToast(err.message || 'Global markup failed', 'error');
    } finally {
      setIsApplyingBatch(false);
    }
  };

  // Batch Update 2: Platform-specific Markup %
  const handleApplyPlatformMarkup = async (e: React.FormEvent) => {
    e.preventDefault();
    const pct = parseFloat(batchPlatformMarkup);
    if (isNaN(pct) || pct < 0) {
      showToast('Enter a valid percentage', 'error');
      return;
    }
    setIsApplyingBatch(true);
    try {
      const res = await api.admin.batchMarkup({
        markupPercent: pct,
        platform: batchPlatform,
      });
      if (res?.success) {
        showToast(res.message || `Applied +${pct}% to ${batchPlatform}!`, 'success');
        await fetchServices();
      }
    } catch (err: any) {
      showToast(err.message || 'Platform markup failed', 'error');
    } finally {
      setIsApplyingBatch(false);
    }
  };

  // Batch Update 3: Fixed Profit Adder (+$X.XX)
  const handleApplyFixedAdder = async (e: React.FormEvent) => {
    e.preventDefault();
    const adder = parseFloat(batchFixedAdder);
    if (isNaN(adder) || adder < 0) {
      showToast('Enter a valid dollar increase', 'error');
      return;
    }
    setIsApplyingBatch(true);
    try {
      const res = await api.admin.batchMarkup({
        fixedIncrease: adder,
        platform: batchFixedPlatform !== 'All' ? batchFixedPlatform : undefined,
      });
      if (res?.success) {
        showToast(res.message || `Added +$${adder.toFixed(3)} margin!`, 'success');
        await fetchServices();
      }
    } catch (err: any) {
      showToast(err.message || 'Fixed adder failed', 'error');
    } finally {
      setIsApplyingBatch(false);
    }
  };

  // Resync existing catalog rates & specs across active providers
  const handleForceSync = async () => {
    setIsSyncing(true);
    try {
      const res = await api.services.syncFromProvider();
      if (res?.success) {
        showToast(res.message || 'Catalog synced across active providers!', 'success');
        await fetchServices();
        await fetchStatsAndMeta();
      }
    } catch (err: any) {
      showToast(err.message || 'Sync failed', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  // Currency Formatter
  const formatCurrency = (val: number | undefined, decimals = 3) => {
    if (val === undefined || isNaN(val)) return '$0.000';
    const isNeg = val < 0;
    const absVal = Math.abs(val).toFixed(decimals);
    return isNeg ? `-$${absVal}` : `$${absVal}`;
  };

  // Auto-Fix Selling Rates with Safety Profit Floor
  const [isFixingMargins, setIsFixingMargins] = useState(false);
  const handleAutoFixMargins = async () => {
    if (!window.confirm('Apply automatic +25% profit safety margin across all catalog services to eliminate negative margins?')) return;
    setIsFixingMargins(true);
    try {
      const res = await api.admin.autoFixMargins(25);
      showToast(res.message || 'Profit safety floor applied to all services!', 'success');
      await Promise.all([fetchServices(), fetchStatsAndMeta()]);
    } catch (err: any) {
      showToast(err.message || 'Auto-fix margins failed', 'error');
    } finally {
      setIsFixingMargins(false);
    }
  };

  // Delete single service
  const handleDeleteService = async (serviceId: string) => {
    if (!window.confirm(`Are you sure you want to delete service #${serviceId} from your active catalog?`)) {
      return;
    }
    try {
      const res = await api.admin.deleteService(serviceId);
      if (res?.success) {
        showToast(res.message || 'Service deleted from catalog', 'success');
        setServices((prev) => prev.filter((s) => s.id !== serviceId && String(s.externalId) !== serviceId));
        refreshConfig();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to delete service', 'error');
    }
  };

  // Bulk delete selected services
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected services from your active catalog?`)) {
      return;
    }
    setIsBulkActionLoading(true);
    try {
      const res = await api.admin.bulkDeleteServices(selectedIds);
      if (res?.success) {
        showToast(res.message || `Deleted ${res.count} services`, 'success');
        const idSet = new Set(selectedIds);
        setServices((prev) => prev.filter((s) => !idSet.has(s.id)));
        setSelectedIds([]);
        refreshConfig();
      }
    } catch (err: any) {
      showToast(err.message || 'Bulk delete failed', 'error');
    } finally {
      setIsBulkActionLoading(false);
    }
  };

  const hasActiveServiceFilter =
    filterProvider !== 'All' ||
    filterCategory !== 'All' ||
    filterPlatform !== 'All' ||
    filterStatus !== 'all' ||
    searchQuery.trim().length > 0;

  const removeModalMatches = useMemo(() => {
    if (removeMode === 'provider') {
      if (selectedRemoveProviders.length === 0) return [];
      const pSet = new Set(selectedRemoveProviders.map((p) => p.toLowerCase()));
      return services.filter((s) => pSet.has((s.provider || 'smmfollows').toLowerCase()));
    }
    if (removeMode === 'category') {
      if (selectedRemoveCategories.length === 0) return [];
      const cSet = new Set(selectedRemoveCategories.map((c) => c.toLowerCase()));
      return services.filter(
        (s) =>
          (removeProvider === 'All' || (s.provider || 'smmfollows').toLowerCase() === removeProvider.toLowerCase()) &&
          cSet.has((s.category || '').toLowerCase())
      );
    }
    if (removeMode === 'platform') {
      if (selectedRemovePlatforms.length === 0) return [];
      const plSet = new Set(selectedRemovePlatforms.map((p) => p.toLowerCase()));
      return services.filter(
        (s) =>
          (removeProvider === 'All' || (s.provider || 'smmfollows').toLowerCase() === removeProvider.toLowerCase()) &&
          plSet.has((s.platform || '').toLowerCase())
      );
    }
    // other mode
    return services.filter((s) => {
      if (removeProvider !== 'All' && (s.provider || 'smmfollows').toLowerCase() !== removeProvider.toLowerCase()) {
        return false;
      }
      if (removeOtherType === 'all') return true;
      if (removeOtherType === 'disabled') return !s.isActive;
      if (removeOtherType === 'loss') return Number(s.customRate || 0) < Number(s.originalRate || 0);
      if (removeOtherType === 'keyword') {
        const kw = removeKeyword.trim().toLowerCase();
        if (!kw) return false;
        return `${s.name || ''} ${s.category || ''} ${s.externalId || ''} ${s.id || ''}`.toLowerCase().includes(kw);
      }
      return false;
    });
  }, [services, removeMode, removeProvider, selectedRemoveProviders, selectedRemoveCategories, selectedRemovePlatforms, removeOtherType, removeKeyword]);

  const removeModalCategories = useMemo(() => {
    const map = new Map<string, number>();
    services.forEach((s) => {
      if (removeProvider !== 'All' && (s.provider || 'smmfollows').toLowerCase() !== removeProvider.toLowerCase()) {
        return;
      }
      const cat = s.category || 'Uncategorized';
      map.set(cat, (map.get(cat) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [services, removeProvider]);

  const removeModalPlatforms = useMemo(() => {
    const map = new Map<string, number>();
    services.forEach((s) => {
      if (removeProvider !== 'All' && (s.provider || 'smmfollows').toLowerCase() !== removeProvider.toLowerCase()) {
        return;
      }
      const plat = s.platform || 'Other';
      map.set(plat, (map.get(plat) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [services, removeProvider]);

  const filteredRemoveCategories = useMemo(() => {
    const q = removeListSearch.trim().toLowerCase();
    if (!q) return removeModalCategories;
    return removeModalCategories.filter(([cat]) => cat.toLowerCase().includes(q));
  }, [removeModalCategories, removeListSearch]);

  const filteredRemovePlatforms = useMemo(() => {
    const q = removeListSearch.trim().toLowerCase();
    if (!q) return removeModalPlatforms;
    return removeModalPlatforms.filter(([plat]) => plat.toLowerCase().includes(q));
  }, [removeModalPlatforms, removeListSearch]);

  const providerCounts = useMemo(() => {
    const map = new Map<string, number>();
    services.forEach((s) => {
      const pid = (s.provider || 'smmfollows').toLowerCase();
      map.set(pid, (map.get(pid) || 0) + 1);
    });
    return map;
  }, [services]);

  // Include both configured providers AND any orphan provider IDs still present in services
  const allProviderOptions = useMemo(() => {
    const byId = new Map<string, { id: string; name: string }>();
    providersList.forEach((pr) => {
      const id = String(pr.id || '').toLowerCase();
      if (id) byId.set(id, { id, name: pr.name || id.toUpperCase() });
    });
    providerCounts.forEach((_cnt, pid) => {
      if (!byId.has(pid)) {
        byId.set(pid, { id: pid, name: `${pid.toUpperCase()} (Removed)` });
      }
    });
    return Array.from(byId.values());
  }, [providersList, providerCounts]);

  const handleDeleteMatchingFilterBar = async () => {
    if (!hasActiveServiceFilter || filteredServices.length === 0) return;
    const desc: string[] = [];
    if (filterProvider !== 'All') desc.push(`Provider: ${filterProvider.toUpperCase()}`);
    if (filterPlatform !== 'All') desc.push(`Platform: ${filterPlatform}`);
    if (filterCategory !== 'All') desc.push(`Category: ${filterCategory}`);
    if (filterStatus !== 'all') desc.push(`Status: ${filterStatus}`);
    if (searchQuery.trim()) desc.push(`Search: "${searchQuery.trim()}"`);

    if (!window.confirm(`Remove all ${filteredServices.length.toLocaleString()} matching services?\n\nFilters:\n- ${desc.join('\n- ')}`)) {
      return;
    }

    setIsRemovingByFilter(true);
    try {
      const res = await api.admin.deleteServicesByFilter({
        provider: filterProvider,
        category: filterCategory,
        platform: filterPlatform,
        status: filterStatus,
        search: searchQuery.trim() || undefined,
      });
      if (res?.success) {
        showToast(res.message || `Removed ${res.count} matching services`, 'success');
        setSelectedIds([]);
        await Promise.all([fetchServices(), fetchStatsAndMeta()]);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to remove matching services', 'error');
    } finally {
      setIsRemovingByFilter(false);
    }
  };

  const handleConfirmModalRemove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (removeModalMatches.length === 0) {
      showToast('No services match the selected removal filter', 'error');
      return;
    }

    const label =
      removeMode === 'provider'
        ? `ALL ${removeModalMatches.length.toLocaleString()} services across ${selectedRemoveProviders.length} selected provider(s)`
        : removeMode === 'category'
        ? `ALL ${removeModalMatches.length.toLocaleString()} services across ${selectedRemoveCategories.length} selected categor${selectedRemoveCategories.length === 1 ? 'y' : 'ies'}`
        : removeMode === 'platform'
        ? `ALL ${removeModalMatches.length.toLocaleString()} services across ${selectedRemovePlatforms.length} selected platform(s)`
        : `${removeModalMatches.length.toLocaleString()} matching services (${removeOtherType})`;

    if (!window.confirm(`Are you sure you want to permanently remove ${label}?`)) {
      return;
    }
    if (removeMode === 'other' && removeOtherType === 'all' && removeProvider === 'All') {
      if (!window.confirm('WARNING: This will delete EVERY service in your catalog! Proceed?')) {
        return;
      }
    }

    const payload: any = {};
    if (removeMode === 'provider') {
      payload.providers = selectedRemoveProviders;
    } else {
      if (removeProvider !== 'All') payload.provider = removeProvider;
      if (removeMode === 'category') payload.categories = selectedRemoveCategories;
      if (removeMode === 'platform') payload.platforms = selectedRemovePlatforms;
      if (removeMode === 'other') {
        if (removeOtherType === 'all') {
          if (removeProvider === 'All') payload.all = true;
        } else if (removeOtherType === 'disabled') {
          payload.status = 'disabled';
        } else if (removeOtherType === 'loss') {
          payload.status = 'loss';
        } else if (removeOtherType === 'keyword') {
          payload.search = removeKeyword.trim();
        }
      }
    }

    setIsRemovingByFilter(true);
    try {
      const res = await api.admin.deleteServicesByFilter(payload);
      if (res?.success) {
        showToast(res.message || `Removed ${res.count} services`, 'success');
        setIsRemoveModalOpen(false);
        setSelectedIds([]);
        await Promise.all([fetchServices(), fetchStatsAndMeta()]);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to remove services', 'error');
    } finally {
      setIsRemovingByFilter(false);
    }
  };

  // Add Provider
  const handleAddProviderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createProvName.trim() || !createProvUrl.trim() || !createProvKey.trim()) {
      showToast('Please fill all provider fields', 'error');
      return;
    }
    setIsAddingProvider(true);
    try {
      const res = await api.admin.addProvider({
        name: createProvName.trim(),
        apiUrl: createProvUrl.trim(),
        apiKey: createProvKey.trim(),
      });
      if (res?.success) {
        const isConnErr = res.provider?.liveStatus === 'error';
        showToast(res.message || 'Provider added successfully!', isConnErr ? 'error' : 'success');
        setCreateProvName('');
        setCreateProvUrl('');
        setCreateProvKey('');
        await fetchStatsAndMeta();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to add provider', 'error');
    } finally {
      setIsAddingProvider(false);
    }
  };

  // Edit Existing Provider (API URL / API Key)
  const handleStartEditProvider = (pr: any) => {
    setEditingProviderId(pr.id);
    setEditProvUrl(pr.apiUrl || '');
    setEditProvKey('');
  };

  const handleSaveEditProvider = async (e: React.FormEvent, provId: string) => {
    e.preventDefault();
    if (!editProvUrl.trim() && !editProvKey.trim()) {
      showToast('Enter a new API URL or API Key to update', 'error');
      return;
    }
    setIsUpdatingProvider(true);
    try {
      const payload: any = {};
      if (editProvUrl.trim()) payload.apiUrl = editProvUrl.trim();
      if (editProvKey.trim()) payload.apiKey = editProvKey.trim();

      const res = await api.admin.updateProvider(provId, payload);
      if (res?.success) {
        const isConnErr = res.provider?.liveStatus === 'error';
        showToast(res.message || 'Provider updated!', isConnErr ? 'error' : 'success');
        setEditingProviderId(null);
        setEditProvKey('');
        await fetchStatsAndMeta();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to update provider', 'error');
    } finally {
      setIsUpdatingProvider(false);
    }
  };

  // Delete Provider (also removes all services imported from this provider)
  const handleDeleteProvider = async (provId: string) => {
    const count = providerCounts.get(provId.toLowerCase()) || 0;
    const msg =
      count > 0
        ? `Are you sure you want to remove provider "${provId}" and all ${count.toLocaleString()} services imported from it?`
        : `Are you sure you want to remove provider "${provId}"?`;
    if (!window.confirm(msg)) return;
    try {
      const res = await api.admin.deleteProvider(provId);
      if (res?.success) {
        showToast(res.message || 'Provider removed', 'success');
        if (filterProvider.toLowerCase() === provId.toLowerCase()) {
          setFilterProvider('All');
        }
        await Promise.all([fetchStatsAndMeta(), fetchServices()]);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to delete provider', 'error');
    }
  };

  // Adjust User Balance
  const handleSaveUserBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    const num = parseFloat(adjustAmount);
    if (isNaN(num) || num <= 0) {
      showToast('Enter a positive adjustment amount', 'error');
      return;
    }
    const finalAmount = adjustType === 'add' ? num : -num;
    setIsAdjustingBalance(true);
    try {
      const res = await api.admin.adjustBalance(selectedUser.id, finalAmount, adjustReason);
      if (res?.success) {
        showToast(res.message || 'Balance adjusted successfully!', 'success');
        setSelectedUser(null);
        await fetchStatsAndMeta();
      }
    } catch (err: any) {
      showToast(err.message || 'Balance adjustment failed', 'error');
    } finally {
      setIsAdjustingBalance(false);
    }
  };

  // Toggle User Status (Active / Suspended)
  const handleToggleUserStatus = async (user: any) => {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await api.admin.toggleStatus(user.id, nextStatus);
      if (res?.success) {
        showToast(`User status set to ${nextStatus}`, 'success');
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u))
        );
        setDetailUser((prev: any) => (prev && prev.id === user.id ? { ...prev, status: nextStatus } : prev));
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to update user status', 'error');
    }
  };

  // Fetch All Orders (with optional live sync)
  const fetchAdminOrders = async (forceSync = false) => {
    setIsLoadingOrders(true);
    try {
      const res = await api.admin.getAllOrders({ forceSync });
      if (res?.success) {
        setAdminOrders(res.orders || []);
        if (forceSync) showToast('Orders synced with upstream providers', 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to load orders', 'error');
    } finally {
      setIsLoadingOrders(false);
    }
  };

  // Open Full User Account Details Modal (Profile + Orders + Transactions + Tickets)
  const openUserDetails = async (userId: string, initialTab: 'orders' | 'transactions' | 'tickets' = 'orders') => {
    const fallbackUser = users.find((u) => u.id === userId) || { id: userId, username: 'Loading...' };
    setDetailUser(fallbackUser);
    setDetailTab(initialTab);
    setDetailUserOrders([]);
    setDetailUserTransactions([]);
    setDetailUserTickets([]);
    setIsLoadingUserDetail(true);
    try {
      const res = await api.admin.getUserDetails(userId);
      if (res?.success) {
        setDetailUser(res.user);
        setDetailUserOrders(res.orders || []);
        setDetailUserTransactions(res.transactions || []);
        setDetailUserTickets(res.tickets || []);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to load user details', 'error');
    } finally {
      setIsLoadingUserDetail(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (userStatusFilter !== 'all' && u.status !== userStatusFilter) return false;
      if (q) {
        const match =
          String(u.username || '').toLowerCase().includes(q) ||
          String(u.email || '').toLowerCase().includes(q) ||
          String(u.id || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [users, userSearch, userRoleFilter, userStatusFilter]);

  const filteredAdminOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return adminOrders.filter((o) => {
      if (orderStatusFilter !== 'all' && String(o.status || '').toUpperCase() !== orderStatusFilter) return false;
      if (orderProviderFilter !== 'all' && String(o.provider || 'smmfollows').toLowerCase() !== orderProviderFilter.toLowerCase()) return false;
      if (orderUserFilter !== 'all' && o.userId !== orderUserFilter) return false;
      if (q) {
        const match =
          String(o.id || '').toLowerCase().includes(q) ||
          String(o.username || '').toLowerCase().includes(q) ||
          String(o.serviceName || '').toLowerCase().includes(q) ||
          String(o.link || '').toLowerCase().includes(q) ||
          String(o.externalOrderId || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [adminOrders, orderSearch, orderStatusFilter, orderProviderFilter, orderUserFilter]);

  // Save Custom Site, Telegram Support, Admin Contact & Notification Settings
  const handleSaveSiteAndTelegram = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSiteCfg(true);
    try {
      const payload: Record<string, any> = {
        siteName: cfgSiteName.trim() || 'DigitalSMM',
        supportEmail: cfgSupportEmail.trim(),
        supportHours: cfgSupportHours.trim(),
        supportTelegram: cfgSupportTg.trim(),
        supportTelegramLabel: cfgSupportTgLabel.trim() || 'Telegram Support',
        adminTelegram: cfgAdminTg.trim(),
        adminTelegramLabel: cfgAdminTgLabel.trim() || 'Contact Admin',
        telegramChannel: cfgTgChannel.trim(),
        announcementEnabled: cfgAnnEnabled,
        announcementText: cfgAnnText.trim(),
        announcementType: cfgAnnType,
        telegramAdminChatId: cfgChatId.trim(),
        notifyOnOrder: cfgNotifyOrder,
        notifyOnDeposit: cfgNotifyDeposit,
        notifyOnTicket: cfgNotifyTicket,
        notifyOnOrderError: cfgNotifyError,
        platformLayout: cfgPlatformLayout,
        hiddenPlatforms: cfgHiddenPlatforms,
        platformOrder: cfgPlatformOrder,
        showPlatformBar: cfgShowPlatformBar,
      };
      if (cfgBotToken.trim()) {
        payload.telegramBotToken = cfgBotToken.trim();
      }
      const res = await api.admin.updateSettings(payload);
      if (res?.success) {
        showToast('Telegram, support contacts & notification settings saved!', 'success');
        setCfgBotToken('');
        await Promise.all([fetchStatsAndMeta(), refreshConfig()]);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to save customization settings', 'error');
    } finally {
      setIsSavingSiteCfg(false);
    }
  };

  const handleTestTelegram = async () => {
    setIsTestingTg(true);
    try {
      const res = await api.admin.testTelegram({
        telegramBotToken: cfgBotToken.trim() || undefined,
        telegramAdminChatId: cfgChatId.trim() || undefined,
      });
      if (res?.success) {
        showToast(res.message || 'Test alert sent to Telegram!', 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Telegram test failed', 'error');
    } finally {
      setIsTestingTg(false);
    }
  };

  const handlePublishNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotifTitle.trim() || !newNotifMsg.trim()) {
      showToast('Enter both a title and message', 'error');
      return;
    }
    setIsPublishingNotif(true);
    try {
      const res = await api.admin.createNotification({
        title: newNotifTitle.trim(),
        message: newNotifMsg.trim(),
        type: newNotifType,
        link: newNotifLink.trim() || undefined,
        isActive: true,
      });
      if (res?.success) {
        showToast('Website update notification published!', 'success');
        setNewNotifTitle('');
        setNewNotifMsg('');
        setNewNotifLink('');
        await Promise.all([fetchStatsAndMeta(), refreshConfig()]);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to publish notification', 'error');
    } finally {
      setIsPublishingNotif(false);
    }
  };

  const handleToggleNotifActive = async (notif: any) => {
    try {
      await api.admin.updateNotification(notif.id, { isActive: !notif.isActive });
      await Promise.all([fetchStatsAndMeta(), refreshConfig()]);
    } catch (err: any) {
      showToast(err.message || 'Failed to update notification', 'error');
    }
  };

  const handleDeleteNotif = async (id: string) => {
    try {
      await api.admin.deleteNotification(id);
      showToast('Notification deleted', 'success');
      await Promise.all([fetchStatsAndMeta(), refreshConfig()]);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete notification', 'error');
    }
  };

  // Platform Layout & Visibility Handlers
  const handleToggleHidePlatform = (plat: string) => {
    if (plat === 'All') return;
    setCfgHiddenPlatforms((prev) =>
      prev.includes(plat) ? prev.filter((p) => p !== plat) : [...prev, plat]
    );
  };

  const handleApplyPlatformPreset = (preset: 'all' | 'popular' | 'top6') => {
    if (preset === 'all') {
      setCfgHiddenPlatforms([]);
      setCfgPlatformOrder(ALL_PLATFORMS);
      setCfgShowPlatformBar(true);
      return;
    }
    const popularSet =
      preset === 'top6'
        ? ['All', 'Tiktok', 'Facebook', 'Instagram', 'Youtube', 'Telegram']
        : ['All', 'Instagram', 'Facebook', 'Twitter', 'Youtube', 'Linkedin', 'Tiktok', 'Telegram', 'Spotify', 'Discord', 'Twitch'];
    setCfgHiddenPlatforms(ALL_PLATFORMS.filter((p) => !popularSet.includes(p)));
    setCfgShowPlatformBar(true);
  };

  const handleMovePlatform = (plat: string, dir: -1 | 1) => {
    if (plat === 'All') return;
    setCfgPlatformOrder((prev) => {
      const idx = prev.indexOf(plat);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 1 || target >= prev.length) return prev; // keep 'All' pinned at index 0
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleSavePlatformLayout = async () => {
    setIsSavingPlatformLayout(true);
    try {
      const res = await api.admin.updateSettings({
        platformLayout: cfgPlatformLayout,
        hiddenPlatforms: cfgHiddenPlatforms,
        platformOrder: cfgPlatformOrder,
        showPlatformBar: cfgShowPlatformBar,
      });
      if (res?.success) {
        showToast('Platform layout & visibility saved!', 'success');
        await Promise.all([fetchStatsAndMeta(), refreshConfig()]);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to save platform layout', 'error');
    } finally {
      setIsSavingPlatformLayout(false);
    }
  };

  // Save Provider Key Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const res = await api.admin.updateSettings({
        apiKey: newApiKey.trim() || undefined,
        apiUrl: newApiUrl.trim() || undefined,
      });
      if (res?.success) {
        showToast('Provider API settings encrypted and saved!', 'success');
        setNewApiKey('');
        await fetchStatsAndMeta();
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to save settings', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  return (
    <div className="admin-wrapper">
      {/* Header */}
      <div className="admin-header">
        <div className="admin-header-title">
          <h2>
            <ShieldCheck size={26} color="#162399" />
            Admin Control Center
            <span className="admin-badge-enterprise">ENTERPRISE</span>
          </h2>
          <p>
            Complete control over all {services.length.toLocaleString()} imported services, customizable profit margins & fixed prices, catalog visibility, and provider integrations.
          </p>
        </div>

        <div className="admin-header-actions">
          <button
            type="button"
            className="btn-admin-secondary"
            onClick={() => {
              fetchStatsAndMeta();
              fetchServices();
            }}
            disabled={isLoadingStats || isLoadingServices}
          >
            <RefreshCw size={14} className={isLoadingStats || isLoadingServices ? 'spin' : ''} />
            Refresh Data
          </button>

          <button
            type="button"
            className="btn-admin-primary"
            onClick={() => setIsImportModalOpen(true)}
            style={{
              background: 'linear-gradient(135deg, #0284c7, #2563eb)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <DownloadCloud size={15} />
            Import Services
          </button>

          <button
            type="button"
            className="btn-admin-secondary"
            onClick={handleForceSync}
            disabled={isSyncing}
          >
            <Zap size={15} className={isSyncing ? 'spin' : ''} />
            {isSyncing ? 'Syncing...' : 'Sync Providers'}
          </button>
        </div>
      </div>

      {/* Wholesale Loss Alert Ribbon */}
      {((stats?.lossMakingServices || 0) > 0 || (stats?.estimatedProfit || 0) < 0) && (
        <div className="admin-wholesale-alert">
          <div className="admin-wholesale-alert-left">
            <AlertTriangle className="admin-wholesale-alert-icon" size={24} />
            <div>
              <div className="admin-wholesale-alert-title">Wholesale Price Adjustment Needed</div>
              <div className="admin-wholesale-alert-desc">
                Upstream wholesale prices from provider increased. {stats?.lossMakingServices || 'Several'} services currently have selling rates lower than provider wholesale costs, resulting in negative margins.
              </div>
            </div>
          </div>
          <button
            className="admin-wholesale-btn"
            onClick={handleAutoFixMargins}
            disabled={isFixingMargins}
          >
            <ShieldCheck size={16} />
            <span>{isFixingMargins ? 'Securing Margins...' : 'Auto-Fix All Rates (+25% Margin Safety Floor)'}</span>
          </button>
        </div>
      )}

      {/* KPI Cards Grid - Executive Fintech Design */}
      <div className="admin-kpi-grid">
        {/* Card 1: Total Sold Volume */}
        <div className="admin-kpi-card blue">
          <div className="admin-kpi-top">
            <div className="admin-kpi-header-left">
              <div className="admin-kpi-icon blue"><DollarSign size={20} /></div>
              <span className="admin-kpi-label">Volume Sold</span>
            </div>
            <span className="admin-kpi-badge blue">Gross Sales</span>
          </div>
          <div className="admin-kpi-value neutral">
            {formatCurrency(stats?.totalRevenue, 3)}
          </div>
          <div className="admin-kpi-sub">
            <span>Lifetime customer orders</span>
            <span style={{ fontWeight: 700 }}>{stats?.totalOrders || 0} total</span>
          </div>
        </div>

        {/* Card 2: Resale Net Profit */}
        <div className={`admin-kpi-card ${(stats?.estimatedProfit || 0) >= 0 ? 'emerald' : 'rose'}`}>
          <div className="admin-kpi-top">
            <div className="admin-kpi-header-left">
              <div className={`admin-kpi-icon ${(stats?.estimatedProfit || 0) >= 0 ? 'emerald' : 'rose'}`}>
                {(stats?.estimatedProfit || 0) >= 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
              </div>
              <span className="admin-kpi-label">Resale Net Profit</span>
            </div>
            <span className={`admin-kpi-badge ${(stats?.estimatedProfit || 0) >= 0 ? 'emerald' : 'rose'}`}>
              {(stats?.estimatedProfit || 0) >= 0
                ? `+${stats?.profitMargin ?? 0}% Margin`
                : 'Deficit Alert'}
            </span>
          </div>
          <div className={`admin-kpi-value ${(stats?.estimatedProfit || 0) >= 0 ? 'positive' : 'negative'}`}>
            {(stats?.estimatedProfit || 0) >= 0
              ? `+$${(stats?.estimatedProfit || 0).toFixed(3)}`
              : `-$${Math.abs(stats?.estimatedProfit || 0).toFixed(3)}`}
          </div>
          <div className="admin-kpi-sub">
            <span>
              {(stats?.estimatedProfit || 0) >= 0
                ? 'Profits above wholesale costs'
                : 'Wholesale costs > sell prices'}
            </span>
            {(stats?.estimatedProfit || 0) < 0 && (
              <button
                onClick={handleAutoFixMargins}
                disabled={isFixingMargins}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#e11d48',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: '0.74rem',
                  textDecoration: 'underline',
                  padding: 0,
                }}
              >
                Fix Rates
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Platform Orders */}
        <div className="admin-kpi-card purple">
          <div className="admin-kpi-top">
            <div className="admin-kpi-header-left">
              <div className="admin-kpi-icon purple"><ShoppingBag size={20} /></div>
              <span className="admin-kpi-label">Platform Orders</span>
            </div>
            <span className="admin-kpi-badge purple">
              {stats?.orderCounts?.completed || 0} Delivered
            </span>
          </div>
          <div className="admin-kpi-value neutral">{stats?.totalOrders || 0}</div>
          <div className="admin-kpi-sub">
            <span>{stats?.orderCounts?.processing || 0} processing</span>
            <span>{stats?.orderCounts?.canceled || 0} canceled</span>
          </div>
        </div>

        {/* Card 4: Providers Live Balance */}
        <div className="admin-kpi-card amber">
          <div className="admin-kpi-top">
            <div className="admin-kpi-header-left">
              <div className="admin-kpi-icon amber"><Server size={20} /></div>
              <span className="admin-kpi-label">Provider Liquidity</span>
            </div>
            <span className="admin-kpi-badge amber">
              ● Live API
            </span>
          </div>
          <div className="admin-kpi-value neutral">
            $
            {(
              stats?.totalProviderBalance !== undefined
                ? stats.totalProviderBalance
                : stats?.providers?.reduce((acc: number, p: any) => acc + (parseFloat(p.balance) || 0), 0) ||
                  parseFloat(stats?.provider?.balance || '0')
            ).toFixed(2)}{' '}
            <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>USD</span>
          </div>
          <div className="admin-kpi-chips">
            {stats?.providers?.map((pr: any) => (
              <div key={pr.id} className="admin-kpi-chip">
                <span
                  className="admin-kpi-chip-dot"
                  style={{ background: pr.id === 'smmpwr' ? '#8b5cf6' : '#0284c7' }}
                />
                <span>{pr.name}:</span>
                <strong style={{ color: '#d97706' }}>${parseFloat(pr.balance).toFixed(2)}</strong>
              </div>
            )) || (
              <span className="admin-kpi-chip">${stats?.provider?.balance || '0.00'} USD</span>
            )}
          </div>
        </div>

        {/* Card 5: Controlled Services */}
        <div className="admin-kpi-card cyan">
          <div className="admin-kpi-top">
            <div className="admin-kpi-header-left">
              <div className="admin-kpi-icon cyan"><Database size={20} /></div>
              <span className="admin-kpi-label">Catalog Services</span>
            </div>
            <span className="admin-kpi-badge cyan">
              {services.filter((s) => s.isActive).length} Active
            </span>
          </div>
          <div className="admin-kpi-value neutral">{services.length.toLocaleString()}</div>
          <div className="admin-kpi-sub">
            {(stats?.lossMakingServices || 0) > 0 ? (
              <span style={{ color: '#e11d48', fontWeight: 700 }}>
                ⚠️ {stats.lossMakingServices} services need price floor
              </span>
            ) : (
              <span>{services.filter((s) => !s.isActive).length} disabled services</span>
            )}
            <span style={{ fontWeight: 700 }}>100% Synced</span>
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="admin-tabs-bar">
        <button
          className={`admin-tab-item ${activeTab === 'services' ? 'active' : ''}`}
          onClick={() => setActiveTab('services')}
        >
          <Sliders size={16} />
          <span>Services & Price Control</span>
          <span className="admin-tab-counter">{services.length}</span>
        </button>

        <button
          className={`admin-tab-item ${activeTab === 'margins' ? 'active' : ''}`}
          onClick={() => setActiveTab('margins')}
        >
          <Percent size={16} />
          <span>Batch Margins & Markups</span>
        </button>

        <button
          className={`admin-tab-item ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          <Users size={16} />
          <span>User Accounts & Balances</span>
          <span className="admin-tab-counter">{users.length}</span>
        </button>

        <button
          className={`admin-tab-item ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          <ShoppingBag size={16} />
          <span>All User Orders</span>
          <span className="admin-tab-counter">{adminOrders.length}</span>
        </button>

        <button
          className={`admin-tab-item ${activeTab === 'provider' ? 'active' : ''}`}
          onClick={() => setActiveTab('provider')}
        >
          <Lock size={16} />
          <span>Provider API & Security</span>
        </button>

        <button
          className={`admin-tab-item ${activeTab === 'telegram' ? 'active' : ''}`}
          onClick={() => setActiveTab('telegram')}
        >
          <Layers size={16} />
          <span>Layout, Telegram &amp; Updates</span>
        </button>

        <button
          className={`admin-tab-item ${activeTab === 'logs' ? 'active' : ''}`}
          onClick={() => setActiveTab('logs')}
        >
          <Activity size={16} />
          <span>Audit Ledger</span>
          <span className="admin-tab-counter">{auditLogs.length}</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: SERVICES & PRICE CONTROL (PRIMARY)
          ========================================================================= */}
      {activeTab === 'services' && (
        <div className="admin-panel-card">
          <div className="admin-panel-header">
            <div>
              <h3>
                <Sliders size={18} color="#162399" />
                Service Catalog & Dynamic Pricing Control
              </h3>
              <p>
                Configure profit percentage margins or set exact fixed selling prices for individual services, or toggle service visibility.
              </p>
            </div>

            {/* Quick Bulk Actions if items selected */}
            {selectedIds.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: isDark ? 'rgba(2, 132, 199, 0.2)' : '#f0f9ff',
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: isDark ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid #bae6fd',
                }}
              >
                <span
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: isDark ? '#38bdf8' : '#0369a1',
                  }}
                >
                  {selectedIds.length} selected
                </span>
                <button
                  type="button"
                  className="btn-admin-secondary btn-admin-sm"
                  onClick={() => handleBulkStatusChange(true)}
                  disabled={isBulkActionLoading}
                >
                  <Eye size={13} color="#16a34a" /> Enable
                </button>
                <button
                  type="button"
                  className="btn-admin-secondary btn-admin-sm"
                  onClick={() => handleBulkStatusChange(false)}
                  disabled={isBulkActionLoading}
                >
                  <EyeOff size={13} color="#e11d48" /> Disable
                </button>
                <button
                  type="button"
                  className="btn-admin-secondary btn-admin-sm"
                  onClick={handleBulkDelete}
                  disabled={isBulkActionLoading}
                  style={{ color: '#ef4444' }}
                >
                  <Trash2 size={13} color="#ef4444" /> Delete
                </button>
                <button
                  type="button"
                  className="btn-admin-secondary btn-admin-sm"
                  onClick={() => setSelectedIds([])}
                >
                  Clear
                </button>
              </div>
            )}

            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-admin-secondary btn-admin-sm"
                onClick={() => {
                  setRemoveMode('category');
                  setRemoveProvider('All');
                  setSelectedRemoveProviders([]);
                  setSelectedRemoveCategories([]);
                  setSelectedRemovePlatforms([]);
                  setRemoveListSearch('');
                  setRemoveOtherType('disabled');
                  setRemoveKeyword('');
                  setIsRemoveModalOpen(true);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  color: '#e11d48',
                  borderColor: isDark ? 'rgba(225, 29, 72, 0.35)' : '#fecdd3',
                  background: isDark ? 'rgba(225, 29, 72, 0.12)' : '#fff1f2',
                }}
              >
                <Trash2 size={14} /> Remove Services
              </button>

              <button
                type="button"
                className="btn-admin-primary btn-admin-sm"
                onClick={() => setIsImportModalOpen(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'linear-gradient(135deg, #0284c7, #2563eb)',
                  color: '#fff',
                }}
              >
                <DownloadCloud size={14} /> Import Services from Provider
              </button>
            </div>
          </div>

          <div className="admin-panel-body">
            {/* Filter & Search Bar */}
            <div className="admin-filter-bar">
              {/* Search Box */}
              <div className="admin-search-box">
                <Search size={16} className="search-icon" />
                <input
                  type="text"
                  placeholder="Search by ID (e.g. 124) or service name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{ position: 'absolute', right: 10, top: 11, background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              {/* Platform Selector */}
              <select
                className="admin-select"
                value={filterPlatform}
                onChange={(e) => setFilterPlatform(e.target.value)}
              >
                <option value="All">All Platforms ({services.length})</option>
                {platforms.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              {/* Category Selector */}
              <select
                className="admin-select"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                style={{ maxWidth: 220 }}
              >
                <option value="All">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c.length > 32 ? c.substring(0, 32) + '...' : c}
                  </option>
                ))}
              </select>

              {/* Provider Selector */}
              <select
                className="admin-select"
                value={filterProvider}
                onChange={(e) => setFilterProvider(e.target.value)}
                style={{ maxWidth: 190, fontWeight: 700 }}
              >
                <option value="All">All Providers</option>
                {allProviderOptions.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name} ({pr.id.toUpperCase()})
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                className="admin-select"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="disabled">Disabled Only</option>
              </select>

              {/* Sort By */}
              <select
                className="admin-select"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as any)}
              >
                <option value="id_asc">ID: Low to High</option>
                <option value="id_desc">ID: High to Low</option>
                <option value="rate_asc">Selling Price: Low to High</option>
                <option value="rate_desc">Selling Price: High to Low</option>
                <option value="profit_desc">Highest Profit Margin</option>
              </select>

              {/* Page Size */}
              <select
                className="admin-select"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                style={{ minWidth: 90 }}
              >
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
                <option value={100}>100 / page</option>
              </select>

              {hasActiveServiceFilter && filteredServices.length > 0 && (
                <button
                  type="button"
                  className="btn-admin-secondary btn-admin-sm"
                  onClick={handleDeleteMatchingFilterBar}
                  disabled={isRemovingByFilter}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    color: '#e11d48',
                    borderColor: isDark ? 'rgba(225, 29, 72, 0.4)' : '#fecdd3',
                    background: isDark ? 'rgba(225, 29, 72, 0.14)' : '#fff1f2',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Trash2 size={14} />
                  {isRemovingByFilter
                    ? 'Removing...'
                    : `Remove Matching (${filteredServices.length.toLocaleString()})`}
                </button>
              )}
            </div>

            {/* Services Table */}
            {isLoadingServices ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#64748b' }}>
                <RefreshCw size={28} className="spin" style={{ margin: '0 auto 12px' }} />
                <p>Loading full service catalog...</p>
              </div>
            ) : filteredServices.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: '#64748b' }}>
                <AlertCircle size={32} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
                <p style={{ fontWeight: 600 }}>No services match your filters</p>
                <p style={{ fontSize: '0.84rem' }}>Try clearing your search keyword or selecting "All Platforms"</p>
              </div>
            ) : (
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th style={{ width: 40, textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={handleToggleSelectAllPage}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center' }}
                        >
                          {paginatedServices.length > 0 &&
                          paginatedServices.every((s) => selectedIds.includes(s.id)) ? (
                            <CheckSquare size={16} color="#162399" />
                          ) : (
                            <Square size={16} />
                          )}
                        </button>
                      </th>
                      <th style={{ width: 75 }}>ID</th>
                      <th>Service Name & Platform</th>
                      <th style={{ width: 130 }}>Provider Wholesale</th>
                      <th style={{ width: 140 }}>Profit / Margin</th>
                      <th style={{ width: 130 }}>Selling Price</th>
                      <th style={{ width: 90, textAlign: 'center' }}>Status</th>
                      <th style={{ width: 120, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedServices.map((service) => {
                      const isSelected = selectedIds.includes(service.id);
                      const origRate = Number(service.originalRate ?? 0);
                      const custRate = Number(service.customRate ?? 0);
                      const profitDollar = custRate - origRate;
                      const platformKey = (service.platform || 'other').toLowerCase();

                      return (
                        <tr
                          key={service.id}
                          className={`${isSelected ? 'selected' : ''} ${!service.isActive ? 'row-disabled' : ''}`}
                        >
                          {/* Checkbox */}
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => handleToggleSelectOne(service.id)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center' }}
                            >
                              {isSelected ? <CheckSquare size={16} color="#162399" /> : <Square size={16} />}
                            </button>
                          </td>

                          {/* ID */}
                          <td>
                            <span className="service-id-badge">#{service.externalId}</span>
                          </td>

                          {/* Title & Platform */}
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                              <span
                                className={`platform-pill-badge ${
                                  ['instagram', 'tiktok', 'youtube', 'telegram', 'facebook', 'twitter', 'spotify', 'discord'].includes(platformKey)
                                    ? platformKey
                                    : 'other'
                                }`}
                              >
                                {service.platform}
                              </span>
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  padding: '2px 6px',
                                  borderRadius: 4,
                                  textTransform: 'uppercase',
                                  background: (service.provider === 'smmpwr' ? '#8b5cf6' : '#0284c7') + '22',
                                  color: service.provider === 'smmpwr' ? '#a855f7' : '#0284c7',
                                  border: `1px solid ${service.provider === 'smmpwr' ? '#8b5cf6' : '#0284c7'}44`,
                                }}
                              >
                                {service.provider || 'smmfollows'}
                              </span>
                              <span style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                                {service.category}
                              </span>
                            </div>
                            <div style={{ fontWeight: 600, color: isDark ? '#f8fafc' : '#0f172a', lineHeight: 1.35 }}>
                              {service.name}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: isDark ? '#94a3b8' : '#64748b', marginTop: 3 }}>
                              Min: {service.min?.toLocaleString()} · Max: {service.max?.toLocaleString()}
                            </div>
                          </td>

                          {/* Provider Cost */}
                          <td>
                            <div className="price-cost">${origRate.toFixed(4)}</div>
                            <span style={{ fontSize: '0.72rem', color: isDark ? '#94a3b8' : '#64748b' }}>Wholesale / 1k</span>
                          </td>

                          {/* Profit / Margin */}
                          <td>
                            <span className={`margin-pill ${profitDollar > 0 ? 'positive' : 'neutral'}`}>
                              +{Number(service.markupPercent ?? 0).toFixed(1)}%
                            </span>
                            <div style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 600, marginTop: 3 }}>
                              +${profitDollar.toFixed(4)} / 1k
                            </div>
                          </td>

                          {/* Selling Price */}
                          <td>
                            <div className="price-selling">${custRate.toFixed(4)}</div>
                            <span style={{ fontSize: '0.72rem', color: isDark ? '#94a3b8' : '#64748b' }}>User Pays / 1k</span>
                          </td>

                          {/* Status Switch */}
                          <td style={{ textAlign: 'center' }}>
                            <label className="admin-switch" title={service.isActive ? 'Active on platform' : 'Disabled / Hidden'}>
                              <input
                                type="checkbox"
                                checked={service.isActive}
                                onChange={() => handleToggleSingleStatus(service)}
                              />
                              <span className="admin-switch-slider"></span>
                            </label>
                          </td>

                          {/* Edit & Delete Action Buttons */}
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn-admin-secondary btn-admin-sm"
                              onClick={() => handleOpenEditModal(service)}
                              title="Set profit margin percentage or fixed selling price"
                            >
                              <Edit3 size={13} color="#162399" />
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-admin-secondary btn-admin-sm"
                              onClick={() => handleDeleteService(service.id)}
                              title="Delete service from catalog"
                              style={{ marginLeft: 6, color: '#ef4444' }}
                            >
                              <Trash2 size={13} color="#ef4444" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {filteredServices.length > 0 && (
              <div className="admin-pagination">
                <div className="admin-pagination-info">
                  Showing {(currentPage - 1) * pageSize + 1} -{' '}
                  {Math.min(currentPage * pageSize, filteredServices.length)} of{' '}
                  <strong>{filteredServices.length}</strong> services
                </div>

                <div className="admin-pagination-btns">
                  <button
                    type="button"
                    className="admin-page-btn"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft size={14} />
                  </button>

                  <span style={{ padding: '0 8px', fontSize: '0.84rem', fontWeight: 600, color: '#475569' }}>
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    className="admin-page-btn"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: BATCH MARGINS & GLOBAL MARKUPS
          ========================================================================= */}
      {activeTab === 'margins' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24 }}>
          {/* Tool 1: Global Percentage Markup */}
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <h3><Percent size={18} color="#162399" /> 1. Global Percentage Profit Margin</h3>
            </div>
            <div className="admin-panel-body">
              <p style={{ fontSize: '0.86rem', color: isDark ? '#94a3b8' : '#64748b', marginBottom: 18 }}>
                Recalculate selling prices across <strong>all {services.length.toLocaleString()} services</strong> using a standard profit margin percentage on top of wholesale rates.
              </p>

              <form onSubmit={handleApplyGlobalMarkup}>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Global Profit Margin (%)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="number"
                      className="form-input"
                      style={{ width: '100%', height: 42, padding: '8px 30px 8px 12px', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', borderRadius: 8, fontSize: '0.92rem' }}
                      value={batchGlobalMarkup}
                      onChange={(e) => setBatchGlobalMarkup(e.target.value)}
                      min={0}
                      max={1000}
                      step={1}
                      required
                    />
                    <span style={{ position: 'absolute', right: 12, top: 11, color: '#94a3b8', fontWeight: 700 }}>%</span>
                  </div>
                </div>

                {/* Example Preview Box */}
                <div className="calc-preview-card" style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: '0.80rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#475569', marginBottom: 6 }}>
                    MARGIN CALCULATION EXAMPLE
                  </div>
                  <div className="calc-row">
                    <span>Wholesale Cost:</span>
                    <span>$1.0000 / 1k</span>
                  </div>
                  <div className="calc-row">
                    <span>Profit Margin:</span>
                    <span style={{ color: '#16a34a', fontWeight: 700 }}>+{batchGlobalMarkup}%</span>
                  </div>
                  <div className="calc-row total">
                    <span>Customer Selling Price:</span>
                    <span>${(1 * (1 + (parseFloat(batchGlobalMarkup) || 0) / 100)).toFixed(4)} / 1k</span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-admin-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={isApplyingBatch}
                >
                  <Percent size={16} />
                  {isApplyingBatch ? `Applying to ${services.length.toLocaleString()} Services...` : `Apply +${batchGlobalMarkup}% Across Entire Catalog`}
                </button>
              </form>
            </div>
          </div>

          {/* Tool 2: Platform-Specific Percentage Markup */}
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <h3><Sliders size={18} color="#0284c7" /> 2. Platform-Specific Margin</h3>
            </div>
            <div className="admin-panel-body">
              <p style={{ fontSize: '0.86rem', color: isDark ? '#94a3b8' : '#64748b', marginBottom: 18 }}>
                Apply tailored profit margins for specific platforms (e.g. higher margin on TikTok, lower on Instagram).
              </p>

              <form onSubmit={handleApplyPlatformMarkup}>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Select Target Platform
                  </label>
                  <select
                    className="admin-select"
                    style={{ width: '100%' }}
                    value={batchPlatform}
                    onChange={(e) => setBatchPlatform(e.target.value)}
                  >
                    {platforms.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Markup for {batchPlatform} (%)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="number"
                      className="form-input"
                      style={{ width: '100%', height: 42, padding: '8px 30px 8px 12px', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', borderRadius: 8, fontSize: '0.92rem' }}
                      value={batchPlatformMarkup}
                      onChange={(e) => setBatchPlatformMarkup(e.target.value)}
                      min={0}
                      max={1000}
                      step={1}
                      required
                    />
                    <span style={{ position: 'absolute', right: 12, top: 11, color: '#94a3b8', fontWeight: 700 }}>%</span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-admin-primary"
                  style={{ width: '100%', justifyContent: 'center', background: '#0284c7' }}
                  disabled={isApplyingBatch}
                >
                  <Sliders size={16} />
                  {isApplyingBatch ? 'Applying...' : `Set +${batchPlatformMarkup}% on all ${batchPlatform} Services`}
                </button>
              </form>
            </div>
          </div>

          {/* Tool 3: Fixed Dollar Margin Adder */}
          <div className="admin-panel-card">
            <div className="admin-panel-header">
              <h3><DollarSign size={18} color="#16a34a" /> 3. Fixed Dollar Profit Adder</h3>
            </div>
            <div className="admin-panel-body">
              <p style={{ fontSize: '0.86rem', color: isDark ? '#94a3b8' : '#64748b', marginBottom: 18 }}>
                Add a flat dollar amount profit (e.g. +$0.50 per 1,000) directly on top of wholesale cost.
              </p>

              <form onSubmit={handleApplyFixedAdder}>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Target Platform
                  </label>
                  <select
                    className="admin-select"
                    style={{ width: '100%' }}
                    value={batchFixedPlatform}
                    onChange={(e) => setBatchFixedPlatform(e.target.value)}
                  >
                    <option value="All">All Platforms</option>
                    {platforms.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Fixed Profit Increase ($ per 1,000 units)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: 12, top: 11, color: '#94a3b8', fontWeight: 700 }}>$</span>
                    <input
                      type="number"
                      className="form-input"
                      style={{ width: '100%', height: 42, padding: '8px 12px 8px 28px', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', borderRadius: 8, fontSize: '0.92rem' }}
                      value={batchFixedAdder}
                      onChange={(e) => setBatchFixedAdder(e.target.value)}
                      min={0}
                      max={100}
                      step={0.01}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-admin-primary"
                  style={{ width: '100%', justifyContent: 'center', background: '#16a34a' }}
                  disabled={isApplyingBatch}
                >
                  <DollarSign size={16} />
                  {isApplyingBatch ? 'Applying...' : `Add +$${batchFixedAdder} Profit Adder`}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: USER ACCOUNTS & BALANCES
          ========================================================================= */}
      {activeTab === 'users' && (
        <div className="admin-panel-card">
          <div className="admin-panel-header">
            <div>
              <h3><Users size={18} color="#162399" /> Registered User Accounts & Balances</h3>
              <p>Inspect user accounts, order history, wallet transactions, tickets, or adjust balances.</p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="admin-input"
                  style={{ paddingLeft: 32, height: 36, minWidth: 220 }}
                  placeholder="Search username, email, ID..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
              <select
                className="admin-select"
                style={{ height: 36 }}
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value as any)}
              >
                <option value="all">All Roles</option>
                <option value="USER">Users</option>
                <option value="ADMIN">Admins</option>
              </select>
              <select
                className="admin-select"
                style={{ height: 36 }}
                value={userStatusFilter}
                onChange={(e) => setUserStatusFilter(e.target.value as any)}
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>

          <div className="admin-panel-body">
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Role / 2FA</th>
                    <th>Wallet Balance</th>
                    <th>Total Spent</th>
                    <th>Orders</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>
                        No users match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <button
                            type="button"
                            onClick={() => openUserDetails(u.id, 'orders')}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              cursor: 'pointer',
                              fontWeight: 700,
                              color: isDark ? '#38bdf8' : '#0284c7',
                              textDecoration: 'underline',
                              textUnderlineOffset: 3,
                            }}
                            title="View user account, orders, transactions & tickets"
                          >
                            {u.username}
                          </button>
                        </td>
                        <td style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.82rem' }}>{u.email}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: 6,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: u.role === 'ADMIN'
                                  ? (isDark ? 'rgba(56, 189, 248, 0.2)' : '#e0f2fe')
                                  : (isDark ? '#334155' : '#f1f5f9'),
                                color: u.role === 'ADMIN'
                                  ? (isDark ? '#38bdf8' : '#0369a1')
                                  : (isDark ? '#cbd5e1' : '#475569'),
                              }}
                            >
                              {u.role}
                            </span>
                            {u.twoFactorEnabled && (
                              <span
                                title="2FA Enabled"
                                style={{
                                  padding: '2px 6px',
                                  borderRadius: 6,
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  background: isDark ? 'rgba(16, 185, 129, 0.2)' : '#dcfce7',
                                  color: isDark ? '#34d399' : '#15803d',
                                }}
                              >
                                2FA
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span style={{ color: '#16a34a', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                            ${Number(u.balance || 0).toFixed(3)}
                          </span>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', fontWeight: 600 }}>
                          ${Number(u.totalSpent || 0).toFixed(3)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn-admin-secondary btn-admin-sm"
                            onClick={() => openUserDetails(u.id, 'orders')}
                            title="Inspect user orders"
                          >
                            <ShoppingBag size={12} />
                            <span>{u.totalOrders ?? 0}</span>
                          </button>
                        </td>
                        <td>
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: 6,
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              background: u.status === 'active'
                                ? (isDark ? 'rgba(22, 163, 74, 0.2)' : '#dcfce7')
                                : (isDark ? 'rgba(225, 29, 72, 0.2)' : '#fee2e2'),
                              color: u.status === 'active'
                                ? (isDark ? '#4ade80' : '#15803d')
                                : (isDark ? '#fb7185' : '#b91c1c'),
                            }}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td style={{ color: '#94a3b8', fontSize: '0.80rem' }}>
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn-admin-secondary btn-admin-sm"
                              onClick={() => openUserDetails(u.id, 'orders')}
                            >
                              <Eye size={13} />
                              Details
                            </button>

                            <button
                              type="button"
                              className="btn-admin-secondary btn-admin-sm"
                              onClick={() => {
                                setSelectedUser(u);
                                setAdjustAmount('25.00');
                                setAdjustType('add');
                              }}
                            >
                              <DollarSign size={13} color="#16a34a" />
                              Balance
                            </button>

                            {u.role !== 'ADMIN' && (
                              <button
                                type="button"
                                className="btn-admin-secondary btn-admin-sm"
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {u.status === 'active' ? (
                                  <span style={{ color: '#e11d48' }}>Suspend</span>
                                ) : (
                                  <span style={{ color: '#16a34a' }}>Activate</span>
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3B: ALL USER ORDERS
          ========================================================================= */}
      {activeTab === 'orders' && (
        <div className="admin-panel-card">
          <div className="admin-panel-header">
            <div>
              <h3><ShoppingBag size={18} color="#162399" /> All User Orders & Provider Tracking</h3>
              <p>Monitor every customer order, upstream provider ID, cost, profit, and live status. Click a username to inspect their full account.</p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="admin-input"
                  style={{ paddingLeft: 32, height: 36, minWidth: 230 }}
                  placeholder="Search order ID, user, link, service..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                />
              </div>
              <select
                className="admin-select"
                style={{ height: 36 }}
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="PROCESSING">PROCESSING</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="PARTIAL">PARTIAL</option>
                <option value="CANCELED">CANCELED</option>
                <option value="ERROR">ERROR</option>
              </select>
              <select
                className="admin-select"
                style={{ height: 36 }}
                value={orderProviderFilter}
                onChange={(e) => setOrderProviderFilter(e.target.value)}
              >
                <option value="all">All Providers</option>
                {Array.from(new Set(adminOrders.map((o) => o.provider || 'smmfollows'))).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <select
                className="admin-select"
                style={{ height: 36 }}
                value={orderUserFilter}
                onChange={(e) => setOrderUserFilter(e.target.value)}
              >
                <option value="all">All Users</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.username}</option>
                ))}
              </select>
              <button
                type="button"
                className="btn-admin-primary btn-admin-sm"
                onClick={() => fetchAdminOrders(true)}
                disabled={isLoadingOrders}
              >
                <RefreshCw size={14} className={isLoadingOrders ? 'spin' : ''} />
                <span>{isLoadingOrders ? 'Syncing...' : 'Sync Live'}</span>
              </button>
            </div>
          </div>

          <div className="admin-panel-body">
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>User</th>
                    <th>Service & Provider</th>
                    <th>Link</th>
                    <th>Qty</th>
                    <th>Charge / Cost / Profit</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAdminOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>
                        No orders match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredAdminOrders.slice(0, 200).map((o) => {
                      const st = String(o.status || 'PROCESSING').toUpperCase();
                      const statusBg =
                        st === 'COMPLETED'
                          ? (isDark ? 'rgba(22, 163, 74, 0.2)' : '#dcfce7')
                          : st === 'CANCELED' || st === 'ERROR'
                          ? (isDark ? 'rgba(225, 29, 72, 0.2)' : '#fee2e2')
                          : st === 'PARTIAL'
                          ? (isDark ? 'rgba(245, 158, 11, 0.2)' : '#fef3c7')
                          : (isDark ? 'rgba(56, 189, 248, 0.2)' : '#e0f2fe');
                      const statusColor =
                        st === 'COMPLETED'
                          ? (isDark ? '#4ade80' : '#15803d')
                          : st === 'CANCELED' || st === 'ERROR'
                          ? (isDark ? '#fb7185' : '#b91c1c')
                          : st === 'PARTIAL'
                          ? (isDark ? '#fbbf24' : '#b45309')
                          : (isDark ? '#38bdf8' : '#0369a1');
                      return (
                        <tr key={o.id}>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                            <div style={{ fontWeight: 700 }}>#{String(o.id).slice(0, 8)}</div>
                            {o.externalOrderId && (
                              <div style={{ color: '#94a3b8', fontSize: '0.72rem' }}>Ext: {o.externalOrderId}</div>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => openUserDetails(o.userId, 'orders')}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                cursor: 'pointer',
                                fontWeight: 700,
                                color: isDark ? '#38bdf8' : '#0284c7',
                                textDecoration: 'underline',
                                textUnderlineOffset: 3,
                              }}
                              title="Open user account & orders"
                            >
                              {o.username}
                            </button>
                          </td>
                          <td style={{ maxWidth: 260 }}>
                            <div style={{ fontWeight: 600, fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={o.serviceName}>
                              {o.serviceName}
                            </div>
                            <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                              {o.provider || 'smmfollows'} · {o.platform}
                            </div>
                          </td>
                          <td style={{ maxWidth: 180 }}>
                            <a
                              href={o.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: isDark ? '#93c5fd' : '#2563eb',
                                fontSize: '0.78rem',
                                display: 'inline-block',
                                maxWidth: 170,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                              title={o.link}
                            >
                              {o.link}
                            </a>
                          </td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
                            <div>{Number(o.quantity || 0).toLocaleString()}</div>
                            {o.remains !== undefined && o.remains !== null && (
                              <div style={{ fontSize: '0.70rem', color: '#94a3b8' }}>Rem: {o.remains}</div>
                            )}
                          </td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                            <div style={{ fontWeight: 700, color: isDark ? '#f8fafc' : '#0f172a' }}>
                              ${Number(o.charge || 0).toFixed(3)}
                            </div>
                            <div style={{ fontSize: '0.71rem', color: '#94a3b8' }}>
                              Cost ${Number(o.originalCost || 0).toFixed(3)} ·{' '}
                              <span style={{ color: Number(o.profit || 0) >= 0 ? '#16a34a' : '#e11d48', fontWeight: 700 }}>
                                +${Number(o.profit || 0).toFixed(3)}
                              </span>
                            </div>
                          </td>
                          <td>
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: 6,
                                fontSize: '0.71rem',
                                fontWeight: 700,
                                background: statusBg,
                                color: statusColor,
                              }}
                            >
                              {st}
                            </span>
                            {o.isRefunded && (
                              <div style={{ fontSize: '0.68rem', color: '#f59e0b', marginTop: 2, fontWeight: 700 }}>
                                Refunded ${Number(o.refundAmount || 0).toFixed(3)}
                              </div>
                            )}
                          </td>
                          <td style={{ color: '#94a3b8', fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                            {new Date(o.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {filteredAdminOrders.length > 200 && (
              <div style={{ marginTop: 10, fontSize: '0.78rem', color: '#94a3b8', textAlign: 'right' }}>
                Showing latest 200 of {filteredAdminOrders.length} matching orders. Use search or filters to narrow down.
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: MULTI-PROVIDER API & SECURITY
          ========================================================================= */}
      {activeTab === 'provider' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Active Providers Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
            {providersList.map((pr) => (
              <div key={pr.id} className="admin-panel-card" style={{ margin: 0 }}>
                <div className="admin-panel-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Server size={18} color={pr.id === 'smmpwr' ? '#8b5cf6' : '#0284c7'} />
                    <h3 style={{ margin: 0 }}>{pr.name} Gateway</h3>
                  </div>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: 6,
                      background: pr.liveStatus === 'error' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                      color: pr.liveStatus === 'error' ? '#ef4444' : '#10b981',
                    }}
                  >
                    {pr.liveStatus === 'error' ? 'ERROR' : 'ACTIVE'}
                  </span>
                </div>
                <div className="admin-panel-body">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.86rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${isDark ? '#334155' : '#f1f5f9'}`, paddingBottom: 8 }}>
                      <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>Provider ID:</span>
                      <strong style={{ textTransform: 'uppercase', fontFamily: 'monospace' }}>{pr.id}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${isDark ? '#334155' : '#f1f5f9'}`, paddingBottom: 8 }}>
                      <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>API Endpoint:</span>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: isDark ? '#cbd5e1' : '#334155' }}>
                        {pr.apiUrl}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${isDark ? '#334155' : '#f1f5f9'}`, paddingBottom: 8 }}>
                      <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>API Key:</span>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: isDark ? '#cbd5e1' : '#334155' }}>
                        {pr.apiKeyMasked}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: `1px solid ${isDark ? '#334155' : '#f1f5f9'}`, paddingBottom: 8 }}>
                      <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>Key Security:</span>
                      <span style={{ color: '#16a34a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem' }}>
                        <Lock size={12} /> AES-256-GCM Secure Vault
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
                      <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>Live Provider Balance:</span>
                      <strong style={{ color: '#d97706', fontFamily: 'monospace', fontSize: '1.1rem' }}>
                        ${pr.balance} {pr.currency}
                      </strong>
                    </div>

                    {pr.liveStatus === 'error' && (
                      <div
                        style={{
                          background: isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2',
                          border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : '#fecdd3'}`,
                          borderRadius: 8,
                          padding: '9px 12px',
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          fontSize: '0.78rem',
                          lineHeight: 1.4,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                          <AlertCircle size={14} style={{ flexShrink: 0 }} />
                          <span>{pr.liveError || 'Connection rejected by provider'}</span>
                        </div>
                        <div style={{ marginTop: 4, opacity: 0.9 }}>
                          Check that your API key is active/saved on {pr.name}, the API URL matches the panel domain, and your VPS IP is not restricted.
                        </div>
                      </div>
                    )}

                    {editingProviderId === pr.id ? (
                      <form
                        onSubmit={(e) => handleSaveEditProvider(e, pr.id)}
                        style={{
                          marginTop: 6,
                          padding: 12,
                          borderRadius: 10,
                          background: isDark ? '#0f172a' : '#f8fafc',
                          border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <input
                          type="url"
                          className="form-input"
                          style={{ width: '100%', height: 34, padding: '4px 10px', borderRadius: 6, fontSize: '0.8rem', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                          value={editProvUrl}
                          onChange={(e) => setEditProvUrl(e.target.value)}
                          placeholder="https://provider.com/api/v2"
                        />
                        <input
                          type="text"
                          className="form-input"
                          style={{ width: '100%', height: 34, padding: '4px 10px', borderRadius: 6, fontSize: '0.8rem', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                          value={editProvKey}
                          onChange={(e) => setEditProvKey(e.target.value)}
                          placeholder="Paste new API key (leave blank to keep current)"
                        />
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="submit"
                            className="btn-admin-primary btn-admin-sm"
                            disabled={isUpdatingProvider}
                            style={{ flex: 1, justifyContent: 'center' }}
                          >
                            {isUpdatingProvider ? 'Testing...' : 'Save & Test'}
                          </button>
                          <button
                            type="button"
                            className="btn-admin-secondary btn-admin-sm"
                            onClick={() => setEditingProviderId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                        <button
                          type="button"
                          className="btn-admin-primary btn-admin-sm"
                          onClick={() => setIsImportModalOpen(true)}
                          style={{
                            flex: 1,
                            justifyContent: 'center',
                            background: pr.id === 'smmpwr' ? 'linear-gradient(135deg, #8b5cf6, #7c3aed)' : undefined,
                          }}
                        >
                          <DownloadCloud size={14} /> Import Services
                        </button>
                        <button
                          type="button"
                          className="btn-admin-secondary btn-admin-sm"
                          onClick={() => handleStartEditProvider(pr)}
                          title="Edit API URL or Key"
                        >
                          <Edit3 size={14} />
                        </button>
                        {!pr.isDefault && (
                          <button
                            type="button"
                            className="btn-admin-secondary btn-admin-sm"
                            onClick={() => handleDeleteProvider(pr.id)}
                            style={{ color: '#ef4444' }}
                            title="Remove Provider"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Add New SMM Provider Card */}
            <div className="admin-panel-card" style={{ margin: 0 }}>
              <div className="admin-panel-header">
                <h3><Plus size={18} color="#16a34a" /> Add New SMM Provider</h3>
              </div>
              <div className="admin-panel-body">
                <form onSubmit={handleAddProviderSubmit}>
                  <div style={{ marginBottom: 12 }}>
                    <label style={{ display: 'block', fontSize: '0.80rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Provider Name (e.g. SMMPWR, SMMKing)
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={createProvName}
                      onChange={(e) => setCreateProvName(e.target.value)}
                      placeholder="SMMPWR"
                      required
                    />
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <label style={{ display: 'block', fontSize: '0.80rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      API URL (v2 endpoint)
                    </label>
                    <input
                      type="url"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={createProvUrl}
                      onChange={(e) => setCreateProvUrl(e.target.value)}
                      placeholder="https://smmpwr.com/api/v2"
                      required
                    />
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', fontSize: '0.80rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      API Key
                    </label>
                    <input
                      type="password"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={createProvKey}
                      onChange={(e) => setCreateProvKey(e.target.value)}
                      placeholder="Enter provider API key"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-admin-primary"
                    style={{ width: '100%', justifyContent: 'center' }}
                    disabled={isAddingProvider}
                  >
                    <Plus size={15} />
                    {isAddingProvider ? 'Connecting & Saving...' : 'Add & Connect Provider'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4B: PLATFORM LAYOUT, TELEGRAM SUPPORT, ADMIN CONTACT & NOTIFICATIONS
          ========================================================================= */}
      {activeTab === 'telegram' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {/* Platform Bar Layout & Visibility Customizer */}
          <div className="admin-panel-card" style={{ margin: 0 }}>
            <div className="admin-panel-header">
              <div>
                <h3><Layers size={18} color="#2563eb" /> Platform Filter Layout &amp; Show/Hide Platforms</h3>
                <p>Choose how the platform bar is arranged (Wrapped Grid, Single Row, Uniform Grid, or 3-Row Classic), reorder items, or hide platforms you don&apos;t use.</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}>
                  <span>Show Bar</span>
                  <span className="admin-switch">
                    <input type="checkbox" checked={cfgShowPlatformBar} onChange={(e) => setCfgShowPlatformBar(e.target.checked)} />
                    <span className="admin-switch-slider"></span>
                  </span>
                </label>
                <button
                  type="button"
                  className="btn-admin-primary btn-admin-sm"
                  onClick={handleSavePlatformLayout}
                  disabled={isSavingPlatformLayout}
                >
                  <ShieldCheck size={14} />
                  {isSavingPlatformLayout ? 'Saving...' : 'Save Platform Layout'}
                </button>
              </div>
            </div>

            <div className="admin-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Layout Mode Selector + Quick Presets */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {[
                    { id: 'wrap', label: 'Wrapped Grid (Clean, No Scrollbar)' },
                    { id: 'single_row', label: 'Single Horizontal Row' },
                    { id: 'compact_grid', label: 'Uniform Cards Grid' },
                    { id: 'rows_3', label: 'Classic 3-Row Bar' },
                  ].map((opt) => {
                    const active = cfgPlatformLayout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCfgPlatformLayout(opt.id as any)}
                        style={{
                          padding: '7px 13px',
                          borderRadius: 8,
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: active ? '#2563eb' : isDark ? '#0f172a' : '#f8fafc',
                          color: active ? '#ffffff' : isDark ? '#cbd5e1' : '#334155',
                          border: `1px solid ${active ? '#2563eb' : isDark ? '#334155' : '#cbd5e1'}`,
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-admin-secondary btn-admin-sm"
                    onClick={() => handleApplyPlatformPreset('top6')}
                  >
                    Top 5 Popular Only
                  </button>
                  <button
                    type="button"
                    className="btn-admin-secondary btn-admin-sm"
                    onClick={() => handleApplyPlatformPreset('popular')}
                  >
                    Top 10 Popular
                  </button>
                  <button
                    type="button"
                    className="btn-admin-secondary btn-admin-sm"
                    onClick={() => handleApplyPlatformPreset('all')}
                  >
                    Reset &amp; Show All ({ALL_PLATFORMS.length - 1})
                  </button>
                </div>
              </div>

              {/* Show/Hide + Reorder Chips */}
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: isDark ? '#0f172a' : '#f8fafc',
                  border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
                }}
              >
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#64748b', marginBottom: 8 }}>
                  Click a platform pill to Show/Hide it ({ALL_PLATFORMS.length - 1 - cfgHiddenPlatforms.length} visible · {cfgHiddenPlatforms.length} hidden). Use ◀ ▶ arrows to reorder:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {cfgPlatformOrder
                    .filter((p) => p !== 'All')
                    .map((plat) => {
                      const isHidden = cfgHiddenPlatforms.includes(plat);
                      return (
                        <div
                          key={plat}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '4px 8px',
                            borderRadius: 8,
                            background: isHidden
                              ? isDark ? '#1e293b' : '#f1f5f9'
                              : isDark ? 'rgba(16, 185, 129, 0.16)' : '#ecfdf5',
                            border: `1px solid ${isHidden ? (isDark ? '#334155' : '#cbd5e1') : '#10b981'}`,
                            opacity: isHidden ? 0.55 : 1,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => handleMovePlatform(plat, -1)}
                            title="Move left"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '0 2px', fontSize: '0.72rem' }}
                          >
                            ◀
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleHidePlatform(plat)}
                            title={isHidden ? `Show ${plat}` : `Hide ${plat}`}
                            style={{
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              color: isHidden ? '#64748b' : isDark ? '#34d399' : '#047857',
                              textDecoration: isHidden ? 'line-through' : 'none',
                            }}
                          >
                            {isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                            <span>{plat}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMovePlatform(plat, 1)}
                            title="Move right"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '0 2px', fontSize: '0.72rem' }}
                          >
                            ▶
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Live Interactive Preview */}
              <div>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', marginBottom: 8 }}>
                  Live Preview (How users will see it):
                </div>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    border: `1px dashed ${isDark ? '#475569' : '#cbd5e1'}`,
                    background: isDark ? '#0b1120' : '#f1f5f9',
                  }}
                >
                  {cfgShowPlatformBar ? (
                    <PlatformPillsBar
                      selectedPlatform={previewPlatform}
                      onSelectPlatform={setPreviewPlatform}
                      previewLayout={cfgPlatformLayout}
                      previewHiddenPlatforms={cfgHiddenPlatforms}
                      previewPlatformOrder={cfgPlatformOrder}
                      previewShowBar={cfgShowPlatformBar}
                    />
                  ) : (
                    <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.82rem', padding: 10 }}>
                      Platform filter bar is currently hidden (toggle &quot;Show Bar&quot; above to re-enable).
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveSiteAndTelegram} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
            {/* Card 1: Supporter & Admin Contact Telegram + Site Branding */}
            <div className="admin-panel-card" style={{ margin: 0 }}>
              <div className="admin-panel-header">
                <h3><Send size={18} color="#0ea5e9" /> Supporter &amp; Admin Contact Telegram</h3>
              </div>
              <div className="admin-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Website Name
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={cfgSiteName}
                      onChange={(e) => setCfgSiteName(e.target.value)}
                      placeholder="DigitalSMM"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Support Hours
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={cfgSupportHours}
                      onChange={(e) => setCfgSupportHours(e.target.value)}
                      placeholder="24/7 Live Support"
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Support Email (Footer &amp; Help)
                  </label>
                  <input
                    type="email"
                    className="form-input"
                    style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                    value={cfgSupportEmail}
                    onChange={(e) => setCfgSupportEmail(e.target.value)}
                    placeholder="contact@digitalsmm.site"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Supporter Telegram (@user or https://t.me/...)
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={cfgSupportTg}
                      onChange={(e) => setCfgSupportTg(e.target.value)}
                      placeholder="@digitalsmm_support"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Button Label
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={cfgSupportTgLabel}
                      onChange={(e) => setCfgSupportTgLabel(e.target.value)}
                      placeholder="Telegram Support"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Admin Contact Telegram (@user or https://t.me/...)
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={cfgAdminTg}
                      onChange={(e) => setCfgAdminTg(e.target.value)}
                      placeholder="@digitalsmm_admin"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Button Label
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                      value={cfgAdminTgLabel}
                      onChange={(e) => setCfgAdminTgLabel(e.target.value)}
                      placeholder="Contact Admin"
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Official Telegram Updates Channel / Group
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                    value={cfgTgChannel}
                    onChange={(e) => setCfgTgChannel(e.target.value)}
                    placeholder="https://t.me/digitalsmm_updates"
                  />
                </div>
              </div>
            </div>

            {/* Card 2: Admin Telegram Bot Alerts & Top Announcement Banner */}
            <div className="admin-panel-card" style={{ margin: 0 }}>
              <div className="admin-panel-header">
                <h3><Bell size={18} color="#8b5cf6" /> Telegram Bot Alerts &amp; Top Banner</h3>
              </div>
              <div className="admin-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ padding: 12, borderRadius: 10, background: isDark ? '#0f172a' : '#f8fafc', border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.84rem', color: isDark ? '#f8fafc' : '#0f172a' }}>Live Top Announcement Bar</strong>
                    <label className="admin-switch">
                      <input type="checkbox" checked={cfgAnnEnabled} onChange={(e) => setCfgAnnEnabled(e.target.checked)} />
                      <span className="admin-switch-slider"></span>
                    </label>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 8 }}>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '100%', height: 36, padding: '4px 10px', borderRadius: 6, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', fontSize: '0.82rem' }}
                      value={cfgAnnText}
                      onChange={(e) => setCfgAnnText(e.target.value)}
                      placeholder="New SMMPWR & TikTok services added! Instant start."
                    />
                    <select
                      className="admin-select"
                      style={{ height: 36 }}
                      value={cfgAnnType}
                      onChange={(e) => setCfgAnnType(e.target.value as any)}
                    >
                      <option value="info">Info (Blue)</option>
                      <option value="success">Success (Green)</option>
                      <option value="promo">Promo (Purple)</option>
                      <option value="warning">Alert (Amber)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Telegram Bot Token {settings?.telegram_bot_configured ? `(Saved: ${settings.telegram_bot_token_masked})` : ''}
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                    value={cfgBotToken}
                    onChange={(e) => setCfgBotToken(e.target.value)}
                    placeholder={settings?.telegram_bot_configured ? 'Leave blank to keep existing encrypted token' : '123456789:ABCdef... from @BotFather'}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Admin Telegram Chat ID (for real-time notifications)
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                    value={cfgChatId}
                    onChange={(e) => setCfgChatId(e.target.value)}
                    placeholder="e.g. 123456789 or -1001234567890"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.8rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={cfgNotifyOrder} onChange={(e) => setCfgNotifyOrder(e.target.checked)} />
                    <span>New Orders</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={cfgNotifyDeposit} onChange={(e) => setCfgNotifyDeposit(e.target.checked)} />
                    <span>Bakong / Deposits</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={cfgNotifyTicket} onChange={(e) => setCfgNotifyTicket(e.target.checked)} />
                    <span>New Support Tickets</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={cfgNotifyError} onChange={(e) => setCfgNotifyError(e.target.checked)} />
                    <span>Order Refunds / Errors</span>
                  </label>
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <button
                    type="submit"
                    className="btn-admin-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    disabled={isSavingSiteCfg}
                  >
                    <ShieldCheck size={15} />
                    {isSavingSiteCfg ? 'Saving...' : 'Save All Custom Settings'}
                  </button>
                  <button
                    type="button"
                    className="btn-admin-secondary"
                    onClick={handleTestTelegram}
                    disabled={isTestingTg}
                    title="Send a test alert to your Telegram Bot"
                  >
                    <Send size={14} />
                    {isTestingTg ? 'Sending...' : 'Test Bot'}
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Website Updates & Notifications Feed Manager */}
          <div className="admin-panel-card" style={{ margin: 0 }}>
            <div className="admin-panel-header">
              <div>
                <h3><Megaphone size={18} color="#10b981" /> Website Notification Bell &amp; Updates Feed</h3>
                <p>Publish news, new service updates, promos, or maintenance notices to every user&apos;s notification bell.</p>
              </div>
            </div>
            <div className="admin-panel-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
              <form onSubmit={handlePublishNotification} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 8 }}>
                  <input
                    type="text"
                    className="form-input"
                    style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                    value={newNotifTitle}
                    onChange={(e) => setNewNotifTitle(e.target.value)}
                    placeholder="Update Title (e.g. New TikTok Instant Services!)"
                    required
                  />
                  <select
                    className="admin-select"
                    value={newNotifType}
                    onChange={(e) => setNewNotifType(e.target.value as any)}
                  >
                    <option value="update">Update</option>
                    <option value="promo">Promo</option>
                    <option value="alert">Alert</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
                <textarea
                  className="form-input"
                  rows={3}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', resize: 'vertical' }}
                  value={newNotifMsg}
                  onChange={(e) => setNewNotifMsg(e.target.value)}
                  placeholder="Write update details for your users..."
                  required
                />
                <input
                  type="url"
                  className="form-input"
                  style={{ width: '100%', height: 38, padding: '6px 10px', borderRadius: 8, border: isDark ? '1px solid #334155' : '1px solid #cbd5e1' }}
                  value={newNotifLink}
                  onChange={(e) => setNewNotifLink(e.target.value)}
                  placeholder="Optional link (e.g. https://t.me/yourchannel)"
                />
                <button
                  type="submit"
                  className="btn-admin-primary"
                  style={{ justifyContent: 'center', background: 'linear-gradient(135deg, #059669, #10b981)' }}
                  disabled={isPublishingNotif}
                >
                  <Plus size={15} />
                  {isPublishingNotif ? 'Publishing...' : 'Publish Website Notification'}
                </button>
              </form>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                {siteNotifications.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: '0.84rem', border: `1px dashed ${isDark ? '#334155' : '#cbd5e1'}`, borderRadius: 10 }}>
                    No website notifications published yet. Use the form on the left to post your first update!
                  </div>
                ) : (
                  siteNotifications.map((n) => (
                    <div
                      key={n.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: isDark ? '#0f172a' : '#f8fafc',
                        border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 10,
                        opacity: n.isActive ? 1 : 0.55,
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                          <span style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', padding: '2px 6px', borderRadius: 4, background: isDark ? '#1e293b' : '#e0f2fe', color: '#0284c7' }}>
                            {n.type}
                          </span>
                          <strong style={{ fontSize: '0.84rem', color: isDark ? '#f8fafc' : '#0f172a' }}>{n.title}</strong>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: isDark ? '#cbd5e1' : '#475569' }}>{n.message}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
                        <button
                          type="button"
                          className="btn-admin-secondary btn-admin-sm"
                          onClick={() => handleToggleNotifActive(n)}
                          title={n.isActive ? 'Hide from users' : 'Show to users'}
                        >
                          {n.isActive ? <Eye size={13} /> : <EyeOff size={13} />}
                        </button>
                        <button
                          type="button"
                          className="btn-admin-secondary btn-admin-sm"
                          onClick={() => handleDeleteNotif(n.id)}
                          style={{ color: '#ef4444' }}
                          title="Delete notification"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 5: SECURITY AUDIT LEDGER
          ========================================================================= */}
      {activeTab === 'logs' && (
        <div className="admin-panel-card">
          <div className="admin-panel-header">
            <h3><Activity size={18} color="#162399" /> Administrative Action & Audit Ledger</h3>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
              Immutable record of pricing changes, balance adjustments, and logins.
            </span>
          </div>

          <div className="admin-panel-body">
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Details</th>
                    <th>Operator</th>
                    <th>IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.80rem', whiteSpace: 'nowrap' }}>
                        {new Date(log.createdAt || log.timestamp).toLocaleString()}
                      </td>
                      <td>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: 6,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: isDark ? '#334155' : '#f1f5f9',
                            color: isDark ? '#38bdf8' : '#334155',
                          }}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td style={{ fontWeight: 500, color: isDark ? '#e2e8f0' : '#1e293b' }}>{log.details}</td>
                      <td>
                        <strong style={{ color: isDark ? '#f8fafc' : '#0f172a' }}>{log.username || 'System'}</strong>
                      </td>
                      <td style={{ color: isDark ? '#94a3b8' : '#64748b', fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                        {log.ip}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: EDIT PRICE & PROFIT FOR A SINGLE SERVICE
          ========================================================================= */}
      {editingService && (
        <div className="admin-modal-backdrop" onClick={() => setEditingService(null)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>Edit Price & Profit Margin</h3>
              <button
                type="button"
                onClick={() => setEditingService(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveModalService}>
              <div className="admin-modal-body">
                {/* Service Details Header */}
                <div style={{ background: isDark ? '#0f172a' : '#f8fafc', padding: '12px 16px', borderRadius: 10, border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`, marginBottom: 18 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span className="service-id-badge">#{editingService.externalId}</span>
                    <span style={{ fontSize: '0.76rem', color: isDark ? '#94a3b8' : '#64748b' }}>{editingService.platform} · {editingService.category}</span>
                  </div>
                  <div style={{ fontWeight: 700, color: isDark ? '#f8fafc' : '#0f172a', fontSize: '0.94rem' }}>
                    {editingService.name}
                  </div>
                </div>

                {/* Wholesale Cost Callout */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: isDark ? 'rgba(30, 58, 138, 0.25)' : '#eff6ff', borderRadius: 8, border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : '#dbeafe'}`, marginBottom: 18 }}>
                  <span style={{ fontSize: '0.84rem', color: isDark ? '#93c5fd' : '#1e40af', fontWeight: 600 }}>
                    Provider Wholesale Cost:
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '1rem', color: isDark ? '#60a5fa' : '#1e3a8a' }}>
                    ${editingService.originalRate.toFixed(4)} / 1k
                  </span>
                </div>

                {/* Pricing Mode Switcher */}
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 8, color: isDark ? '#cbd5e1' : '#334155' }}>
                  Choose Pricing Calculation Method:
                </label>
                <div className="pricing-mode-tabs">
                  <button
                    type="button"
                    className={`pricing-mode-btn ${pricingMode === 'percentage' ? 'active' : ''}`}
                    onClick={() => setPricingMode('percentage')}
                  >
                    <Percent size={15} />
                    Profit Percentage (%)
                  </button>
                  <button
                    type="button"
                    className={`pricing-mode-btn ${pricingMode === 'fixed' ? 'active' : ''}`}
                    onClick={() => setPricingMode('fixed')}
                  >
                    <DollarSign size={15} />
                    Fixed Selling Price ($)
                  </button>
                </div>

                {/* Mode 1: Percentage Input */}
                {pricingMode === 'percentage' && (
                  <div style={{ marginBottom: 18 }}>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Profit Markup Percentage (%)
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="number"
                        className="form-input"
                        style={{ width: '100%', height: 42, padding: '8px 30px 8px 12px', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', borderRadius: 8, fontSize: '0.96rem' }}
                        value={modalMarkupPercent}
                        onChange={(e) => setModalMarkupPercent(e.target.value)}
                        min={0}
                        max={1000}
                        step={0.5}
                        required
                      />
                      <span style={{ position: 'absolute', right: 12, top: 11, color: '#94a3b8', fontWeight: 700 }}>%</span>
                    </div>
                  </div>
                )}

                {/* Mode 2: Fixed Selling Price Input */}
                {pricingMode === 'fixed' && (
                  <div style={{ marginBottom: 18 }}>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Fixed Selling Price for Customers ($ per 1,000 units)
                    </label>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: 12, top: 11, color: '#94a3b8', fontWeight: 700 }}>$</span>
                      <input
                        type="number"
                        className="form-input"
                        style={{ width: '100%', height: 42, padding: '8px 12px 8px 26px', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', borderRadius: 8, fontSize: '0.96rem' }}
                        value={modalFixedRate}
                        onChange={(e) => setModalFixedRate(e.target.value)}
                        min={0}
                        max={1000}
                        step={0.0001}
                        required
                      />
                    </div>
                  </div>
                )}

                {/* Live Profit Preview Box */}
                {(() => {
                  let finalSelling = 0;
                  let finalProfit = 0;
                  let finalPct = 0;

                  if (pricingMode === 'percentage') {
                    const pct = parseFloat(modalMarkupPercent) || 0;
                    finalSelling = editingService.originalRate * (1 + pct / 100);
                    finalProfit = finalSelling - editingService.originalRate;
                    finalPct = pct;
                  } else {
                    const fixed = parseFloat(modalFixedRate) || 0;
                    finalSelling = fixed;
                    finalProfit = fixed - editingService.originalRate;
                    finalPct =
                      editingService.originalRate > 0
                        ? (finalProfit / editingService.originalRate) * 100
                        : 0;
                  }

                  return (
                    <div className="calc-preview-card" style={{ marginBottom: 18 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#475569', marginBottom: 6 }}>
                        LIVE PRICE & PROFIT BREAKDOWN
                      </div>
                      <div className="calc-row">
                        <span>Provider Cost:</span>
                        <span>${editingService.originalRate.toFixed(4)} / 1k</span>
                      </div>
                      <div className="calc-row">
                        <span>Your Resale Profit:</span>
                        <span style={{ color: finalProfit >= 0 ? '#16a34a' : '#e11d48', fontWeight: 700 }}>
                          +${finalProfit.toFixed(4)} / 1k ({finalPct >= 0 ? '+' : ''}{finalPct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="calc-row total">
                        <span>Customer Selling Price:</span>
                        <span>${finalSelling.toFixed(4)} / 1k</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Service Visibility Switch */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: `1px solid ${isDark ? '#334155' : '#f1f5f9'}` }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: isDark ? '#f8fafc' : '#1e293b' }}>
                      Service Visibility Status
                    </div>
                    <div style={{ fontSize: '0.78rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                      {modalIsActive ? 'Visible & orderable by all users' : 'Hidden from customers'}
                    </div>
                  </div>
                  <label className="admin-switch">
                    <input
                      type="checkbox"
                      checked={modalIsActive}
                      onChange={(e) => setModalIsActive(e.target.checked)}
                    />
                    <span className="admin-switch-slider"></span>
                  </label>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn-admin-secondary"
                  onClick={() => setEditingService(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-admin-primary"
                  disabled={isSavingService}
                >
                  {isSavingService ? 'Saving...' : 'Save Price & Margin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: USER BALANCE ADJUSTMENT
          ========================================================================= */}
      {selectedUser && (
        <div className="admin-modal-backdrop" onClick={() => setSelectedUser(null)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>Adjust User Wallet Balance</h3>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveUserBalance}>
              <div className="admin-modal-body">
                <div style={{ background: isDark ? '#0f172a' : '#f8fafc', padding: '12px 16px', borderRadius: 10, border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`, marginBottom: 18 }}>
                  <div style={{ fontWeight: 700, color: isDark ? '#f8fafc' : '#0f172a' }}>{selectedUser.username}</div>
                  <div style={{ fontSize: '0.80rem', color: isDark ? '#94a3b8' : '#64748b' }}>{selectedUser.email}</div>
                  <div style={{ marginTop: 8, fontSize: '0.85rem', color: isDark ? '#cbd5e1' : '#475569' }}>
                    Current Balance:{' '}
                    <strong style={{ color: '#16a34a', fontFamily: 'var(--font-mono)' }}>
                      ${Number(selectedUser.balance || 0).toFixed(3)}
                    </strong>
                  </div>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Adjustment Action
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <button
                      type="button"
                      className={`pricing-mode-btn ${adjustType === 'add' ? 'active' : ''}`}
                      onClick={() => setAdjustType('add')}
                      style={{ color: adjustType === 'add' ? '#16a34a' : '#64748b' }}
                    >
                      <Plus size={15} /> Add Credit
                    </button>
                    <button
                      type="button"
                      className={`pricing-mode-btn ${adjustType === 'deduct' ? 'active' : ''}`}
                      onClick={() => setAdjustType('deduct')}
                      style={{ color: adjustType === 'deduct' ? '#e11d48' : '#64748b' }}
                    >
                      <Minus size={15} /> Deduct Credit
                    </button>
                  </div>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Amount ($ USD)
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    style={{ width: '100%', height: 40, padding: '8px 12px', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', borderRadius: 8 }}
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(e.target.value)}
                    min={0.01}
                    step={0.01}
                    required
                  />
                </div>

                <div style={{ marginBottom: 18 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Adjustment Reason / Note (Logged in Audit Trail)
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    style={{ width: '100%', height: 40, padding: '8px 12px', border: isDark ? '1px solid #334155' : '1px solid #cbd5e1', borderRadius: 8 }}
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    placeholder="e.g. Promotional deposit bonus, Manual refund..."
                    required
                  />
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn-admin-secondary"
                  onClick={() => setSelectedUser(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-admin-primary"
                  disabled={isAdjustingBalance}
                >
                  {isAdjustingBalance ? 'Applying...' : 'Confirm Balance Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: USER ACCOUNT, ORDERS, TRANSACTIONS & TICKETS DETAIL
          ========================================================================= */}
      {detailUser && (
        <div className="admin-modal-backdrop" onClick={() => setDetailUser(null)}>
          <div
            className="admin-modal-card"
            style={{ maxWidth: 960, width: '95vw', maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 10, margin: 0 }}>
                  <Users size={18} color="#0284c7" />
                  <span>Account Overview: {detailUser.username}</span>
                </h3>
                <div style={{ fontSize: '0.78rem', color: isDark ? '#94a3b8' : '#64748b', marginTop: 4 }}>
                  ID: {detailUser.id} · Email: {detailUser.email || '***'} · Timezone: {detailUser.timezone || 'UTC'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-modal-body" style={{ overflowY: 'auto', flex: 1 }}>
              {/* Account Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 18 }}>
                <div style={{ background: isDark ? '#0f172a' : '#f8fafc', padding: '12px 14px', borderRadius: 10, border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}` }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Wallet Balance</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#16a34a', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    ${Number(detailUser.balance || 0).toFixed(3)}
                  </div>
                </div>
                <div style={{ background: isDark ? '#0f172a' : '#f8fafc', padding: '12px 14px', borderRadius: 10, border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}` }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Total Spent</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#f8fafc' : '#0f172a', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    ${Number(detailUser.totalSpent || 0).toFixed(3)}
                  </div>
                </div>
                <div style={{ background: isDark ? '#0f172a' : '#f8fafc', padding: '12px 14px', borderRadius: 10, border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}` }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Total Orders</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    {detailUserOrders.length}
                  </div>
                </div>
                <div style={{ background: isDark ? '#0f172a' : '#f8fafc', padding: '12px 14px', borderRadius: 10, border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}` }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Security & Status</div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                    <span style={{ padding: '2px 7px', borderRadius: 6, fontSize: '0.72rem', fontWeight: 700, background: detailUser.status === 'active' ? 'rgba(22,163,74,0.18)' : 'rgba(225,29,72,0.18)', color: detailUser.status === 'active' ? '#16a34a' : '#e11d48' }}>
                      {detailUser.status || 'active'}
                    </span>
                    <span style={{ padding: '2px 7px', borderRadius: 6, fontSize: '0.72rem', fontWeight: 700, background: detailUser.twoFactorEnabled ? 'rgba(16,185,129,0.18)' : 'rgba(148,163,184,0.18)', color: detailUser.twoFactorEnabled ? '#10b981' : '#94a3b8' }}>
                      {detailUser.twoFactorEnabled ? '2FA ON' : '2FA OFF'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={detailTab === 'orders' ? 'btn-admin-primary btn-admin-sm' : 'btn-admin-secondary btn-admin-sm'}
                    onClick={() => setDetailTab('orders')}
                  >
                    <ShoppingBag size={13} />
                    <span>Orders ({detailUserOrders.length})</span>
                  </button>
                  <button
                    type="button"
                    className={detailTab === 'transactions' ? 'btn-admin-primary btn-admin-sm' : 'btn-admin-secondary btn-admin-sm'}
                    onClick={() => setDetailTab('transactions')}
                  >
                    <DollarSign size={13} />
                    <span>Transactions ({detailUserTransactions.length})</span>
                  </button>
                  <button
                    type="button"
                    className={detailTab === 'tickets' ? 'btn-admin-primary btn-admin-sm' : 'btn-admin-secondary btn-admin-sm'}
                    onClick={() => setDetailTab('tickets')}
                  >
                    <AlertCircle size={13} />
                    <span>Tickets ({detailUserTickets.length})</span>
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-admin-secondary btn-admin-sm"
                    onClick={() => {
                      setSelectedUser(detailUser);
                      setAdjustAmount('25.00');
                      setAdjustType('add');
                    }}
                  >
                    <DollarSign size={13} color="#16a34a" />
                    Adjust Balance
                  </button>
                  {detailUser.role !== 'ADMIN' && (
                    <button
                      type="button"
                      className="btn-admin-secondary btn-admin-sm"
                      onClick={() => handleToggleUserStatus(detailUser)}
                    >
                      {detailUser.status === 'active' ? (
                        <span style={{ color: '#e11d48' }}>Suspend User</span>
                      ) : (
                        <span style={{ color: '#16a34a' }}>Activate User</span>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {isLoadingUserDetail ? (
                <div style={{ padding: 36, textAlign: 'center', color: '#94a3b8' }}>
                  Loading account records...
                </div>
              ) : (
                <>
                  {detailTab === 'orders' && (
                    <div className="admin-table-container">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Order</th>
                            <th>Service</th>
                            <th>Link</th>
                            <th>Qty</th>
                            <th>Charge / Profit</th>
                            <th>Status</th>
                            <th>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailUserOrders.length === 0 ? (
                            <tr>
                              <td colSpan={7} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>
                                This user has not placed any orders yet.
                              </td>
                            </tr>
                          ) : (
                            detailUserOrders.map((o) => (
                              <tr key={o.id}>
                                <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>
                                  <div>#{String(o.id).slice(0, 8)}</div>
                                  {o.externalOrderId && (
                                    <div style={{ fontSize: '0.70rem', color: '#94a3b8' }}>Ext: {o.externalOrderId}</div>
                                  )}
                                </td>
                                <td style={{ maxWidth: 220 }}>
                                  <div style={{ fontWeight: 600, fontSize: '0.80rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={o.serviceName}>
                                    {o.serviceName}
                                  </div>
                                  <div style={{ fontSize: '0.71rem', color: '#94a3b8' }}>{o.provider || 'smmfollows'}</div>
                                </td>
                                <td style={{ maxWidth: 160 }}>
                                  <a
                                    href={o.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ color: isDark ? '#93c5fd' : '#2563eb', fontSize: '0.76rem', display: 'inline-block', maxWidth: 150, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                                    title={o.link}
                                  >
                                    {o.link}
                                  </a>
                                </td>
                                <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.80rem' }}>{Number(o.quantity || 0).toLocaleString()}</td>
                                <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                                  <div>${Number(o.charge || 0).toFixed(3)}</div>
                                  <div style={{ fontSize: '0.70rem', color: '#16a34a' }}>+${Number(o.profit || 0).toFixed(3)}</div>
                                </td>
                                <td>
                                  <span style={{ padding: '2px 7px', borderRadius: 6, fontSize: '0.70rem', fontWeight: 700, background: isDark ? '#334155' : '#f1f5f9' }}>
                                    {o.status}
                                  </span>
                                </td>
                                <td style={{ fontSize: '0.74rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                                  {new Date(o.createdAt).toLocaleString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {detailTab === 'transactions' && (
                    <div className="admin-table-container">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Type</th>
                            <th>Amount</th>
                            <th>Balance Change</th>
                            <th>Description</th>
                            <th>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailUserTransactions.length === 0 ? (
                            <tr>
                              <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>
                                No wallet transactions found.
                              </td>
                            </tr>
                          ) : (
                            detailUserTransactions.map((tx) => {
                              const isCredit = tx.balanceAfter >= tx.balanceBefore;
                              return (
                                <tr key={tx.id}>
                                  <td>
                                    <span style={{ padding: '2px 7px', borderRadius: 6, fontSize: '0.70rem', fontWeight: 700, background: isCredit ? 'rgba(22,163,74,0.16)' : 'rgba(225,29,72,0.16)', color: isCredit ? '#16a34a' : '#e11d48' }}>
                                      {tx.type}
                                    </span>
                                  </td>
                                  <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: isCredit ? '#16a34a' : '#e11d48' }}>
                                    {isCredit ? '+' : '-'}${Number(tx.amount || 0).toFixed(3)}
                                  </td>
                                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                                    ${Number(tx.balanceBefore || 0).toFixed(3)} → ${Number(tx.balanceAfter || 0).toFixed(3)}
                                  </td>
                                  <td style={{ fontSize: '0.80rem', maxWidth: 280 }}>{tx.description}</td>
                                  <td style={{ fontSize: '0.74rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                                    {new Date(tx.createdAt).toLocaleString()}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {detailTab === 'tickets' && (
                    <div className="admin-table-container">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Ticket #</th>
                            <th>Subject</th>
                            <th>Order IDs</th>
                            <th>Message</th>
                            <th>Status</th>
                            <th>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailUserTickets.length === 0 ? (
                            <tr>
                              <td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>
                                No support tickets submitted by this user.
                              </td>
                            </tr>
                          ) : (
                            detailUserTickets.map((t) => (
                              <tr key={t.id}>
                                <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>#{t.ticketNumber}</td>
                                <td style={{ fontSize: '0.80rem', fontWeight: 600 }}>
                                  {t.subjectType}{t.subType ? ` · ${t.subType}` : ''}
                                </td>
                                <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>{t.orderIds || '—'}</td>
                                <td style={{ fontSize: '0.80rem', maxWidth: 280 }}>{t.message}</td>
                                <td>
                                  <span style={{ padding: '2px 7px', borderRadius: 6, fontSize: '0.70rem', fontWeight: 700, background: isDark ? '#334155' : '#f1f5f9' }}>
                                    {t.status}
                                  </span>
                                </td>
                                <td style={{ fontSize: '0.74rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                                  {new Date(t.createdAt).toLocaleString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="admin-modal-footer">
              <button
                type="button"
                className="btn-admin-secondary"
                onClick={() => setDetailUser(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selective & Category Import Modal */}
      <ImportServicesModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSuccess={() => {
          fetchServices();
          fetchStatsAndMeta();
        }}
      />

      {/* Remove Services by Provider / Category / Platform / Other Modal */}
      {isRemoveModalOpen && (
        <div
          className="admin-modal-overlay"
          onClick={() => !isRemovingByFilter && setIsRemoveModalOpen(false)}
        >
          <div
            className="admin-modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 560, width: '94%' }}
          >
            <div className="admin-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 9,
                    background: isDark ? 'rgba(225, 29, 72, 0.18)' : '#fff1f2',
                    color: '#e11d48',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                    Remove Services from Catalog
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                    Delete imported services by provider, category, platform, or other rules.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => !isRemovingByFilter && setIsRemoveModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmModalRemove} className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Mode Selector */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                {[
                  { id: 'provider', label: 'By Provider' },
                  { id: 'category', label: 'By Category' },
                  { id: 'platform', label: 'By Platform' },
                  { id: 'other', label: 'Other Rules' },
                ].map((tab) => {
                  const active = removeMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setRemoveMode(tab.id as any);
                        setRemoveListSearch('');
                      }}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        border: active
                          ? '1.5px solid #e11d48'
                          : isDark
                          ? '1px solid #334155'
                          : '1px solid #cbd5e1',
                        background: active
                          ? isDark
                            ? 'rgba(225, 29, 72, 0.2)'
                            : '#fff1f2'
                          : isDark
                          ? '#0f172a'
                          : '#ffffff',
                        color: active ? '#e11d48' : isDark ? '#cbd5e1' : '#334155',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Provider Scope Dropdown (for Category, Platform, Other modes) */}
              {removeMode !== 'provider' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                    Filter by Provider (Optional)
                  </label>
                  <select
                    className="admin-select"
                    value={removeProvider}
                    onChange={(e) => {
                      setRemoveProvider(e.target.value);
                      setSelectedRemoveCategories([]);
                      setSelectedRemovePlatforms([]);
                    }}
                    style={{ width: '100%' }}
                  >
                    <option value="All">All Providers ({services.length.toLocaleString()} services)</option>
                    {allProviderOptions.map((pr) => {
                      const cnt = providerCounts.get(pr.id.toLowerCase()) || 0;
                      return (
                        <option key={pr.id} value={pr.id}>
                          {pr.name} ({pr.id.toUpperCase()}) — {cnt.toLocaleString()} services
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Provider Multi-Select Checkboxes */}
              {removeMode === 'provider' && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Check Providers to Remove ({selectedRemoveProviders.length}/{allProviderOptions.length})
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-admin-secondary btn-admin-sm"
                        onClick={() => setSelectedRemoveProviders(allProviderOptions.map((p) => p.id))}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        className="btn-admin-secondary btn-admin-sm"
                        onClick={() => setSelectedRemoveProviders([])}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div
                    style={{
                      maxHeight: 240,
                      overflowY: 'auto',
                      border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
                      borderRadius: 10,
                      padding: 6,
                      background: isDark ? '#0f172a' : '#f8fafc',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    {allProviderOptions.map((pr) => {
                      const cnt = providerCounts.get(pr.id.toLowerCase()) || 0;
                      const checked = selectedRemoveProviders.includes(pr.id);
                      return (
                        <label
                          key={pr.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '8px 10px',
                            borderRadius: 8,
                            cursor: 'pointer',
                            background: checked
                              ? (isDark ? 'rgba(225, 29, 72, 0.16)' : '#fff1f2')
                              : 'transparent',
                            border: `1px solid ${checked ? (isDark ? 'rgba(225, 29, 72, 0.35)' : '#fecdd3') : 'transparent'}`,
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.84rem', fontWeight: 600, color: isDark ? '#f1f5f9' : '#0f172a' }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedRemoveProviders((prev) =>
                                  prev.includes(pr.id) ? prev.filter((x) => x !== pr.id) : [...prev, pr.id]
                                )
                              }
                              style={{ width: 16, height: 16, accentColor: '#e11d48', cursor: 'pointer' }}
                            />
                            <span>{pr.name} ({pr.id.toUpperCase()})</span>
                          </span>
                          <span style={{ fontSize: '0.76rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#64748b' }}>
                            {cnt.toLocaleString()} services
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Category Multi-Select Checkboxes with Search */}
              {removeMode === 'category' && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Check Categories to Remove ({selectedRemoveCategories.length} selected)
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-admin-secondary btn-admin-sm"
                        onClick={() => {
                          const visibleNames = filteredRemoveCategories.map(([cat]) => cat);
                          setSelectedRemoveCategories((prev) => Array.from(new Set([...prev, ...visibleNames])));
                        }}
                      >
                        Select Visible ({filteredRemoveCategories.length})
                      </button>
                      <button
                        type="button"
                        className="btn-admin-secondary btn-admin-sm"
                        onClick={() => setSelectedRemoveCategories([])}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Search category (e.g. Website Traffic, Twitter, Instagram)..."
                    value={removeListSearch}
                    onChange={(e) => setRemoveListSearch(e.target.value)}
                    style={{
                      width: '100%',
                      height: 36,
                      padding: '6px 12px',
                      borderRadius: 8,
                      marginBottom: 8,
                      border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
                      fontSize: '0.84rem',
                    }}
                  />
                  <div
                    style={{
                      maxHeight: 240,
                      overflowY: 'auto',
                      border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
                      borderRadius: 10,
                      padding: 6,
                      background: isDark ? '#0f172a' : '#f8fafc',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    {filteredRemoveCategories.length === 0 ? (
                      <div style={{ padding: 16, textAlign: 'center', fontSize: '0.82rem', color: '#94a3b8' }}>
                        No categories match "{removeListSearch}"
                      </div>
                    ) : (
                      filteredRemoveCategories.map(([cat, cnt]) => {
                        const checked = selectedRemoveCategories.includes(cat);
                        return (
                          <label
                            key={cat}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              padding: '7px 10px',
                              borderRadius: 8,
                              cursor: 'pointer',
                              background: checked
                                ? (isDark ? 'rgba(225, 29, 72, 0.16)' : '#fff1f2')
                                : 'transparent',
                              border: `1px solid ${checked ? (isDark ? 'rgba(225, 29, 72, 0.35)' : '#fecdd3') : 'transparent'}`,
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.83rem', fontWeight: 600, color: isDark ? '#f1f5f9' : '#0f172a', minWidth: 0 }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedRemoveCategories((prev) =>
                                    prev.includes(cat) ? prev.filter((x) => x !== cat) : [...prev, cat]
                                  )
                                }
                                style={{ width: 16, height: 16, flexShrink: 0, accentColor: '#e11d48', cursor: 'pointer' }}
                              />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat}</span>
                            </span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, flexShrink: 0, color: isDark ? '#94a3b8' : '#64748b' }}>
                              {cnt.toLocaleString()}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Platform Multi-Select Checkboxes with Search */}
              {removeMode === 'platform' && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Check Platforms to Remove ({selectedRemovePlatforms.length} selected)
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-admin-secondary btn-admin-sm"
                        onClick={() => {
                          const visible = filteredRemovePlatforms.map(([plat]) => plat);
                          setSelectedRemovePlatforms((prev) => Array.from(new Set([...prev, ...visible])));
                        }}
                      >
                        Select Visible ({filteredRemovePlatforms.length})
                      </button>
                      <button
                        type="button"
                        className="btn-admin-secondary btn-admin-sm"
                        onClick={() => setSelectedRemovePlatforms([])}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Search platform..."
                    value={removeListSearch}
                    onChange={(e) => setRemoveListSearch(e.target.value)}
                    style={{
                      width: '100%',
                      height: 36,
                      padding: '6px 12px',
                      borderRadius: 8,
                      marginBottom: 8,
                      border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
                      fontSize: '0.84rem',
                    }}
                  />
                  <div
                    style={{
                      maxHeight: 240,
                      overflowY: 'auto',
                      border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
                      borderRadius: 10,
                      padding: 6,
                      background: isDark ? '#0f172a' : '#f8fafc',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    {filteredRemovePlatforms.map(([plat, cnt]) => {
                      const checked = selectedRemovePlatforms.includes(plat);
                      return (
                        <label
                          key={plat}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '7px 10px',
                            borderRadius: 8,
                            cursor: 'pointer',
                            background: checked
                              ? (isDark ? 'rgba(225, 29, 72, 0.16)' : '#fff1f2')
                              : 'transparent',
                            border: `1px solid ${checked ? (isDark ? 'rgba(225, 29, 72, 0.35)' : '#fecdd3') : 'transparent'}`,
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.83rem', fontWeight: 600, color: isDark ? '#f1f5f9' : '#0f172a' }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedRemovePlatforms((prev) =>
                                  prev.includes(plat) ? prev.filter((x) => x !== plat) : [...prev, plat]
                                )
                              }
                              style={{ width: 16, height: 16, accentColor: '#e11d48', cursor: 'pointer' }}
                            />
                            <span>{plat}</span>
                          </span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#64748b' }}>
                            {cnt.toLocaleString()}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Other Rules Mode */}
              {removeMode === 'other' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                      Removal Rule
                    </label>
                    <select
                      className="admin-select"
                      value={removeOtherType}
                      onChange={(e) => setRemoveOtherType(e.target.value as any)}
                      style={{ width: '100%' }}
                    >
                      <option value="disabled">Disabled / Hidden Services Only</option>
                      <option value="loss">Loss-Making Services Only (Selling Price &lt; Wholesale Cost)</option>
                      <option value="keyword">By Keyword / Service Name / Service ID</option>
                      <option value="all">Remove ALL Services (Clear Catalog)</option>
                    </select>
                  </div>

                  {removeOtherType === 'keyword' && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: isDark ? '#cbd5e1' : '#334155' }}>
                        Keyword or ID to Match
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. No Refill, Slow, 1842, Beta..."
                        value={removeKeyword}
                        onChange={(e) => setRemoveKeyword(e.target.value)}
                        style={{
                          width: '100%',
                          height: 40,
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
                        }}
                        required
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Live Match Preview Box */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: removeModalMatches.length > 0
                    ? (isDark ? 'rgba(225, 29, 72, 0.14)' : '#fff1f2')
                    : (isDark ? '#0f172a' : '#f8fafc'),
                  border: `1px solid ${
                    removeModalMatches.length > 0
                      ? (isDark ? 'rgba(225, 29, 72, 0.35)' : '#fecdd3')
                      : (isDark ? '#334155' : '#e2e8f0')
                  }`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: isDark ? '#cbd5e1' : '#334155' }}>
                  Services matching this rule:
                </span>
                <span
                  style={{
                    fontSize: '0.95rem',
                    fontWeight: 800,
                    color: removeModalMatches.length > 0 ? '#e11d48' : '#64748b',
                  }}
                >
                  {removeModalMatches.length.toLocaleString()} services
                </span>
              </div>

              <div className="admin-modal-footer" style={{ padding: 0, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn-admin-secondary"
                  onClick={() => setIsRemoveModalOpen(false)}
                  disabled={isRemovingByFilter}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-admin-primary"
                  disabled={isRemovingByFilter || removeModalMatches.length === 0}
                  style={{
                    background: removeModalMatches.length > 0 ? '#e11d48' : '#94a3b8',
                    borderColor: 'transparent',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Trash2 size={15} />
                  {isRemovingByFilter
                    ? 'Removing...'
                    : `Remove ${removeModalMatches.length.toLocaleString()} Services`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
