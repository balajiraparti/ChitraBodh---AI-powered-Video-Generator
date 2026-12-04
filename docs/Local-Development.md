# Run Chitrabodh locally

Use Node.js 22 or newer. Video rendering also requires Chrome/Edge (or `BROWSER_EXECUTABLE`) and FFmpeg/ffprobe. Keep your existing `.env` and `dashboard/.env.local`; never overwrite them with the example files.

From PowerShell:

```powershell
cd "D:\Projects\AI Video Generator"
npm ci
npm run dev:local
```

Open **http://127.0.0.1:3000**. This starts the Next.js dashboard, storyboard worker and video generation worker. Stop the group with Ctrl+C. Do not also start duplicate workers manually. If port 3000 is occupied, stop the previous dashboard first, or use:

```powershell
$env:LOCAL_DASHBOARD_PORT="3001"
npm run dev:local
```

The dashboard launcher loads root `.env`, then `dashboard/.env.local`, and explicitly overrides the local process's auth/public origin to match the listening port. It does not edit secrets, change Vercel configuration, or reuse an expired tunnel URL. Always use the printed `127.0.0.1` address consistently; `localhost` is a separate cookie origin.

For dashboard-only work:

```powershell
npm run dashboard
```

Alternatively run three terminals: `npm run dashboard`, `npm run storyboard:worker`, and `npm run worker`. A dashboard alone cannot generate scenes or videos. Publishing is deliberately separate: run `npm run publishing:worker` only when you intend to process Instagram publishing/scheduling requests. `npm run media:cleanup` runs media expiry cleanup independently; the generation worker also performs cleanup.

## Configuration and testing

- MongoDB: `MONGODB_URI` must select the intended database and support transactions (Atlas or a replica set); `BETTER_AUTH_SECRET` must contain at least 32 characters. Keep database configuration consistent across both env files.
- Storyboards: configured Gemini credentials and optional FreeModel fallback; any signed-in existing account can use AI planning. Local startup retains session, ownership and budget controls.
- Narration: a working ElevenLabs key and accessible voice.
- Storage: configured Filebase credentials and bucket, as described in the existing root `.env.example`.

Local execution uses these real external accounts, including their existing jobs and data. It is not an isolated offline sandbox. Use a separate test database/bucket if isolation is required. Do not run old production workers against a shared test queue.

Sign in with an existing account in that database, or choose Create an account. Enter an idea, preview the storyboard, edit and apply a scene change, then generate. Watch the worker terminal for progress. Storyboards and media retain their server-side expiry policies. Full video rendering has a separate unresolved failure recorded in PROJECT_STATUS.md; a successful local startup is not evidence that final rendering is fixed.

Instagram authorization requires a reachable callback registered with Meta. Existing production callback settings are preserved; connecting a new Instagram account is not automatically configured for local HTTP. Test local storyboard/video flows first, and use a separately configured HTTPS callback for Instagram tests.

## Verified 29 November 2026

`npm run dashboard` reached Ready. `/sign-in` and `/sign-in?mode=sign-up` returned HTTP 200 without an external redirect; signed-out `/dashboard` returned 307 to `/sign-in`. Seven local-startup/dashboard regression tests and TypeScript passed. The all-in-one command configuration was tested; no paid AI generation was invoked during this fix.
