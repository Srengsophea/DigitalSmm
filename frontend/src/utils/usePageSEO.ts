import { useEffect } from 'react';

export interface SEOConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  keywords?: string;
  noindex?: boolean;
  breadcrumb?: { name: string; path: string }[];
}

export interface PlatformSEOItem {
  slug: string;
  platformName: string;
  label: string;
  title: string;
  description: string;
  keywords: string;
}

const SITE_ORIGIN = 'https://digitalsmm.site';
const DEFAULT_TITLE = 'DigitalSMM — Global Automated SMM Panel & Wholesale Reseller API';
const DEFAULT_DESC =
  'Global automated SMM panel with verified social media marketing services, instant 24/7 dispatch, wholesale USD rates, drip-feed delivery, and SMM API v2.';

export const PLATFORM_SEO_LIST: PlatformSEOItem[] = [
  {
    slug: 'tiktok',
    platformName: 'Tiktok',
    label: 'TikTok',
    title: 'Buy TikTok Views, Likes, Saves, Shares & Followers — Global Wholesale Rates | DigitalSMM',
    description:
      'Wholesale TikTok SMM services worldwide: cheap TikTok views, likes, favorites/saves, comments, shares, and non-drop followers with instant automated delivery in USD.',
    keywords: 'buy tiktok views, buy tiktok followers, buy tiktok likes, buy tiktok saves, cheap tiktok smm panel, tiktok wholesale smm',
  },
  {
    slug: 'facebook',
    platformName: 'Facebook',
    label: 'Facebook',
    title: 'Buy Facebook Post Likes, Page Followers, Video Views & Comments — Global SMM | DigitalSMM',
    description:
      'Automated Facebook SMM services worldwide: post likes, emoji reactions, profile/page followers, reels & live stream views, and custom comments at direct wholesale USD rates.',
    keywords: 'buy facebook likes, buy facebook followers, buy facebook video views, buy facebook comments, facebook smm panel, wholesale facebook smm',
  },
  {
    slug: 'instagram',
    platformName: 'Instagram',
    label: 'Instagram',
    title: 'Buy Instagram Followers, Likes, Reels Views & Comments — Global Wholesale Panel | DigitalSMM',
    description:
      'Grow Instagram accounts globally with instant followers, real likes, Reels views, story views, saves, and verified comments at wholesale reseller rates.',
    keywords: 'buy instagram followers, buy instagram likes, buy instagram reels views, instagram smm panel, cheap instagram followers worldwide',
  },
  {
    slug: 'youtube',
    platformName: 'Youtube',
    label: 'YouTube',
    title: 'Buy YouTube Views, Subscribers, Watch Hours & Likes — Global SMM Panel | DigitalSMM',
    description:
      'Monetization-ready YouTube SMM services worldwide: high-retention views, 4000 watch hours, subscribers, Shorts views, and livestream viewers with fast start.',
    keywords: 'buy youtube views, buy youtube subscribers, buy youtube watch hours, youtube shorts views, youtube smm panel',
  },
  {
    slug: 'telegram',
    platformName: 'Telegram',
    label: 'Telegram',
    title: 'Buy Telegram Channel Members, Post Views & Reactions — Global Wholesale SMM | DigitalSMM',
    description:
      'Automated Telegram growth services worldwide: channel & group members, instant post views, auto-views, reactions, and targeted GEO subscribers with API support.',
    keywords: 'buy telegram members, buy telegram post views, telegram channel subscribers, telegram smm panel, telegram smm api',
  },
  {
    slug: 'twitter',
    platformName: 'Twitter',
    label: 'X (Twitter)',
    title: 'Buy X (Twitter) Followers, Tweet Views, Likes & Reposts — Global SMM | DigitalSMM',
    description:
      'Boost X (Twitter) reach worldwide with instant impressions, tweet views, video views, followers, likes, and retweets at wholesale USD reseller pricing.',
    keywords: 'buy twitter followers, buy x views, buy twitter likes, twitter smm panel, x marketing panel',
  },
  {
    slug: 'spotify',
    platformName: 'Spotify',
    label: 'Spotify',
    title: 'Buy Spotify Plays, Monthly Listeners & Playlist Followers — Global SMM | DigitalSMM',
    description:
      'Promote tracks, albums, and podcasts globally on Spotify with royalty-safe streams, monthly listeners, saves, and playlist followers.',
    keywords: 'buy spotify plays, buy spotify streams, buy spotify listeners, spotify smm panel',
  },
  {
    slug: 'discord',
    platformName: 'Discord',
    label: 'Discord',
    title: 'Buy Discord Server Members (Online & Offline) — Global Wholesale SMM | DigitalSMM',
    description:
      'Scale Discord communities globally with online and offline server members, friend requests, and instant automated dispatch.',
    keywords: 'buy discord members, discord server boost smm, discord smm panel',
  },
  {
    slug: 'twitch',
    platformName: 'Twitch',
    label: 'Twitch',
    title: 'Buy Twitch Followers, Live Viewers & Clip Views — Global SMM Panel | DigitalSMM',
    description:
      'Grow your Twitch channel worldwide with followers, live stream viewers, VOD views, and clip views at wholesale reseller pricing.',
    keywords: 'buy twitch followers, buy twitch viewers, twitch smm panel',
  },
  {
    slug: 'linkedin',
    platformName: 'Linkedin',
    label: 'LinkedIn',
    title: 'Buy LinkedIn Followers, Connections & Post Engagements — Global SMM | DigitalSMM',
    description:
      'Strengthen LinkedIn authority globally with company page followers, profile connections, post likes, and shares.',
    keywords: 'buy linkedin followers, buy linkedin connections, linkedin smm panel',
  },
  {
    slug: 'reddit',
    platformName: 'Reddit',
    label: 'Reddit',
    title: 'Buy Reddit Upvotes, Subscribers & Post Engagements — Global SMM | DigitalSMM',
    description:
      'Promote posts and communities worldwide with Reddit upvotes, subreddit subscribers, and followers at wholesale prices.',
    keywords: 'buy reddit upvotes, buy reddit subscribers, reddit smm panel',
  },
  {
    slug: 'pinterest',
    platformName: 'Pinterest',
    label: 'Pinterest',
    title: 'Buy Pinterest Followers, Repins & Saves — Global SMM Panel | DigitalSMM',
    description:
      'Increase Pinterest visibility worldwide with board followers, pin saves/repins, and monthly viewers.',
    keywords: 'buy pinterest followers, buy pinterest saves, pinterest smm panel',
  },
  {
    slug: 'website-traffic',
    platformName: 'Website Traffic',
    label: 'Website Traffic',
    title: 'Buy Targeted Worldwide Website Traffic (GEO & Organic) — Global SMM | DigitalSMM',
    description:
      'Drive targeted worldwide or country-specific (USA, UK, EU, Asia) website visitors and mobile traffic with Google Analytics visibility.',
    keywords: 'buy website traffic, targeted geo traffic, organic website visitors smm',
  },
];

