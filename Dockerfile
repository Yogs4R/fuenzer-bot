# Dependencies (Baileys installs libsignal from GitHub, so this stage needs git)
FROM node:22-alpine AS deps
RUN apk add --no-cache git
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
# Drop build tools that btch-downloader declares as dependencies and sharp builds for other platforms
# (the script then checks that every dependency still loads), then source maps and type declarations, which nothing reads at runtime.
COPY scripts/docker/prune-deps.js /tmp/prune-deps.js
RUN node /tmp/prune-deps.js \
    && find node_modules -type f \( -name '*.map' -o -name '*.d.ts' -o -name '*.d.mts' -o -name '*.d.cts' \) -delete

FROM node:22-alpine

# ffmpeg (and ffprobe) for stickers, audio and video
RUN apk add --no-cache ffmpeg

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY bin ./bin
COPY src ./src
COPY database ./database
COPY policies ./policies
COPY .env.example ./

# All runtime data (.env, config.json, WhatsApp session, credentials, temp) lives in one volume.
ENV NODE_ENV=production \
    FUENZER_BOT_HOME=/data \
    FUENZER_BOT_DOCKER=1
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]
USER node

# Release webhook (PORT, default 3000)
EXPOSE 3000

# docker compose run --rm fuenzerbot onboard | doctor | wa login | db migrate
ENTRYPOINT ["node", "bin/fuenzer-bot.js"]
CMD ["start"]
