import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import * as p from "@clack/prompts";
import pc from "picocolors";
import { formatPlan } from "../engine/plan-view.js";
import { writeFiles } from "../engine/write.js";
import { buildPlan, generateProjectFiles } from "../generators/project.js";
import { validateCombinations } from "../schema/validate-combo.js";
import { blueprintSchema } from "../schema/starter-json.js";
import { DEFAULT_BLUEPRINT, type Blueprint } from "../types.js";
import { runWizard } from "../wizard/index.js";

export async function newCommand(name?: string, options?: { defaults?: boolean; dryRun?: boolean; yes?: boolean }) {
  const blueprint: Blueprint = options?.defaults
    ? { ...DEFAULT_BLUEPRINT, name: name ?? DEFAULT_BLUEPRINT.name }
    : await runWizard(name);

  const parsed = blueprintSchema.safeParse(blueprint);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => issue.message).join("\n"));
  }

  const comboErrors = validateCombinations(parsed.data);
  if (comboErrors.length) {
    throw new Error(comboErrors.join("\n"));
  }

  const files = generateProjectFiles(parsed.data);
  const plan = buildPlan(parsed.data, files);
  p.note(formatPlan(plan), "Plan");

  if (options?.dryRun) {
    p.outro("Dry run complete. No files written.");
    return;
  }

  if (!options?.yes && !options?.defaults) {
    const confirmed = await p.confirm({ message: "Generate this project?" });
    if (p.isCancel(confirmed) || !confirmed) {
      p.cancel("Cancelled");
      return;
    }
  }

  const target = resolve(process.cwd(), parsed.data.name);
  await mkdir(target, { recursive: true });
  const written = await writeFiles(target, files);
  p.outro(
    `${pc.green("Created")} ${parsed.data.name} with ${written.length} files.\nNext: cd ${parsed.data.name} && ${parsed.data.packageManager} install`,
  );
}
