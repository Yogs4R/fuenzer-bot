# Dependencies (Baileys installs libsignal from GitHub, so this stage needs git)
FROM node:22-bookworm-slim AS deps
RUN apt-get update \
    && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

FROM node:22-bookworm-slim

# ffmpeg for stickers, audio and video; certificates for HTTPS APIs
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./

COPY bin ./bin
COPY src ./src
COPY database ./database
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
