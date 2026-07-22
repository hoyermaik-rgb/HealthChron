# syntax=docker/dockerfile:1

# Node.js LTS "Krypton" (v24) — siehe docs/ARCHITEKTUR.md und package.json engines.
FROM node:24-slim AS base
WORKDIR /app

FROM base AS deps
# better-sqlite3 hat für node:24-slim kein vorgebautes Binary und muss lokal
# kompiliert werden (node-gyp braucht Python + einen C++-Compiler). Diese
# Build-Tools landen nur in der deps/build-Stage, nicht im Laufzeit-Image.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY shared/package.json shared/package.json
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run build
RUN npm prune --omit=dev

# Laufzeit-Stage: nur Produktionsabhängigkeiten + Build-Ergebnisse.
# Quellcode/Test-/Build-Konfigurationsdateien bleiben aus Einfachheitsgründen
# im Image, da `npm prune --omit=dev` bereits die deutlich größeren
# Dev-Abhängigkeiten (vite, vitest, playwright, typescript, eslint, drizzle-kit
# ...) entfernt — der verbleibende .ts-Quellcode ist im Vergleich vernachlässigbar
# klein. Dokumentierte, bewusste Vereinfachung für HC-01.
FROM base AS runtime
ENV NODE_ENV=production

RUN groupadd --system healthchron \
  && useradd --system --gid healthchron --home-dir /app --shell /usr/sbin/nologin healthchron

COPY --from=build --chown=healthchron:healthchron /app /app

RUN mkdir -p /app/data && chown -R healthchron:healthchron /app/data

USER healthchron
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "backend/dist/server.js"]
