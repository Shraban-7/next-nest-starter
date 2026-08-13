export const PACKAGE_MANAGERS = ["pnpm", "npm", "yarn", "bun"] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

export const RUNTIMES = ["node20", "node22"] as const;
export type Runtime = (typeof RUNTIMES)[number];

export const MONOREPOS = ["none", "pnpm-workspaces", "turborepo", "nx"] as const;
export type Monorepo = (typeof MONOREPOS)[number];

export const ARCHITECTURES = [
  "mvc",
  "layered",
  "service-layer",
  "repository",
  "modular-monolith",
  "clean",
  "hexagonal",
  "ddd",
  "cqrs",
  "event-driven",
  "microservice-ready",
] as const;
export type Architecture = (typeof ARCHITECTURES)[number];

export const DATABASES = ["postgresql", "mongodb"] as const;
export type Database = (typeof DATABASES)[number];

export const ORMS = ["prisma", "drizzle", "typeorm", "mongoose"] as const;
export type Orm = (typeof ORMS)[number];

export const API_STYLES = ["rest", "graphql", "rest-graphql"] as const;
export type ApiStyle = (typeof API_STYLES)[number];

export const AUTH_MODES = ["none", "jwt", "jwt-refresh", "session", "oauth2"] as const;
export type AuthMode = (typeof AUTH_MODES)[number];

export const RBAC_MODES = ["none", "custom", "casl"] as const;
export type RbacMode = (typeof RBAC_MODES)[number];

export const UI_SYSTEMS = ["tailwind", "shadcn", "mui", "antd", "chakra"] as const;
export type UiSystem = (typeof UI_SYSTEMS)[number];

export const STATE_MANAGERS = ["none", "zustand", "redux", "jotai"] as const;
export type StateManager = (typeof STATE_MANAGERS)[number];

export const SERVER_STATE = ["none", "tanstack-query", "swr"] as const;
export type ServerState = (typeof SERVER_STATE)[number];

export const FORM_LIBS = ["react-hook-form", "formik"] as const;
export type FormLib = (typeof FORM_LIBS)[number];

export const VALIDATORS = ["zod", "valibot", "yup"] as const;
export type Validator = (typeof VALIDATORS)[number];

export const STORAGE_PROVIDERS = ["local", "s3", "r2", "minio"] as const;
export type StorageProvider = (typeof STORAGE_PROVIDERS)[number];

export const EMAIL_PROVIDERS = [
  "none",
  "smtp",
  "resend",
  "ses",
  "sendgrid",
  "postmark",
  "mailgun",
] as const;
export type EmailProvider = (typeof EMAIL_PROVIDERS)[number];

export const OAUTH_PROVIDERS = [
  "google",
  "github",
  "facebook",
  "microsoft",
  "apple",
  "linkedin",
] as const;
export type OauthProvider = (typeof OAUTH_PROVIDERS)[number];

export const PAYMENT_PROVIDERS = [
  "stripe",
  "paypal",
  "bkash",
  "nagad",
  "sslcommerz",
  "razorpay",
] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export const SEARCH_PROVIDERS = [
  "none",
  "postgres-fts",
  "meilisearch",
  "elasticsearch",
  "opensearch",
] as const;
export type SearchProvider = (typeof SEARCH_PROVIDERS)[number];

export const TENANCY_MODES = ["none", "shared-db", "db-per-tenant"] as const;
export type TenancyMode = (typeof TENANCY_MODES)[number];

export const MONITORING = ["sentry", "otel", "prometheus"] as const;
export type Monitoring = (typeof MONITORING)[number];

export const WS_PROVIDERS = ["none", "socketio", "ws"] as const;
export type WsProvider = (typeof WS_PROVIDERS)[number];

export interface Blueprint {
  name: string;
  packageManager: PackageManager;
  runtime: Runtime;
  monorepo: Monorepo;
  architecture: Architecture;
  database: Database;
  orm: Orm;
  api: ApiStyle;
  auth: AuthMode;
  rbac: RbacMode;
  ui: UiSystem;
  state: StateManager;
  serverState: ServerState;
  forms: FormLib;
  validation: Validator;
  storage: StorageProvider;
  email: EmailProvider;
  oauth: OauthProvider[];
  payments: PaymentProvider[];
  redis: boolean;
  queues: boolean;
  websocket: WsProvider;
  search: SearchProvider;
  monitoring: Monitoring[];
  docker: boolean;
  testing: boolean;
  cicd: boolean;
  tenancy: TenancyMode;
  features: string[];
}

export interface FileChange {
  path: string;
  action: "create" | "update" | "delete";
  content?: string;
  reason: string;
}

export interface GenerationPlan {
  packages: {
    root: Record<string, string>;
    api: Record<string, string>;
    web: Record<string, string>;
    devRoot: Record<string, string>;
    devApi: Record<string, string>;
    devWeb: Record<string, string>;
  };
  files: FileChange[];
  environmentVariables: EnvVar[];
  dockerServices: string[];
  databaseChanges: string[];
  warnings: string[];
}

export interface EnvVar {
  key: string;
  value: string;
  required: boolean;
  secret: boolean;
  description: string;
}

export interface FeatureDefinition {
  id: string;
  description: string;
  dependencies: string[];
  conflicts: string[];
  packages: {
    api?: Record<string, string>;
    web?: Record<string, string>;
    root?: Record<string, string>;
    devApi?: Record<string, string>;
    devWeb?: Record<string, string>;
    devRoot?: Record<string, string>;
  };
  environmentVariables: EnvVar[];
  dockerServices?: string[];
  appliesTo?: (blueprint: Blueprint) => boolean;
}

export interface DetectedProject {
  root: string;
  starterJsonPath: string;
  blueprint: Blueprint;
  packageManager: PackageManager;
  hasPrisma: boolean;
  hasDocker: boolean;
}

export interface CrudField {
  name: string;
  type: CrudFieldType;
  required: boolean;
  unique: boolean;
  relation?: string;
  enumValues?: string[];
}

export type CrudFieldType =
  | "string"
  | "text"
  | "int"
  | "decimal"
  | "boolean"
  | "date"
  | "datetime"
  | "uuid"
  | "enum"
  | "file"
  | "json";

export const DEFAULT_BLUEPRINT: Blueprint = {
  name: "my-app",
  packageManager: "pnpm",
  runtime: "node20",
  monorepo: "turborepo",
  architecture: "layered",
  database: "postgresql",
  orm: "prisma",
  api: "rest",
  auth: "jwt-refresh",
  rbac: "custom",
  ui: "shadcn",
  state: "zustand",
  serverState: "tanstack-query",
  forms: "react-hook-form",
  validation: "zod",
  storage: "local",
  email: "smtp",
  oauth: [],
  payments: [],
  redis: false,
  queues: false,
  websocket: "none",
  search: "none",
  monitoring: [],
  docker: true,
  testing: true,
  cicd: true,
  tenancy: "none",
  features: [],
};
