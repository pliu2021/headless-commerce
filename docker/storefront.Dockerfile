# Development/demo runtime. Real production build is subject to final review.
FROM node:22.22.0-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY apps/storefront/package.json apps/storefront/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY apps/storefront/ ./
EXPOSE 3000
CMD ["npm","run","dev"]
