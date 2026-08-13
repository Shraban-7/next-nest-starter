import type { Blueprint } from "../types.js";
import { posix, webRoot } from "../engine/paths.js";
import { pretty } from "../lib/json.js";
import type { FileMap } from "./files.js";

export function generateWeb(blueprint: Blueprint): FileMap {
  const root = webRoot(blueprint);
  const files: FileMap = {
    [posix(root, "package.json")]: pretty(webPackage(blueprint)),
    [posix(root, "tsconfig.json")]: pretty({
      extends: "../../tsconfig.base.json",
      compilerOptions: {
        jsx: "preserve",
        plugins: [{ name: "next" }],
        paths: { "@/*": ["./*"] },
      },
      include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
      exclude: ["node_modules"],
    }),
    [posix(root, "next.config.ts")]: `import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  typedRoutes: true,
};

export default config;
`,
    [posix(root, "next-env.d.ts")]: `/// <reference types="next" />
/// <reference types="next/image-types/global" />
`,
    [posix(root, "postcss.config.mjs")]: `const config = { plugins: { "@tailwindcss/postcss": {} } };
export default config;
`,
    [posix(root, "app/globals.css")]: `@import "tailwindcss";

:root {
  --ink: #12201c;
  --paper: #f3efe4;
  --accent: #c45c26;
  --line: #d7d0c2;
}

body {
  background: var(--paper);
  color: var(--ink);
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, serif;
}

code, .mono {
  font-family: "IBM Plex Mono", ui-monospace, monospace;
}
`,
    [posix(root, "app/layout.tsx")]: `import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "${blueprint.name}",
  description: "Next.js + NestJS + PostgreSQL starter",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
`,
    [posix(root, "app/page.tsx")]: homePage(blueprint),
    [posix(root, "lib/api.ts")]: apiClient(),
    [posix(root, "lib/auth.ts")]: `export type SessionUser = {
  id: string;
  email: string;
  name?: string | null;
  roles: string[];
  permissions: string[];
};

export function can(user: SessionUser | null, permission: string) {
  return Boolean(user?.permissions.includes(permission));
}
`,
    [posix(root, "middleware.ts")]: middleware(blueprint),
  };

  if (blueprint.auth !== "none") {
    files[posix(root, "app/(auth)/login/page.tsx")] = loginPage();
    files[posix(root, "app/(auth)/register/page.tsx")] = registerPage();
    files[posix(root, "app/(app)/dashboard/page.tsx")] = dashboardPage();
    files[posix(root, "app/(app)/layout.tsx")] = `export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <header className="mb-10 flex items-end justify-between border-b border-[var(--line)] pb-4">
        <div>
          <p className="mono text-xs tracking-[0.2em] uppercase">Workspace</p>
          <h1 className="text-3xl">Dashboard</h1>
        </div>
        <a className="text-sm underline" href="/">Home</a>
      </header>
      {children}
    </div>
  );
}
`;
  }

  if (blueprint.testing) {
    files[posix(root, "vitest.config.ts")] = `import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "jsdom" },
});
`;
    files[posix(root, "lib/auth.test.ts")] = `import { can } from "./auth";

test("denies missing permission", () => {
  expect(can({ id: "1", email: "a@b.c", roles: [], permissions: [] }, "users.write")).toBe(false);
});
`;
  }

  return files;
}

function webPackage(blueprint: Blueprint) {
  const deps: Record<string, string> = {
    next: "^15.2.2",
    react: "^19.0.0",
    "react-dom": "^19.0.0",
  };
  const devDeps: Record<string, string> = {
    "@tailwindcss/postcss": "^4.0.14",
    tailwindcss: "^4.0.14",
    typescript: "^5.8.2",
    "@types/node": "^22.13.10",
    "@types/react": "^19.0.10",
    "@types/react-dom": "^19.0.4",
  };
  if (blueprint.serverState === "tanstack-query") {
    deps["@tanstack/react-query"] = "^5.69.0";
  }
  if (blueprint.serverState === "swr") {
    deps.swr = "^2.3.3";
  }
  if (blueprint.state === "zustand") deps.zustand = "^5.0.3";
  if (blueprint.state === "jotai") deps.jotai = "^2.12.2";
  if (blueprint.state === "redux") {
    deps["@reduxjs/toolkit"] = "^2.6.1";
    deps["react-redux"] = "^9.2.0";
  }
  if (blueprint.forms === "react-hook-form") deps["react-hook-form"] = "^7.54.2";
  if (blueprint.forms === "formik") deps.formik = "^2.4.6";
  if (blueprint.validation === "zod") deps.zod = "^3.24.2";
  if (blueprint.validation === "valibot") deps.valibot = "^1.0.0";
  if (blueprint.validation === "yup") deps.yup = "^1.6.1";
  if (blueprint.testing) {
    devDeps.vitest = "^3.0.8";
    devDeps["@testing-library/react"] = "^16.2.0";
    devDeps.jsdom = "^26.0.0";
  }

  return {
    name: "@app/web",
    version: "0.0.0",
    private: true,
    scripts: {
      dev: "next dev --port 3000",
      build: "next build",
      start: "next start",
      lint: "tsc --noEmit",
      typecheck: "tsc --noEmit",
      test: blueprint.testing ? "vitest run" : "echo \"no tests\"",
    },
    dependencies: deps,
    devDependencies: devDeps,
  };
}

