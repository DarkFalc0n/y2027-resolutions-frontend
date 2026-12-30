import { createElement as h, type CSSProperties, type ReactElement } from 'react';
import { ImageResponse } from '@vercel/og';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const SITE_LABEL = 'boards.pratyay.dev';
const TITLE_COLOR = '#D7FA2A';

const DOT_GRID_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}"><defs><pattern id="dots" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="15" cy="15" r="1.6" fill="#C9BCE0" fill-opacity="0.3"/></pattern></defs><rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#dots)"/></svg>`;
const DOT_GRID_URL = `data:image/svg+xml;base64,${btoa(DOT_GRID_SVG)}`;

const ACCENTS = [
  { accent: '#FF4E83', glow: 'rgba(255, 78, 131, 0.26)', glowSoft: 'rgba(255, 78, 131, 0)' },
  { accent: '#FFD426', glow: 'rgba(255, 212, 38, 0.24)', glowSoft: 'rgba(255, 212, 38, 0)' },
  { accent: '#3D68F7', glow: 'rgba(61, 104, 247, 0.30)', glowSoft: 'rgba(61, 104, 247, 0)' },
  { accent: '#24DF82', glow: 'rgba(36, 223, 130, 0.24)', glowSoft: 'rgba(36, 223, 130, 0)' },
  { accent: '#FF7F86', glow: 'rgba(255, 127, 134, 0.26)', glowSoft: 'rgba(255, 127, 134, 0)' },
] as const;

export type OgFontWeight = 700 | 900;

export interface OgFont {
  name: string;
  data: ArrayBuffer;
  weight: OgFontWeight;
  style: 'normal';
}

export interface OgImageCardInput {
  name: string;
  title: string;
  slug?: string;
  fallback?: boolean;
  fonts?: OgFont[];
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function accentIndexForSlug(slug: string): number {
  return hashString(slug) % ACCENTS.length;
}

function titleFontSize(title: string): number {
  if (title.length <= 46) return 84;
  if (title.length <= 70) return 68;
  if (title.length <= 90) return 56;
  return 48;
}

function buildCardElement(input: OgImageCardInput): ReactElement {
  const { name, title, slug = '', fallback = false, fonts } = input;
  const palette = ACCENTS[fallback ? 0 : accentIndexForSlug(slug)];
  const fontSize = fallback ? 78 : titleFontSize(title);
  const withDisplayFont: CSSProperties = fonts?.length ? { fontFamily: 'Libre Franklin' } : {};

  const brand = h(
    'div',
    { key: 'brand', style: { display: 'flex', alignItems: 'center', gap: 14 } },
    [
      h(
        'div',
        { key: 'wordmark', style: { fontSize: 31, fontWeight: 900, letterSpacing: 0.4 } },
        'Boards',
      ),
    ],
  );

  const owner = h(
    'div',
    {
      key: 'owner',
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        marginTop: 38,
        maxWidth: 1060,
        color: '#C9BCE0',
        fontSize: 29,
        fontWeight: 700,
        lineHeight: 1.25,
        letterSpacing: 0.2,
        wordBreak: 'break-word',
      },
    },
    [
      h('div', {
        key: 'dash',
        style: { width: 38, height: 3, backgroundColor: palette.accent, borderRadius: 2 },
      }),
      fallback ? 'A place for anonymous suggestions' : `${name}'s board`,
    ],
  );

  const titleBlock = h(
    'div',
    {
      key: 'title-area',
      style: {
        display: 'flex',
        alignItems: 'center',
        flex: 1,
        marginTop: 8,
        marginBottom: 14,
        maxWidth: 1060,
      },
    },
    h(
      'div',
      {
        key: 'title',
        style: {
          display: 'flex',
          fontSize,
          fontWeight: 900,
          lineHeight: 1.04,
          letterSpacing: -1.6,
          color: TITLE_COLOR,
          textShadow: '0 0 30px rgba(215, 250, 42, 0.32)',
          wordBreak: 'break-word',
        },
      },
      fallback ? 'Collect anonymous suggestions.' : title,
    ),
  );

