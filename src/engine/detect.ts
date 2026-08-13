import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { starterJsonSchema } from "../schema/starter-json.js";
import type { DetectedProject } from "../types.js";
import { fileExists } from "./write.js";

export async function detectProject(cwd = process.cwd()): Promise<DetectedProject> {
  const starterJsonPath = join(cwd, "starter.json");
  if (!(await fileExists(starterJsonPath))) {
    throw new Error("No starter.json found. Run this command from a generated project root.");
  }
  const raw = JSON.parse(await readFile(starterJsonPath, "utf8"));
  const parsed = starterJsonSchema.parse(raw);
  return {
    root: cwd,
    starterJsonPath,
    blueprint: parsed.blueprint,
    packageManager: parsed.blueprint.packageManager,
    hasPrisma: parsed.blueprint.orm === "prisma",
    hasDocker: parsed.blueprint.docker,
  };
}
