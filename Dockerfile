# foldie: Next.js standalone server, without root rights (port 3000)

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app

LABEL org.opencontainers.image.title="foldie" \
      org.opencontainers.image.description="foldie: design and print paper boxes" \
      org.opencontainers.image.licenses="All rights reserved"

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# server.js serves public/ and .next/static/ itself when they sit beside it
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

# On the server a volume lies over .next/static, so the files of earlier releases stay there for tabs that are still
# open. static-shipped holds this release's own files, which are added to it at every start.
COPY --from=build --chown=node:node /app/.next/static ./static-shipped
COPY --chown=node:node src/server/keepStatic.mjs ./keepStatic.mjs

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["sh", "-c", "node keepStatic.mjs static-shipped .next/static && exec node server.js"]
