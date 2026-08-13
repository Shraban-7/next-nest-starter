import { z } from "zod";
import {
  API_STYLES,
  ARCHITECTURES,
  AUTH_MODES,
  DATABASES,
  EMAIL_PROVIDERS,
  FORM_LIBS,
  MONOREPOS,
  MONITORING,
  OAUTH_PROVIDERS,
  ORMS,
  PACKAGE_MANAGERS,
  PAYMENT_PROVIDERS,
  RBAC_MODES,
  RUNTIMES,
  SEARCH_PROVIDERS,
  SERVER_STATE,
  STATE_MANAGERS,
  STORAGE_PROVIDERS,
  TENANCY_MODES,
  UI_SYSTEMS,
  VALIDATORS,
  WS_PROVIDERS,
  type Blueprint,
} from "../types.js";

export const blueprintSchema: z.ZodType<Blueprint> = z.object({
  name: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "Project name must be kebab-case"),
  packageManager: z.enum(PACKAGE_MANAGERS),
  runtime: z.enum(RUNTIMES),
  monorepo: z.enum(MONOREPOS),
  architecture: z.enum(ARCHITECTURES),
  database: z.enum(DATABASES),
  orm: z.enum(ORMS),
  api: z.enum(API_STYLES),
  auth: z.enum(AUTH_MODES),
  rbac: z.enum(RBAC_MODES),
  ui: z.enum(UI_SYSTEMS),
  state: z.enum(STATE_MANAGERS),
  serverState: z.enum(SERVER_STATE),
  forms: z.enum(FORM_LIBS),
  validation: z.enum(VALIDATORS),
  storage: z.enum(STORAGE_PROVIDERS),
  email: z.enum(EMAIL_PROVIDERS),
  oauth: z.array(z.enum(OAUTH_PROVIDERS)),
  payments: z.array(z.enum(PAYMENT_PROVIDERS)),
  redis: z.boolean(),
  queues: z.boolean(),
  websocket: z.enum(WS_PROVIDERS),
  search: z.enum(SEARCH_PROVIDERS),
  monitoring: z.array(z.enum(MONITORING)),
  docker: z.boolean(),
  testing: z.boolean(),
  cicd: z.boolean(),
  tenancy: z.enum(TENANCY_MODES),
  features: z.array(z.string()),
});

export const starterJsonSchema = z.object({
  version: z.string(),
  stack: z.object({
    frontend: z.literal("nextjs"),
    backend: z.literal("nestjs"),
    database: z.enum(DATABASES),
  }),
  blueprint: blueprintSchema,
  generatedAt: z.string(),
});

export type StarterJson = z.infer<typeof starterJsonSchema>;

export function toStarterJson(blueprint: Blueprint): StarterJson {
  return {
    version: "1.0.0",
    stack: {
      frontend: "nextjs",
      backend: "nestjs",
      database: blueprint.database,
    },
    blueprint,
    generatedAt: new Date().toISOString(),
  };
}
