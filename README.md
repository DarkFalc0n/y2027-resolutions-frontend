# Boards Frontend

A small React + Vite + TypeScript + Tailwind CSS frontend for the
[boards-backend](../boards-backend/README.md) anonymous suggestion boards API.
Uses Bun for installing dependencies and running scripts.

Uses Tailwind CSS v4 with a single dark theme (`plum`, `fest`, and `ink` tokens in `src/index.css`)
over a full-screen interactive dot-grid background (`DotGrid`). Headings use Epilogue at heavy
weights; body text uses Baskervville.

## Requirements

- [Bun](https://bun.sh) 1.3.0 or newer
- The backend running at `http://localhost:3000` (see `boards-backend/README.md`)

## Getting started

Start the backend first:

```bash
cd ../boards-backend
bun install
bun run dev
```

Then start the frontend in this directory:

```bash
bun install
cp .env.example .env
bun run dev
```

Open [http://localhost:5173](http://localhost:5173).

## API origin

API requests go to `<VITE_API_URL>/api/boards`. `VITE_API_URL` is the absolute backend origin
(for example `https://sboardapi.pratyay.dev`; any path is ignored) and is embedded by Vite at
build time. Set `VITE_API_URL=https://sboardapi.pratyay.dev` in the hosting environment (for
example, Vercel project settings) before building; changing it requires a new build.

Local development also calls the backend directly, cross-origin. Create a `.env` file from
`.env.example` (Vite loads it automatically):

```bash
VITE_API_URL=http://localhost:3000
```

The dev server runs on `http://localhost:5173` and uses `strictPort`, so it fails rather than
silently moving to another port that is not in the backend CORS allowlist. The backend's default
`CORS_ORIGINS` includes `http://localhost:5173`, and its development `FRONTEND_URL` is
`http://localhost:5173`, so cookies and claim redirects work locally as they do in production.

There is no development proxy. If `VITE_API_URL` is omitted, API calls fall back to relative
`/api/boards` paths, which only work if something else forwards them to the backend.

## Scripts

| Script | Purpose |
| --- | --- |
| `bun run dev` | Start the Vite dev server on port 5173 |
| `bun run build` | Type-check and build to `dist/` |
| `bun run preview` | Preview the production build on port 4173 |
| `bun run generate:og` | Regenerate `public/og-default.png` |
| `bun run typecheck` | Type-check with `tsc --noEmit` |

## Routes and behavior

| Route | Description |
| --- | --- |
| `/` | Create a board from a title and your name, or open an existing board by link or ID. |
| `/b/:slug` | View a board, add a suggestion (not shown to admins), and (when admin) browse backend-paginated suggestions, rename the board, or delete suggestions. Non-admins never receive other visitors' suggestions and only see the ones they submitted from this browser. |

- Creating a board calls `POST /api/boards` with the required title and owner name, with
  credentials included, so the backend sets its admin cookie on the API origin. The returned
  one-time `claimUrl` is resolved against that origin and shown in a dismissible copyable banner;
  it is only returned once by the API.
- The board page shows `{name}'s board` above the title in the display font, styled like the
  muted share-link text. Legacy boards whose owner name was unknown use `Anonymous`.
- Opening a claim link sets the admin cookie on the API origin, then the backend redirects to the
  frontend's `/b/:slug` page (`FRONTEND_URL` on the backend). `isAdmin` from
  `GET /api/boards/:slug` determines whether admin controls are shown. Locally the backend
  redirects to `http://localhost:5173`.
- After an admin changes a board's title, the API's `edited` flag becomes true and the heading shows
  a small translucent `(edited)` marker beside the title. The admin badge sits below the title, and
  the rename action collapses to an icon button on small screens.
- Share links include board-specific link previews (Open Graph/Twitter metadata plus a generated
  1200×630 image). Only the public title and owner name are used; suggestions and counts never appear.
- Suggestion lists come from the API newest first; dates from SQLite (`YYYY-MM-DD HH:MM:SS`,
  UTC) are treated as UTC and formatted in the browser's locale.
- The API only includes existing suggestions for admin requests. Non-admin board pages show
  suggestions this browser submitted (kept in `localStorage` per board) and never expose other
  visitors' suggestions.
- Admin suggestions are paginated by the backend at 10 items per page, newest first: page 1 loads
  via `GET /api/boards/:slug?page=1&limit=10`, and page changes fetch
  `GET /api/boards/:slug/suggestions?page=N&limit=10` and render the returned page with a
  theme-styled shadcn pagination control. Non-admin locally stored suggestions are sliced at 10
  per page in the browser. Deleting a suggestion refetches the current backend page (or the
  previous page when the last page becomes empty).
- Client-side validation loosely mirrors the API limits: board title 1–100 characters, required
  owner name 1–50 characters, suggestion 1–500 characters, author name up to 50 characters
  (optional).

## Link previews

Each `/b/:slug` share link exposes per-board Open Graph and Twitter Card metadata, plus a
1200×630 preview image. Because the Vite build is a static SPA, this is handled by
[Vercel Routing Middleware](https://vercel.com/docs/routing-middleware) in
[middleware.ts](middleware.ts), with helpers in [server/board-meta.ts](server/board-meta.ts) and
[server/og-image.ts](server/og-image.ts):

- `GET /b/:slug` fetches the board's public `title` and `name` from the API, injects the page
  title, canonical URL, and `og:*`/`twitter:*` tags into the built `index.html`, then serves the
  normal React app. Unknown or unavailable boards use the brand fallback metadata and image.
- `GET /og/<slug>.png` renders a 1200×630 card with the plum background, dot grid, owner line,
  neon title, and a per-board accent color. The metadata URL includes a hash of the title and
  owner, so renaming a board produces a new image URL. Rendered PNGs are cached in Vercel Runtime
  Cache under a slug + title/owner-version key for 30 days, so repeat requests skip rendering.
  The cache namespace is `boards-og-v1` and must be bumped when changing the card design.
- `GET /og-default.png` is the static fallback for the home page and missing boards. Missing-board
  image requests return this file directly instead of rendering a card.
- Only public board fields are used. Suggestions, authors, and suggestion counts are never included
  in metadata or preview images.

`vercel.json` wires the middleware via `proxy.entrypoint` and `proxy.matcher`. No Vercel dashboard
routing configuration is needed. Vite's local dev/preview servers do not run the middleware, so
preview metadata and `/og/*` routes only exist on a Vercel deployment (or a local harness).
Middleware runs as native ESM on Vercel, so relative imports in the middleware graph must use
explicit `.js` extensions.

The middleware resolves the API origin from `BOARDS_API_ORIGIN`, then `VITE_API_URL`, then the
default `https://sboardapi.pratyay.dev`. The OG cards use bundled Libre Franklin fonts from
`public/fonts` (license included); regenerate the static fallback after changing the card design
with `bun run generate:og`.

Responses returned directly from Routing Middleware are evaluated before the CDN cache, so the
image route relies on Vercel Runtime Cache instead of CDN caching. Runtime Cache is regional and
ephemeral, and its reads/writes count toward Vercel usage.

Social platforms cache link previews. Renaming a board changes the image URL immediately, but an
already-fetched preview may remain cached by the platform until it refreshes.

## Production notes

The frontend is hosted at `https://boards.pratyay.dev` and the backend at
`https://sboardapi.pratyay.dev`.

- **Direct API calls:** set `VITE_API_URL=https://sboardapi.pratyay.dev` in the hosting
  environment (for example, Vercel project settings) and build. The production bundle embeds that
  origin and sends credentialed requests directly to `https://sboardapi.pratyay.dev/api/boards`.
  Vite embeds the value at build time, so updating the variable requires a new build.
- **Static hosting and SPA routing:** deploy `dist/` as a static SPA. `vercel.json` rewrites
  unmatched paths to `/index.html`, so direct visits and refreshes on routes such as `/b/:slug`
  load the React app instead of a host-level 404. Vercel checks the filesystem before rewrites, so
  built assets are still served normally.
- **Admin cookies and CORS:** API requests use `credentials: 'include'`, and the admin cookie is
  host-only on the API origin. The backend's `CORS_ORIGINS` must include
  `https://boards.pratyay.dev` (the default does), and its `FRONTEND_URL` must point back to this
  frontend so claim redirects land on `/b/:slug`.
- **Preview:** `bun run preview` serves the built `dist/` on `http://localhost:4173` and calls the
  configured API directly. That origin is not in the backend's default `CORS_ORIGINS`, so local
  preview needs `http://localhost:4173` added there (and `FRONTEND_URL=http://localhost:4173` on
  the backend if claim redirects should return to preview). Use `bun run dev` for the default
  local setup.

Do not set `NODE_ENV=production` on the backend unless it is reached over HTTPS, because admin
cookies become `Secure`.

## Project structure

```text
middleware.ts                 # Vercel Routing Middleware: board metadata + OG images
server/
├── board-meta.ts             # Board lookup, meta tags, HTML injection
└── og-image.ts               # 1200×630 dot-grid card renderer
public/
├── fonts/                    # Bundled Libre Franklin fonts + OFL license
└── og-default.png            # Static fallback preview image
scripts/
└── generate-og-default.ts    # Regenerates public/og-default.png
src/
├── main.tsx                  # React entry point
├── App.tsx                   # Router, layout, and 404 page
├── index.css                 # Tailwind import and base styles
├── api.ts                    # Fetch client; resolves the API origin and typed endpoints
├── types.ts                  # API response types
├── components/
│   ├── CopyButton.tsx        # Clipboard button with fallback prompt
│   ├── DotGrid.tsx           # Static canvas dot-grid background (intro fade-in)
│   └── ui/
│       └── pagination.tsx    # shadcn-style pagination primitives themed with plum/fest tokens
├── lib/
│   ├── format.ts             # SQLite UTC timestamp formatting
│   ├── ownSuggestions.ts     # Per-board localStorage of this browser's submissions
│   └── utils.ts              # Minimal className combiner (cn)
└── pages/
    ├── HomePage.tsx          # Create / open a board
    └── BoardPage.tsx         # Board view, add suggestion, admin controls
```
