import { readFile, writeFile } from "node:fs/promises";
import * as p from "@clack/prompts";
import { detectProject } from "../engine/detect.js";
import { writeFiles } from "../engine/write.js";
import { FEATURE_BY_ID } from "../registry/features.js";
import { FeatureResolutionError, resolveFeatures } from "../registry/resolve.js";
import { pretty } from "../lib/json.js";
import { toStarterJson } from "../schema/starter-json.js";
import type { Blueprint } from "../types.js";

const FEATURE_FLAGS: Record<string, (blueprint: Blueprint) => Blueprint> = {
  redis: (blueprint) => ({ ...blueprint, redis: true }),
  queues: (blueprint) => ({ ...blueprint, queues: true, redis: true }),
  docker: (blueprint) => ({ ...blueprint, docker: true }),
  stripe: (blueprint) => ({
    ...blueprint,
    payments: blueprint.payments.includes("stripe") ? blueprint.payments : [...blueprint.payments, "stripe"],
  }),
  auth: (blueprint) => ({ ...blueprint, auth: blueprint.auth === "none" ? "jwt-refresh" : blueprint.auth }),
};

export async function installCommand(featureId: string, options?: { dryRun?: boolean; yes?: boolean }) {
  const project = await detectProject();
  const feature = FEATURE_BY_ID.get(featureId) ?? FEATURE_BY_ID.get(alias(featureId));
  if (!feature && !FEATURE_FLAGS[featureId]) {
    throw new Error(`Unknown feature "${featureId}".`);
  }

  try {
    resolveFeatures([feature?.id ?? alias(featureId)], project.blueprint);
  } catch (error) {
    if (error instanceof FeatureResolutionError) throw error;
  }

  const next = (FEATURE_FLAGS[featureId] ?? ((blueprint: Blueprint) => blueprint))(project.blueprint);
  if (next.features.includes(featureId)) {
    p.outro("Feature already recorded in starter.json. Re-run is idempotent.");
    return;
  }

  const updated: Blueprint = {
    ...next,
    features: [...new Set([...next.features, featureId])],
  };

  p.note(
    [
      `Feature: ${featureId}`,
      `Packages: ${JSON.stringify(feature?.packages ?? {}, null, 2)}`,
      `Env: ${(feature?.environmentVariables ?? []).map((item) => item.key).join(", ") || "none"}`,
      "Existing user code will be preserved. Review the diff before applying destructive edits.",
    ].join("\n"),
    options?.dryRun ? "Dry run" : "Install plan",
  );

  if (options?.dryRun) {
    p.outro("Dry run complete.");
    return;
  }

  if (!options?.yes) {
    const confirmed = await p.confirm({ message: `Install ${featureId}?` });
    if (p.isCancel(confirmed) || !confirmed) {
      p.cancel("Cancelled");
      return;
    }
  }

  await writeFile(project.starterJsonPath, pretty(toStarterJson(updated)), "utf8");
  const envExample = await readFile(`${project.root}/.env.example`, "utf8").catch(() => "");
  const additions = (feature?.environmentVariables ?? [])
    .filter((item) => !envExample.includes(`${item.key}=`))
    .map((item) => `# ${item.description}\n${item.key}=${item.value}\n`)
    .join("\n");
  if (additions) {
    await writeFiles(project.root, { ".env.example": `${envExample.trimEnd()}\n\n${additions}` });
  }
  p.outro(`Recorded ${featureId} in starter.json. Re-generate or add adapter files as needed.`);
}

function alias(id: string): string {
  if (id === "auth") return "auth-jwt-refresh";
  if (id === "stripe") return "payment-stripe";
  return id;
}
