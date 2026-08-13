import * as p from "@clack/prompts";
import { DEFAULT_BLUEPRINT, type Blueprint } from "../types.js";

export async function runWizard(initialName?: string): Promise<Blueprint> {
  p.intro("Next.js + NestJS + PostgreSQL starter");

  const name = await text("Project name", initialName ?? DEFAULT_BLUEPRINT.name);
  const packageManager = await select("Package manager", [
    ["pnpm", "pnpm"],
    ["npm", "npm"],
    ["yarn", "yarn"],
    ["bun", "bun"],
  ], DEFAULT_BLUEPRINT.packageManager);
  const runtime = await select("Runtime", [
    ["node20", "Node.js 20"],
    ["node22", "Node.js 22"],
  ], DEFAULT_BLUEPRINT.runtime);
  const monorepo = await select("Monorepo", [
    ["turborepo", "Turborepo"],
    ["pnpm-workspaces", "pnpm workspaces"],
    ["nx", "Nx"],
    ["none", "No extra monorepo tooling"],
  ], DEFAULT_BLUEPRINT.monorepo);
  const architecture = await select("Architecture", [
    ["layered", "Layered / service + repository"],
    ["mvc", "MVC"],
    ["service-layer", "Service layer"],
    ["repository", "Repository pattern"],
    ["modular-monolith", "Modular monolith"],
    ["clean", "Clean architecture"],
    ["hexagonal", "Hexagonal"],
    ["ddd", "DDD"],
    ["cqrs", "CQRS"],
    ["event-driven", "Event-driven"],
    ["microservice-ready", "Microservice-ready"],
  ], DEFAULT_BLUEPRINT.architecture);
  const orm = await select("ORM", [
    ["prisma", "Prisma"],
    ["drizzle", "Drizzle"],
    ["typeorm", "TypeORM"],
  ], DEFAULT_BLUEPRINT.orm);
  const api = await select("API style", [
    ["rest", "REST"],
    ["graphql", "GraphQL"],
    ["rest-graphql", "REST + GraphQL"],
  ], DEFAULT_BLUEPRINT.api);
  const auth = await select("Authentication", [
    ["jwt-refresh", "JWT + rotating refresh tokens"],
    ["jwt", "JWT"],
    ["session", "Session"],
    ["oauth2", "OAuth2"],
    ["none", "None"],
  ], DEFAULT_BLUEPRINT.auth);
  const rbac = await select("RBAC", [
    ["custom", "Custom RBAC"],
    ["casl", "CASL"],
    ["none", "None"],
  ], DEFAULT_BLUEPRINT.rbac);
  const ui = await select("UI system", [
    ["shadcn", "Tailwind + shadcn-style primitives"],
    ["tailwind", "Tailwind only"],
    ["mui", "MUI"],
    ["antd", "Ant Design"],
    ["chakra", "Chakra UI"],
  ], DEFAULT_BLUEPRINT.ui);
  const state = await select("Client state", [
    ["zustand", "Zustand"],
    ["redux", "Redux Toolkit"],
    ["jotai", "Jotai"],
    ["none", "None"],
  ], DEFAULT_BLUEPRINT.state);
  const serverState = await select("Server state", [
    ["tanstack-query", "TanStack Query"],
    ["swr", "SWR"],
    ["none", "None"],
  ], DEFAULT_BLUEPRINT.serverState);
  const forms = await select("Forms", [
    ["react-hook-form", "React Hook Form"],
    ["formik", "Formik"],
  ], DEFAULT_BLUEPRINT.forms);
  const validation = await select("Validation", [
    ["zod", "Zod"],
    ["valibot", "Valibot"],
    ["yup", "Yup"],
  ], DEFAULT_BLUEPRINT.validation);
  const storage = await select("Storage", [
    ["local", "Local disk"],
    ["s3", "S3"],
    ["r2", "Cloudflare R2"],
    ["minio", "MinIO"],
  ], DEFAULT_BLUEPRINT.storage);
  const email = await select("Email", [
    ["smtp", "SMTP"],
    ["resend", "Resend"],
    ["ses", "SES"],
    ["sendgrid", "SendGrid"],
    ["postmark", "Postmark"],
    ["mailgun", "Mailgun"],
    ["none", "None"],
  ], DEFAULT_BLUEPRINT.email);
  const oauth = await multi("OAuth providers", [
    ["google", "Google"],
    ["github", "GitHub"],
    ["facebook", "Facebook"],
    ["microsoft", "Microsoft"],
    ["apple", "Apple"],
    ["linkedin", "LinkedIn"],
  ]);
  const payments = await multi("Payments", [
    ["stripe", "Stripe"],
    ["paypal", "PayPal"],
    ["bkash", "bKash"],
    ["nagad", "Nagad"],
    ["sslcommerz", "SSLCommerz"],
    ["razorpay", "Razorpay"],
  ]);
  const redis = await confirm("Redis?", false);
  const queues = await confirm("BullMQ queues?", false);
  const websocket = await select("WebSockets", [
    ["none", "None"],
    ["socketio", "Socket.IO"],
    ["ws", "ws"],
  ], "none");
  const search = await select("Search", [
    ["none", "None"],
    ["postgres-fts", "PostgreSQL full-text"],
    ["meilisearch", "Meilisearch"],
    ["elasticsearch", "Elasticsearch"],
    ["opensearch", "OpenSearch"],
  ], "none");
  const monitoring = await multi("Monitoring", [
    ["sentry", "Sentry"],
    ["otel", "OpenTelemetry"],
    ["prometheus", "Prometheus"],
  ]);
  const docker = await confirm("Docker?", true);
  const testing = await confirm("Testing?", true);
  const cicd = await confirm("GitHub Actions CI?", true);
  const tenancy = await select("Multi-tenancy", [
    ["none", "None"],
    ["shared-db", "Shared database + tenant_id"],
    ["db-per-tenant", "Database per tenant"],
  ], "none");

  return {
    name,
    packageManager: packageManager as Blueprint["packageManager"],
    runtime: runtime as Blueprint["runtime"],
    monorepo: monorepo as Blueprint["monorepo"],
    architecture: architecture as Blueprint["architecture"],
    database: "postgresql",
    orm: orm as Blueprint["orm"],
    api: api as Blueprint["api"],
    auth: auth as Blueprint["auth"],
    rbac: rbac as Blueprint["rbac"],
    ui: ui as Blueprint["ui"],
    state: state as Blueprint["state"],
    serverState: serverState as Blueprint["serverState"],
    forms: forms as Blueprint["forms"],
    validation: validation as Blueprint["validation"],
    storage: storage as Blueprint["storage"],
    email: email as Blueprint["email"],
    oauth: oauth as Blueprint["oauth"],
    payments: payments as Blueprint["payments"],
    redis,
    queues,
    websocket: websocket as Blueprint["websocket"],
    search: search as Blueprint["search"],
    monitoring: monitoring as Blueprint["monitoring"],
    docker,
    testing,
    cicd,
    tenancy: tenancy as Blueprint["tenancy"],
    features: [],
  };
}

async function text(message: string, initial: string): Promise<string> {
  const value = await p.text({ message, initialValue: initial });
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(1);
  }
  return String(value);
}

async function select(message: string, options: [string, string][], initial: string): Promise<string> {
  const value = await p.select({
    message,
    initialValue: initial,
    options: options.map(([value, label]) => ({ value, label })),
  });
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(1);
  }
  return String(value);
}

async function multi(message: string, options: [string, string][]): Promise<string[]> {
  const value = await p.multiselect({
    message,
    required: false,
    options: options.map(([value, label]) => ({ value, label })),
  });
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(1);
  }
  return value as string[];
}

async function confirm(message: string, initial: boolean): Promise<boolean> {
  const value = await p.confirm({ message, initialValue: initial });
  if (p.isCancel(value)) {
    p.cancel("Cancelled");
    process.exit(1);
  }
  return Boolean(value);
}
