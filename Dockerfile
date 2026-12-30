# ========================================================
# Tahzee Express + TypeScript + Prisma MongoDB Dockerfile
# ========================================================

FROM node:20-alpine AS builder

WORKDIR /app

# OpenSSL is required by Prisma 6 query engine on Alpine
RUN apk add --no-cache openssl

# Install pnpm matching lockfileVersion 9
RUN npm install -g pnpm@10

# Copy dependency manifests and Prisma schema first for layer caching
COPY package.json pnpm-lock.yaml prisma.config.ts tsconfig.json ./
COPY prisma ./prisma

# Install dependencies (skip postinstall until prisma schema & client are generated explicitly)
RUN pnpm install --frozen-lockfile --ignore-scripts

# Generate Prisma Client for MongoDB
RUN pnpm exec prisma generate

# Copy application source and build TypeScript -> dist/
COPY src ./src
RUN pnpm run build

# ========================================================
# Production Runner Stage
# ========================================================
FROM node:20-alpine AS runner

WORKDIR /app

# OpenSSL is required by Prisma 6 query engine on Alpine
RUN apk add --no-cache openssl

# Set default production environment variables
ENV NODE_ENV=production
ENV PORT=5003

# Copy built output, node_modules, and Prisma files from builder
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

# Ensure uploads directory exists and is writable by non-root node user
RUN mkdir -p /app/uploads && chown -R node:node /app

# Run as non-root user for security
USER node

# Expose backend port
EXPOSE 5003

# Health check to verify API status
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-5003}/api/health || exit 1

# Start the compiled server
CMD ["node", "dist/server.js"]
