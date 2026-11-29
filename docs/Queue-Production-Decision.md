# Queue and worker production decision — 29 November 2026

## Diagnosis

The approved storyboard job was persisted in MongoDB but no generation process was running. The last generation lease expired on 20 November. Only the storyboard process was active. Starting the generation worker claimed the existing job and advanced it through narration to rendering. No queue migration was necessary for pickup. Rendering subsequently failed; this is tracked independently.

The checked-in Vercel configuration has zero instances for all daemons. Deploying the dashboard alone does not start them. A local worker is temporary and depends on this computer remaining running.

## Recommended deployment

Keep the existing MongoDB queue for the pilot. The web/API, storyboard worker, generation worker, publishing worker and cleanup are already separate processes. Run the web/API on Vercel; run long-lived workers as independently supervised container services (for example ECS/Fargate services). An available Vercel daemon offering is another option, but its plan entitlement, resources and cost must be checked before enabling instances. Do not run an infinite queue-consumer loop inside a request handler.

Generation needs Chromium, FFmpeg, scratch disk, outbound provider/Filebase access and the same MongoDB database as the web service. Use the existing Dockerfile and role entrypoints. Start with one generation worker. Readiness requires a fresh lease; liveness requires process supervision and automatic restart. Monitor queued age, heartbeat, stage duration and provider errors. Never report a queued job as actively rendering when its worker is offline.

## BullMQ assessment

BullMQ is suitable for a later distributed queue migration, but it does not create worker compute. A Redis-backed deployment adds a durable Redis service, appropriate persistence, no-eviction policy and separate worker hosting. Vercel can enqueue jobs through short API calls; a long-lived worker can consume them on AWS. Keep private media in Filebase and account/project data in MongoDB.

Before migration: implement a MongoDB transactional outbox so a committed generation cannot be lost between database and Redis writes; deduplicate queue IDs using durable job IDs; preserve owner-scoped cancellation, one active job per creator, version expiry and approved-plan hashes. Keep fencing on uploads and completion writes. Use bounded retries/backoff for transient provider failures, not invalid keys or account restrictions. Avoid automatic retries of uncertain Instagram publication. Test worker death, Redis outage/recovery, duplicate delivery, cancellation during rendering and upload rollback. Drain or explicitly reconcile existing MongoDB jobs during cutover; do not run competing dispatchers.

## Required rollout checks

1. Deploy matching code and environment to web and all workers.
2. Verify leases and queue pickup without this workstation.
3. Verify the exact approved storyboard renders, uploads and downloads from private Filebase.
4. Test cancel/restart and expired-worker recovery.
5. Test live scene edit/apply and provider fallback. Valid plans still require visual and factual review; provider outages cannot be eliminated by a queue library.

References: https://docs.bullmq.io/guide/going-to-production ; https://vercel.com/docs/functions/limitations ; https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_services.html


## Selected host: Vercel

The owner selected Vercel. Official daemon documentation confirms production-only Docker workers, restart supervision and configurable instance counts. Hobby currently allows 5 active CPU-hours and 420 GB-hours monthly; when either is exhausted, daemons stop until reset or upgrade. At the current planned sizes, a 2 GiB generation worker plus 1 GiB storyboard worker consumes 3 GB-hours per wall-clock hour, exhausting the memory allowance in roughly 140 hours even when idle. This is suitable for bounded pilot testing, not continuous month-long operation. Verify actual account usage/entitlement and approve any paid upgrade separately. Do not activate zero-count workers by accident during an unrelated production deploy.

Source checked 29 November: https://vercel.com/docs/daemons/limits and https://vercel.com/docs/daemons/managing-daemons . No hosted daemon was activated in this checkpoint.
