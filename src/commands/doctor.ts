import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import pc from "picocolors";
import { detectProject } from "../engine/detect.js";

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}

export async function doctorCommand() {
  const checks: Check[] = [];
  checks.push(runtime("node", "node -v"));
  checks.push(optionalRuntime("pnpm", "pnpm -v"));
  checks.push(optionalRuntime("npm", "npm -v"));
  checks.push(optionalRuntime("docker", "docker -v"));

  try {
    const project = await detectProject();
    checks.push({ name: "starter.json", ok: true, detail: project.blueprint.name });
    checks.push({
      name: "TypeScript project",
      ok: existsSync(join(project.root, "tsconfig.base.json")),
      detail: "tsconfig.base.json",
    });
    checks.push({
      name: "PostgreSQL env",
      ok: existsSync(join(project.root, ".env.example")),
      detail: "DATABASE_URL documented",
    });
    checks.push({
      name: "Prisma schema",
      ok: !project.hasPrisma || existsSync(join(project.root, "apps/api/prisma/schema.prisma")) || existsSync(join(project.root, "api/prisma/schema.prisma")),
      detail: project.hasPrisma ? "schema present" : "n/a",
    });
  } catch (error) {
    checks.push({
      name: "project",
      ok: false,
      detail: error instanceof Error ? error.message : "not a generated project",
    });
  }

  for (const check of checks) {
    const mark = check.ok ? pc.green("ok") : pc.red("fail");
    console.log(`${mark}  ${check.name} — ${check.detail}`);
  }

  if (checks.some((check) => !check.ok)) {
    process.exitCode = 1;
  }
}

function runtime(name: string, command: string): Check {
  try {
    const detail = execSync(command, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    return { name, ok: true, detail };
  } catch {
    return { name, ok: false, detail: "not found" };
  }
}

function optionalRuntime(name: string, command: string): Check {
  const check = runtime(name, command);
  if (!check.ok) return { ...check, ok: true, detail: "not found (optional)" };
  return check;
}
