import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  Sparkles,
  Zap,
  ShieldCheck,
  TrendingUp,
  DollarSign,
  Layers,
  ArrowRight,
  CheckCircle2,
  Lock,
  Globe2,
  Users,
  Smartphone,
  Star,
} from 'lucide-react';
import { PlatformPillsBar } from './PlatformPillsBar';

import { PLATFORM_SEO_LIST } from '../utils/usePageSEO';

interface PublicHomeViewProps {
  onExploreServices: () => void;
  onSignUp: () => void;
  onSelectPlatform: (platform: string) => void;
  selectedPlatform: string;
  onNavigate?: (path: string) => void;
}

export const PublicHomeView: React.FC<PublicHomeViewProps> = ({
  onExploreServices,
  onSignUp,
  onSelectPlatform,
  selectedPlatform,
  onNavigate,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { config } = useSiteConfig();

  return (
    <div>
      {/* 1. Hero Banner */}
      <section className="public-hero-section">
        <div className="public-hero-container">

          <h1 className="public-hero-title">
            Scale Your Social Presence With <br />
            <span className="gradient-text">Autonomous Automated SMM</span>
          </h1>

          <p className="public-hero-subtitle">
            Access {config.activeServicesCount > 0 ? config.activeServicesCount.toLocaleString() : 'verified'} global social media marketing services with 24/7 instant automated dispatch,
            drip-feed scheduling, wholesale USD pricing, Reseller API v2, and Bakong KHQR support.
          </p>

          <div className="public-hero-actions">
            <button
              type="button"
              className="btn-hero-primary"
              onClick={onSignUp}
            >
              <Sparkles size={18} />
              Get Started Free →
            </button>

            <button
              type="button"
              className="btn-hero-secondary"
              onClick={onExploreServices}
            >
              <Layers size={18} color={isDark ? '#38bdf8' : '#162399'} />
              Browse {config.activeServicesCount > 0 ? `${config.activeServicesCount.toLocaleString()} ` : ''}Services & Rates
            </button>
          </div>

          {/* Public Hero Stats Grid */}
          <div className="public-stats-grid">
            <div className="public-stat-card">
              <Zap size={22} color={isDark ? '#38bdf8' : '#162399'} />
              <div className="public-stat-value">{config.activeServicesCount.toLocaleString()}</div>
              <div className="public-stat-label">Active Services</div>
            </div>

            <div className="public-stat-card">
              <Clock size={22} color="#0284c7" />
              <div className="public-stat-value">{config.totalOrdersCount.toLocaleString()}</div>
              <div className="public-stat-label">Total Orders Processed</div>
            </div>

            <div className="public-stat-card">
              <Lock size={22} color="#16a34a" />
              <div className="public-stat-value">AES-256</div>
              <div className="public-stat-label">Encrypted User Data & Ledger</div>
            </div>

            <div className="public-stat-card">
              <ShieldCheck size={22} color="#d97706" />
              <div className="public-stat-value">&lt; 60s</div>
              <div className="public-stat-label">Automated Order Dispatch</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Supported Platforms Showcase with Enlarged PlatformPillsBar */}
      <section style={{ maxWidth: 1380, margin: '40px auto', padding: '0 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: isDark ? '#f8fafc' : '#0f172a', margin: '0 0 6px 0', transition: 'color 0.2s ease' }}>
            Supported Networks & Platforms
          </h2>
          <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.94rem', transition: 'color 0.2s ease' }}>
            Select any platform below to instantly filter all active wholesale services and pricing.
          </p>
        </div>

        <PlatformPillsBar
          selectedPlatform={selectedPlatform}
          onSelectPlatform={(plat) => {
            onSelectPlatform(plat);
          }}
        />

        {/* Crawlable Global Platform Directory Links for Search Engines & Quick Access */}
        <nav
          aria-label="Global Platform Directories"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '8px 12px',
            marginTop: 18,
          }}
        >
          {PLATFORM_SEO_LIST.slice(0, 8).map((item) => (
            <a
              key={item.slug}
              href={`/services/${item.slug}`}
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate(`/services/${item.slug}`);
                }
              }}
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                color: isDark ? '#93c5fd' : '#1e40af',
                textDecoration: 'none',
                padding: '4px 10px',
                borderRadius: 999,
                border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
                background: isDark ? 'rgba(15, 23, 42, 0.6)' : '#f8fafc',
              }}
            >
              {item.label} SMM Services
            </a>
          ))}
        </nav>
      </section>

      {/* 3. Three-Step Quick How It Works */}
      <section
        className="public-how-section"
        style={{
          background: isDark ? '#0b0f19' : '#ffffff',
          borderTop: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
          borderBottom: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
          padding: '60px 24px',
          transition: 'background 0.2s ease, border-color 0.2s ease',
        }}
      >
        <div style={{ maxWidth: 1180, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <span style={{ fontSize: '0.80rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#162399', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              HOW IT WORKS
            </span>
            <h2 style={{ fontSize: '1.9rem', fontWeight: 800, color: isDark ? '#f8fafc' : '#0f172a', margin: '6px 0 0 0', transition: 'color 0.2s ease' }}>
              Start Growing in 3 Simple Steps
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
            <div
              style={{
                background: isDark ? '#1e293b' : '#f8fafc',
                border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
                borderRadius: 14,
                padding: 28,
                position: 'relative',
                boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.35)' : 'none',
                transition: 'all 0.2s ease',
              }}
            >
              <div style={{ width: 42, height: 42, borderRadius: 10, background: '#162399', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.1rem', marginBottom: 18 }}>
                1
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#0f172a', marginBottom: 8, transition: 'color 0.2s ease' }}>
                Create Free Account
              </h3>
              <p style={{ fontSize: '0.88rem', color: isDark ? '#94a3b8' : '#64748b', lineHeight: 1.6, margin: 0, transition: 'color 0.2s ease' }}>
                Sign up in under 30 seconds with Google or email. Access direct wholesale pricing and launch orders immediately.
              </p>
            </div>

            <div
              style={{
                background: isDark ? '#1e293b' : '#f8fafc',
                border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
                borderRadius: 14,
                padding: 28,
                position: 'relative',
                boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.35)' : 'none',
                transition: 'all 0.2s ease',
              }}
            >
              <div style={{ width: 42, height: 42, borderRadius: 10, background: '#0284c7', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.1rem', marginBottom: 18 }}>
                2
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#0f172a', marginBottom: 8, transition: 'color 0.2s ease' }}>
                Select Service & Target Link
              </h3>
              <p style={{ fontSize: '0.88rem', color: isDark ? '#94a3b8' : '#64748b', lineHeight: 1.6, margin: 0, transition: 'color 0.2s ease' }}>
                Browse our catalog of {config.activeServicesCount > 0 ? config.activeServicesCount.toLocaleString() : 'verified'} services. Enter your public profile link and desired quantity. No passwords ever required.
              </p>
            </div>

            <div
              style={{
                background: isDark ? '#1e293b' : '#f8fafc',
                border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
                borderRadius: 14,
                padding: 28,
                position: 'relative',
                boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.35)' : 'none',
                transition: 'all 0.2s ease',
              }}
            >
              <div style={{ width: 42, height: 42, borderRadius: 10, background: '#16a34a', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.1rem', marginBottom: 18 }}>
                3
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#0f172a', marginBottom: 8, transition: 'color 0.2s ease' }}>
                Automated High-Speed Delivery
              </h3>
              <p style={{ fontSize: '0.88rem', color: isDark ? '#94a3b8' : '#64748b', lineHeight: 1.6, margin: 0, transition: 'color 0.2s ease' }}>
                Our proprietary automated dispatch engine processes your order in seconds. Track live progress, delivery speed, and refills in real time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Bottom High-Converting CTA Banner */}
      <section className="public-cta-section" style={{ maxWidth: 1180, margin: '60px auto', padding: '0 24px' }}>
        <div
          className="public-cta-banner"
          style={{
            background: isDark
              ? 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%)'
              : 'linear-gradient(135deg, #162399 0%, #0c1666 100%)',
            border: isDark ? '1px solid #334155' : 'none',
            borderRadius: 20,
            padding: '48px 40px',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 24,
            boxShadow: isDark
              ? '0 16px 36px rgba(0, 0, 0, 0.5)'
              : '0 16px 36px rgba(22, 35, 153, 0.28)',
          }}
        >
          <div style={{ maxWidth: 640 }}>
            <span className="badge-bonus-pill" style={{ display: 'inline-block', marginBottom: 12 }}>
              DIRECT WHOLESALE SMM PROVIDER
            </span>
            <h2 style={{ fontSize: '2.1rem', fontWeight: 900, color: '#ffffff', margin: '0 0 10px 0' }}>
              Ready to Accelerate Your Social Growth?
            </h2>
            <p style={{ fontSize: '0.98rem', color: isDark ? '#94a3b8' : '#cbd5e1', lineHeight: 1.6, margin: 0 }}>
              Join over 50,000+ creators, agencies, and resellers worldwide. Scale your social presence today with automated 24/7 delivery.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-hero-primary"
              style={{
                background: isDark ? '#ffffff' : '#ffffff',
                color: '#162399',
                boxShadow: isDark ? '0 4px 16px rgba(0,0,0,0.4)' : '0 4px 12px rgba(0,0,0,0.15)',
              }}
              onClick={onSignUp}
            >
              Get Started Now →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

function Clock(props: any) {
  return <TrendingUp {...props} />;
}
