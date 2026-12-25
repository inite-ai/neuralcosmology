# syntax=docker/dockerfile:1
# Use the official Node.js 20 image as base
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json package-lock.json* .npmrc ./
# Shared @inite packages come from GitHub Packages (.npmrc names the
# registry). The token is a build secret, mounted for this step only, so it
# is in no layer and not in the image:
#   docker build --secret id=npmrc,src=$HOME/.npmrc .
# where the file holds `//npm.pkg.github.com/:_authToken=<token>`.
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc,required=true \
    npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Next.js collects completely anonymous telemetry data about general usage.
# Learn more here: https://nextjs.org/telemetry
# Uncomment the following line in case you want to disable telemetry during the build.
ENV NEXT_TELEMETRY_DISABLED=1

# Build arguments for NEXT_PUBLIC_ variables
# These must be available at build time for Next.js to inline them in the client bundle
ARG NEXT_PUBLIC_SITE_URL

# Set as environment variables during build
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}

# Build with optimizations
ENV NODE_OPTIONS=--max-old-space-size=4096
RUN npm run build
RUN npm prune --omit=dev

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
# Uncomment the following line in case you want to disable telemetry during runtime.
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
# Манифесты иллюстраций книг читаются с диска при выдаче главы (src/lib/illustrations.ts).
COPY --from=builder /app/content/illustrations ./content/illustrations
# Опыты в главах (src/lib/interactive.ts) — так же.
COPY --from=builder /app/content/interactive ./content/interactive
COPY --from=builder /app/content/free-chapters.json ./content/free-chapters.json

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# server.js is created by next build from the standalone output
# https://nextjs.org/docs/pages/api-reference/next-config-js/output
CMD ["node", "server.js"] 