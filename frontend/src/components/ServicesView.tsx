import React, { useState, useMemo, useEffect } from 'react';
import { ServiceItem } from './ServicesTable';
import { Star, Eye, Info, Search, Filter, ChevronDown, CheckCircle2, XCircle, ShoppingCart } from 'lucide-react';
import { PlatformPillsBar } from './PlatformPillsBar';
import { ServiceDetailModal } from './ServiceDetailModal';
import { ResponsivePickerSheet } from './ResponsivePickerSheet';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

const decodeHtmlEntities = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
};

interface ServicesViewProps {
  services: ServiceItem[];
  categories: string[];
  platforms: string[];
  isLoading: boolean;
  onSelectService: (service: ServiceItem) => void;
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  services,
  categories,
  isLoading,
  onSelectService,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { favoriteServiceIds, isFavoriteService, toggleFavoriteService } = useAuth();
  const [selectedPlatform, setSelectedPlatform] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [featureFilter, setFeatureFilter] = useState<'all' | 'refill' | 'cancel' | 'favorites'>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeSearch, setActiveSearch] = useState<string>('');
  const [selectedDetailService, setSelectedDetailService] = useState<ServiceItem | null>(null);
  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState<boolean>(false);

  // Smooth live debounced search across 7,500+ services
  useEffect(() => {
    const t = setTimeout(() => setActiveSearch(searchTerm), 140);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // Memoized filtering so typing & tab switching stay silky smooth
  const { filteredServices, groupedByCategory } = useMemo(() => {
    const platLower = selectedPlatform.toLowerCase();
    const q = activeSearch.toLowerCase().trim();

    const filtered = services.filter((s) => {
      if (selectedPlatform !== 'All') {
        const matchPlat =
          s.platform.toLowerCase() === platLower ||
          s.category.toLowerCase().includes(platLower) ||
          s.name.toLowerCase().includes(platLower);
        if (!matchPlat) return false;
      }
      if (selectedCategory !== 'All' && s.category !== selectedCategory) return false;
      if (featureFilter === 'refill' && !s.refill) return false;
      if (featureFilter === 'cancel' && !s.cancel) return false;
      if (featureFilter === 'favorites' && !favoriteServiceIds.includes(s.id)) return false;
      if (q) {
        const matchSearch =
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.externalId.toString().includes(q);
        if (!matchSearch) return false;
      }
      return true;
    });

    const grouped: { [cat: string]: ServiceItem[] } = {};
    filtered.slice(0, 150).forEach((s) => {
      if (!grouped[s.category]) grouped[s.category] = [];
      grouped[s.category].push(s);
    });

    return { filteredServices: filtered, groupedByCategory: grouped };
  }, [services, selectedPlatform, selectedCategory, featureFilter, activeSearch, favoriteServiceIds]);

  return (
    <div>
      {/* 1. Horizontal Scrollable Platform Tabs matching Screenshot 2 */}
      <PlatformPillsBar
        selectedPlatform={selectedPlatform}
        onSelectPlatform={(plat) => {
          setSelectedPlatform(plat);
          setSelectedCategory('All');
        }}
      />

      {/* 2. Search Toolbar matching Screenshot 2 */}
      <div className="services-search-container">
        <div className="services-search-row">
          <div className="search-input-box">
            <input
              type="text"
              className="form-input"
              placeholder="Search services by ID, title, or keyword..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setActiveSearch(searchTerm);
              }}
            />
          </div>

          <button
            className="btn-search"
            onClick={() => setActiveSearch(searchTerm)}
          >
            Search
          </button>
        </div>

        <div className="category-filter-select">
          <div
            className="mobile-select-trigger"
            onClick={() => setIsCategoryPickerOpen(true)}
            role="button"
            tabIndex={0}
          >
            <span className="mobile-select-trigger-text">
              {selectedCategory === 'All'
                ? `Filter By Category (${categories.length})`
                : decodeHtmlEntities(selectedCategory)}
            </span>
            <ChevronDown size={15} style={{ color: '#64748b', flexShrink: 0, marginLeft: 6 }} />
          </div>
        </div>
      </div>

      {/* Quick Feature Filter Badges */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setFeatureFilter('all')}
          style={{
            padding: '5px 12px',
            borderRadius: 20,
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
            border: featureFilter === 'all' ? (isDark ? '1px solid #38bdf8' : '1px solid #162399') : (isDark ? '1px solid #334155' : '1px solid #cbd5e1'),
            backgroundColor: featureFilter === 'all' ? (isDark ? '#2563eb' : '#162399') : (isDark ? '#1e293b' : '#ffffff'),
            color: featureFilter === 'all' ? '#ffffff' : (isDark ? '#cbd5e1' : '#475569'),
            transition: 'all 0.2s',
          }}
        >
          All Services
        </button>
        <button
          type="button"
          onClick={() => setFeatureFilter('refill')}
          style={{
            padding: '5px 12px',
            borderRadius: 20,
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
            border: featureFilter === 'refill' ? '1px solid #15803d' : (isDark ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid #bbf7d0'),
            backgroundColor: featureFilter === 'refill' ? '#15803d' : (isDark ? 'rgba(34, 197, 94, 0.15)' : '#dcfce7'),
            color: featureFilter === 'refill' ? '#ffffff' : (isDark ? '#4ade80' : '#15803d'),
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            transition: 'all 0.2s',
          }}
        >
          <CheckCircle2 size={13} />
          <span>Refill Guaranteed</span>
        </button>
        <button
          type="button"
          onClick={() => setFeatureFilter('cancel')}
          style={{
            padding: '5px 12px',
            borderRadius: 20,
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
            border: featureFilter === 'cancel' ? '1px solid #b45309' : (isDark ? '1px solid rgba(245, 158, 11, 0.3)' : '1px solid #fde68a'),
            backgroundColor: featureFilter === 'cancel' ? '#b45309' : (isDark ? 'rgba(245, 158, 11, 0.15)' : '#fef3c7'),
            color: featureFilter === 'cancel' ? '#ffffff' : (isDark ? '#fbbf24' : '#b45309'),
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            transition: 'all 0.2s',
          }}
        >
          <XCircle size={13} />
          <span>Cancel Button Available</span>
        </button>
        <button
          type="button"
          onClick={() => setFeatureFilter('favorites')}
          style={{
            padding: '5px 12px',
            borderRadius: 20,
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
            border: featureFilter === 'favorites' ? '1px solid #d97706' : (isDark ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid #fde68a'),
            backgroundColor: featureFilter === 'favorites' ? '#d97706' : (isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb'),
            color: featureFilter === 'favorites' ? '#ffffff' : (isDark ? '#fbbf24' : '#b45309'),
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            transition: 'all 0.2s',
          }}
        >
          <Star size={13} fill={featureFilter === 'favorites' ? '#ffffff' : '#f59e0b'} color={featureFilter === 'favorites' ? '#ffffff' : '#f59e0b'} />
          <span>Favorites ({services.filter((s) => favoriteServiceIds.includes(s.id)).length})</span>
        </button>
      </div>

      {/* 3. Grouped Table matching Screenshot 2 (Desktop) */}
      <div className="services-desktop-table">
        <div className="services-table-wrapper">
        <table className="services-table">
          <thead>
            <tr>
              <th style={{ width: 95 }}>ID</th>
              <th style={{ minWidth: 320, width: 360 }}>Service</th>
              <th style={{ width: 110 }}>Actions</th>
              <th style={{ width: 140 }}>Rate per 1000</th>
              <th style={{ width: 130, textAlign: 'center' }}>Min order</th>
              <th style={{ width: 140, textAlign: 'center' }}>Max order</th>
              <th style={{ width: 160, textAlign: 'right' }}>Average speed</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 40 }}>
                  Loading wholesale services catalog...
                </td>
              </tr>
            ) : Object.keys(groupedByCategory).length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                  No services found matching your criteria.
                </td>
              </tr>
            ) : (
              Object.entries(groupedByCategory).map(([category, items]) => (
                <React.Fragment key={category}>
                  {/* Category Header Row */}
                  <tr>
                    <td colSpan={7} className="category-row-header">
                      {decodeHtmlEntities(category)}
                    </td>
                  </tr>

                  {/* Service Items */}
                  {items.map((service) => (
                    <tr key={service.id}>
                      {/* ID with Interactive Favorite Star */}
                      <td style={{ color: isDark ? '#94a3b8' : '#475569', fontWeight: 600 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => toggleFavoriteService(service.id)}
                            title={isFavoriteService(service.id) ? 'Remove from Favorites' : 'Add to Favorites'}
                            aria-label={isFavoriteService(service.id) ? 'Remove from Favorites' : 'Add to Favorites'}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 2,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Star
                              size={16}
                              color={isFavoriteService(service.id) ? '#f59e0b' : (isDark ? '#64748b' : '#94a3b8')}
                              fill={isFavoriteService(service.id) ? '#f59e0b' : 'none'}
                            />
                          </button>
                          <span>{service.externalId}</span>
                        </div>
                      </td>

                      {/* Service Name with Refill & Cancel badges */}
                      <td style={{ minWidth: 320, maxWidth: 500, fontWeight: 500, color: isDark ? '#f8fafc' : '#334155' }}>
                        <div style={{ lineHeight: 1.45 }}>{decodeHtmlEntities(service.name)}</div>
                        <div style={{ display: 'flex', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                          {service.refill && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '2px 8px',
                                borderRadius: 4,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                backgroundColor: isDark ? 'rgba(34, 197, 94, 0.2)' : '#dcfce7',
                                color: isDark ? '#4ade80' : '#15803d',
                                border: isDark ? '1px solid rgba(34, 197, 94, 0.35)' : '1px solid #bbf7d0',
                              }}
                              title="Refill Guarantee Supported"
                            >
                              <CheckCircle2 size={11} /> Refill
                            </span>
                          )}
                          {service.cancel && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '2px 8px',
                                borderRadius: 4,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.2)' : '#fef3c7',
                                color: isDark ? '#fbbf24' : '#b45309',
                                border: isDark ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid #fde68a',
                              }}
                              title="Cancellation Supported"
                            >
                              <XCircle size={11} /> Cancel
                            </span>
                          )}
                          {service.dripfeed && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '2px 8px',
                                borderRadius: 4,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                backgroundColor: isDark ? 'rgba(56, 189, 248, 0.2)' : '#e0f2fe',
                                color: isDark ? '#38bdf8' : '#0369a1',
                                border: isDark ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid #bae6fd',
                              }}
                              title="Drip-feed Automated Pacing Supported"
                            >
                              Drip-feed
                            </span>
                          )}
                        </div>
                      </td>

                      {/* View & Quick Buy Buttons */}
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <button
                            className="action-view-btn"
                            title="View Service Details"
                            onClick={() => setSelectedDetailService(service)}
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            title="Order Service"
                            onClick={() => onSelectService(service)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '5px 9px',
                              borderRadius: 6,
                              border: 'none',
                              background: isDark ? '#2563eb' : '#162399',
                              color: '#ffffff',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <ShoppingCart size={12} />
                            <span>Buy</span>
                          </button>
                        </div>
                      </td>

                      {/* Rate */}
                      <td className="rate-text">
                        ${service.customRate.toFixed(3)}
                      </td>

                      {/* Min Order Peach Pill */}
                      <td style={{ textAlign: 'center' }}>
                        <span className="pill-min">
                          {service.min.toLocaleString()}
                        </span>
                      </td>

                      {/* Max Order Lavender Pill */}
                      <td style={{ textAlign: 'center' }}>
                        <span className="pill-max">
                          {service.max.toLocaleString()}
                        </span>
                      </td>

                      {/* Average Completion Time */}
                      <td style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        <span>Fast Automated</span>
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* 4. Mobile Clean Service Cards */}
      <div className="services-mobile-cards">
        {isLoading ? (
          <div className="services-mobile-card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
            Loading wholesale services catalog...
          </div>
        ) : Object.keys(groupedByCategory).length === 0 ? (
          <div className="services-mobile-card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
            No services found matching your criteria.
          </div>
        ) : (
          Object.entries(groupedByCategory).map(([category, items]) => (
            <React.Fragment key={`mob-${category}`}>
              <div className="services-mobile-cat-header">{decodeHtmlEntities(category)}</div>
              {items.map((service) => (
                <div key={`mob-${service.id}`} className="services-mobile-card">
                  <div className="services-mobile-card-top">
                    <div className="services-mobile-card-id-row">
                      <button
                        type="button"
                        onClick={() => toggleFavoriteService(service.id)}
                        aria-label={isFavoriteService(service.id) ? 'Remove from Favorites' : 'Add to Favorites'}
                        style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <Star
                          size={15}
                          color={isFavoriteService(service.id) ? '#f59e0b' : (isDark ? '#64748b' : '#94a3b8')}
                          fill={isFavoriteService(service.id) ? '#f59e0b' : 'none'}
                        />
                      </button>
                      <span className="services-mobile-id-pill">#{service.externalId}</span>
                      {service.refill && (
                        <span style={{ padding: '2px 6px', borderRadius: 4, fontSize: '0.68rem', fontWeight: 700, backgroundColor: isDark ? 'rgba(34, 197, 94, 0.2)' : '#dcfce7', color: isDark ? '#4ade80' : '#15803d' }}>
                          Refill
                        </span>
                      )}
                      {service.cancel && (
                        <span style={{ padding: '2px 6px', borderRadius: 4, fontSize: '0.68rem', fontWeight: 700, backgroundColor: isDark ? 'rgba(245, 158, 11, 0.2)' : '#fef3c7', color: isDark ? '#fbbf24' : '#b45309' }}>
                          Cancel
                        </span>
                      )}
                      {service.dripfeed && (
                        <span style={{ padding: '2px 6px', borderRadius: 4, fontSize: '0.68rem', fontWeight: 700, backgroundColor: isDark ? 'rgba(56, 189, 248, 0.2)' : '#e0f2fe', color: isDark ? '#38bdf8' : '#0369a1' }}>
                          Drip-feed
                        </span>
                      )}
                    </div>
                    <span className="services-mobile-rate-pill">${service.customRate.toFixed(3)} / 1K</span>
                  </div>

                  <div
                    className="services-mobile-card-title"
                    onClick={() => setSelectedDetailService(service)}
                    style={{ cursor: 'pointer' }}
                  >
                    {decodeHtmlEntities(service.name)}
                  </div>

                  <div className="services-mobile-card-footer">
                    <span className="services-mobile-minmax">
                      Min {service.min.toLocaleString()} · Max {service.max.toLocaleString()}
                    </span>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="action-view-btn"
                        title="View Service Details"
                        onClick={() => setSelectedDetailService(service)}
                        style={{ padding: '5px 8px', borderRadius: 6 }}
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectService(service)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '5px 11px',
                          borderRadius: 6,
                          border: 'none',
                          background: isDark ? '#2563eb' : '#162399',
                          color: '#ffffff',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <ShoppingCart size={12} />
                        <span>Buy</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </React.Fragment>
          ))
        )}
      </div>

      {/* Service Details Modal */}
      <ServiceDetailModal
        service={selectedDetailService}
        isOpen={!!selectedDetailService}
        onClose={() => setSelectedDetailService(null)}
        onOrderNow={(srv) => {
          setSelectedDetailService(null);
          onSelectService(srv);
        }}
        isAuthenticated={true}
      />

      {/* Mobile Responsive Category Picker */}
      <ResponsivePickerSheet
        isOpen={isCategoryPickerOpen}
        onClose={() => setIsCategoryPickerOpen(false)}
        title="Filter By Category"
        searchPlaceholder="Search categories..."
        selectedId={selectedCategory}
        onSelect={(cat) => setSelectedCategory(cat)}
        items={[
          { id: 'All', title: `All Categories (${categories.length})` },
          ...categories.map((cat) => ({
            id: cat,
            title: decodeHtmlEntities(cat),
          })),
        ]}
      />
    </div>
  );
};
