import React, { useState } from 'react';
import { Megaphone, Sparkles, AlertTriangle, CheckCircle2, X, Send } from 'lucide-react';
import { useSiteConfig, toTelegramUrl } from '../context/SiteConfigContext';

export const AnnouncementBar: React.FC = () => {
  const { config } = useSiteConfig();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || !config.announcementEnabled || !config.announcementText.trim()) {
    return null;
  }

  const paletteMap = {
    info: { bg: 'linear-gradient(90deg, #0284c7, #2563eb)', Icon: Megaphone },
    success: { bg: 'linear-gradient(90deg, #059669, #10b981)', Icon: CheckCircle2 },
    warning: { bg: 'linear-gradient(90deg, #d97706, #f59e0b)', Icon: AlertTriangle },
    promo: { bg: 'linear-gradient(90deg, #7c3aed, #ec4899)', Icon: Sparkles },
  };

  const palette = paletteMap[config.announcementType] || paletteMap.info;
  const IconComp = palette.Icon;
  const channelOrSupportUrl = toTelegramUrl(config.telegramChannel || config.supportTelegram);

  return (
    <div
      style={{
        background: palette.bg,
        color: '#ffffff',
        padding: '8px 18px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        fontSize: '0.82rem',
        fontWeight: 600,
        zIndex: 50,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
        <IconComp size={15} style={{ flexShrink: 0 }} />
        <span>{config.announcementText}</span>
        {channelOrSupportUrl && (
          <a
            href={channelOrSupportUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '2px 9px',
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.2)',
              color: '#ffffff',
              fontSize: '0.74rem',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            <Send size={11} />
            <span>Telegram</span>
          </a>
        )}
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        title="Dismiss announcement"
        style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', opacity: 0.85, padding: 2 }}
      >
        <X size={15} />
      </button>
    </div>
  );
};