const PLATFORM_BY_SLUG = new Map(PLATFORM_SEO_LIST.map((p) => [p.slug, p]));
const PLATFORM_BY_NAME = new Map(PLATFORM_SEO_LIST.map((p) => [p.platformName.toLowerCase(), p]));

export function getPlatformFromPath(pathname: string): string | null {
  const clean = pathname.split('?')[0].replace(/\/+$/, '').toLowerCase();
  if (!clean.startsWith('/services/')) return null;
  const slug = clean.slice('/services/'.length);
  const found = PLATFORM_BY_SLUG.get(slug);
  if (found) return found.platformName;
  // Support fallback clean slug matching any platform name
  return slug ? slug.replace(/-/g, ' ') : null;
}

export function getPathForPlatform(platform: string): string {
  if (!platform || platform === 'All') return '/services';
  const match = PLATFORM_BY_NAME.get(platform.toLowerCase());
  if (match) return `/services/${match.slug}`;
  return `/services?platform=${encodeURIComponent(platform)}`;
}

const PLATFORM_ROUTE_SEO: Record<string, SEOConfig> = Object.fromEntries(
  PLATFORM_SEO_LIST.map((p) => [
    `/services/${p.slug}`,
    {
      title: p.title,
      description: p.description,
      canonicalPath: `/services/${p.slug}`,
      keywords: p.keywords,
      breadcrumb: [
        { name: 'Home', path: '/' },
        { name: 'Services', path: '/services' },
        { name: `${p.label} Services`, path: `/services/${p.slug}` },
      ],
    },
  ])
);

