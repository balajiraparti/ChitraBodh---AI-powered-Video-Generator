# Cloud Run workers

The Vercel web application keeps MongoDB as its durable queue. Cloud Scheduler
calls the private dispatcher service every minute using OIDC and Cloud Run IAM.
`POST /tick` takes no input and returns `{status, launched, blocked, available}`;
404 for other routes/methods, 409 for an overlapping local tick, 503 for a database
failure. It is an internal operations endpoint, not a public dashboard API.

The dispatcher checks active Cloud Run executions before launching bounded jobs.
MongoDB dispatch locks protect overlapping ticks and existing job leases/fencing
protect the work itself. Ambiguous dispatch responses consume budget and retain
the launch lock. Execution-list errors fail closed. Automatic Cloud Run retries
are disabled. Job task count and parallelism are both one.

Default daily launch ceilings (UTC): generation 5, storyboard 20, publishing 60,
cleanup 48. Generation processes one video; storyboard one operation; publishing
drains due steps for at most 45 seconds. Cleanup runs at most every 30 minutes.
Task limits are 25/6/2/3 minutes respectively. Queued work stays saved if a limit
is reached. A new day restores launch allowance; these are compute guardrails,
not guaranteed monetary caps. All deployments require an explicit
`WORKERS_ENABLED_UNTIL`; expiry pauses dispatch. Storage can still incur charges.

The server publishes a 150-second readiness lease only for roles whose Cloud Run
execution listing succeeded and whose daily budget is available. The web build
must support `cloud-run-health`; absence of a daemon heartbeat is normal for
on-demand work. This health record does not extend a running job's ownership lease.

Secrets are mounted as JSON via `WORKER_SECRET_FILE` from Secret Manager. The
dispatcher needs only MongoDB and permission to list/run the four jobs. The
worker identity needs access to its runtime secret, not project-wide admin.
No ports are published by jobs. Keep the dispatcher authenticated; grant its
invoker role only to the Scheduler identity. Never put credentials in Docker
build context, image layers, startup arguments, logs or Git.

Costs: Cloud Run Jobs have a one-minute minimum per task; the dispatcher uses
request-based billing and zero minimum instances. Build/image storage, secret
access, Scheduler and data transfer have independent pricing/free allowances.
Welcome credits apply to eligible hosting, not third-party AI API charges.
Measure real render time/RAM before raising launch ceilings or memory. Budgets
and notifications are not a promise of a hard INR charge limit.

Verification: test finite exits, execution overlap, ambiguous dispatch, daily cap,
expired activation, authenticated dispatch, MongoDB health, an actual approved
storyboard render, private Filebase playback, and cancellation. Publishing must
not be tested with a real post without separate authorization.

Rollback: pause Scheduler and the dispatch window, wait for running executions or
cancel them deliberately, then restore daemon workers. Do not run competing
unfenced workers. Leave web/MongoDB/Filebase and Instagram callback unchanged.
