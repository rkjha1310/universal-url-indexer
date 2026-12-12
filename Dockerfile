FROM node:20-slim AS base

# Prisma SQLite engine requires openssl on Debian slim
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies and generate Prisma client
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
RUN npx prisma generate

# Copy source and build Next.js production bundle
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN DATABASE_URL="file:./build-temp.db" npm run build && rm -f build-temp.db

# Ensure /data mount point exists for local/non-volume runs
RUN mkdir -p /data

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "scripts/start-prod.mjs"]