export const ROUTE_SEO: Record<string, SEOConfig> = {
  '/': {
    title: 'DigitalSMM — Global Automated SMM Panel & Wholesale Reseller API',
    description:
      'Global automated SMM panel for TikTok, Instagram, Facebook, YouTube, Telegram & X. Instant worldwide delivery, transparent wholesale USD rates, drip-feed campaigns, and SMM API v2.',
    canonicalPath: '/',
    keywords:
      'global smm panel, cheapest smm panel worldwide, automated smm panel, wholesale smm reseller api, buy tiktok views, buy instagram followers, buy facebook likes, buy telegram members, bakong khqr smm',
    breadcrumb: [{ name: 'Home', path: '/' }],
  },
  '/home': {
    title: 'DigitalSMM — Global Automated SMM Panel & Wholesale Reseller API',
    description:
      'Global automated SMM panel for TikTok, Instagram, Facebook, YouTube, Telegram & X. Instant worldwide delivery, transparent wholesale USD rates, drip-feed campaigns, and SMM API v2.',
    canonicalPath: '/',
    breadcrumb: [{ name: 'Home', path: '/' }],
  },
  '/services': {
    title: 'Global SMM Services & Live Wholesale USD Rates — DigitalSMM',
    description:
      'Search and compare live wholesale USD rates across thousands of verified global SMM services for TikTok, Instagram, Facebook, YouTube, Telegram, X, Spotify & more.',
    canonicalPath: '/services',
    keywords:
      'smm services list, wholesale smm rates, cheap smm services usd, buy followers likes views worldwide, smm panel price list',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Services & Rates', path: '/services' },
    ],
  },
  ...PLATFORM_ROUTE_SEO,
  '/api-docs': {
    title: 'Global Reseller SMM API v2 Documentation — DigitalSMM',
    description:
      'Integrate your SMM panel, agency portal, store, or Telegram bot with DigitalSMM REST API v2. Supports automated ordering, drip-feed, multi-status polling, refills, and balance sync.',
    canonicalPath: '/api-docs',
    keywords: 'smm api v2, reseller smm api documentation, automated smm api integration, smm provider api',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Reseller API Docs', path: '/api-docs' },
    ],
  },
  '/api': {
    title: 'Global Reseller SMM API v2 Documentation — DigitalSMM',
    description:
      'Integrate your SMM panel, agency portal, store, or Telegram bot with DigitalSMM REST API v2. Supports automated ordering, drip-feed, multi-status polling, refills, and balance sync.',
    canonicalPath: '/api-docs',
    keywords: 'smm api v2, reseller smm api documentation, automated smm api integration, smm provider api',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Reseller API Docs', path: '/api-docs' },
    ],
  },
  '/faq': {
    title: 'Frequently Asked Questions & Global Help Center — DigitalSMM',
    description:
      'Answers on global USD pricing, order start speeds, drip-feed delivery, refill guarantees, SMM API v2 integration, and instant Bakong KHQR wallet deposits.',
    canonicalPath: '/faq',
    keywords: 'digitalsmm faq, smm panel help, smm delivery speed, drip feed smm, bakong khqr deposit',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'FAQ', path: '/faq' },
    ],
  },
  '/terms': {
    title: 'Terms of Service & Automatic Refund Policy — DigitalSMM',
    description:
      'Official DigitalSMM Terms of Service, AES-256 data privacy standards, delivery terms, and automated wallet refund policy for failed or canceled orders.',
    canonicalPath: '/terms',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Terms of Service', path: '/terms' },
    ],
  },
  '/login': {
    title: 'Sign In to Your Account — DigitalSMM Global Panel',
    description:
      'Sign in to your DigitalSMM dashboard to place automated orders, monitor live progress, manage favorites, add funds, and access your Reseller API key.',
    canonicalPath: '/login',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Sign In', path: '/login' },
    ],
  },
  '/signup': {
    title: 'Create Free Account — DigitalSMM Global SMM Panel',
    description:
      'Register free on DigitalSMM in seconds with email or Google. Access wholesale USD pricing, drip-feed automation, favorites, and 24/7 API dispatch worldwide.',
    canonicalPath: '/signup',
    breadcrumb: [
      { name: 'Home', path: '/' },
      { name: 'Sign Up', path: '/signup' },
    ],
  },
  '/new-order': {
    title: 'Create New Order — DigitalSMM Client Dashboard',
    description: 'Place automated social media orders with instant live dispatch and wholesale pricing.',
    noindex: true,
  },
  '/mass-order': {
    title: 'Mass Order Bulk Dispatch — DigitalSMM Client Dashboard',
    description: 'Submit bulk social media marketing orders simultaneously.',
    noindex: true,
  },
  '/orders': {
    title: 'Orders History & Live Tracking — DigitalSMM',
    description: 'Track real-time progress, start counts, remains, and completion status of your social media orders.',
    noindex: true,
  },
  '/add-funds': {
    title: 'Add Funds — DigitalSMM Wallet',
    description: 'Top up your DigitalSMM wallet securely.',
    noindex: true,
  },
  '/tickets': {
    title: 'Support Tickets & Live Help — DigitalSMM',
    description: 'Open a support ticket for order inquiries, speed accelerations, or technical API assistance.',
    noindex: true,
  },
  '/settings': {
    title: 'Account Settings & Security — DigitalSMM',
    description: 'Manage your profile, password security, two-factor authentication, and API credentials.',
    noindex: true,
  },
  '/digital168Notfound': {
    title: 'Admin Control Center — DigitalSMM',
    description: 'Administrative console.',
    noindex: true,
  },
  '/admin/login': {
    title: 'Admin Login — DigitalSMM',
    description: 'Administrative authentication.',
    noindex: true,
  },
};

