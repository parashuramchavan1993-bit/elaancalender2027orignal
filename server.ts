import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response as ExpressResponse } from 'express';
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

const DEFAULT_YOUTUBE_CHANNEL_ID = 'UCVq9vFWbk1z10mL0oBnHI3g';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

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

interface ServerChannelConfig {
  websiteUrl: string;
  youtubeUrl: string;
  youtubeChannelId: string;
  facebookUrl: string;
  instagramUrl: string;
}

// Server-side admin auth state (process.env.ADMIN_PASSWORD always takes precedence)
let claimedAdminHash: { salt: string; hash: string } | null = null;
const loginFailures = new Map<string, { count: number; resetAt: number }>();

// Server-side admin-published notices and channel config shared across public visitors
let serverAdminNotices: NormalizedFeedItem[] = [];
let serverChannelConfig: ServerChannelConfig = {
  websiteUrl: 'https://elaannews.com',
  youtubeUrl: 'https://www.youtube.com/@elaannewslatur',
  youtubeChannelId: DEFAULT_YOUTUBE_CHANNEL_ID,
  facebookUrl: 'https://www.facebook.com/elaannews1/reels/',
  instagramUrl: 'https://www.instagram.com/elaannews/',
};

function getEnvAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() || '';
}

function isAdminSetupRequired(): boolean {
  return !getEnvAdminPassword() && !claimedAdminHash;
}

function constantTimeShaEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPasswordAgainstStore(candidate: string): boolean {
  const envPass = getEnvAdminPassword();
  if (envPass) {
    return constantTimeShaEqual(candidate, envPass);
  }
  if (!claimedAdminHash) return false;
  const derived = crypto.scryptSync(candidate, claimedAdminHash.salt, 64);
  const expected = Buffer.from(claimedAdminHash.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function issueAdminToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: expiresAt, nonce: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyAdminToken(token: string | undefined): { valid: boolean; expiresAt?: number } {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  if (!payload || !sig) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false };
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (decoded.role !== 'admin' || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return { valid: false };
    }
    return { valid: true, expiresAt: decoded.exp };
  } catch {
    return { valid: false };
  }
}

function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim();
}

function requireAdmin(req: Request, res: ExpressResponse, next: NextFunction): void {
  const check = verifyAdminToken(extractBearerToken(req));
  if (!check.valid) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const rec = loginFailures.get(ip);
  if (!rec || rec.resetAt <= now) {
    return true;
  }
  return rec.count < 8;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const rec = loginFailures.get(ip);
  if (!rec || rec.resetAt <= now) {
    loginFailures.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    rec.count += 1;
  }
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
    const parsed = new URL(candidate.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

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

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<globalThis.Response> {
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
  try {
    const wpUrl = 'https://elaannews.com/wp-json/wp/v2/posts?per_page=12&_embed=1';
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
        excerpt: stripHtml(String(mediaGroup?.['media:description'] ?? 'Watch the latest bulletin on Elaan News Latur YouTube channel.')).slice(0, 180),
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

  // Public channel links endpoint (managed only by Admin)
  app.get('/api/channels', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({ channels: serverChannelConfig });
  });

  // Admin authentication endpoints (server-verified Bearer token)
  app.get('/api/admin/status', (req, res) => {
    const tokenState = verifyAdminToken(extractBearerToken(req));
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      requiresSetup: isAdminSetupRequired(),
      envConfigured: Boolean(getEnvAdminPassword()),
      authenticated: tokenState.valid,
      expiresAt: tokenState.expiresAt ?? null,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (!isAdminSetupRequired()) {
      res.status(403).json({ error: 'Admin password is already configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    claimedAdminHash = { salt, hash };

    const session = issueAdminToken();
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many failed attempts. Please wait 10 minutes.' });
      return;
    }
    if (isAdminSetupRequired()) {
      res.status(400).json({ error: 'Admin password has not been set up yet.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || !verifyPasswordAgainstStore(password)) {
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    loginFailures.delete(clientIp);
    const session = issueAdminToken();
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // Protected Admin Channel Update
  app.put('/api/admin/channels', requireAdmin, (req, res) => {
    const body = (req.body ?? {}) as Partial<ServerChannelConfig>;
    const nextYtId = typeof body.youtubeChannelId === 'string' ? body.youtubeChannelId.trim() : '';
    if (nextYtId && !/^UC[a-zA-Z0-9_-]{20,30}$/.test(nextYtId)) {
      res.status(400).json({ error: 'Invalid YouTube Channel ID format.' });
      return;
    }

    serverChannelConfig = {
      websiteUrl: sanitizeOutputUrl(body.websiteUrl, serverChannelConfig.websiteUrl),
      youtubeUrl: sanitizeOutputUrl(body.youtubeUrl, serverChannelConfig.youtubeUrl),
      youtubeChannelId: nextYtId || DEFAULT_YOUTUBE_CHANNEL_ID,
      facebookUrl: sanitizeOutputUrl(body.facebookUrl, serverChannelConfig.facebookUrl),
      instagramUrl: sanitizeOutputUrl(body.instagramUrl, serverChannelConfig.instagramUrl),
    };

    res.json({ channels: serverChannelConfig });
  });

  // Protected Admin Broadcast Notice
  app.post('/api/admin/notices', requireAdmin, (req, res) => {
    const body = (req.body ?? {}) as {
      platform?: string;
      title?: string;
      excerpt?: string;
      url?: string;
    };
    const allowedPlatforms = new Set(['website', 'youtube', 'facebook', 'instagram']);
    const platform =
      typeof body.platform === 'string' && allowedPlatforms.has(body.platform)
        ? (body.platform as NormalizedFeedItem['platform'])
        : 'website';
    const title = typeof body.title === 'string' ? stripHtml(body.title).slice(0, 140) : '';
    if (title.length < 3) {
      res.status(400).json({ error: 'Headline must be at least 3 characters.' });
      return;
    }
    const excerpt =
      typeof body.excerpt === 'string' && body.excerpt.trim()
        ? stripHtml(body.excerpt).slice(0, 220)
        : 'New update published on Elaan News official channel.';
    const fallbackUrl =
      platform === 'youtube'
        ? serverChannelConfig.youtubeUrl
        : platform === 'facebook'
        ? serverChannelConfig.facebookUrl
        : platform === 'instagram'
        ? serverChannelConfig.instagramUrl
        : serverChannelConfig.websiteUrl;

    const notice: NormalizedFeedItem = {
      id: `admin-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      platform,
      title,
      excerpt,
      url: sanitizeOutputUrl(body.url, fallbackUrl),
      publishedAt: new Date().toISOString(),
      author: 'Elaan Official Notice',
      liveSource: true,
    };

    serverAdminNotices = [notice, ...serverAdminNotices].slice(0, 20);
    res.status(201).json({ notice });
  });

  app.delete('/api/admin/notices/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    serverAdminNotices = serverAdminNotices.filter((n) => n.id !== id);
    res.json({ ok: true });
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
    const youtubeChannelId = requestedYt || serverChannelConfig.youtubeChannelId || DEFAULT_YOUTUBE_CHANNEL_ID;

    const [websiteResult, youtubeResult] = await Promise.all([
      fetchWebsiteFeed(),
      fetchYouTubeFeed(youtubeChannelId),
    ]);

    const combined = [...serverAdminNotices, ...websiteResult.items, ...youtubeResult.items].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );

    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      checkedAt: new Date().toISOString(),
      channels: serverChannelConfig,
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
