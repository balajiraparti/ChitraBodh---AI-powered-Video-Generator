# Vercel pilot deployment

## Production origin change — 2 December 2026

The requested canonical production origin is `https://chitrabodh.vercel.app`.
Configure these three Production variables together, then redeploy the existing production revision:

```dotenv
CHITRABODH_PUBLIC_URL=https://chitrabodh.vercel.app
BETTER_AUTH_URL=https://chitrabodh.vercel.app
INSTAGRAM_REDIRECT_URI=https://chitrabodh.vercel.app/api/v1/instagram/callback
```

Page and API paths stay relative. Authentication, Instagram configuration and publishing media URLs derive from these origins; do not replace relative routes or change localhost development settings. Preserve all signing secrets and token encryption keys. Restart any separately hosted publishing worker with the same public origin. Existing browser sessions are domain-specific: sign in again on the new address and start a fresh Instagram connection attempt.

Meta must allow the exact new callback and use the new origin for applicable website/domain settings. Keep old callback access only during a deliberate migration; remove the obsolete callback after successful reconnection. Verify the new Vercel alias belongs to this project before changing environment variables. Check homepage, sign-in/sign-up origin handling, private route redirects, callback configuration and public media fetch URLs after redeployment. Historical deployment evidence below is unchanged. Current execution status is tracked in PROJECT_STATUS.md.

Prepared 25 November 2026. The repository-root `vercel.json` uses the Next.js dashboard service and four Docker-based Vercel Daemons. Import branch `dev` with repository root `./`. Do not select `dashboard` as the project root: workers need the repository build context.

## Staged activation

All daemon instance counts start at zero. Initial deployment verifies the public homepage and build only; sign-in, database health and generation are not verified without runtime secrets. The existing Docker image includes Chromium, FFmpeg, fonts and a single rendering concurrency slot. Cleanup runs its continuous loop, unlike Render's one-shot cron command.

After a healthy deployment, configure Production environment variables from the existing private local configuration: MongoDB URI, Better Auth secret, Gemini API/model/fallback models, ElevenLabs API key and male voice ID, Filebase endpoint/access key/secret/bucket/region, and Instagram app ID/secret/config ID/token encryption key/API version. Preserve the existing Instagram token encryption key. Map local ELEVEN_LABS_API_KEY to ELEVENLABS_API_KEY. Never put these values in Git or public NEXT_PUBLIC variables.

Set CHITRABODH_PUBLIC_URL and BETTER_AUTH_URL to the actual stable project HTTPS origin, and INSTAGRAM_REDIRECT_URI to that origin plus `/api/v1/instagram/callback`. Next.js serverless functions do not run the Docker startup wrapper, so explicit auth/callback variables are required. Set PILOT_SIGNUP_ENABLED=false, AI_PROVIDER=gemini, GEMINI_API=interactions and MONIKA_VOICE_ENABLED=false for the initial pilot.

Redeploy after setting secrets. Verify `/api/health`, sign-in, owner isolation and Filebase range delivery. Drain and stop the known local workers, inspect pending publishing tasks, then enable one instance of each daemon. Check worker leases, storyboard generation, rendering, cancellation, expiry and cleanup. Do not treat queued submissions as a successful generation test. Update Meta's exact allowed callback only after the final origin is healthy. Live publishing still requires an explicitly selected and approved video.

## Plan limits and outstanding validation

Daemons are public beta and run only for production deployments. Current Hobby limits are 5 active CPU-hours and 420 GB-hours provisioned memory per month. The proposed 2+1+1+1 GiB workers consume that memory allocation in approximately 84 hours if continuously enabled; rendering can exhaust CPU first. Pause workers after short pilot sessions, or select a suitable paid plan before always-on operation. Check account plan eligibility before commercial launch. No paid upgrade is authorized by this configuration.

Cloud build, Linux rendering, function bundle limits, MP4 streaming, Atlas access from Vercel and Meta reconnection require live verification. A successful public homepage is not full product sign-off. Existing Render files remain an alternative; no Render resources have been provisioned.

References: [Daemons](https://vercel.com/docs/daemons), [daemon configuration](https://vercel.com/docs/daemons/config-reference), [quotas](https://vercel.com/docs/daemons/limits), [services](https://vercel.com/docs/services/config-reference).

## Verified pilot activation — 30 November 2026

Production deployment `8ebyP8fSDbJWgoX4UzdfxvVMXvKG` runs `75ee492`. The generation service was stopped (0 of 0 instances), despite its Ready image status. A Production scaling override now runs one 2 GiB generation instance in Mumbai (`bom1`). The separate storyboard worker was already healthy. The saved approved-storyboard job completed on Vercel with real narration, captions, Linux rendering and Filebase upload; owner playback was verified at 1080 x 1920 for 82.17 seconds.

For an offline queued video, inspect **Daemons → generation → Production**. Require **1 of 1 ready**, then confirm a fresh `workerSlots/generation` heartbeat and an advancing job stage. Do not resubmit a queued job simply because processing was stopped. Scaling overrides are distinct from the staged zero-instance defaults in this repository; check the effective Production count after deployment. The MongoDB lease permits only one active generation supervisor; additional daemon instances waste pilot quota rather than increasing rendering throughput.

The generation loop already performs expired-media cleanup between jobs. The standalone cleanup daemon is useful when generation is paused. Access expiry is enforced by the media endpoint independently of physical object deletion. Existing quota constraints still apply; this successful single render is not an always-on availability guarantee or a full Instagram publishing sign-off.