  const callToAction = h(
    'div',
    {
      key: 'cta',
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        fontSize: 22,
        fontWeight: 700,
        color: '#F5EEFF',
      },
    },
  );

  const sitePill = h(
    'div',
    {
      key: 'url',
      style: {
        display: 'flex',
        alignItems: 'center',
        backgroundColor: 'rgba(21, 10, 38, 0.72)',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        borderRadius: 999,
        padding: '10px 18px',
        fontSize: 17,
        fontWeight: 700,
        letterSpacing: 0.4,
        color: '#C9BCE0',
      },
    },
    SITE_LABEL,
  );

  return h(
    'div',
    {
      style: {
        ...withDisplayFont,
        width: OG_WIDTH,
        height: OG_HEIGHT,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        padding: '54px 64px 48px',
        color: '#FFFFFF',
        backgroundColor: '#160B29',
        backgroundImage: 'linear-gradient(135deg, #150A26 0%, #221238 58%, #2A1647 100%)',
      },
    },
    [
      h('img', {
        key: 'dots',
        src: DOT_GRID_URL,
        style: {
          position: 'absolute',
          top: 0,
          left: 0,
          width: OG_WIDTH,
          height: OG_HEIGHT,
        },
      }),
      h('div', {
        key: 'glow-accent',
        style: {
          position: 'absolute',
          top: -220,
          right: -150,
          width: 620,
          height: 620,
          backgroundImage: `radial-gradient(circle at center, ${palette.glow} 0%, ${palette.glowSoft} 70%)`,
        },
      }),
      h('div', {
        key: 'glow-lime',
        style: {
          position: 'absolute',
          bottom: -280,
          left: -220,
          width: 620,
          height: 620,
          backgroundImage:
            'radial-gradient(circle at center, rgba(215, 250, 42, 0.16) 0%, rgba(215, 250, 42, 0) 70%)',
        },
      }),
      h(
        'div',
        {
          key: 'content',
          style: {
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            width: '100%',
          },
        },
        [
          h(
            'div',
            {
              key: 'top',
              style: {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
              },
            },
            [brand],
          ),
          owner,
          titleBlock,
          h(
            'div',
            {
              key: 'footer',
              style: {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                paddingTop: 20,
              },
            },
            [callToAction, sitePill],
          ),
        ],
      ),
    ],
  );
}

export function createOgImageResponse(input: OgImageCardInput & { cacheControl?: string }): ImageResponse {
  const { fonts, cacheControl, ...cardInput } = input;
  const options: ConstructorParameters<typeof ImageResponse>[1] = {
    width: OG_WIDTH,
    height: OG_HEIGHT,
  };

  if (fonts?.length) options.fonts = fonts;
  if (cacheControl) options.headers = { 'cache-control': cacheControl };

  return new ImageResponse(buildCardElement({ ...cardInput, fonts }), options);
}

const fontCache = new Map<string, Promise<OgFont[]>>();

async function fetchFont(origin: string, filename: string): Promise<ArrayBuffer> {
  const response = await fetch(new URL(`/fonts/${filename}`, origin));
  if (!response.ok) {
    throw new Error(`Could not load OG font ${filename}: ${response.status}`);
  }
  return response.arrayBuffer();
}

export async function loadOgFonts(origin: string): Promise<OgFont[] | undefined> {
  let pending = fontCache.get(origin);
  if (!pending) {
    pending = Promise.all([
      fetchFont(origin, 'LibreFranklin-Bold.ttf'),
      fetchFont(origin, 'LibreFranklin-Black.ttf'),
    ]).then(([bold, black]) => [
      { name: 'Libre Franklin', data: bold, weight: 700, style: 'normal' },
      { name: 'Libre Franklin', data: black, weight: 900, style: 'normal' },
    ]);
    fontCache.set(origin, pending);
    pending.catch(() => fontCache.delete(origin));
  }

  try {
    return await pending;
  } catch {
    return undefined;
  }
}
