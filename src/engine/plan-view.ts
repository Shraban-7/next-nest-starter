import type { GenerationPlan } from "../types.js";

export function formatPlan(plan: GenerationPlan): string {
  const lines = [
    "Generation plan",
    "",
    `Files: ${plan.files.length}`,
    `Environment variables: ${plan.environmentVariables.length}`,
    `Docker services: ${plan.dockerServices.join(", ") || "none"}`,
    `Database changes: ${plan.databaseChanges.join("; ") || "none"}`,
    "",
    "API packages:",
    ...Object.keys(plan.packages.api).map((name) => `  - ${name}@${plan.packages.api[name]}`),
    "Web packages:",
    ...Object.keys(plan.packages.web).map((name) => `  - ${name}@${plan.packages.web[name]}`),
  ];
  if (plan.warnings.length) {
    lines.push("", "Warnings:", ...plan.warnings.map((warning) => `  - ${warning}`));
  }
  return lines.join("\n");
}
