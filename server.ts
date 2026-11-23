import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { XMLParser } from 'fast-xml-parser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_HOSTS = new Set([
  'elaannews.com',
  'www.elaannews.com',
  'youtube.com',
  'www.youtube.com',
]);

interface NormalizedFeedItem {
  id: string;
  platform: 'website' | 'youtube' | 'facebook' | 'instagram';
  title: string;
  excerpt: string;
  publishedAt: string;
  url: string;
  thumbnailUrl?: string;
  author?: string;
  liveSource: boolean;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
});

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#8217;|&#8216;/gi, "'")
    .replace(/&#8220;|&#8221;/gi, '"')
    .replace(/&#8211;|&#8212;/gi, '—')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeHttpsUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function sanitizeOutputUrl(candidate: unknown, fallback: string): string {
  if (typeof candidate !== 'string') return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

const DEFAULT_YOUTUBE_CHANNEL_ID = 'UCVq9vFWbk1z10mL0oBnHI3g';

function safeIsoDate(raw: unknown, assumeUtcIfNoTz = false): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    return new Date().toISOString();
  }
  const trimmed = raw.trim();
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const normalized = assumeUtcIfNoTz && !hasTz ? `${trimmed}Z` : trimmed;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date(trimmed);
    return Number.isNaN(fallback.getTime()) ? new Date().toISOString() : fallback.toISOString();
  }
  return parsed.toISOString();
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  if (!isSafeHttpsUrl(url)) {
    throw new Error('Disallowed target URL');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ElaanCalendarBot/2.1; +https://elaannews.com)',
        Accept: 'application/json, application/xml, text/xml, application/rss+xml',
        'Cache-Control': 'no-cache',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWebsiteFeed(): Promise<{ items: NormalizedFeedItem[]; live: boolean }> {
  // Primary: WordPress JSON API for elaannews.com (cache-busted by timestamp)
  try {
    const wpUrl = `https://elaannews.com/wp-json/wp/v2/posts?per_page=12&_embed=1`;
    const res = await fetchWithTimeout(wpUrl);
    if (res.ok) {
      const posts = (await res.json()) as Array<{
        id?: number;
        date_gmt?: string;
        date?: string;
        link?: string;
        title?: { rendered?: string };
        excerpt?: { rendered?: string };
        _embedded?: {
          'wp:featuredmedia'?: Array<{ source_url?: string }>;
          author?: Array<{ name?: string }>;
        };
      }>;
      if (Array.isArray(posts) && posts.length > 0) {
        const items: NormalizedFeedItem[] = posts.map((p, idx) => ({
          id: `wp-${p.id ?? idx}`,
          platform: 'website',
          title: stripHtml(p.title?.rendered ?? 'Elaan News Update'),
          excerpt: stripHtml(p.excerpt?.rendered ?? '').slice(0, 180),
          publishedAt: p.date_gmt ? safeIsoDate(p.date_gmt, true) : safeIsoDate(p.date, false),
          url: sanitizeOutputUrl(p.link, 'https://elaannews.com'),
          thumbnailUrl: p._embedded?.['wp:featuredmedia']?.[0]?.source_url
            ? sanitizeOutputUrl(p._embedded['wp:featuredmedia'][0].source_url, '')
            : undefined,
          author: p._embedded?.author?.[0]?.name || 'Elaan News',
          liveSource: true,
        }));
        return { items, live: true };
      }
    }
  } catch {
    // Fallback to RSS feed below
  }

  // Secondary: WordPress RSS Feed
  try {
    const rssRes = await fetchWithTimeout('https://elaannews.com/feed/');
    if (rssRes.ok) {
      const xmlText = await rssRes.text();
      const parsed = xmlParser.parse(xmlText) as {
        rss?: { channel?: { item?: unknown } };
      };
      const rawItems = parsed?.rss?.channel?.item;
      const list = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
      if (list.length > 0) {
        const items: NormalizedFeedItem[] = list.slice(0, 12).map((entry: Record<string, unknown>, idx: number) => ({
          id: `rss-${String(entry.guid ?? entry.link ?? idx)}`,
          platform: 'website',
          title: stripHtml(String(entry.title ?? 'Elaan News Article')),
          excerpt: stripHtml(String(entry.description ?? '')).slice(0, 180),
          publishedAt: safeIsoDate(entry.pubDate, false),
          url: sanitizeOutputUrl(entry.link, 'https://elaannews.com'),
          author: 'Elaan News',
          liveSource: true,
        }));
        return { items, live: true };
      }
    }
  } catch {
    // Handled below
  }

  return { items: [], live: false };
}

async function fetchYouTubeFeed(channelId?: string): Promise<{ items: NormalizedFeedItem[]; live: boolean }> {
  if (!channelId || !/^UC[a-zA-Z0-9_-]{20,30}$/.test(channelId)) {
    return { items: [], live: false };
  }
  try {
    const ytUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const res = await fetchWithTimeout(ytUrl);
    if (!res.ok) return { items: [], live: false };
    const xml = await res.text();
    const parsed = xmlParser.parse(xml) as {
      feed?: { entry?: unknown; title?: string };
    };
    const rawEntries = parsed?.feed?.entry;
    const entries = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];
    const items: NormalizedFeedItem[] = entries.slice(0, 8).map((e: Record<string, unknown>, idx: number) => {
      const videoId = String(e['yt:videoId'] ?? '');
      const linkObj = e.link as { '@_href'?: string } | undefined;
      const mediaGroup = e['media:group'] as {
        'media:description'?: string;
        'media:thumbnail'?: { '@_url'?: string };
      } | undefined;
      return {
        id: `yt-${videoId || idx}`,
        platform: 'youtube',
        title: stripHtml(String(e.title ?? 'Elaan YouTube Bulletin')),
        excerpt: stripHtml(String(mediaGroup?.['media:description'] ?? 'Watch the latest bulletin on Elaan News YouTube channel.')).slice(0, 180),
        publishedAt: safeIsoDate(e.published, false),
        url: sanitizeOutputUrl(linkObj?.['@_href'] ?? (videoId ? `https://www.youtube.com/watch?v=${videoId}` : ''), 'https://www.youtube.com/@elaannewslatur'),
        thumbnailUrl: mediaGroup?.['media:thumbnail']?.['@_url']
          ? sanitizeOutputUrl(mediaGroup['media:thumbnail']['@_url'], '')
          : undefined,
        author: String(parsed?.feed?.title ?? 'Elaan News Latur'),
        liveSource: true,
      };
    });
    return { items, live: items.length > 0 };
  } catch {
    return { items: [], live: false };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'elaan-calendar-api', timestamp: new Date().toISOString() });
  });

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const rawPkg = (process.env.ANDROID_PACKAGE_ID || 'com.elaan.elaancalender2027').trim();
    const pkg = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(rawPkg)
      ? rawPkg
      : 'com.elaan.elaancalender2027';
    const rawSha = (process.env.PLAY_SIGNING_SHA256 || '').trim().toUpperCase();
    const fingerprints = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(rawSha) ? [rawSha] : [];

    res.setHeader('Content-Type', 'application/json');
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: pkg,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
  });

  app.get('/api/feeds', async (req, res) => {
    const requestedYt = typeof req.query.youtubeChannelId === 'string'
      ? req.query.youtubeChannelId.trim()
      : '';
    const youtubeChannelId = requestedYt || DEFAULT_YOUTUBE_CHANNEL_ID;

    const [websiteResult, youtubeResult] = await Promise.all([
      fetchWebsiteFeed(),
      fetchYouTubeFeed(youtubeChannelId),
    ]);

    const combined = [...websiteResult.items, ...youtubeResult.items].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );

    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      checkedAt: new Date().toISOString(),
      sources: {
        website: { live: websiteResult.live, count: websiteResult.items.length },
        youtube: { live: youtubeResult.live, count: youtubeResult.items.length },
        facebook: { live: false, note: 'Linked channel' },
        instagram: { live: false, note: 'Linked channel' },
      },
      items: combined,
    });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        acceptRanges: true,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/assets/')) {
        res.status(404).end();
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Elaan Calendar server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