function setMetaTag(attr: string, key: string, content: string) {
  let meta = document.querySelector(`meta[${attr}="${key}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attr, key);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

function setLinkTag(rel: string, href: string, extraAttr?: Record<string, string>) {
  const selector = extraAttr
    ? `link[rel="${rel}"]${Object.entries(extraAttr)
        .map(([k, v]) => `[${k}="${v}"]`)
        .join('')}`
    : `link[rel="${rel}"]`;
  let link = document.querySelector<HTMLLinkElement>(selector);
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', rel);
    if (extraAttr) {
      Object.entries(extraAttr).forEach(([k, v]) => link!.setAttribute(k, v));
    }
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Hook to dynamically update SEO tags, robots directives, hreflang, canonical URLs, and breadcrumbs
 */
export function usePageSEO(pathname: string) {
  useEffect(() => {
    const rawPath = (pathname.split('?')[0] || '/').replace(/\/+$/, '') || '/';
    const seo: SEOConfig = ROUTE_SEO[rawPath] || {
      title: DEFAULT_TITLE,
      description: DEFAULT_DESC,
      canonicalPath: rawPath,
      breadcrumb: [
        { name: 'Home', path: '/' },
        { name: rawPath.replace(/^\//, '').replace(/-/g, ' ') || 'Page', path: rawPath },
      ],
    };

    document.title = seo.title;

    setMetaTag('name', 'description', seo.description);
    setMetaTag('property', 'og:title', seo.title);
    setMetaTag('property', 'og:description', seo.description);
    setMetaTag('name', 'twitter:title', seo.title);
    setMetaTag('name', 'twitter:description', seo.description);

    const robotsContent = seo.noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
    setMetaTag('name', 'robots', robotsContent);
    setMetaTag('name', 'googlebot', robotsContent);
    setMetaTag('name', 'bingbot', robotsContent);

    if (seo.keywords) {
      setMetaTag('name', 'keywords', seo.keywords);
    }

    const origin =
      typeof window !== 'undefined' &&
      window.location.hostname !== 'localhost' &&
      !window.location.hostname.startsWith('127.')
        ? window.location.origin
        : SITE_ORIGIN;
    const canonicalPath = seo.canonicalPath || rawPath;
    const canonicalHref = `${origin}${canonicalPath === '/' ? '/' : canonicalPath}`;

    setLinkTag('canonical', canonicalHref);
    setLinkTag('alternate', canonicalHref, { hreflang: 'en' });
    setLinkTag('alternate', canonicalHref, { hreflang: 'x-default' });
    setMetaTag('property', 'og:url', canonicalHref);

    // Update dynamic BreadcrumbList JSON-LD for public pages
    const existingBc = document.getElementById('route-breadcrumb-jsonld');
    if (seo.noindex || !seo.breadcrumb || seo.breadcrumb.length === 0) {
      if (existingBc) existingBc.remove();
    } else {
      const ldJson = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: seo.breadcrumb.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.name,
          item: `${SITE_ORIGIN}${item.path}`,
        })),
      };
      let script = existingBc as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = 'route-breadcrumb-jsonld';
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(ldJson);
    }
  }, [pathname]);
}
