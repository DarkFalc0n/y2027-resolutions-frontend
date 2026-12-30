// Vercel's Node middleware runs as native ESM and keeps import specifiers as
// written, so relative imports must include the emitted .js extension.
import { next } from '@vercel/functions';
import {
  fetchBoardPreview,
  getApiOrigin,
  getIndexHtml,
  injectMeta,
  renderBoardMeta,
  renderUnavailableBoardMeta,
} from './server/board-meta.js';
import { createOgImageResponse, loadOgFonts } from './server/og-image.js';

const BOARD_PATH = /^\/b\/([^/]+)\/?$/;
const OG_PATH = /^\/og\/([^/]+)\.png$/;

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
  const [board, fonts] = await Promise.all([
    fetchBoardPreview(getApiOrigin(), slug),
    loadOgFonts(siteOrigin),
  ]);

  const hasVersion = url.searchParams.has('v');
  const cacheControl = board
    ? hasVersion
      ? 'public, max-age=0, s-maxage=31536000, immutable'
      : 'public, max-age=0, s-maxage=300, stale-while-revalidate=600'
    : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';

  try {
    return createOgImageResponse({
      name: board?.name ?? '',
      title: board?.title ?? '',
      slug,
      fallback: !board,
      fonts,
      cacheControl,
    });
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
