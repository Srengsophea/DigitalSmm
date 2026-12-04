import React from 'react';
import { Mail, Send, ShieldCheck, Megaphone } from 'lucide-react';
import { useSiteConfig, toTelegramUrl, formatTelegramHandle } from '../context/SiteConfigContext';

interface FooterBannerProps {
  onOpenTicket: () => void;
  onNavigate?: (path: string) => void;
}

export const FooterBanner: React.FC<FooterBannerProps> = ({ onOpenTicket, onNavigate }) => {
  const { config } = useSiteConfig();
  const supportUrl = toTelegramUrl(config.supportTelegram);
  const adminUrl = toTelegramUrl(config.adminTelegram);
  const channelUrl = toTelegramUrl(config.telegramChannel);

  return (
    <footer className="footer-banner">
      <div>
        © Copyright 2026. All Rights Reserved by {config.siteName || 'DigitalSmm'}.
      </div>

      {onNavigate && (
        <nav aria-label="Footer Quick Links" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.8rem' }}>
          {[
            { label: 'Services', path: '/services' },
            { label: 'TikTok', path: '/services/tiktok' },
            { label: 'Facebook', path: '/services/facebook' },
            { label: 'Instagram', path: '/services/instagram' },
            { label: 'YouTube', path: '/services/youtube' },
            { label: 'Telegram', path: '/services/telegram' },
            { label: 'API Docs', path: '/api-docs' },
            { label: 'FAQ', path: '/faq' },
            { label: 'Terms', path: '/terms' },
            { label: 'Sign Up', path: '/signup' },
          ].map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.path);
              }}
              style={{ color: '#cbd5e1', textDecoration: 'none', fontWeight: 500 }}
            >
              {item.label}
            </a>
          ))}
        </nav>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        {supportUrl && (
          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 11px',
              borderRadius: 8,
              background: 'rgba(14, 165, 233, 0.2)',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              color: '#7dd3fc',
              fontWeight: 700,
              fontSize: '0.80rem',
              textDecoration: 'none',
            }}
          >
            <Send size={13} />
            <span>{config.supportTelegramLabel || 'Telegram Support'}: {formatTelegramHandle(config.supportTelegram)}</span>
          </a>
        )}
        {adminUrl && (
          <a
            href={adminUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 11px',
              borderRadius: 8,
              background: 'rgba(99, 102, 241, 0.22)',
              border: '1px solid rgba(129, 140, 248, 0.45)',
              color: '#c7d2fe',
              fontWeight: 700,
              fontSize: '0.80rem',
              textDecoration: 'none',
            }}
          >
            <ShieldCheck size={13} />
            <span>{config.adminTelegramLabel || 'Admin'}: {formatTelegramHandle(config.adminTelegram)}</span>
          </a>
        )}
        {channelUrl && (
          <a
            href={channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              color: '#bae6fd',
              fontWeight: 600,
              fontSize: '0.80rem',
              textDecoration: 'none',
            }}
          >
            <Megaphone size={13} />
            <span>Updates</span>
          </a>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Mail size={15} color="#93c5fd" />
          <span>{config.supportEmail || 'contact@digitalsmm.site'}</span>
        </div>
        <button className="footer-btn-ticket" onClick={onOpenTicket}>
          Open a ticket
        </button>
      </div>
    </footer>
  );
};
