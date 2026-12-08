// Daemons remain the default locally; Cloud Run tasks process bounded work.
export const finiteWorker = process.env.WORKER_RUN_ONCE === 'true';
