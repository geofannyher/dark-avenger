# Tahap 1: rakit halaman game
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY public public
COPY server server
COPY src src
RUN npx vite build && npm prune --omit=dev --no-audit --no-fund

# Tahap 2: hanya yang dibutuhkan server
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8787
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules/ node_modules/
COPY --from=build /app/dist dist
COPY --from=build /app/src src
COPY --from=build /app/server server
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:8787/health || exit 1
CMD ["node", "--max-old-space-size=256", "server/index.js"]
