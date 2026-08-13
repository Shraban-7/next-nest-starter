import type { EnvVar, FeatureDefinition } from "../types.js";

function env(
  key: string,
  value: string,
  description: string,
  secret = false,
  required = true,
): EnvVar {
  return { key, value, description, secret, required };
}

export const FEATURES: FeatureDefinition[] = [
  {
    id: "core",
    description: "Next.js App Router + NestJS + TypeScript monorepo core",
    dependencies: [],
    conflicts: [],
    packages: {},
    environmentVariables: [
      env("NODE_ENV", "development", "Runtime environment"),
      env("API_PORT", "4000", "NestJS HTTP port"),
      env("WEB_URL", "http://localhost:3000", "Frontend origin"),
      env("API_URL", "http://localhost:4000", "Backend origin"),
      env("CORS_ORIGINS", "http://localhost:3000", "Allowed CORS origins"),
    ],
  },
  {
    id: "postgresql",
    description: "PostgreSQL with environment-driven connection pooling",
    dependencies: ["core"],
    conflicts: [],
    packages: {},
    environmentVariables: [
      env(
        "DATABASE_URL",
        "postgresql://postgres:postgres@localhost:5432/app?schema=public",
        "PostgreSQL connection string",
        true,
      ),
      env("DB_POOL_MIN", "2", "Minimum pool size"),
      env("DB_POOL_MAX", "10", "Maximum pool size"),
    ],
    dockerServices: ["postgres"],
    appliesTo: (b) => b.database === "postgresql",
  },
  {
    id: "prisma",
    description: "Prisma ORM, migrations, seeders, UUIDs, timestamps, soft deletes",
    dependencies: ["postgresql"],
    conflicts: ["drizzle", "typeorm", "mongoose"],
    packages: {
      api: { "@prisma/client": "^6.5.0" },
      devApi: { prisma: "^6.5.0" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.orm === "prisma",
  },
  {
    id: "drizzle",
    description: "Drizzle ORM with PostgreSQL migrations",
    dependencies: ["postgresql"],
    conflicts: ["prisma", "typeorm", "mongoose"],
    packages: {
      api: { "drizzle-orm": "^0.40.0", postgres: "^3.4.5" },
      devApi: { "drizzle-kit": "^0.30.5" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.orm === "drizzle",
  },
  {
    id: "typeorm",
    description: "TypeORM with PostgreSQL migrations",
    dependencies: ["postgresql"],
    conflicts: ["prisma", "drizzle", "mongoose"],
    packages: {
      api: { typeorm: "^0.3.20", pg: "^8.13.3" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.orm === "typeorm",
  },
  {
    id: "mongoose",
    description: "Mongoose — only when MongoDB is explicitly selected",
    dependencies: ["core"],
    conflicts: ["prisma", "drizzle", "typeorm", "postgresql"],
    packages: {
      api: { mongoose: "^8.12.1", "@nestjs/mongoose": "^11.0.1" },
    },
    environmentVariables: [env("MONGO_URL", "mongodb://localhost:27017/app", "Mongo connection", true)],
    appliesTo: (b) => b.orm === "mongoose",
  },
  {
    id: "rest",
    description: "Versioned REST API with OpenAPI, pagination, filtering, request IDs",
    dependencies: ["core"],
    conflicts: [],
    packages: {
      api: { "@nestjs/swagger": "^11.0.6" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.api === "rest" || b.api === "rest-graphql",
  },
  {
    id: "graphql",
    description: "GraphQL API with schema-first NestJS module",
    dependencies: ["core"],
    conflicts: [],
    packages: {
      api: {
        "@nestjs/graphql": "^13.0.3",
        "@nestjs/apollo": "^13.0.3",
        "graphql": "^16.10.0",
        "@apollo/server": "^4.11.3",
      },
    },
    environmentVariables: [],
    appliesTo: (b) => b.api === "graphql" || b.api === "rest-graphql",
  },
  {
    id: "auth-jwt",
    description: "JWT register/login/logout with secure cookies and rate limiting",
    dependencies: ["core"],
    conflicts: ["auth-session"],
    packages: {
      api: {
        "@nestjs/jwt": "^11.0.0",
        "@nestjs/passport": "^11.0.5",
        passport: "^0.7.0",
        "passport-jwt": "^4.0.1",
        bcrypt: "^5.1.1",
      },
      devApi: { "@types/bcrypt": "^5.0.2", "@types/passport-jwt": "^4.0.1" },
    },
    environmentVariables: [
      env("JWT_ACCESS_SECRET", "change-me-access", "Access token secret", true),
      env("JWT_ACCESS_TTL", "15m", "Access token lifetime"),
    ],
    appliesTo: (b) => b.auth === "jwt",
  },
  {
    id: "auth-jwt-refresh",
    description: "JWT with rotating refresh tokens, revocation, and audit events",
    dependencies: ["auth-jwt"],
    conflicts: ["auth-session"],
    packages: {},
    environmentVariables: [
      env("JWT_REFRESH_SECRET", "change-me-refresh", "Refresh token secret", true),
      env("JWT_REFRESH_TTL", "7d", "Refresh token lifetime"),
      env("COOKIE_SECRET", "change-me-cookie", "Signed cookie secret", true),
    ],
    appliesTo: (b) => b.auth === "jwt-refresh" || b.auth === "oauth2",
  },
  {
    id: "auth-session",
    description: "Server-side session authentication",
    dependencies: ["core"],
    conflicts: ["auth-jwt", "auth-jwt-refresh"],
    packages: {
      api: { "express-session": "^1.18.1", "connect-pg-simple": "^10.0.0" },
    },
    environmentVariables: [env("SESSION_SECRET", "change-me-session", "Session secret", true)],
    appliesTo: (b) => b.auth === "session",
  },
  {
    id: "oauth",
    description: "OAuth2 social providers with validated environment secrets",
    dependencies: ["auth-jwt-refresh"],
    conflicts: [],
    packages: {
      api: { "passport-oauth2": "^1.8.0" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.oauth.length > 0 || b.auth === "oauth2",
  },
  {
    id: "rbac-custom",
    description: "User, Role, Permission model with backend guards and frontend helpers",
    dependencies: ["core"],
    conflicts: ["rbac-casl"],
    packages: {},
    environmentVariables: [],
    appliesTo: (b) => b.rbac === "custom",
  },
  {
    id: "rbac-casl",
    description: "CASL authorization where compatible",
    dependencies: ["core"],
    conflicts: ["rbac-custom"],
    packages: {
      api: { "@casl/ability": "^6.7.3" },
      web: { "@casl/ability": "^6.7.3", "@casl/react": "^4.0.0" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.rbac === "casl",
  },
  {
    id: "redis",
    description: "Redis cache and health checks",
    dependencies: ["core"],
    conflicts: [],
    packages: {
      api: { ioredis: "^5.6.0" },
    },
    environmentVariables: [env("REDIS_URL", "redis://localhost:6379", "Redis connection", true)],
    dockerServices: ["redis"],
    appliesTo: (b) => b.redis || b.queues,
  },
  {
    id: "queues",
    description: "BullMQ workers with retry, backoff, DLQ, and job idempotency",
    dependencies: ["redis"],
    conflicts: [],
    packages: {
      api: { bullmq: "^5.44.0" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.queues,
  },
  {
    id: "email",
    description: "Email provider abstraction for verification and password reset",
    dependencies: ["core"],
    conflicts: [],
    packages: {
      api: { nodemailer: "^6.10.0" },
      devApi: { "@types/nodemailer": "^6.4.17" },
    },
    environmentVariables: [
      env("SMTP_HOST", "localhost", "SMTP host"),
      env("SMTP_PORT", "1025", "SMTP port"),
      env("SMTP_USER", "", "SMTP username", true, false),
      env("SMTP_PASS", "", "SMTP password", true, false),
      env("MAIL_FROM", "noreply@example.com", "Default from address"),
    ],
    appliesTo: (b) => b.email !== "none",
  },
  {
    id: "storage",
    description: "Storage abstraction (local / S3 / R2 / MinIO)",
    dependencies: ["core"],
    conflicts: [],
    packages: {
      api: { "@aws-sdk/client-s3": "^3.758.0" },
    },
    appliesTo: (b) => b.storage !== "local",
    environmentVariables: [
      env("STORAGE_DRIVER", "local", "Active storage adapter"),
      env("STORAGE_BUCKET", "app-uploads", "Object bucket name", false, false),
      env("STORAGE_REGION", "us-east-1", "Object store region", false, false),
      env("STORAGE_ENDPOINT", "", "S3-compatible endpoint", false, false),
      env("STORAGE_ACCESS_KEY", "", "Object store access key", true, false),
      env("STORAGE_SECRET_KEY", "", "Object store secret key", true, false),
    ],
  },
  {
    id: "payments",
    description: "Payment provider adapters, transactions, and signed webhooks",
    dependencies: ["core"],
    conflicts: [],
    packages: {},
    environmentVariables: [],
    appliesTo: (b) => b.payments.length > 0,
  },
  {
    id: "websocket",
    description: "Typed WebSocket events, auth, rooms, reconnect-safe client",
    dependencies: ["core"],
    conflicts: [],
    packages: {
      api: { "@nestjs/websockets": "^11.0.11", "@nestjs/platform-socket.io": "^11.0.11" },
      web: { "socket.io-client": "^4.8.1" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.websocket !== "none",
  },
  {
    id: "search",
    description: "Search provider abstraction",
    dependencies: ["core"],
    conflicts: [],
    packages: {},
    environmentVariables: [],
    appliesTo: (b) => b.search !== "none",
  },
  {
    id: "tenancy",
    description: "Tenant resolution, authorization boundaries, and isolation tests",
    dependencies: ["core"],
    conflicts: [],
    packages: {},
    environmentVariables: [env("TENANCY_HEADER", "x-tenant-id", "Tenant resolution header")],
    appliesTo: (b) => b.tenancy !== "none",
  },
  {
    id: "monitoring",
    description: "Structured logging, request IDs, health, and optional Sentry/OTel/Prometheus",
    dependencies: ["core"],
    conflicts: [],
    packages: {},
    environmentVariables: [],
    appliesTo: (b) => b.monitoring.length > 0,
  },
  {
    id: "docker",
    description: "Development and production Dockerfiles/Compose with health checks",
    dependencies: ["core"],
    conflicts: [],
    packages: {},
    environmentVariables: [],
    appliesTo: (b) => b.docker,
  },
  {
    id: "testing",
    description: "Jest/Vitest unit+integration tests and Playwright e2e",
    dependencies: ["core"],
    conflicts: [],
    packages: {
      devApi: { jest: "^29.7.0", "@nestjs/testing": "^11.0.11", "ts-jest": "^29.2.6" },
      devWeb: { vitest: "^3.0.8", "@testing-library/react": "^16.2.0", jsdom: "^26.0.0" },
      devRoot: { playwright: "^1.51.0" },
    },
    environmentVariables: [],
    appliesTo: (b) => b.testing,
  },
  {
    id: "cicd",
    description: "GitHub Actions for lint, typecheck, test, and build",
    dependencies: ["core"],
    conflicts: [],
    packages: {},
    environmentVariables: [],
    appliesTo: (b) => b.cicd,
  },
];

const OAUTH_ENV: Record<string, EnvVar[]> = {
  google: [
    env("GOOGLE_CLIENT_ID", "", "Google OAuth client id", true),
    env("GOOGLE_CLIENT_SECRET", "", "Google OAuth client secret", true),
  ],
  github: [
    env("GITHUB_CLIENT_ID", "", "GitHub OAuth client id", true),
    env("GITHUB_CLIENT_SECRET", "", "GitHub OAuth client secret", true),
  ],
  facebook: [
    env("FACEBOOK_CLIENT_ID", "", "Facebook OAuth client id", true),
    env("FACEBOOK_CLIENT_SECRET", "", "Facebook OAuth client secret", true),
  ],
  microsoft: [
    env("MICROSOFT_CLIENT_ID", "", "Microsoft OAuth client id", true),
    env("MICROSOFT_CLIENT_SECRET", "", "Microsoft OAuth client secret", true),
  ],
  apple: [
    env("APPLE_CLIENT_ID", "", "Apple OAuth client id", true),
    env("APPLE_CLIENT_SECRET", "", "Apple OAuth client secret", true),
  ],
  linkedin: [
    env("LINKEDIN_CLIENT_ID", "", "LinkedIn OAuth client id", true),
    env("LINKEDIN_CLIENT_SECRET", "", "LinkedIn OAuth client secret", true),
  ],
};

const PAYMENT_ENV: Record<string, EnvVar[]> = {
  stripe: [
    env("STRIPE_SECRET_KEY", "", "Stripe secret key", true),
    env("STRIPE_WEBHOOK_SECRET", "", "Stripe webhook signing secret", true),
  ],
  paypal: [
    env("PAYPAL_CLIENT_ID", "", "PayPal client id", true),
    env("PAYPAL_CLIENT_SECRET", "", "PayPal client secret", true),
  ],
  bkash: [
    env("BKASH_APP_KEY", "", "bKash app key", true),
    env("BKASH_APP_SECRET", "", "bKash app secret", true),
  ],
  nagad: [
    env("NAGAD_MERCHANT_ID", "", "Nagad merchant id", true),
    env("NAGAD_MERCHANT_PRIVATE_KEY", "", "Nagad merchant private key", true),
  ],
  sslcommerz: [
    env("SSLCOMMERZ_STORE_ID", "", "SSLCommerz store id", true),
    env("SSLCOMMERZ_STORE_PASSWORD", "", "SSLCommerz store password", true),
  ],
  razorpay: [
    env("RAZORPAY_KEY_ID", "", "Razorpay key id", true),
    env("RAZORPAY_KEY_SECRET", "", "Razorpay key secret", true),
    env("RAZORPAY_WEBHOOK_SECRET", "", "Razorpay webhook secret", true),
  ],
};

for (const [id, environmentVariables] of Object.entries(OAUTH_ENV)) {
  FEATURES.push({
    id: `oauth-${id}`,
    description: `${id} OAuth provider`,
    dependencies: ["oauth"],
    conflicts: [],
    packages: {},
    environmentVariables,
    appliesTo: (b) => b.oauth.includes(id as never),
  });
}

for (const [id, environmentVariables] of Object.entries(PAYMENT_ENV)) {
  FEATURES.push({
    id: `payment-${id}`,
    description: `${id} payment adapter`,
    dependencies: ["payments"],
    conflicts: [],
    packages: id === "stripe" ? { api: { stripe: "^17.7.0" } } : {},
    environmentVariables,
    appliesTo: (b) => b.payments.includes(id as never),
  });
}

export const FEATURE_BY_ID = new Map(FEATURES.map((feature) => [feature.id, feature]));

export function featureIdsFor(blueprint: import("../types.js").Blueprint): string[] {
  const ids = FEATURES.filter((feature) => !feature.appliesTo || feature.appliesTo(blueprint)).map(
    (feature) => feature.id,
  );

  if (blueprint.oauth.length > 0) {
    for (const provider of blueprint.oauth) {
      ids.push(`oauth-${provider}`);
    }
  }
  for (const provider of blueprint.payments) {
    ids.push(`payment-${provider}`);
  }
  return [...new Set(ids)];
}
