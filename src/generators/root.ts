import { toStarterJson } from "../schema/starter-json.js";
import type { Blueprint } from "../types.js";
import { pretty } from "../lib/json.js";
import { apiRoot, isWorkspace, posix, webRoot } from "../engine/paths.js";
import type { FileMap } from "./files.js";

export function generateRoot(blueprint: Blueprint): FileMap {
  const files: FileMap = {
    "starter.json": pretty(toStarterJson(blueprint)),
    ".gitignore": gitignore(),
    ".nvmrc": blueprint.runtime === "node22" ? "22\n" : "20\n",
    "package.json": pretty(rootPackage(blueprint)),
    "tsconfig.base.json": pretty({
      compilerOptions: {
        target: "ES2022",
        lib: ["ES2022", "DOM"],
        module: "ESNext",
        moduleResolution: "Bundler",
        strict: true,
        skipLibCheck: true,
        esModuleInterop: true,
        forceConsistentCasingInFileNames: true,
        resolveJsonModule: true,
        isolatedModules: true,
        noUncheckedIndexedAccess: true,
      },
    }),
  };

  if (blueprint.packageManager === "pnpm" || blueprint.monorepo !== "none") {
    files["pnpm-workspace.yaml"] = workspaceYaml(blueprint);
  }

  if (blueprint.monorepo === "turborepo") {
    files["turbo.json"] = pretty({
      $schema: "https://turbo.build/schema.json",
      tasks: {
        build: { dependsOn: ["^build"], outputs: ["dist/**", ".next/**"] },
        dev: { cache: false, persistent: true },
        lint: {},
        test: {},
        typecheck: { dependsOn: ["^typecheck"] },
      },
    });
  }

  if (isWorkspace(blueprint)) {
    files["packages/types/package.json"] = pretty({
      name: "@app/types",
      version: "0.0.0",
      private: true,
      type: "module",
      main: "./src/index.ts",
      types: "./src/index.ts",
    });
    files["packages/types/src/index.ts"] = `export type ApiError = {
  statusCode: number;
  message: string;
  error: string;
  requestId?: string;
  details?: unknown;
};

export type Paginated<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};
`;
    files["packages/api-client/package.json"] = pretty({
      name: "@app/api-client",
      version: "0.0.0",
      private: true,
      type: "module",
      main: "./src/index.ts",
      types: "./src/index.ts",
    });
    files["packages/api-client/src/index.ts"] = `const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(\`\${API_URL}\${path}\`, {
    ...init,
    credentials: "include",
    headers: { "content-type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    throw new Error(\`API \${response.status}\`);
  }
  return response.json() as Promise<T>;
}
`;
    files["packages/ui/package.json"] = pretty({
      name: "@app/ui",
      version: "0.0.0",
      private: true,
      type: "module",
      main: "./src/index.ts",
      types: "./src/index.ts",
    });
    files["packages/ui/src/index.ts"] = `export function cx(...parts: Array<string | false | undefined>) {
  return parts.filter(Boolean).join(" ");
}
`;
    files["packages/config/package.json"] = pretty({
      name: "@app/config",
      version: "0.0.0",
      private: true,
    });
    files["packages/config/tsconfig.base.json"] = pretty({
      extends: "../../tsconfig.base.json",
    });
  }

  if (blueprint.cicd) {
    files[".github/workflows/ci.yml"] = githubCi(blueprint);
  }

  return files;
}

function workspaceYaml(blueprint: Blueprint): string {
  const packages = isWorkspace(blueprint)
    ? ["apps/*", "packages/*"]
    : [apiRoot(blueprint), webRoot(blueprint)];
  return `packages:\n${packages.map((pkg) => `  - "${pkg}"`).join("\n")}\n`;
}

function rootPackage(blueprint: Blueprint) {
  const pm = blueprint.packageManager;
  const filter = (app: string) =>
    pm === "pnpm" ? `pnpm --filter ${app}` : pm === "npm" ? `npm run --workspace ${app}` : `${pm} workspace ${app}`;

  return {
    name: blueprint.name,
    private: true,
    packageManager:
      pm === "pnpm" ? "pnpm@9.15.4" : pm === "yarn" ? "yarn@1.22.22" : undefined,
    scripts: {
      dev: blueprint.monorepo === "turborepo" ? "turbo dev" : "concurrently \"npm:dev:*\"",
      "dev:api": `${filter("@app/api")} dev`,
      "dev:web": `${filter("@app/web")} dev`,
      build: blueprint.monorepo === "turborepo" ? "turbo build" : `${filter("@app/api")} build && ${filter("@app/web")} build`,
      lint: blueprint.monorepo === "turborepo" ? "turbo lint" : `${filter("@app/api")} lint && ${filter("@app/web")} lint`,
      test: blueprint.monorepo === "turborepo" ? "turbo test" : `${filter("@app/api")} test && ${filter("@app/web")} test`,
      typecheck:
        blueprint.monorepo === "turborepo"
          ? "turbo typecheck"
          : `${filter("@app/api")} typecheck && ${filter("@app/web")} typecheck`,
      "db:generate": `${filter("@app/api")} prisma generate`,
      "db:migrate": `${filter("@app/api")} prisma migrate dev`,
      "db:seed": `${filter("@app/api")} prisma db seed`,
      doctor: "npx --yes next-nest-postgres-starter doctor",
    },
    devDependencies: {
      ...(blueprint.monorepo === "turborepo" ? { turbo: "^2.4.4" } : { concurrently: "^9.1.2" }),
      typescript: "^5.8.2",
    },
  };
}

