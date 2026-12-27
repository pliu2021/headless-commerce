# Synthetic demo data, production-mode Next runtime. No real payment provider.
# Reuse the standalone runtime already validated in the native demo.
FROM node:22.22.0-bookworm-slim AS build
WORKDIR /app
RUN npm install -g npm@11.21.3 --no-audit --no-fund && npm --version
ENV NEXT_TELEMETRY_DISABLED=1
COPY apps/storefront/package.json apps/storefront/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY apps/storefront/ ./
# Dynamic catalogs are rendered on demand. No runtime secrets/keys are needed at build time.
RUN npm run build
FROM node:22.22.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node","server.js"]