function homePage(blueprint: Blueprint): string {
  return `export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6">
      <p className="mono text-xs tracking-[0.25em] uppercase text-[var(--accent)]">
        Next.js · NestJS · PostgreSQL
      </p>
      <h1 className="mt-4 text-5xl leading-tight">${blueprint.name}</h1>
      <p className="mt-4 max-w-xl text-lg leading-8">
        Generated starter with ${blueprint.architecture.replace("-", " ")} architecture,
        ${blueprint.orm}, and ${blueprint.auth === "none" ? "no auth" : blueprint.auth} authentication.
      </p>
      <div className="mt-8 flex gap-4">
        ${
          blueprint.auth !== "none"
            ? `<a className="bg-[var(--ink)] px-5 py-3 text-[var(--paper)]" href="/login">Sign in</a>
        <a className="border border-[var(--ink)] px-5 py-3" href="/register">Create account</a>`
            : `<a className="bg-[var(--ink)] px-5 py-3 text-[var(--paper)]" href="http://localhost:4000/docs">API docs</a>`
        }
      </div>
    </main>
  );
}
`;
}

function apiClient(): string {
  return `const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly requestId?: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(\`\${API_URL}\${path}\`, {
    ...init,
    credentials: "include",
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });
  const requestId = response.headers.get("x-request-id") ?? undefined;
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body.message ?? "Request failed", response.status, requestId);
  }
  return response.json() as Promise<T>;
}
`;
}

function middleware(blueprint: Blueprint): string {
  if (blueprint.auth === "none") {
    return `export function middleware() {}
export const config = { matcher: [] };
`;
  }
  return `import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const token = request.cookies.get("access_token")?.value;
  if (!token) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
`;
}

function loginPage(): string {
  return `"use client";

import { useState } from "react";
import { api } from "../../lib/api";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(formData: FormData) {
    setError(null);
    try {
      await api("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="text-4xl">Sign in</h1>
      <form action={onSubmit} className="mt-8 space-y-4">
        <label className="block">
          <span className="mono text-xs uppercase">Email</span>
          <input name="email" type="email" required className="mt-1 w-full border border-[var(--line)] bg-white px-3 py-2" />
        </label>
        <label className="block">
          <span className="mono text-xs uppercase">Password</span>
          <input name="password" type="password" required className="mt-1 w-full border border-[var(--line)] bg-white px-3 py-2" />
        </label>
        {error ? <p className="text-[var(--accent)]">{error}</p> : null}
        <button className="w-full bg-[var(--ink)] py-3 text-[var(--paper)]">Continue</button>
      </form>
    </main>
  );
}
`;
}

function registerPage(): string {
  return `"use client";

import { useState } from "react";
import { api } from "../../lib/api";

export default function RegisterPage() {
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(formData: FormData) {
    setError(null);
    try {
      await api("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
          name: formData.get("name"),
        }),
      });
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to register");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="text-4xl">Create account</h1>
      <form action={onSubmit} className="mt-8 space-y-4">
        <input name="name" placeholder="Name" className="w-full border border-[var(--line)] bg-white px-3 py-2" />
        <input name="email" type="email" required placeholder="Email" className="w-full border border-[var(--line)] bg-white px-3 py-2" />
        <input name="password" type="password" required placeholder="Password" className="w-full border border-[var(--line)] bg-white px-3 py-2" />
        {error ? <p className="text-[var(--accent)]">{error}</p> : null}
        <button className="w-full bg-[var(--ink)] py-3 text-[var(--paper)]">Create account</button>
      </form>
    </main>
  );
}
`;
}

function dashboardPage(): string {
  return `"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import type { SessionUser } from "../../lib/auth";

export default function DashboardPage() {
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    api<SessionUser>("/api/v1/auth/me").then(setUser).catch(() => setUser(null));
  }, []);

  return (
    <section>
      <p className="mono text-sm">Signed in as {user?.email ?? "…"}</p>
      <p className="mt-2 text-sm">Roles: {user?.roles.join(", ") || "none"}</p>
    </section>
  );
}
`;
}