function gitignore(): string {
  return `node_modules
dist
.next
coverage
.env
.env.local
*.log
.DS_Store
.turbo
playwright-report
test-results
uploads
`;
}

function githubCi(blueprint: Blueprint): string {
  const install =
    blueprint.packageManager === "pnpm"
      ? "pnpm install --frozen-lockfile"
      : blueprint.packageManager === "yarn"
        ? "yarn install --frozen-lockfile"
        : "npm ci";
  return `name: CI
on:
  push:
    branches: [main]
  pull_request:
jobs:
  verify:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: app_test
        ports: ["5432:5432"]
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    env:
      DATABASE_URL: postgresql://postgres:postgres@localhost:5432/app_test?schema=public
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "${blueprint.runtime === "node22" ? "22" : "20"}"
      ${
        blueprint.packageManager === "pnpm"
          ? `- uses: pnpm/action-setup@v4
        with:
          version: 9`
          : ""
      }
      - run: ${install}
      - run: ${blueprint.packageManager} run typecheck
      - run: ${blueprint.packageManager} run lint
      - run: ${blueprint.packageManager} run test
      - run: ${blueprint.packageManager} run build
`;
}

export function generateEnvExample(
  blueprint: Blueprint,
  vars: { key: string; value: string; description: string; secret: boolean }[],
): string {
  const lines = [
    `# ${blueprint.name} environment`,
    `# Copy to .env and replace secrets. Never commit real secrets.`,
    "",
  ];
  for (const item of vars) {
    lines.push(`# ${item.description}${item.secret ? " (secret)" : ""}`);
    lines.push(`${item.key}=${item.value}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function generateDocker(blueprint: Blueprint, services: string[]): FileMap {
  if (!blueprint.docker) return {};
  const files: FileMap = {
    ".dockerignore": `node_modules\n.next\ndist\n.git\ncoverage\n*.log\n`,
    "docker/api.Dockerfile": apiDockerfile(blueprint),
    "docker/web.Dockerfile": webDockerfile(blueprint),
    "docker/docker-compose.yml": compose(blueprint, services),
    "docker/docker-compose.prod.yml": composeProd(blueprint, services),
  };
  return files;
}

function apiDockerfile(blueprint: Blueprint): string {
  const node = blueprint.runtime === "node22" ? "22" : "20";
  return `FROM node:${node}-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json pnpm-workspace.yaml* ./
COPY ${posix(apiRoot(blueprint), "package.json")} ${posix(apiRoot(blueprint), "package.json")}
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate && pnpm install --frozen-lockfile || pnpm install

FROM node:${node}-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN corepack enable && pnpm --filter @app/api build

FROM node:${node}-alpine AS runner
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
ENV NODE_ENV=production
COPY --from=build /app/${posix(apiRoot(blueprint), "dist")} ./dist
COPY --from=build /app/node_modules ./node_modules
USER app
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:4000/api/v1/health || exit 1
CMD ["node", "dist/main.js"]
`;
}

function webDockerfile(blueprint: Blueprint): string {
  const node = blueprint.runtime === "node22" ? "22" : "20";
  return `FROM node:${node}-alpine AS build
WORKDIR /app
COPY . .
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate && pnpm install && pnpm --filter @app/web build

FROM node:${node}-alpine AS runner
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
ENV NODE_ENV=production
COPY --from=build /app/${posix(webRoot(blueprint), ".next/standalone")} ./
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:3000 || exit 1
CMD ["node", "server.js"]
`;
}

function compose(blueprint: Blueprint, services: string[]): string {
  const extra = [];
  if (services.includes("postgres") || blueprint.database === "postgresql") {
    extra.push(`  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: app
    ports: ["5432:5432"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5
    volumes:
      - postgres_data:/var/lib/postgresql/data`);
  }
  if (services.includes("redis") || blueprint.redis) {
    extra.push(`  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5`);
  }
  return `services:
  api:
    build:
      context: ..
      dockerfile: docker/api.Dockerfile
    env_file: ../.env
    ports: ["4000:4000"]
    depends_on:
      postgres:
        condition: service_healthy
  web:
    build:
      context: ..
      dockerfile: docker/web.Dockerfile
    env_file: ../.env
    ports: ["3000:3000"]
    depends_on:
      - api
${extra.join("\n")}
volumes:
  postgres_data:
`;
}

function composeProd(blueprint: Blueprint, services: string[]): string {
  return `${compose(blueprint, services)}
# Production overlay: set NODE_ENV=production and inject secrets via the host environment.
`;
}
