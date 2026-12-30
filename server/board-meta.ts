export interface BoardPreview {
  slug: string;
  title: string;
  name: string;
}

const DEFAULT_API_ORIGIN = 'https://sboardapi.pratyay.dev';
const SITE_NAME = 'Boards';
const SITE_TITLE = 'Boards — Anonymous suggestion boards';
const SITE_DESCRIPTION = 'Create a board, share the link, and collect anonymous suggestions.';
const FALLBACK_IMAGE_PATH = '/og-default.png';
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const BOARD_FETCH_TIMEOUT_MS = 1500;

export const META_START = '<!-- app-meta:start -->';
export const META_END = '<!-- app-meta:end -->';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}

export function normalizeText(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

function boundedText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return normalizeText(value).slice(0, maxLength).trim();
}

export function getApiOrigin(): string {
  const configured = process.env.BOARDS_API_ORIGIN?.trim() || process.env.VITE_API_URL?.trim();
  if (!configured) return DEFAULT_API_ORIGIN;

  try {
    return new URL(configured).origin;
  } catch {
    return DEFAULT_API_ORIGIN;
  }
}

export function versionForBoard(board: Pick<BoardPreview, 'name' | 'title'>): string {
  const source = `${board.name}\u0000${board.title}`;
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function fetchBoardPreview(
  apiOrigin: string,
  slug: string,
  timeoutMs = BOARD_FETCH_TIMEOUT_MS,
): Promise<BoardPreview | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${apiOrigin}/api/boards/${encodeURIComponent(slug)}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!response.ok) return null;

    const data: unknown = await response.json();
    if (!isRecord(data)) return null;

    const title = boundedText(data.title, 100);
    if (!title) return null;

    const name = boundedText(data.name, 50) || 'Anonymous';
    return { slug, title, name };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function renderMetaTags(input: {
  title: string;
  description: string;
  canonical: string;
  imageUrl: string;
  imageAlt: string;
}): string {
  const { title, description, canonical, imageUrl, imageAlt } = input;
  const tag = (attribute: 'name' | 'property', key: string, content: string) =>
    `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;

  return [
    `<title>${escapeHtml(title)}</title>`,
    tag('name', 'description', description),
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    '<meta name="theme-color" content="#160B29" />',
    '<meta property="og:type" content="website" />',
    tag('property', 'og:site_name', SITE_NAME),
    tag('property', 'og:title', title),
    tag('property', 'og:description', description),
    tag('property', 'og:url', canonical),
    tag('property', 'og:image', imageUrl),
    '<meta property="og:image:type" content="image/png" />',
    `<meta property="og:image:width" content="${OG_WIDTH}" />`,
    `<meta property="og:image:height" content="${OG_HEIGHT}" />`,
    tag('property', 'og:image:alt', imageAlt),
    '<meta name="twitter:card" content="summary_large_image" />',
    tag('name', 'twitter:title', title),
    tag('name', 'twitter:description', description),
    tag('name', 'twitter:image', imageUrl),
    tag('name', 'twitter:image:alt', imageAlt),
  ].join('\n    ');
}

export function renderSiteMeta(siteOrigin: string): string {
  const origin = siteOrigin.replace(/\/+$/, '');
  return renderMetaTags({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    canonical: `${origin}/`,
    imageUrl: `${origin}${FALLBACK_IMAGE_PATH}`,
    imageAlt: 'Boards — anonymous suggestion boards on a plum dot-grid background',
  });
}

export function renderBoardMeta(siteOrigin: string, board: BoardPreview): string {
  const origin = siteOrigin.replace(/\/+$/, '');
  const boardUrl = `${origin}/b/${encodeURIComponent(board.slug)}`;
  const ownerLabel = `${board.name}'s board`;
  const version = versionForBoard(board);

  return renderMetaTags({
    title: `${board.title} — ${ownerLabel}`,
    description: `Add an anonymous suggestion to ${ownerLabel}.`,
    canonical: boardUrl,
    imageUrl: `${origin}/og/${encodeURIComponent(board.slug)}.png?v=${version}`,
    imageAlt: `${ownerLabel}: ${board.title}`,
  });
}

export function renderUnavailableBoardMeta(siteOrigin: string, slug: string): string {
  const origin = siteOrigin.replace(/\/+$/, '');
  return renderMetaTags({
    title: 'Board not found — Boards',
    description: 'This board link is unavailable. Create your own anonymous suggestion board on Boards.',
    canonical: `${origin}/b/${encodeURIComponent(slug)}`,
    imageUrl: `${origin}${FALLBACK_IMAGE_PATH}`,
    imageAlt: 'Boards — anonymous suggestion boards on a plum dot-grid background',
  });
}

export function injectMeta(html: string, metaTags: string): string {
  const startIndex = html.indexOf(META_START);
  const endIndex =
    startIndex === -1 ? -1 : html.indexOf(META_END, startIndex + META_START.length);

  if (startIndex !== -1 && endIndex !== -1) {
    const block = `${META_START}\n    ${metaTags}\n    ${META_END}`;
    return html.slice(0, startIndex) + block + html.slice(endIndex + META_END.length);
  }

  const headCloseIndex = html.search(/<\/head>/i);
  if (headCloseIndex === -1) return html;
  return `${html.slice(0, headCloseIndex)}    ${metaTags}\n  ${html.slice(headCloseIndex)}`;
}

const templateCache = new Map<string, Promise<string>>();

export async function getIndexHtml(origin: string): Promise<string | null> {
  const key = origin.replace(/\/+$/, '');
  let pending = templateCache.get(key);

  if (!pending) {
    pending = fetch(`${key}/index.html`, {
      headers: { accept: 'text/html' },
    }).then(async (response) => {
      if (!response.ok) {
        throw new Error(`Could not load index.html: ${response.status}`);
      }

      const html = await response.text();
      if (!html.includes(META_START) || !html.includes('id="root"')) {
        throw new Error('index.html is missing the expected app metadata marker');
      }
      return html;
    });
    templateCache.set(key, pending);
    pending.catch(() => templateCache.delete(key));
  }

  try {
    return await pending;
  } catch {
    return null;
  }
}
