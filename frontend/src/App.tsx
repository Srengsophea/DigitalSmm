import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { SiteConfigProvider, useSiteConfig, toTelegramUrl } from './context/SiteConfigContext';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AnnouncementBar } from './components/AnnouncementBar';
import { NewOrderView, PreselectedServiceData } from './components/NewOrderView';
import { ServicesView } from './components/ServicesView';
import { OrderItem } from './components/OrdersHistory';
import { TermsView, FAQView, AffiliatesView } from './components/InfoViews';
import { FooterBanner } from './components/FooterBanner';
import { OrderModal } from './components/OrderModal';
import { TicketModal } from './components/TicketModal';
import { AuthPage } from './components/AuthPage';
import { AdminLoginPage } from './components/AdminLoginPage';
import { NotificationToast } from './components/NotificationToast';
import { PublicNavbar } from './components/PublicNavbar';
import { PublicHomeView } from './components/PublicHomeView';
import { PublicServicesView } from './components/PublicServicesView';
import { api } from './services/api';
import { ServiceItem } from './components/ServicesTable';
import { Bell, Send } from 'lucide-react';
import { usePageSEO, getPlatformFromPath, getPathForPlatform } from './utils/usePageSEO';
import './styles/index.css';
import './styles/components.css';
import './styles/public.css';
import './styles/admin.css';

