# Knowledge Center

SvelteKit + TipTap rewrite of the Knowledge Center journal/docs app. Talks to the
[Knowledge-Center-API](https://github.com/mttmortensen/Knowledge-Center-API) (ASP.NET Core,
Postgres) at `https://api.mortensens.cc/kc/api` (see `src/lib/api/config.ts`).

## Developing

```sh
npm install
npm run dev
```

## Testing

```sh
npm test        # vitest: Learn parser / renderer
npm run check   # svelte-check
```

To run against a local API (e.g. `dotnet run` in Knowledge-Center-API on port 5131)
instead of production, set `KC_API_PROXY_TARGET=http://localhost:5131` before
`npm run dev`.

## Learn

`/learn` holds progressive-learning notebooks: one timeline per session, edited in
place. Learn is separate from Logs; the `.md` export is how a session travels.
Click an entry to edit its raw markdown (blur or Esc saves; clearing it deletes
it), click the gap between entries to insert one, or the space below to append.
Entry syntax:

- `?? question` — tagged **open** in the margin until a follow-up answers it
- `@answers(12) ...` — follow-up to entry 12 (ids show in the margin on hover)
- paste or drop an image to upload it; the caption goes in `![caption](url)`

## Tracking

`/tracking` runs focus timers against a Knowledge Node on the API's `/api/tracking`.
Start from the presets (5-60 minutes in steps of 5), a custom length (whole minutes,
1-240), the nav's **Start a timer**, or the Tracking section on a node's page. Tracked
time shows in minutes everywhere; counting the running timer down in plain seconds (a 5
minute timer shows 300) is an option when setting one up, remembered per device.

A **Tick** is one tick-off on a node: **+ Tick** on its page, or saving a timer on it.
A node can be ticked many times a day, and every Tick scores one in a season, like a
log. Streaks and consistency go by days with a Tick. Ticks per node show as rows of dots
on the Tracking page, the dashboard and the node's page.

The API owns the one open timer, so it follows you between devices.
`src/lib/stores/timer.svelte.ts` mirrors it, counts down locally between syncs, shows
it in the nav and tab title, and stops it (saving it) from whatever page is open when
it reaches zero; the server doesn't stop it by itself. Timers show in the node
tables' Tracking column, the node's details, the dashboard (worked out from the
tracking endpoints, as `/api/stats` doesn't carry them) and season stats.

## Building

Builds a static SPA (adapter-static, `fallback: index.html`) to `build/` — no Node
process needed at runtime, nginx serves the output directly.

```sh
npm run build
npm run preview   # serve the production build locally
```

## Deploying

One command from a dev machine — it SSHes to the build host (MRTN-LAPPS) and runs
`deploy.sh` there:

```sh
npm run deploy
```

`deploy.sh` pulls `origin/main`, runs `npm ci` and `npm run build`, restarts the
`knowledge-center-web` systemd service (`sirv build --single` on port 5067, fronted
by the nginx CT for kc.mortensens.cc), then health-checks the service before
reporting the deployed commit. It aborts if the host checkout is on another branch
or if the restarted service doesn't answer with 200.

It deploys what is on `origin/main`, so push first. Override `KC_APP_DIR`,
`KC_BRANCH`, `KC_SERVICE` or `KC_PORT` if any of that moves.

## Auth / demo mode

Sign-in is a passkey (Face ID, Windows Hello, a fingerprint); there are no passwords.
`/login` runs the WebAuthn ceremony with `@simplewebauthn/browser` (`src/lib/api/auth.ts`),
and the API answers with an HttpOnly session cookie that the app never sees. Every
request sends it (`credentials: 'include'` in `src/lib/api/client.ts`) along with an
`X-KC: 1` header, which the API's CSRF guard requires on writes. On load the layout
asks `GET /auth/me` who is signed in (`src/lib/stores/auth.svelte.ts`).

- **New device:** `/login/setup` takes a one-time setup code. Make one on `/passkeys`
  from a signed-in device, or on the server with `./deploy/setup-code.sh` in
  Knowledge-Center-API (the first passkey, or after losing every device).
- **`/passkeys`:** lists your passkeys, adds this device, removes one (which also signs
  out wherever it was used) and makes setup codes.
- **Settings → Connected apps:** makes a key another app (Syllabus) signs in to the API with,
  shows it once, and disconnects the app. The API stores only the key's hash.

**Local development:** a passkey works only on the origin it was made for, so passkey
sign-in in `npm run dev` needs a local API (`KC_API_PROXY_TARGET=http://localhost:5131`,
or the `kc-api-local` + `kc-web-local-api` configs in `.claude/launch.json`).
Against production it can't sign in. In Development the API also has
`POST /kc/api/auth/dev-login`, which signs in without a passkey.

Demo mode is server-driven too: it's a 30-minute cookie session where reads return
the API's seeded demo dataset, creates return a fake unsaved object, and
updates/deletes are blocked (403, disabled in the UI via `auth.isDemo`).
