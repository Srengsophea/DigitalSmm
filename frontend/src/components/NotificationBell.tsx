import React, { useState, useRef, useEffect } from 'react';
import { Bell, Send, ShieldCheck, Megaphone, Sparkles, AlertTriangle, Wrench, ExternalLink, X } from 'lucide-react';
import { useSiteConfig, toTelegramUrl, formatTelegramHandle } from '../context/SiteConfigContext';
import { useTheme } from '../context/ThemeContext';

interface NotificationBellProps {
  compact?: boolean;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ compact }) => {
  const { config, unreadCount, markAllNotificationsRead } = useSiteConfig();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const supportUrl = toTelegramUrl(config.supportTelegram);
  const adminUrl = toTelegramUrl(config.adminTelegram);
  const channelUrl = toTelegramUrl(config.telegramChannel);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [isOpen]);

  const handleToggle = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next && unreadCount > 0) {
      markAllNotificationsRead();
    }
  };

  const getTypeStyle = (type: string) => {
    switch (type) {
      case 'promo':
        return { bg: isDark ? 'rgba(16, 185, 129, 0.18)' : '#ecfdf5', color: isDark ? '#34d399' : '#059669', Icon: Sparkles, label: 'Promo' };
      case 'alert':
        return { bg: isDark ? 'rgba(239, 68, 68, 0.18)' : '#fef2f2', color: isDark ? '#f87171' : '#dc2626', Icon: AlertTriangle, label: 'Alert' };
      case 'maintenance':
        return { bg: isDark ? 'rgba(245, 158, 11, 0.18)' : '#fffbeb', color: isDark ? '#fbbf24' : '#d97706', Icon: Wrench, label: 'Maintenance' };
      default:
        return { bg: isDark ? 'rgba(56, 189, 248, 0.18)' : '#eff6ff', color: isDark ? '#38bdf8' : '#0284c7', Icon: Megaphone, label: 'Update' };
    }
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        type="button"
        className={`topbar-circle-btn ${compact ? 'public-nav-icon-btn' : ''}`}
        onClick={handleToggle}
        title="Platform Updates & Telegram Support"
        aria-label="Platform Updates & Telegram Support"
        style={{
          position: 'relative',
          color: isOpen ? '#0284c7' : isDark ? '#cbd5e1' : '#475569',
          background: isOpen ? (isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe') : undefined,
        }}
      >
        <Bell size={15} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -3,
              right: -3,
              minWidth: 16,
              height: 16,
              padding: '0 4px',
              borderRadius: 999,
              background: '#ef4444',
              color: '#ffffff',
              fontSize: '0.65rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: `2px solid ${isDark ? '#0f172a' : '#ffffff'}`,
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="notification-bell-dropdown"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: 0,
            width: 'min(360px, 90vw)',
            background: isDark ? '#1e293b' : '#ffffff',
            border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
            borderRadius: 14,
            boxShadow: '0 20px 45px rgba(15, 23, 42, 0.22)',
            zIndex: 1200,
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '12px 16px',
              borderBottom: `1px solid ${isDark ? '#334155' : '#f1f5f9'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: isDark ? '#0f172a' : '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={15} color="#0284c7" />
              <strong style={{ fontSize: '0.88rem', color: isDark ? '#f8fafc' : '#0f172a' }}>
                Updates &amp; Support
              </strong>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 2 }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Notifications List */}
          <div style={{ maxHeight: 280, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {config.notifications.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '18px 10px', color: '#94a3b8', fontSize: '0.82rem' }}>
                No new platform announcements right now. Everything is running smoothly!
              </div>
            ) : (
              config.notifications.map((item) => {
                const st = getTypeStyle(item.type);
                const IconComp = st.Icon;
                return (
                  <div
                    key={item.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: isDark ? '#0f172a' : '#f8fafc',
                      border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: st.bg,
                          color: st.color,
                        }}
                      >
                        <IconComp size={11} />
                        {st.label}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: isDark ? '#f8fafc' : '#0f172a', marginBottom: 3 }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.79rem', color: isDark ? '#cbd5e1' : '#475569', lineHeight: 1.45 }}>
                      {item.message}
                    </div>
                    {item.link && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          marginTop: 6,
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: '#0284c7',
                          textDecoration: 'none',
                        }}
                      >
                        <span>View details</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Telegram Support & Admin Quick Links Footer */}
          {(supportUrl || adminUrl || channelUrl) && (
            <div
              style={{
                padding: '10px 12px',
                borderTop: `1px solid ${isDark ? '#334155' : '#f1f5f9'}`,
                background: isDark ? '#0f172a' : '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Direct Telegram Contact ({config.supportHours})
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {supportUrl && (
                  <a
                    href={supportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      flex: 1,
                      minWidth: 130,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: 'linear-gradient(135deg, #0ea5e9, #0284c7)',
                      color: '#ffffff',
                      fontSize: '0.77rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <Send size={13} />
                    <span>{config.supportTelegramLabel || 'Support'} ({formatTelegramHandle(config.supportTelegram)})</span>
                  </a>
                )}
                {adminUrl && (
                  <a
                    href={adminUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      flex: 1,
                      minWidth: 130,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                      color: '#ffffff',
                      fontSize: '0.77rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <ShieldCheck size={13} />
                    <span>{config.adminTelegramLabel || 'Admin'} ({formatTelegramHandle(config.adminTelegram)})</span>
                  </a>
                )}
                {channelUrl && (
                  <a
                    href={channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      width: '100%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: isDark ? '#1e293b' : '#e2e8f0',
                      color: isDark ? '#38bdf8' : '#1e293b',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <Megaphone size={13} />
                    <span>Join Official Telegram Updates Channel</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