// Lazy-load heavy views (AdminDashboard, Orders export libraries, API Docs, Tickets, Wallet) for instant initial page load
const OrdersView = lazy(() => import('./components/OrdersView').then((m) => ({ default: m.OrdersView })));
const AddFundsKhqr = lazy(() => import('./components/AddFundsKhqr').then((m) => ({ default: m.AddFundsKhqr })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const ApiDocs = lazy(() => import('./components/ApiDocs').then((m) => ({ default: m.ApiDocs })));
const TicketsPage = lazy(() => import('./components/TicketsPage').then((m) => ({ default: m.TicketsPage })));
const UserSettingsView = lazy(() => import('./components/UserSettingsView').then((m) => ({ default: m.UserSettingsView })));

const PageLoader: React.FC = () => (
  <div style={{ minHeight: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ width: 32, height: 32, border: '3px solid rgba(56, 189, 248, 0.25)', borderTopColor: '#0284c7', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
  </div>
);

// =========================================================================
// 1. AUTHENTICATED USER DASHBOARD LAYOUT (Image 2 - ONLY FOR LOGGED IN USERS)
// =========================================================================
interface MainLayoutProps {
  initialPage?: string;
  activePageProp?: string;
  onNavigate: (path: string) => void;
}

const MainLayout: React.FC<MainLayoutProps> = ({
  initialPage = 'new-order',
  activePageProp,
  onNavigate,
}) => {
  const { isAdmin } = useAuth();
  const { config, unreadCount } = useSiteConfig();
  const supportTgUrl = toTelegramUrl(config.supportTelegram);
  const [activePage, setActivePage] = useState<string>(activePageProp || initialPage);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [isLoadingServices, setIsLoadingServices] = useState(true);

  // Modals state
  const [selectedServiceForOrder, setSelectedServiceForOrder] = useState<ServiceItem | null>(null);
  const [preselectedService, setPreselectedService] = useState<PreselectedServiceData | null>(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const handleBuyOrderServiceShortcut = (order: OrderItem) => {
    setPreselectedService({
      serviceId: order.serviceId || String(order.externalServiceId || ''),
      serviceName: order.serviceName,
      category: order.category,
      platform: order.platform,
      link: order.link,
      quantity: order.quantity,
    });
    handleNavPage('new-order');
  };

  useEffect(() => {
    const target = activePageProp || initialPage;
    if (target) {
      setActivePage(target);
    }
  }, [activePageProp, initialPage]);

  const fetchServices = async () => {
    setIsLoadingServices(true);
    try {
      const data = await api.services.getServices();
      if (data.success) {
        setServices(data.services || []);
        if (data.categories) setCategories(data.categories);
        if (data.platforms) setPlatforms(data.platforms);
      }
    } catch (err) {
      console.error('Failed to load services:', err);
    } finally {
      setIsLoadingServices(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const handleNavPage = (page: string) => {
    setActivePage(page);
    onNavigate(`/${page}`);
    setIsMobileSidebarOpen(false);
  };

  return (
    <div className={`app-container ${isSidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
      {/* 1. Left Navigation Sidebar */}
      <Sidebar
        activePage={activePage}
        setActivePage={(page) => handleNavPage(page)}
        openTicketModal={() => setIsTicketModalOpen(true)}
        onNavigate={onNavigate}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
      />

      {/* Mobile Backdrop Overlay */}
      {isMobileSidebarOpen && (
        <div
          className="sidebar-backdrop active"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* 2. Main Content Wrapper */}
      <div className="main-wrapper">
        <AnnouncementBar />
        {/* Top Stats Bar with User Profile & Portal Navigation */}
        <TopBar
          activePage={activePage}
          openDepositModal={() => handleNavPage('add-funds')}
          onNavigate={(path) => {
            const page = path.replace(/^\//, '') || 'new-order';
            handleNavPage(page);
          }}
          onNavigatePage={(page) => handleNavPage(page)}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        {/* Content Body */}
        <main className="content-body">
          <Suspense fallback={<PageLoader />}>
            {/* New Order View */}
            {activePage === 'new-order' && (
              <NewOrderView
                services={services}
                categories={categories}
                initialTab="new-order"
                preselectedService={preselectedService}
                onClearPreselectedService={() => setPreselectedService(null)}
                onOrderSuccess={() => handleNavPage('orders')}
                openAuthModal={() => onNavigate('/login')}
                openDepositModal={() => handleNavPage('add-funds')}
              />
            )}

            {/* Mass Order View */}
            {activePage === 'mass-order' && (
              <NewOrderView
                services={services}
                categories={categories}
                initialTab="mass-order"
                onOrderSuccess={() => handleNavPage('orders')}
                openAuthModal={() => onNavigate('/login')}
                openDepositModal={() => handleNavPage('add-funds')}
              />
            )}

            {/* Services View */}
            {activePage === 'services' && (
              <ServicesView
                services={services}
                categories={categories}
                platforms={platforms}
                isLoading={isLoadingServices}
                onSelectService={(s) => setSelectedServiceForOrder(s)}
              />
            )}

            {/* Orders View */}
            {activePage === 'orders' && (
              <OrdersView onBuyService={handleBuyOrderServiceShortcut} />
            )}

            {/* Add Funds (Bakong KHQR) */}
            {activePage === 'add-funds' && <AddFundsKhqr />}

            {/* FAQ */}
            {activePage === 'faq' && <FAQView />}

            {/* API Reseller Docs */}
            {(activePage === 'api' || activePage === 'api-docs') && <ApiDocs onNavigate={onNavigate} />}

            {/* Tickets Support Page */}
            {activePage === 'tickets' && (
              <TicketsPage openAuthModal={() => onNavigate('/login')} />
            )}

            {/* Terms */}
            {activePage === 'terms' && <TermsView />}

            {/* Affiliates */}
            {activePage === 'affiliates' && <AffiliatesView />}

            {/* Account Settings */}
            {activePage === 'settings' && <UserSettingsView />}

            {/* Admin Control Center */}
            {activePage === 'digital168Notfound' && isAdmin && <AdminDashboard />}
          </Suspense>
        </main>

        {/* 3. Dark Navy Footer Banner */}
        <FooterBanner onOpenTicket={() => handleNavPage('tickets')} />
      </div>

      {/* Floating Telegram Support & Notifications Quick Dock */}
      {supportTgUrl ? (
        <a
          href={supportTgUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="floating-bell-btn"
          title={`${config.supportTelegramLabel || 'Telegram Support'} (${config.supportHours})`}
          style={{
            background: 'linear-gradient(135deg, #0ea5e9, #0284c7)',
            textDecoration: 'none',
          }}
        >
          <Send size={20} />
        </a>
      ) : (
        <button
          className="floating-bell-btn"
          title="Support & Notifications"
          onClick={() => handleNavPage('tickets')}
          style={{ position: 'fixed' }}
        >
          <Bell size={20} />
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
                width: 14,
                height: 14,
                borderRadius: '50%',
                background: '#ef4444',
                border: '2px solid #ffffff',
              }}
            />
          )}
        </button>
      )}

      {/* Order Modal (for one-click order from Services table) */}
      <OrderModal
        service={selectedServiceForOrder}
        isOpen={!!selectedServiceForOrder}
        onClose={() => setSelectedServiceForOrder(null)}
        onOrderSuccess={() => {
          setSelectedServiceForOrder(null);
          handleNavPage('orders');
        }}
        openDepositModal={() => handleNavPage('add-funds')}
        openAuthModal={() => onNavigate('/login')}
      />

      {/* Support Ticket Modal */}
      <TicketModal
        isOpen={isTicketModalOpen}
        onClose={() => setIsTicketModalOpen(false)}
      />
    </div>
  );
};

// =========================================================================
// 2. PUBLIC STOREFRONT LAYOUT (FOR GUESTS / VISITORS NOT LOGGED IN)
// =========================================================================
interface PublicLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const PublicLayout: React.FC<PublicLayoutProps> = ({ currentPath, onNavigate }) => {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [isLoadingServices, setIsLoadingServices] = useState(true);
  const [selectedPlatform, setSelectedPlatform] = useState<string>('All');

  const fetchServices = async () => {
    setIsLoadingServices(true);
    try {
      const data = await api.services.getServices();
      if (data.success) {
        setServices(data.services || []);
        if (data.categories) setCategories(data.categories);
        if (data.platforms) setPlatforms(data.platforms);
      }
    } catch (err) {
      console.error('Failed to load services:', err);
    } finally {
      setIsLoadingServices(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const activePage = currentPath.replace(/^\//, '') || 'home';
  const navActivePage = activePage.startsWith('services/') ? 'services' : activePage;
  const routePlatform = getPlatformFromPath(currentPath);

  const { config } = useSiteConfig();
  const supportTgUrl = toTelegramUrl(config.supportTelegram);

  return (
    <div className="public-layout-root">
      <AnnouncementBar />
      {/* 1. Top Public Navbar with Home, Services, API, FAQ, Terms, Sign In, Sign Up */}
      <PublicNavbar activePage={navActivePage} onNavigate={onNavigate} />

      {/* 2. Main Public Content Body */}
      <main className="public-main-content">
        <Suspense fallback={<PageLoader />}>
          {(activePage === 'home' || activePage === '') && (
            <PublicHomeView
              onExploreServices={() => onNavigate('/services')}
              onSignUp={() => onNavigate('/signup')}
              onSelectPlatform={(plat) => {
                setSelectedPlatform(plat);
                onNavigate(getPathForPlatform(plat));
              }}
              selectedPlatform={selectedPlatform}
              onNavigate={onNavigate}
            />
          )}

          {(activePage === 'services' || activePage.startsWith('services/')) && (
            <PublicServicesView
              services={services}
              categories={categories}
              platforms={platforms}
              isLoading={isLoadingServices}
              initialPlatform={routePlatform || (selectedPlatform !== 'All' ? selectedPlatform : undefined)}
              onPlatformChange={(plat) => {
                setSelectedPlatform(plat);
                onNavigate(getPathForPlatform(plat));
              }}
              onSignUp={() => onNavigate('/signup')}
              onSignIn={() => onNavigate('/login')}
            />
          )}

          {(activePage === 'api' || activePage === 'api-docs') && (
            <div className="api-page-outer-container">
              <ApiDocs onNavigate={onNavigate} />
            </div>
          )}

          {activePage === 'faq' && (
            <div style={{ maxWidth: 1000, margin: '30px auto', padding: '0 24px' }}>
              <FAQView />
            </div>
          )}

          {activePage === 'terms' && (
            <div style={{ maxWidth: 1000, margin: '30px auto', padding: '0 24px' }}>
              <TermsView />
            </div>
          )}
        </Suspense>
      </main>

      {/* 3. Public Footer */}
      <FooterBanner onOpenTicket={() => onNavigate('/login')} onNavigate={onNavigate} />

      {/* Public Floating Telegram Support */}
      {supportTgUrl && (
        <a
          href={supportTgUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="floating-bell-btn public-floating-support"
          title={config.supportTelegramLabel || 'Telegram Support'}
          style={{
            background: 'linear-gradient(135deg, #0ea5e9, #0284c7)',
            textDecoration: 'none',
          }}
        >
          <Send size={20} />
        </a>
      )}
    </div>
  );
};

// =========================================================================
// 3. MAIN ROUTER APP
// =========================================================================
const RouterApp: React.FC = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const [currentPath, setCurrentPath] = useState<string>(() => {
    const p = window.location.pathname;
    return p && p !== '/' ? p : '/';
  });

  // Dynamically update document title, description, and canonical URL on page change
  usePageSEO(currentPath);

  const navigate = useCallback((targetPath: string) => {
    const cleanTarget = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    const fullCurrent = `${window.location.pathname}${window.location.search}`;
    if (fullCurrent !== cleanTarget) {
      window.history.pushState({}, '', cleanTarget);
    }
    const cleanPathname = cleanTarget.split('?')[0] || '/';
    setCurrentPath(cleanPathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const p = window.location.pathname;
      setCurrentPath(p || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (isLoading && localStorage.getItem('digitalsmm_token')) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b1120' }}>
        <div style={{ width: 38, height: 38, border: '3px solid #1e293b', borderTopColor: '#38bdf8', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      </div>
    );
  }

  const renderContent = () => {
    // 1. Dedicated User Login Page (Redesigned SMM panel style)
    if (currentPath === '/login') {
      if (isAuthenticated) {
        return <MainLayout initialPage="new-order" onNavigate={navigate} />;
      }
      return <AuthPage initialMode="login" onNavigate={navigate} />;
    }

    // 2. Dedicated User Signup Page (Redesigned SMM panel style)
    if (currentPath === '/signup') {
      if (isAuthenticated) {
        return <MainLayout initialPage="new-order" onNavigate={navigate} />;
      }
      return <AuthPage initialMode="signup" onNavigate={navigate} />;
    }

    // 3. Dedicated Admin Login Portal
    if (currentPath === '/digital168Notfound/login') {
      return <AdminLoginPage onNavigate={navigate} />;
    }

    // 4. Admin Dashboard Route Protection
    if (currentPath === '/digital168Notfound') {
      if (!isAdmin) {
        return <AdminLoginPage onNavigate={navigate} />;
      }
      return <MainLayout activePageProp="digital168Notfound" onNavigate={navigate} />;
    }

    // 5. User Settings route protection
    if (currentPath === '/settings' && !isAuthenticated) {
      return <AuthPage initialMode="login" onNavigate={navigate} />;
    }

    const validAuthPages = [
      'new-order',
      'mass-order',
      'services',
      'orders',
      'add-funds',
      'faq',
      'api',
      'api-docs',
      'tickets',
      'terms',
      'affiliates',
      'settings',
    ];
    const validPublicPaths = ['/', '/home', '/services', '/api', '/api-docs', '/faq', '/terms'];
    const isPublicServicePlatform =
      currentPath.startsWith('/services/') && currentPath.length > '/services/'.length;

    // 6. If User IS Authenticated (Logged In) -> Show Dashboard ONLY for valid user routes
    if (isAuthenticated) {
      if (currentPath === '/' || currentPath === '/home') {
        return <MainLayout initialPage="new-order" onNavigate={navigate} />;
      }
      if (isPublicServicePlatform) {
        return <MainLayout initialPage="services" onNavigate={navigate} />;
      }
      const pageFromPath = currentPath.replace(/^\//, '');
      if (validAuthPages.includes(pageFromPath)) {
        return <MainLayout initialPage={pageFromPath} onNavigate={navigate} />;
      }
    } else {
      // 7. If User is NOT Logged In (Guest) -> Show Public Storefront ONLY for valid public routes
      if (validPublicPaths.includes(currentPath) || isPublicServicePlatform) {
        const cleanPath = currentPath === '/' ? '/home' : currentPath;
        return <PublicLayout currentPath={cleanPath} onNavigate={navigate} />;
      }
      const userOnlyPaths = ['/new-order', '/mass-order', '/orders', '/add-funds', '/tickets', '/affiliates'];
      if (userOnlyPaths.includes(currentPath)) {
        return <AuthPage initialMode="login" onNavigate={navigate} />;
      }
    }

    // 8. Any unknown or invalid route (including /admin, /admin/login, typos) -> 404 Page Not Found
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0b1120',
          color: '#f8fafc',
          padding: '24px',
          textAlign: 'center',
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <div
          style={{
            fontSize: '4.5rem',
            fontWeight: 900,
            lineHeight: 1,
            background: 'linear-gradient(135deg, #38bdf8, #818cf8)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            marginBottom: 12,
          }}
        >
          404
        </div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 8 }}>Page Not Found</h1>
        <p style={{ color: '#94a3b8', fontSize: '0.92rem', maxWidth: 420, marginBottom: 24 }}>
          The page you are looking for does not exist or has been moved.
        </p>
        <button
          type="button"
          onClick={() => navigate(isAuthenticated ? '/new-order' : '/')}
          style={{
            padding: '11px 22px',
            borderRadius: 10,
            border: 'none',
            background: 'linear-gradient(135deg, #0284c7, #0369a1)',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.9rem',
            cursor: 'pointer',
          }}
        >
          {isAuthenticated ? 'Back to Dashboard' : 'Back to Home'}
        </button>
      </div>
    );
  };

  return (
    <>
      {renderContent()}
      <NotificationToast />
    </>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <SiteConfigProvider>
        <AuthProvider>
          <RouterApp />
        </AuthProvider>
      </SiteConfigProvider>
    </ThemeProvider>
  );
}
