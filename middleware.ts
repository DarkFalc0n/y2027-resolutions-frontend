// Vercel's Node middleware runs as native ESM and keeps import specifiers as
// written, so relative imports must include the emitted .js extension.
import { getCache, next } from '@vercel/functions';
import {
  fetchBoardPreview,
  getApiOrigin,
  getIndexHtml,
  injectMeta,
  renderBoardMeta,
  renderUnavailableBoardMeta,
  versionForBoard,
} from './server/board-meta.js';
import { createOgImageResponse, loadOgFonts } from './server/og-image.js';

const BOARD_PATH = /^\/b\/([^/]+)\/?$/;
const OG_PATH = /^\/og\/([^/]+)\.png$/;

// Bump the namespace when the card design or image URL format changes so old
// cached renders are not served after a deploy.
const OG_IMAGE_CACHE_NAMESPACE = 'boards-og-v1';
const OG_IMAGE_CACHE_TTL_SECONDS = 60 * 60 * 24 * 30;
const OG_IMAGE_CACHE_MAX_LENGTH = 2 * 1024 * 1024 - 1024;
const OG_IMAGE_FALLBACK_CACHE_CONTROL =
  'public, max-age=0, s-maxage=60, stale-while-revalidate=300';

const ogImageCache = getCache({ namespace: OG_IMAGE_CACHE_NAMESPACE });

function imageResponse(bytes: Buffer, cacheControl: string): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      'content-type': 'image/png',
      'cache-control': cacheControl,
    },
  });
}

async function readCachedOgImage(key: string): Promise<Buffer | null> {
  try {
    const value = await ogImageCache.get(key);
    if (typeof value !== 'string' || value.length === 0) return null;
    return Buffer.from(value, 'base64');
  } catch (error) {
    console.error('[og] Could not read Runtime Cache', error);
    return null;
  }
}

async function writeCachedOgImage(key: string, bytes: Buffer, slug: string): Promise<void> {
  const encoded = bytes.toString('base64');
  if (encoded.length > OG_IMAGE_CACHE_MAX_LENGTH) return;

  try {
    await ogImageCache.set(key, encoded, {
      ttl: OG_IMAGE_CACHE_TTL_SECONDS,
      tags: ['og-image', `board:${slug}`],
      name: `og:${slug}`,
    });
  } catch (error) {
    console.error('[og] Could not write Runtime Cache', error);
  }
}

function decodeSegment(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

async function handleBoardPage(request: Request, url: URL): Promise<Response> {
  const match = url.pathname.match(BOARD_PATH);
  if (!match) return next();
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();

  const slug = decodeSegment(match[1]);
  if (!slug) return next();

  const siteOrigin = url.origin;
  const apiOrigin = getApiOrigin();
  const [board, html] = await Promise.all([
    fetchBoardPreview(apiOrigin, slug),
    getIndexHtml(siteOrigin),
  ]);

  if (!html) return next();

  const meta = board
    ? renderBoardMeta(siteOrigin, board)
    : renderUnavailableBoardMeta(siteOrigin, slug);

  return new Response(injectMeta(html, meta), {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
    },
  });
}

async function serveDefaultImage(siteOrigin: string, cacheControl: string): Promise<Response> {
  try {
    const fallback = await fetch(new URL('/og-default.png', siteOrigin));
    if (fallback.ok) {
      return new Response(await fallback.arrayBuffer(), {
        status: 200,
        headers: {
          'content-type': 'image/png',
          'cache-control': cacheControl,
        },
      });
    }
  } catch (error) {
    console.error('[og] Could not load fallback image', error);
  }

  return new Response('Image unavailable', { status: 500 });
}

async function handleOgImage(request: Request, url: URL): Promise<Response> {
  const match = url.pathname.match(OG_PATH);
  if (!match) return new Response('Not found', { status: 404 });

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { allow: 'GET, HEAD' },
    });
  }

  const slug = decodeSegment(match[1]);
  if (!slug) return new Response('Not found', { status: 404 });

  const siteOrigin = url.origin;
  const board = await fetchBoardPreview(getApiOrigin(), slug);
  if (!board) {
    return serveDefaultImage(siteOrigin, OG_IMAGE_FALLBACK_CACHE_CONTROL);
  }

  const hasVersion = url.searchParams.has('v');
  const cacheControl = hasVersion
    ? 'public, max-age=0, s-maxage=31536000, immutable'
    : 'public, max-age=0, s-maxage=300, stale-while-revalidate=600';

  const cacheKey = `${slug}:${versionForBoard(board)}`;
  const cached = await readCachedOgImage(cacheKey);
  if (cached) return imageResponse(cached, cacheControl);

  try {
    const fonts = await loadOgFonts(siteOrigin);
    const rendered = createOgImageResponse({
      name: board.name,
      title: board.title,
      slug,
      fonts,
    });
    const bytes = Buffer.from(await rendered.arrayBuffer());
    if (fonts?.length) await writeCachedOgImage(cacheKey, bytes, slug);
    return imageResponse(bytes, cacheControl);
  } catch (error) {
    console.error('[og] Could not render image', error);
    return serveDefaultImage(siteOrigin, cacheControl);
  }
}

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname.startsWith('/og/')) {
    return handleOgImage(request, url);
  }

  if (url.pathname.startsWith('/b/')) {
    return handleBoardPage(request, url);
  }

  return next();
}
