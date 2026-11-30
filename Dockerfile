# Build stage
FROM node:22.23.2-alpine AS builder

WORKDIR /app

# Prisma selects its native engine during installation.
RUN apk add --no-cache openssl
ENV NEXT_TELEMETRY_DISABLED=1

# Install dependencies
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# Copy source code
COPY . .

# Copy Prisma schema and generate client from the canonical schema path
COPY prisma ./prisma
RUN npx prisma generate --schema prisma/schema.prisma

# Build Next.js application
RUN npm run build

# Keep test/build tooling out of the web runtime; preserve generated Prisma files.
RUN npm prune --omit=dev --ignore-scripts

# Production stage
FROM node:22.23.2-alpine AS runtime

WORKDIR /app

# Set environment
ENV NODE_ENV production

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init openssl

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

# Copy built application from builder
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package*.json ./
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/next.config.mjs ./next.config.mjs

# Switch to non-root user
USER nextjs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start application
CMD ["node_modules/.bin/next", "start"]
