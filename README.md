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
bun run dev
```

Open [http://localhost:5173](http://localhost:5173).

The Vite dev server proxies `/api/*` to `http://localhost:3000`, so API requests and the
backend's `HttpOnly` admin cookies are same-origin from the browser's point of view. To point
the proxy somewhere else, create a `.env` file (see `.env.example`):

```bash
API_PROXY_TARGET=http://localhost:3000
```

A runtime `API_PROXY_TARGET` environment variable always overrides `.env` files. Production and
`vite preview` use `.env.production` (when present next to `vite.config.ts`) plus runtime env vars.

## Scripts

| Script | Purpose |
| --- | --- |
| `bun run dev` | Start the Vite dev server on port 5173 |
| `bun run build` | Type-check and build to `dist/` |
| `bun run preview` | Preview the production build on port 4173 (with the same `/api` proxy) |
| `bun run typecheck` | Type-check with `tsc --noEmit` |

## Routes and behavior

| Route | Description |
| --- | --- |
| `/` | Create a board, or open an existing board by link or ID. |
| `/b/:slug` | View a board, add a suggestion (not shown to admins), and (when admin) browse backend-paginated suggestions, rename the board, or delete suggestions. Non-admins never receive other visitors' suggestions and only see the ones they submitted from this browser. |

- Creating a board calls `POST /api/boards`. The backend sets the admin cookie and returns a
  one-time `claimUrl`. The board page shows that claim link in a dismissible banner so it can be
  copied; it is only returned once by the API.
- Opening a claim link (`/api/boards/:slug/claim?token=...`) through the Vite proxy sets the
  admin cookie and redirects to `/b/:slug`, which the SPA serves. `isAdmin` from
  `GET /api/boards/:slug` determines whether admin controls are shown.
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
- Client-side validation loosely mirrors the API limits: board title 1–100 characters,
  suggestion 1–500 characters, author name up to 50 characters (optional).

## Production notes

The frontend is hosted at `https://boards.pratyay.dev` and uses same-origin `/api` requests.

- **Vite preview proxy (`bun run preview`):** `vite.config.ts` proxies `/api/*` to
  `API_PROXY_TARGET`. In production, set `API_PROXY_TARGET` in the runtime environment or create
  `.env.production` next to `vite.config.ts`; runtime env vars win over `.env` files, and the
  target must be an absolute `http://` or `https://` URL. `preview` binds all interfaces and
  allows the `boards.pratyay.dev` Host header.
- **Static hosting:** serve `dist/` behind a reverse proxy that forwards `/api/*` to the backend
  and falls back to `index.html` for client-side routes such as `/b/:slug`. `vite.config.ts` is
  not used by a standalone static server.

The backend allows credentialed CORS requests from `https://boards.pratyay.dev` and the local dev
server `http://localhost:5173` (configurable with `CORS_ORIGINS` on the backend). Do not set
`NODE_ENV=production` on the backend unless it is reached over HTTPS, because admin cookies become
`Secure`.

## Project structure

```text
src/
├── main.tsx                  # React entry point
├── App.tsx                   # Router, layout, and 404 page
├── index.css                 # Tailwind import and base styles
├── api.ts                    # Typed fetch client for /api/boards (paginated suggestion endpoints)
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
