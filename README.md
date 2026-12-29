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

## API origin

API requests go to `<VITE_API_URL>/api/boards`. `VITE_API_URL` is the absolute backend origin
(for example `https://sboardapi.pratyay.dev`; any path is ignored) and is embedded by Vite at
build time. Set `VITE_API_URL=https://sboardapi.pratyay.dev` in the hosting environment (for
example, Vercel project settings) before building; changing it requires a new build.

During local development leave `VITE_API_URL` unset so the browser keeps calling the frontend's
own `/api/*`, and the Vite dev server proxies those requests to `http://localhost:3000`. To point
the proxy somewhere else, create a `.env` file (see `.env.example`):

```bash
API_PROXY_TARGET=http://localhost:3000
```

A runtime `API_PROXY_TARGET` environment variable overrides `.env` files for the Vite proxy. The
proxy only exists in `bun run dev` and `bun run preview`; it is not part of a static production
deployment.

## Scripts

| Script | Purpose |
| --- | --- |
| `bun run dev` | Start the Vite dev server on port 5173 |
| `bun run build` | Type-check and build to `dist/` |
| `bun run preview` | Preview the production build on port 4173 |
| `bun run typecheck` | Type-check with `tsc --noEmit` |

## Routes and behavior

| Route | Description |
| --- | --- |
| `/` | Create a board, or open an existing board by link or ID. |
| `/b/:slug` | View a board, add a suggestion (not shown to admins), and (when admin) browse backend-paginated suggestions, rename the board, or delete suggestions. Non-admins never receive other visitors' suggestions and only see the ones they submitted from this browser. |

- Creating a board calls `POST /api/boards` with credentials included, so the backend sets its
  admin cookie on the API origin. The returned one-time `claimUrl` is resolved against that origin
  and shown in a dismissible copyable banner; it is only returned once by the API.
- Opening a claim link sets the admin cookie on the API origin, then the backend redirects to the
  frontend's `/b/:slug` page (`FRONTEND_URL` on the backend). `isAdmin` from
  `GET /api/boards/:slug` determines whether admin controls are shown. Locally, when the Vite
  proxy is used, the claim link uses the proxy path and the backend redirects to
  `http://localhost:5173`.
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

The frontend is hosted at `https://boards.pratyay.dev` and the backend at
`https://sboardapi.pratyay.dev`.

- **Direct API calls:** set `VITE_API_URL=https://sboardapi.pratyay.dev` in the hosting
  environment (for example, Vercel project settings) and build. The production bundle embeds that
  origin and sends credentialed requests directly to `https://sboardapi.pratyay.dev/api/boards`.
  Vite embeds the value at build time, so updating the variable requires a new build.
- **Static hosting:** deploy `dist/` as a static SPA with a fallback to `index.html` for
  client-side routes such as `/b/:slug`. The `/api` proxy in `vite.config.ts` is not used by this
  deployment.
- **Admin cookies and CORS:** API requests use `credentials: 'include'`, and the admin cookie is
  host-only on the API origin. The backend's `CORS_ORIGINS` must include
  `https://boards.pratyay.dev` (the default does), and its `FRONTEND_URL` must point back to this
  frontend so claim redirects land on `/b/:slug`.
- **Preview:** `bun run preview` serves the built `dist/`. If the build was made with
  `VITE_API_URL` set, preview calls that backend directly; otherwise it uses the `/api` preview
  proxy (`API_PROXY_TARGET`).

Do not set `NODE_ENV=production` on the backend unless it is reached over HTTPS, because admin
cookies become `Secure`.

## Project structure

```text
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
