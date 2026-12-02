FROM node:22-bookworm-slim

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/types/package.json ./packages/types/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/career-site/package.json ./apps/career-site/package.json
COPY apps/dashboard/package.json ./apps/dashboard/package.json

RUN npm ci --workspace=apps/api --workspace=packages/types --include-workspace-root

COPY packages/types ./packages/types
COPY apps/api ./apps/api

WORKDIR /app/apps/api

RUN npx prisma generate

ENV NODE_ENV=production
ENV PORT=4000
ENV DATABASE_URL="file:./dev.db"

EXPOSE 4000

CMD ["sh", "-c", "npx prisma db push --skip-generate && npx tsx src/index.ts"]
