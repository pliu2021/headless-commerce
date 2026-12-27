# A local demonstration image, intentionally not a production deployment.
FROM node:22.22.0-bookworm-slim
WORKDIR /app
# Match the lockfile resolver used in the verified native environment.
RUN npm install -g npm@11.21.3 --no-audit --no-fund && npm --version
ENV MEDUSA_DISABLE_TELEMETRY=true
COPY apps/commerce/package.json apps/commerce/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY apps/commerce/ ./
EXPOSE 9000
CMD ["npm","run","dev"]
