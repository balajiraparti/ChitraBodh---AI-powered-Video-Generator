FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg ca-certificates fonts-liberation fonts-noto-core tini && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY src ./src
COPY scripts ./scripts
COPY dashboard/server ./dashboard/server
COPY deploy ./deploy
COPY tsconfig.json ./
RUN chown -R node:node /app
ENV NODE_ENV=production BROWSER_EXECUTABLE=/usr/bin/chromium FFMPEG_PATH=/usr/bin/ffmpeg FFPROBE_PATH=/usr/bin/ffprobe CHITRABODH_RUNS_DIR=/tmp/chitrabodh-runs RENDER_CONCURRENCY=1 WORKER_RUN_ONCE=true
USER node
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "deploy/cloud-run/entry.mjs", "generation"]
